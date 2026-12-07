/* -*- coding: utf-8 -*- */
/**
 * BK TKB - Bộ phân tích dữ liệu bảng MyBK & Thuật toán kiểm tra trùng tiết/tuần (Non-AI).
 * Hoạt động trực tiếp trên file:// (không phụ thuộc ESM / bundler) và có thể load từ Node.js để test.
 */
(function (root) {
  "use strict";

  const BK_PERIODS = {
    1: { start: "06:00", end: "06:50", shift: "Sáng", note: "Khi có yêu cầu từ SV" },
    2: { start: "07:00", end: "07:50", shift: "Sáng", note: "" },
    3: { start: "08:00", end: "08:50", shift: "Sáng", note: "" },
    4: { start: "09:00", end: "09:50", shift: "Sáng", note: "" },
    5: { start: "10:00", end: "10:50", shift: "Sáng", note: "" },
    6: { start: "11:00", end: "11:50", shift: "Sáng", note: "Tránh học liền 6–7" },
    7: { start: "12:00", end: "12:50", shift: "Chiều", note: "Tránh học liền 6–7" },
    8: { start: "13:00", end: "13:50", shift: "Chiều", note: "" },
    9: { start: "14:00", end: "14:50", shift: "Chiều", note: "" },
    10: { start: "15:00", end: "15:50", shift: "Chiều", note: "" },
    11: { start: "16:00", end: "16:50", shift: "Chiều", note: "" },
    12: { start: "17:00", end: "17:50", shift: "Chiều", note: "Tránh học liền 12–13" },
    13: { start: "18:00", end: "18:50", shift: "Tối", note: "" },
    14: { start: "18:50", end: "19:40", shift: "Tối", note: "" },
    15: { start: "19:40", end: "20:30", shift: "Tối", note: "" },
    16: { start: "20:30", end: "21:20", shift: "Tối", note: "" },
    17: { start: "21:20", end: "22:10", shift: "Tối", note: "Khi có yêu cầu từ SV" },
  };

  const DAY_LABELS = {
    0: "Chưa xếp",
    2: "Thứ 2",
    3: "Thứ 3",
    4: "Thứ 4",
    5: "Thứ 5",
    6: "Thứ 6",
    7: "Thứ 7",
    8: "CN",
  };

  const DAY_SHORT = {
    0: "TBA",
    2: "T2",
    3: "T3",
    4: "T4",
    5: "T5",
    6: "T6",
    7: "T7",
    8: "CN",
  };

  const COURSE_PALETTE = [
    { bg: "#FEF3C7", border: "#D97706", text: "#78350F", dot: "#F59E0B" }, // Vàng hổ phách
    { bg: "#DBEAFE", border: "#2563EB", text: "#1E3A8A", dot: "#3B82F6" }, // Xanh dương
    { bg: "#E0E7FF", border: "#4F46E5", text: "#312E81", dot: "#6366F1" }, // Chàm
    { bg: "#DCFCE7", border: "#16A34A", text: "#14532D", dot: "#22C55E" }, // Xanh lá
    { bg: "#FCE7F3", border: "#DB2777", text: "#831843", dot: "#EC4899" }, // Hồng
    { bg: "#FFEDD5", border: "#EA580C", text: "#7C2D12", dot: "#F97316" }, // Cam
    { bg: "#CCFBF1", border: "#0D9488", text: "#134E4A", dot: "#14B8A6" }, // Ngọc lam
    { bg: "#F3E8FF", border: "#9333EA", text: "#581C87", dot: "#A855F7" }, // Tím
    { bg: "#E0F2FE", border: "#0284C7", text: "#0C4A6E", dot: "#0EA5E9" }, // Xanh da trời
    { bg: "#FEE2E2", border: "#DC2626", text: "#7F1D1D", dot: "#EF4444" }, // Đỏ
  ];

  function splitColumns(line) {
    if (line.includes("\t")) {
      return line.split("\t").map((c) => c.trim());
    }
    return line.split(/\s{2,}/).map((c) => c.trim());
  }

  function cleanQuotes(str) {
    if (!str) return "";
    const s = str.trim();
    if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
      return s.slice(1, -1).trim();
    }
    return s;
  }

  function detectProgram(classId) {
    const up = (classId || "").toUpperCase();
    if (up.startsWith("CC")) return "CC";
    if (up.startsWith("DT")) return "DT";
    if (up.startsWith("CN")) return "CN";
    if (up.startsWith("TN")) return "TN";
    if (up.startsWith("L")) return "L";
    if (up.startsWith("A")) return "A";
    return "Khác";
  }

  function parseDay(dayStr) {
    const s = (dayStr || "").normalize("NFC").trim().toLowerCase();
    if (!s || s === "--" || s.includes("chưa")) return 0;
    if (s.includes("chủ nhật") || s === "cn") return 8;
    const m = s.match(/(\d)/);
    if (m) {
      const n = Number(m[1]);
      if (n >= 2 && n <= 8) return n;
    }
    return 0;
  }

  function parsePeriods(periodStr) {
    const s = (periodStr || "").trim();
    if (!s || s === "--") return [];
    const tokens = s.split(/\s+/);
    const nums = [];
    for (const tok of tokens) {
      if (/^\d+$/.test(tok)) {
        const n = Number(tok);
        if (n >= 1 && n <= 17 && !nums.includes(n)) {
          nums.push(n);
        }
      }
    }
    nums.sort((a, b) => a - b);
    return nums;
  }

  function formatWeekRanges(weeks) {
    if (!weeks || weeks.length === 0) return "Chưa rõ tuần";
    const sorted = Array.from(new Set(weeks)).sort((a, b) => a - b);
    const parts = [];
    let start = sorted[0];
    let prev = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] === prev + 1) {
        prev = sorted[i];
      } else {
        parts.push(start === prev ? `${start}` : `${start}–${prev}`);
        start = sorted[i];
        prev = sorted[i];
      }
    }
    parts.push(start === prev ? `${start}` : `${start}–${prev}`);
    return `Tuần ${parts.join(", ")}`;
  }

  function parseWeekString(weekStr) {
    const raw = (weekStr || "").trim();
    if (!raw) {
      return { raw: "", weeks: [], label: "Chưa rõ tuần" };
    }
    let weeks = [];
    if (raw.includes("|")) {
      weeks = raw
        .split("|")
        .map((x) => parseInt(x.trim(), 10))
        .filter((n) => Number.isFinite(n) && n > 0);
    } else {
      for (let i = 0; i < raw.length; i++) {
        const ch = raw[i];
        if (ch !== "-" && ch !== "." && ch !== " ") {
          weeks.push(i + 1);
        }
      }
    }
    weeks = Array.from(new Set(weeks)).sort((a, b) => a - b);
    return {
      raw,
      weeks,
      label: formatWeekRanges(weeks),
    };
  }

  function formatPeriodTimeRange(periods) {
    if (!periods || periods.length === 0) return "Chưa rõ tiết";
    const pStart = periods[0];
    const pEnd = periods[periods.length - 1];
    const startInfo = BK_PERIODS[pStart];
    const endInfo = BK_PERIODS[pEnd];
    const pLabel = pStart === pEnd ? `Tiết ${pStart}` : `Tiết ${pStart}–${pEnd}`;
    if (startInfo && endInfo) {
      return `${pLabel} (${startInfo.start}–${endInfo.end})`;
    }
    return pLabel;
  }

  function isHeaderLine(line, cols) {
    const low = line.toLowerCase();
    if (low.startsWith("stt\t") || (low.includes("mã mh") && low.includes("tên mh"))) return true;
    if (low.startsWith("nhóm lớp") && low.includes("sĩ số")) return true;
    if (low.startsWith("thứ\ttiết") || (cols[0] && cols[0].toLowerCase() === "thứ" && cols[1] && cols[1].toLowerCase() === "tiết")) {
      return true;
    }
    return false;
  }

  function parseMyBKText(rawText) {
    const normalized = (rawText || "").normalize("NFC").replace(/\r\n?/g, "\n");
    const lines = normalized.split("\n");

    const courses = [];
    const courseByCode = new Map();
    const summaryMeta = new Map();
    let currentCourse = null;
    let currentClass = null;

    function ensureCourse(code, name, credits) {
      let c = courseByCode.get(code);
      if (!c) {
        const meta = summaryMeta.get(code) || {};
        c = {
          code,
          name: (name || meta.name || code).trim(),
          credits: credits !== undefined ? credits : (meta.credits || ""),
          bbTc: meta.bbTc || "",
          classes: [],
          classMap: new Map(),
        };
        courseByCode.set(code, c);
        courses.push(c);
      } else {
        if (name && (!c.name || c.name === c.code)) c.name = name.trim();
        if (credits && !c.credits) c.credits = credits;
      }
      return c;
    }

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i];
      const trimmed = rawLine.trim();
      if (!trimmed) continue;

      const cols = splitColumns(rawLine);
      if (isHeaderLine(trimmed, cols)) continue;

      // 1. Dòng tóm tắt môn đầu bảng: "1\t\tSK1003\tKỹ năng quản lý bản thân\t0.0\t"
      const nonEmpty = cols.filter((x) => x !== "");
      if (
        nonEmpty.length >= 3 &&
        /^\d+$/.test(nonEmpty[0]) &&
        /^[A-Z]{2,5}\d{3,4}[A-Z]?$/i.test(nonEmpty[1])
      ) {
        const code = nonEmpty[1].toUpperCase();
        const name = nonEmpty[2];
        const credits = nonEmpty[3] && /^\d+(\.\d+)?$/.test(nonEmpty[3]) ? nonEmpty[3] : "";
        const bbTc = nonEmpty[4] || "";
        summaryMeta.set(code, { name, credits, bbTc });
        if (courseByCode.has(code)) {
          ensureCourse(code, name, credits);
        }
        // Không reset currentClass ngay, chỉ cập nhật ngữ cảnh môn gần nhất nếu chưa có header "CODE - Name"
        currentCourse = ensureCourse(code, name, credits);
        currentClass = null;
        continue;
      }

      // 2. Dòng tiêu đề môn: "SK1003 - Kỹ năng quản lý bản thân"
      const courseHeaderMatch = trimmed.match(/^([A-Z]{2,5}\d{3,4}[A-Z]?)\s*[-–]\s*(.+)$/);
      if (courseHeaderMatch && !trimmed.includes("\t")) {
        const code = courseHeaderMatch[1].toUpperCase();
        const name = courseHeaderMatch[2].trim();
        currentCourse = ensureCourse(code, name);
        currentClass = null;
        continue;
      }

      // 3. Dòng lớp học: cột 1 khớp "19/30" hoặc "110/130"
      if (cols.length >= 2 && /^(\d+)\s*\/\s*(\d+)$/.test(cols[1])) {
        if (!currentCourse) {
          currentCourse = ensureCourse("MONHOC", "Môn học chưa rõ mã");
        }
        const capMatch = cols[1].match(/^(\d+)\s*\/\s*(\d+)$/);
        const classId = cols[0];
        const dk = Number(capMatch[1]);
        const cap = Number(capMatch[2]);
        const lang = cols[2] || "";
        const ltGroup = cols[3] || "";
        const lecturer = cleanQuotes(cols[4] || "");
        const btGroup = cols[5] || "";
        const btLecturer = cleanQuotes(cols[6] || "");
        const ltCap = cols[7] || "";

        let cls = currentCourse.classMap.get(classId);
        if (!cls) {
          cls = {
            classId,
            dk,
            cap,
            isFull: dk >= cap,
            lang,
            program: detectProgram(classId),
            ltGroup,
            lecturer,
            btGroup,
            btLecturer,
            ltCap,
            sessions: [],
          };
          currentCourse.classMap.set(classId, cls);
          currentCourse.classes.push(cls);
        } else {
          cls.dk = dk;
          cls.cap = cap;
          cls.isFull = dk >= cap;
        }
        currentClass = cls;
        continue;
      }

      // 4. Dòng buổi học: Thứ | Tiết | Phòng | CS | BT/TN | Tuần học
      if (currentClass && cols.length >= 2) {
        const dayCandidate = cols[0];
        const looksLikeDay =
          /^thứ\s*[2-8]$/i.test(dayCandidate) ||
          /^t[2-7]$/i.test(dayCandidate) ||
          /^(chủ nhật|cn|--|chưa biết)$/i.test(dayCandidate);

        if (looksLikeDay) {
          const day = parseDay(dayCandidate);
          const periods = parsePeriods(cols[1] || "");
          const room = cols[2] || "";
          const csRaw = cols[3] || "";
          const cs = /^\d+$/.test(csRaw) ? Number(csRaw) : csRaw || null;

          // Tìm chuỗi tuần học ở cột cuối hoặc các cột phía sau
          let weekRaw = "";
          for (let c = cols.length - 1; c >= 2; c--) {
            if (/^[-0-9|.]{5,}$/.test(cols[c])) {
              weekRaw = cols[c];
              break;
            }
          }
          const btTn = cols.length >= 5 && cols[4] !== weekRaw ? cols[4] : "";
          const weekInfo = parseWeekString(weekRaw);

          currentClass.sessions.push({
            day,
            dayLabel: DAY_LABELS[day] || `Thứ ${day}`,
            periods,
            room,
            cs,
            btTn,
            weekStr: weekInfo.raw,
            weeks: weekInfo.weeks,
            weekLabel: weekInfo.label,
            timeLabel: formatPeriodTimeRange(periods),
          });
          continue;
        }
      }
    }

    // Dọn thuộc tính nội bộ classMap & bỏ các môn rỗng không có lớp
    const cleanCourses = [];
    for (const c of courses) {
      if (c.classes.length === 0) continue;
      delete c.classMap;
      cleanCourses.push(c);
    }

    return cleanCourses;
  }

  function decodeHtmlEntities(str) {
    return str
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'");
  }

  function parseMyBKHtml(htmlString) {
    if (!htmlString) return [];
    let text = htmlString
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(tr|div|p|h[1-6]|li)>/gi, "\n")
      .replace(/<\/(td|th)>/gi, "\t")
      .replace(/<[^>]+>/g, "");
    text = decodeHtmlEntities(text);
    // Chuẩn hóa khoảng trắng quanh tab nhưng giữ nguyên cấu trúc dòng
    const cleanLines = text
      .split("\n")
      .map((line) =>
        line
          .split("\t")
          .map((cell) => cell.replace(/\s+/g, " ").trim())
          .join("\t")
      )
      .filter((line) => line.replace(/\t/g, "").trim() !== "");
    return parseMyBKText(cleanLines.join("\n"));
  }

  function parseMyBKInput(input) {
    const trimmed = (input || "").trim();
    if (!trimmed) return [];
    if (/<(table|tr|td|th)\b/i.test(trimmed)) {
      const fromHtml = parseMyBKHtml(trimmed);
      if (fromHtml.length > 0) return fromHtml;
    }
    return parseMyBKText(trimmed);
  }

  function mergeCourses(existingCourses, incomingCourses) {
    const result = existingCourses.map((c) => ({
      ...c,
      classes: c.classes.map((cls) => ({
        ...cls,
        sessions: cls.sessions.map((ss) => ({ ...ss })),
      })),
    }));
    const byCode = new Map(result.map((c) => [c.code, c]));

    for (const inc of incomingCourses) {
      if (!byCode.has(inc.code)) {
        const cloned = {
          ...inc,
          classes: inc.classes.map((cls) => ({
            ...cls,
            sessions: cls.sessions.map((ss) => ({ ...ss })),
          })),
        };
        byCode.set(inc.code, cloned);
        result.push(cloned);
      } else {
        const target = byCode.get(inc.code);
        if (inc.name && inc.name !== inc.code) target.name = inc.name;
        if (inc.credits) target.credits = inc.credits;
        const clsMap = new Map(target.classes.map((cls) => [cls.classId, cls]));
        for (const cls of inc.classes) {
          if (clsMap.has(cls.classId)) {
            const idx = target.classes.findIndex((x) => x.classId === cls.classId);
            target.classes[idx] = {
              ...cls,
              sessions: cls.sessions.map((ss) => ({ ...ss })),
            };
          } else {
            target.classes.push({
              ...cls,
              sessions: cls.sessions.map((ss) => ({ ...ss })),
            });
          }
        }
      }
    }
    return result;
  }

  // ===== Thuật toán Non-AI kiểm tra trùng tiết + tuần =====

  function intersectSorted(arrA, arrB) {
    if (!arrA || !arrB || arrA.length === 0 || arrB.length === 0) return [];
    const setB = new Set(arrB);
    return arrA.filter((x) => setB.has(x));
  }

  function sessionsConflict(s1, s2) {
    if (!s1 || !s2) return { conflict: false, sharedPeriods: [], sharedWeeks: [] };
    if (!s1.day || !s2.day || s1.day !== s2.day) {
      return { conflict: false, sharedPeriods: [], sharedWeeks: [] };
    }
    const sharedPeriods = intersectSorted(s1.periods, s2.periods);
    if (sharedPeriods.length === 0) {
      return { conflict: false, sharedPeriods: [], sharedWeeks: [] };
    }
    // Nếu một trong hai không có dữ liệu tuần thì vẫn coi là khả năng trùng để an toàn
    if (s1.weeks.length === 0 || s2.weeks.length === 0) {
      return { conflict: true, sharedPeriods, sharedWeeks: [] };
    }
    const sharedWeeks = intersectSorted(s1.weeks, s2.weeks);
    return {
      conflict: sharedWeeks.length > 0,
      sharedPeriods,
      sharedWeeks,
    };
  }

  function sessionsLunchWarning(s1, s2) {
    if (!s1 || !s2 || !s1.day || s1.day !== s2.day) {
      return { warning: false, sharedWeeks: [] };
    }
    const has6_7 =
      (s1.periods.includes(6) && s2.periods.includes(7)) ||
      (s1.periods.includes(7) && s2.periods.includes(6));
    if (!has6_7) return { warning: false, sharedWeeks: [] };
    const sharedWeeks =
      s1.weeks.length === 0 || s2.weeks.length === 0
        ? []
        : intersectSorted(s1.weeks, s2.weeks);
    const hasOverlap = s1.weeks.length === 0 || s2.weeks.length === 0 || sharedWeeks.length > 0;
    return { warning: hasOverlap, sharedWeeks };
  }

  /**
   * Kiểm tra một lớp ứng viên với tất cả các môn đang được chọn trong selectedMap: { [courseCode]: classObj }
   */
  function checkClassAgainstSelected(candidateCourseCode, candidateClass, selectedMap) {
    const conflicts = [];
    const lunchWarnings = [];
    if (!candidateClass) {
      return { hasConflict: false, conflicts, hasLunchWarning: false, lunchWarnings };
    }

    // Kiểm tra chính lớp ứng viên có tự học liền 6-7 trong 1 buổi không
    for (const ss of candidateClass.sessions) {
      if (ss.periods.includes(6) && ss.periods.includes(7)) {
        lunchWarnings.push({
          otherCourseCode: candidateCourseCode,
          otherClassId: candidateClass.classId,
          day: ss.day,
          dayShort: DAY_SHORT[ss.day],
          sharedWeeks: ss.weeks,
        });
      }
    }

    for (const [otherCode, otherCls] of Object.entries(selectedMap || {})) {
      if (!otherCls || otherCode === candidateCourseCode) continue;
      for (const s1 of candidateClass.sessions) {
        for (const s2 of otherCls.sessions) {
          const res = sessionsConflict(s1, s2);
          if (res.conflict) {
            conflicts.push({
              otherCourseCode: otherCode,
              otherClassId: otherCls.classId,
              day: s1.day,
              dayShort: DAY_SHORT[s1.day],
              sharedPeriods: res.sharedPeriods,
              sharedWeeks: res.sharedWeeks,
            });
          } else {
            const lw = sessionsLunchWarning(s1, s2);
            if (lw.warning) {
              lunchWarnings.push({
                otherCourseCode: otherCode,
                otherClassId: otherCls.classId,
                day: s1.day,
                dayShort: DAY_SHORT[s1.day],
                sharedWeeks: lw.sharedWeeks,
              });
            }
          }
        }
      }
    }

    return {
      hasConflict: conflicts.length > 0,
      conflicts,
      hasLunchWarning: lunchWarnings.length > 0,
      lunchWarnings,
    };
  }

  function computeScheduleMetrics(selectedMap, totalCoursesCount) {
    const entries = Object.entries(selectedMap || {}).filter(([, cls]) => Boolean(cls));
    const daysSet = new Set();
    const weekSet = new Set();
    const conflictPairs = [];
    const lunchPairs = [];
    let fullClassesCount = 0;

    // Thu thập từng buổi kèm metadata môn
    const allSessions = [];
    for (const [courseCode, cls] of entries) {
      if (cls.isFull) fullClassesCount++;
      for (const ss of cls.sessions) {
        if (ss.day > 0) daysSet.add(ss.day);
        for (const w of ss.weeks) weekSet.add(w);
        allSessions.push({ courseCode, classId: cls.classId, isFull: cls.isFull, session: ss });
        if (ss.periods.includes(6) && ss.periods.includes(7)) {
          lunchPairs.push({
            a: `${courseCode} (${cls.classId})`,
            b: `${courseCode} (${cls.classId})`,
            day: ss.day,
            sharedWeeks: ss.weeks,
          });
        }
      }
    }

    // Kiểm tra trùng giữa mọi cặp buổi thuộc 2 môn khác nhau
    for (let i = 0; i < allSessions.length; i++) {
      for (let j = i + 1; j < allSessions.length; j++) {
        const A = allSessions[i];
        const B = allSessions[j];
        if (A.courseCode === B.courseCode) continue;
        const cf = sessionsConflict(A.session, B.session);
        if (cf.conflict) {
          conflictPairs.push({
            a: `${A.courseCode} (${A.classId})`,
            b: `${B.courseCode} (${B.classId})`,
            day: A.session.day,
            sharedPeriods: cf.sharedPeriods,
            sharedWeeks: cf.sharedWeeks,
          });
        } else {
          const lw = sessionsLunchWarning(A.session, B.session);
          if (lw.warning) {
            lunchPairs.push({
              a: `${A.courseCode} (${A.classId})`,
              b: `${B.courseCode} (${B.classId})`,
              day: A.session.day,
              sharedWeeks: lw.sharedWeeks,
            });
          }
        }
      }
    }

    const maxWeek = weekSet.size > 0 ? Math.max(...weekSet) : 0;
    const allWeeks = [];
    for (let w = 1; w <= maxWeek; w++) {
      allWeeks.push(w);
    }

    // Tổng hợp theo từng tuần -> từng thứ
    const weekMap = {};
    for (const w of allWeeks) {
      const byDay = {};
      for (const item of allSessions) {
        if (item.session.weeks.includes(w)) {
          const d = item.session.day;
          if (!byDay[d]) byDay[d] = [];
          byDay[d].push(item);
        }
      }
      for (const d of Object.keys(byDay)) {
        byDay[d].sort((x, y) => (x.session.periods[0] || 0) - (y.session.periods[0] || 0));
      }
      weekMap[w] = byDay;
    }

    const dayList = Array.from(daysSet).sort((a, b) => a - b);

    return {
      selectedCount: entries.length,
      totalCourses: totalCoursesCount || entries.length,
      dayList,
      daysCount: dayList.length,
      totalConflicts: conflictPairs.length,
      conflictPairs,
      totalLunchWarnings: lunchPairs.length,
      lunchPairs,
      fullClassesCount,
      allWeeks,
      activeWeeksCount: weekSet.size,
      weekMap,
    };
  }

  const api = {
    BK_PERIODS,
    DAY_LABELS,
    DAY_SHORT,
    COURSE_PALETTE,
    parseDay,
    parsePeriods,
    parseWeekString,
    formatWeekRanges,
    formatPeriodTimeRange,
    parseMyBKText,
    parseMyBKHtml,
    parseMyBKInput,
    mergeCourses,
    sessionsConflict,
    sessionsLunchWarning,
    checkClassAgainstSelected,
    computeScheduleMetrics,
  };

  root.BKTKBParser = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
