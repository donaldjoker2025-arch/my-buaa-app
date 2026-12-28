-- 在 Supabase SQL Editor 中以数据库管理员身份执行。可重复运行。
-- 只维护公开、按日聚合的访问量，不采集用户标识。
BEGIN;

CREATE TABLE IF NOT EXISTS public.page_visits (
  visit_date date PRIMARY KEY,
  visits integer NOT NULL DEFAULT 1
);

-- 保留既有记录。若已有 NULL 或负数，迁移会回滚，需先人工核验异常行。
ALTER TABLE public.page_visits ALTER COLUMN visits SET NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.page_visits'::regclass
      AND conname = 'page_visits_nonnegative'
  ) THEN
    ALTER TABLE public.page_visits
      ADD CONSTRAINT page_visits_nonnegative CHECK (visits >= 0);
  END IF;
END;
$$;

ALTER TABLE public.page_visits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.page_visits FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.page_visits TO anon, authenticated;

DROP POLICY IF EXISTS directory_visit_read ON public.page_visits;
CREATE POLICY directory_visit_read ON public.page_visits
  FOR SELECT TO anon, authenticated USING (true);

-- UTC+8 由服务器判定，调用方无法用此函数写入其他日期。
-- ON CONFLICT 在一条语句内累加计数。公开访问量仍可能被重复请求刷高。
CREATE OR REPLACE FUNCTION public.increment_page_visit(p_date date)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  visit_count integer;
BEGIN
  IF p_date IS DISTINCT FROM (statement_timestamp() AT TIME ZONE 'Asia/Shanghai')::date THEN
    RAISE EXCEPTION 'Only the current campus date may be incremented' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.page_visits AS daily (visit_date, visits)
  VALUES (p_date, 1)
  ON CONFLICT (visit_date) DO UPDATE SET visits = daily.visits + 1
  RETURNING daily.visits INTO visit_count;
  RETURN visit_count;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_page_visit(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_page_visit(date) TO anon, authenticated;

-- Deploy the v0.2 site before running this script so its primary RPC name is in use.
-- Remove the former browser RPC's broader write access when the old function exists.
DO $$
BEGIN
  IF to_regprocedure('public.increment_visit(date)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.increment_visit(date) FROM PUBLIC, anon, authenticated;
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
