import directory from "../src/officialDirectory.json" with { type: "json" };
import works from "../public/academic-works.json" with { type: "json" };
import { validateOfficialData } from "./official-validation.mjs";

const summary = validateOfficialData(directory, works);
console.log("Official snapshot", directory.date);
console.table(summary);
console.log("Missing public email:", Object.entries(directory.teachers).filter(([, teacher]) => !teacher.email).map(([id]) => id).join(", ") || "none");
console.log("Admissions references:", directory.admissions.map(item => item.label + " · " + item.ids.length).join(", "));
