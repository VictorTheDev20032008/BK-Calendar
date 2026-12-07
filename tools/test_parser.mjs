import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const require = createRequire(import.meta.url);

const P = require(path.join(rootDir, "parser.js"));
require(path.join(rootDir, "sample-data.js"));

const rawText = globalThis.BK_SAMPLE_RAW_TEXT;
assert.ok(rawText && rawText.length > 5000, "Sample data must be loaded");

// 1. Parse full 7-subject dataset
const courses = P.parseMyBKText(rawText);
assert.equal(courses.length, 7, `Expected 7 courses, got ${courses.length}`);

const expectedCounts = {
  SK1003: 83,
  MT1005: 35,
  ME1021: 5,
  PH1007: 70,
  MT1007: 22,
  AS1021: 12,
  PE1041: 31,
};

let totalClasses = 0;
for (const c of courses) {
  assert.equal(
    c.classes.length,
    expectedCounts[c.code],
    `Class count mismatch for ${c.code}: expected ${expectedCounts[c.code]}, got ${c.classes.length}`
  );
  totalClasses += c.classes.length;
  for (const cls of c.classes) {
    assert.ok(cls.sessions.length >= 1, `Class ${c.code} ${cls.classId} has no sessions`);
    for (const ss of cls.sessions) {
      assert.ok(ss.day >= 2 && ss.day <= 6, `Unexpected day ${ss.day} in ${c.code} ${cls.classId}`);
      assert.ok(ss.periods.length >= 2, `Unexpected periods in ${c.code} ${cls.classId}`);
      assert.ok(ss.weeks.length >= 5, `Unexpected weeks in ${c.code} ${cls.classId}`);
    }
  }
}
assert.equal(totalClasses, 258, `Expected 258 classes total, got ${totalClasses}`);

// 2. Spot-check specific classes & week decoding
const byCode = Object.fromEntries(courses.map((c) => [c.code, c]));
const findCls = (code, cid) => byCode[code].classes.find((x) => x.classId === cid);

const sk36 = findCls("SK1003", "CC36");
assert.equal(sk36.dk, 17);
assert.equal(sk36.cap, 30);
assert.equal(sk36.isFull, false);
assert.equal(sk36.sessions[0].day, 6);
assert.deepEqual(sk36.sessions[0].periods, [7, 8, 9]);
assert.equal(sk36.sessions[0].room, "C5-304");
assert.equal(sk36.sessions[0].cs, 1);
assert.deepEqual(sk36.sessions[0].weeks, [1, 2, 3, 6, 7]);

const sk12 = findCls("SK1003", "CC12");
assert.deepEqual(sk12.sessions[0].weeks, [17, 18, 19, 20, 21]);

const me01 = findCls("ME1021", "CC01_CC01");
assert.equal(me01.sessions.length, 2);
assert.equal(me01.sessions[0].day, 2);
assert.deepEqual(me01.sessions[0].periods, [8, 9]);
assert.deepEqual(me01.sessions[0].weeks, [2, 6, 8, 14, 16, 18, 20]);

const pe01 = findCls("PE1041", "CC01");
assert.equal(pe01.dk, 61);
assert.equal(pe01.cap, 60);
assert.equal(pe01.isFull, true);

const mtL11 = findCls("MT1005", "L11");
assert.equal(mtL11.dk, 301);
assert.equal(mtL11.cap, 300);
assert.equal(mtL11.isFull, true);
assert.equal(mtL11.sessions[0].cs, 2);

// 3. Conflict & lunch warning checks
const me03 = findCls("ME1021", "CC03_CC03");
const cf1 = P.sessionsConflict(sk36.sessions[0], me03.sessions[1]);
assert.equal(cf1.conflict, true);
assert.deepEqual(cf1.sharedPeriods, [7, 8, 9]);
assert.deepEqual(cf1.sharedWeeks, [1, 2, 3, 6, 7]);

// SK1003 CC36 (T6 7-9 weeks 1..7) vs SK1003 CC21 (T6 7-9 weeks 17..21) -> same time, DIFFERENT weeks -> NO conflict
const sk21 = findCls("SK1003", "CC21");
const cfDiffWeek = P.sessionsConflict(sk36.sessions[0], sk21.sessions[0]);
assert.equal(cfDiffWeek.conflict, false);

// Lunch check: AS1021 CC03_CC03 (T2 T5-6) vs SK1003 CC02 (T2 T7-9)
const as03 = findCls("AS1021", "CC03_CC03");
const sk02 = findCls("SK1003", "CC02");
const lw = P.sessionsLunchWarning(as03.sessions[0], sk02.sessions[0]);
assert.equal(lw.warning, true);
assert.deepEqual(lw.sharedWeeks, [1, 2, 3, 6, 7]);

// 4. Validate full schedule metrics on PA1 & PA2
const pa1Selected = {
  SK1003: sk36,
  MT1005: findCls("MT1005", "CC06"),
  ME1021: me01,
  PH1007: findCls("PH1007", "CC18"),
  MT1007: findCls("MT1007", "CC11"),
  AS1021: as03,
  PE1041: pe01,
};
const m1 = P.computeScheduleMetrics(pa1Selected, 7);
assert.equal(m1.selectedCount, 7);
assert.deepEqual(m1.dayList, [2, 5, 6]);
assert.equal(m1.totalConflicts, 0);
assert.equal(m1.totalLunchWarnings, 0);
assert.equal(m1.fullClassesCount, 1);

const pa2Selected = {
  SK1003: sk36,
  MT1005: findCls("MT1005", "CC08"),
  ME1021: me01,
  PH1007: findCls("PH1007", "CC18"),
  MT1007: findCls("MT1007", "CC06"),
  AS1021: as03,
  PE1041: pe01,
};
const m2 = P.computeScheduleMetrics(pa2Selected, 7);
assert.equal(m2.totalConflicts, 0);
assert.equal(m2.totalLunchWarnings, 0);
assert.ok(m2.weekMap[7][6] && m2.weekMap[7][6].length === 1, "PA2 should have SK1003 on Friday week 7");
assert.ok(!m2.weekMap[8][6] || m2.weekMap[8][6].length === 0, "PA2 should have NO Friday classes in week 8");

// 5. HTML table parsing & mergeCourses
const htmlSnippet = `
<table>
  <tr><td>CH1003 - Hóa đại cương</td></tr>
  <tr><th>Nhóm lớp</th><th>DK/ Sĩ số</th><th>Ngôn ngữ</th></tr>
  <tr><td>CC01</td><td>45/60</td><td>TA</td><td>CC01</td><td></td><td></td><td></td><td>60</td></tr>
  <tr><td>Thứ 4</td><td>- 2 3 - - - - - - - - - - - - -</td><td>B4-202</td><td>1</td><td></td><td>123--678---2-45678901---------</td></tr>
</table>`;
const parsedHtml = P.parseMyBKInput(htmlSnippet);
assert.equal(parsedHtml.length, 1);
assert.equal(parsedHtml[0].code, "CH1003");
assert.equal(parsedHtml[0].classes[0].dk, 45);
assert.deepEqual(parsedHtml[0].classes[0].sessions[0].periods, [2, 3]);

const merged = P.mergeCourses(courses, parsedHtml);
assert.equal(merged.length, 8);

console.log("ALL PARSER & CONFLICT TESTS PASSED: 7 courses, 258 classes, 0 errors.");
