import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const migration = await readFile(new URL("../supabase-setup.sql", import.meta.url), "utf8");
const roles = "CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE unrelated;";
const campusDate = "(statement_timestamp() AT TIME ZONE 'Asia/Shanghai')::date";

test("fresh database counts visits through the RPC and blocks direct writes and arbitrary dates", async () => {
  const db = await PGlite.create();
  try {
    await db.exec(roles);
    await db.exec(migration);
    await db.exec("SET ROLE anon");
    const increment = () => db.query("SELECT public.increment_page_visit(" + campusDate + ") AS visits");
    assert.equal((await increment()).rows[0].visits, 1);
    assert.equal((await increment()).rows[0].visits, 2);
    assert.equal((await db.query("SELECT visits FROM public.page_visits")).rows[0].visits, 2);
    for (const statement of [
      "INSERT INTO public.page_visits VALUES ('2000-01-01', 100)",
      "UPDATE public.page_visits SET visits = 100",
      "DELETE FROM public.page_visits",
    ]) await assert.rejects(db.exec(statement), { code: "42501" });
    await assert.rejects(db.query("SELECT public.increment_page_visit('2000-01-01')"), { code: "22023" });
    await assert.rejects(db.query("SELECT public.increment_page_visit(NULL)"), { code: "22023" });
    await db.exec("RESET ROLE; SET ROLE authenticated");
    assert.equal((await increment()).rows[0].visits, 3);
    await db.exec("RESET ROLE; SET ROLE unrelated");
    await assert.rejects(increment, { code: "42501" });
  } finally { await db.close(); }
});

test("rerunning the migration retains historic rows and replaces broad grants", async () => {
  const db = await PGlite.create();
  try {
    await db.exec(roles + "CREATE TABLE public.page_visits (visit_date date PRIMARY KEY, visits integer DEFAULT 1);" +
      "INSERT INTO public.page_visits VALUES ('2026-06-10', 7);" +
      "GRANT ALL ON public.page_visits TO anon, authenticated;" +
      "CREATE FUNCTION public.increment_visit(visit_date_param date) RETURNS integer LANGUAGE SQL AS 'SELECT 1';" +
      "GRANT EXECUTE ON FUNCTION public.increment_visit(date) TO anon, authenticated;");
    await db.exec(migration);
    await db.exec(migration);
    await assert.rejects(db.exec("INSERT INTO public.page_visits VALUES ('2026-06-11', -1)"), { code: "23514" });
    await db.exec("SET ROLE anon");
    assert.deepEqual((await db.query("SELECT visit_date::text AS date, visits FROM public.page_visits")).rows,
      [{ date: "2026-06-10", visits: 7 }]);
    await assert.rejects(db.exec("TRUNCATE public.page_visits"), { code: "42501" });
    await assert.rejects(db.exec("SELECT public.increment_visit('2026-06-10')"), { code: "42501" });
  } finally { await db.close(); }
});


test("invalid historic data rolls back the migration without silently editing records", async () => {
  const db = await PGlite.create();
  try {
    await db.exec(roles + "CREATE TABLE public.page_visits (visit_date date PRIMARY KEY, visits integer DEFAULT 1);" +
      "INSERT INTO public.page_visits VALUES ('2026-06-10', -1);");
    await assert.rejects(db.exec(migration), { code: "23514" });
    await db.exec("ROLLBACK");
    assert.equal((await db.query("SELECT visits FROM public.page_visits")).rows[0].visits, -1);
    assert.equal((await db.query("SELECT to_regprocedure('public.increment_page_visit(date)') AS rpc")).rows[0].rpc, null);
  } finally { await db.close(); }
});
