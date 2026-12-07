/* -*- coding: utf-8 -*- */
/**
 * BK TKB - Giao diện tương tác chính (chạy thuần file://, không cần server).
 */
(function () {
  "use strict";

  const P = window.BKTKBParser;
  const STORAGE_KEY = "bk_tkb_app_state_v1";

  const state = {
    courses: [],
    drafts: [{ id: "draft-1", name: "TKB 1", selected: {} }],
    activeDraftId: "draft-1",
    expandedCourses: {},
    filters: {
      search: "",
      program: "ALL",
      campus: "ALL",
      hideFull: false,
      hideConflict: false,
    },
    activeTab: "grid",       // "grid" | "weeks" | "summary"
    activeWeek: null,        // null = Cả kỳ, hoặc số tuần (1..N)
    hideEmptyWeeks: false,
    hoveredPreview: null,    // { courseCode, cls }
  };

  // ===== Storage Helpers =====
  function saveState() {
    try {
      const payload = {
        courses: state.courses,
        drafts: state.drafts,
        activeDraftId: state.activeDraftId,
        expandedCourses: state.expandedCourses,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {
      // Bỏ qua nếu môi trường không cho phép localStorage
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.courses) && parsed.courses.length > 0) {
        state.courses = parsed.courses;
        if (Array.isArray(parsed.drafts) && parsed.drafts.length > 0) {
          state.drafts = parsed.drafts;
        }
        state.activeDraftId = parsed.activeDraftId || state.drafts[0].id;
        state.expandedCourses = parsed.expandedCourses || {};
        return true;
      }
    } catch (_) {
      // Ignore corrupt storage
    }
    return false;
  }

  function getActiveDraft() {
    let d = state.drafts.find((x) => x.id === state.activeDraftId);
    if (!d) {
      d = state.drafts[0];
      state.activeDraftId = d.id;
    }
    return d;
  }

  // Xây map { [courseCode]: classObj } từ draft hiện tại (tham chiếu trực tiếp tới course.classes)
  function getSelectedMap() {
    const draft = getActiveDraft();
    const map = {};
    for (const c of state.courses) {
      const chosenId = draft.selected[c.code];
      if (!chosenId) continue;
      const found = c.classes.find((x) => x.classId === chosenId);
      if (found) map[c.code] = found;
    }
    return map;
  }

  function getCourseColor(courseCode) {
    const idx = state.courses.findIndex((c) => c.code === courseCode);
    const palette = P.COURSE_PALETTE;
    return palette[(idx >= 0 ? idx : 0) % palette.length];
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
  }

  async function copyTextSafe(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {
      // fallback
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  // ===== Render Drafts Bar =====
  function renderDraftsBar() {
    const bar = document.getElementById("draftsBar");
    bar.innerHTML = "";
    for (const d of state.drafts) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `draft-tab ${d.id === state.activeDraftId ? "active" : ""}`;
      const count = Object.keys(d.selected || {}).length;
      const labelSpan = document.createElement("span");
      labelSpan.textContent = `${d.name}${count ? ` (${count})` : ""}`;
      btn.appendChild(labelSpan);

      btn.addEventListener("click", () => {
        state.activeDraftId = d.id;
        state.hoveredPreview = null;
        saveState();
        renderAll();
      });

      btn.addEventListener("dblclick", () => {
        const nextName = window.prompt("Đổi tên phương án TKB:", d.name);
        if (nextName && nextName.trim()) {
          d.name = nextName.trim().slice(0, 24);
          saveState();
          renderDraftsBar();
        }
      });

      if (state.drafts.length > 1) {
        const del = document.createElement("span");
        del.className = "draft-del";
        del.textContent = "✕";
        del.title = "Xóa phương án này";
        del.addEventListener("click", (ev) => {
          ev.stopPropagation();
          state.drafts = state.drafts.filter((x) => x.id !== d.id);
          if (state.activeDraftId === d.id) {
            state.activeDraftId = state.drafts[0].id;
          }
          saveState();
          renderAll();
        });
        btn.appendChild(del);
      }
      bar.appendChild(btn);
    }

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "draft-add-btn";
    addBtn.textContent = "+ TKB mới";
    addBtn.title = "Tạo thêm phương án TKB để tự so sánh";
    addBtn.addEventListener("click", () => {
      const num = state.drafts.length + 1;
      const newId = `draft-${Date.now()}`;
      state.drafts.push({ id: newId, name: `TKB ${num}`, selected: {} });
      state.activeDraftId = newId;
      saveState();
      renderAll();
    });
    bar.appendChild(addBtn);
  }

  // ===== Filter & Left Course Accordion =====
  function classMatchesFilters(course, cls, selectedMap) {
    const f = state.filters;
    if (f.program !== "ALL" && cls.program !== f.program) return false;
    if (f.campus !== "ALL") {
      const csNum = Number(f.campus);
      const hasCs = cls.sessions.some((ss) => Number(ss.cs) === csNum);
      if (!hasCs) return false;
    }
    if (f.hideFull && cls.isFull) return false;

    if (f.hideConflict) {
      const chk = P.checkClassAgainstSelected(course.code, cls, selectedMap);
      if (chk.hasConflict) return false;
    }

    const q = f.search.trim().toLowerCase();
    if (q) {
      const haystack = [
        course.code,
        course.name,
        cls.classId,
        cls.lang,
        cls.lecturer,
        ...cls.sessions.map((ss) => `${ss.dayLabel} ${ss.room} ${ss.weekLabel}`),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  }

  function renderCourseList() {
    const container = document.getElementById("courseList");
    const selectedMap = getSelectedMap();
    const draft = getActiveDraft();

    if (state.courses.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>Chưa có dữ liệu môn học</h3>
          <p>Bấm <strong>+ Nhập bảng MyBK</strong> ở góc trên bên phải và dán bảng từ trang ĐKMH MyBK vào.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = "";
    const hasSearch = state.filters.search.trim() !== "";

    for (const course of state.courses) {
      const color = getCourseColor(course.code);
      const selectedCls = selectedMap[course.code] || null;
      const matching = course.classes.filter((cls) => classMatchesFilters(course, cls, selectedMap));
      const isExpanded = Boolean(state.expandedCourses[course.code]) || (hasSearch && matching.length > 0);

      const card = document.createElement("div");
      card.className = `course-card ${isExpanded ? "expanded" : ""} ${selectedCls ? "has-selected" : ""}`;
      card.dataset.courseCode = course.code;

      // Header môn
      const hdr = document.createElement("button");
      hdr.type = "button";
      hdr.className = "course-header";

      const chipHtml = selectedCls
        ? `<span class="selected-chip ${selectedCls.isFull ? "full" : ""}">
             ✓ ${escapeHtml(selectedCls.classId)}
             <span class="chip-x" data-unselect="${escapeHtml(course.code)}" title="Bỏ chọn lớp này">×</span>
           </span>`
        : `<span class="unselected-chip">Chưa chọn</span>`;

      hdr.innerHTML = `
        <div class="course-header-left">
          <span class="course-dot" style="background:${color.dot}"></span>
          <div class="course-title-wrap">
            <div class="course-code-row">
              <span class="course-code">${escapeHtml(course.code)}</span>
              ${course.credits ? `<span class="badge">${escapeHtml(course.credits)} TC</span>` : ""}
              <span class="course-count">${matching.length}/${course.classes.length} lớp</span>
            </div>
            <div class="course-name" title="${escapeHtml(course.name)}">${escapeHtml(course.name)}</div>
          </div>
        </div>
        <div class="course-header-right">
          ${chipHtml}
          <span class="chevron">▶</span>
        </div>
      `;

      hdr.addEventListener("click", (ev) => {
        const unselectEl = ev.target.closest("[data-unselect]");
        if (unselectEl) {
          ev.stopPropagation();
          delete draft.selected[course.code];
          state.hoveredPreview = null;
          saveState();
          renderAll();
          return;
        }
        state.expandedCourses[course.code] = !isExpanded;
        saveState();
        renderCourseList();
      });

      card.appendChild(hdr);

      // Danh sách các lớp trong môn
      const listEl = document.createElement("div");
      listEl.className = "class-list";

      if (matching.length === 0) {
        listEl.innerHTML = `<div class="empty-classes">Không có lớp nào khớp bộ lọc hiện tại.</div>`;
      } else {
        for (const cls of matching) {
          const isSelected = selectedCls && selectedCls.classId === cls.classId;
          const check = P.checkClassAgainstSelected(course.code, cls, selectedMap);

          const item = document.createElement("div");
          item.className = `class-item ${isSelected ? "selected" : ""} ${check.hasConflict ? "conflict" : ""}`;

          const csValues = Array.from(new Set(cls.sessions.map((ss) => ss.cs).filter(Boolean)));
          const csText = csValues.map((v) => `CS ${v}`).join(", ");
          const hasCs2 = csValues.some((v) => Number(v) === 2);

          const sessionsHtml = cls.sessions
            .map((ss) => {
              const pRange = ss.periods.length
                ? `Tiết ${ss.periods[0]}–${ss.periods[ss.periods.length - 1]}`
                : "Chưa rõ tiết";
              return `
                <div class="session-line">
                  <span class="session-main"><strong>${escapeHtml(ss.dayLabel)}</strong> · ${escapeHtml(pRange)} · ${escapeHtml(ss.room || "TBA")}</span>
                  <span class="session-weeks">${escapeHtml(ss.weekLabel)}</span>
                </div>
              `;
            })
            .join("");

          let warningsHtml = "";
          if (check.hasConflict || check.hasLunchWarning) {
            const cLines = check.conflicts
              .map((cf) => {
                const pTxt = cf.sharedPeriods.length ? `T${cf.sharedPeriods[0]}–${cf.sharedPeriods[cf.sharedPeriods.length - 1]}` : "";
                const wTxt = cf.sharedWeeks.length ? ` (${P.formatWeekRanges(cf.sharedWeeks)})` : "";
                return `<div class="warn-badge warn-conflict">⚠ Trùng ${escapeHtml(cf.otherCourseCode)} (${escapeHtml(cf.otherClassId)}) · ${escapeHtml(cf.dayShort)} ${escapeHtml(pTxt)}${escapeHtml(wTxt)}</div>`;
              })
              .join("");

            const lLines = check.lunchWarnings
              .slice(0, 1)
              .map((lw) => {
                const selfNote = lw.otherCourseCode === course.code ? "trong cùng buổi" : `với ${lw.otherCourseCode}`;
                return `<div class="warn-badge warn-lunch">☕ Học liền Tiết 6–7 (${escapeHtml(lw.dayShort)}) ${escapeHtml(selfNote)}</div>`;
              })
              .join("");

            warningsHtml = `<div class="class-warnings">${cLines}${lLines}</div>`;
          }

          item.innerHTML = `
            <div class="class-top">
              <div class="class-id-group">
                <span class="class-id">${escapeHtml(cls.classId)}</span>
                ${cls.lang ? `<span class="badge badge-lang">${escapeHtml(cls.lang)}</span>` : ""}
                ${csText ? `<span class="badge ${hasCs2 ? "badge-cs2" : ""}">${escapeHtml(csText)}</span>` : ""}
              </div>
              <span class="badge badge-cap ${cls.isFull ? "full" : ""}">${cls.dk}/${cls.cap}${cls.isFull ? " FULL" : ""}</span>
            </div>
            <div class="class-sessions">${sessionsHtml}</div>
            ${warningsHtml}
          `;

          item.addEventListener("mouseenter", () => {
            if (!isSelected) {
              state.hoveredPreview = { courseCode: course.code, cls };
              renderTkbGrid();
            }
          });
          item.addEventListener("mouseleave", () => {
            if (state.hoveredPreview) {
              state.hoveredPreview = null;
              renderTkbGrid();
            }
          });
          item.addEventListener("click", () => {
            if (isSelected) {
              delete draft.selected[course.code];
            } else {
              draft.selected[course.code] = cls.classId;
            }
            state.hoveredPreview = null;
            saveState();
            renderAll();
          });

          listEl.appendChild(item);
        }
      }

      card.appendChild(listEl);
      container.appendChild(card);
    }
  }

  // ===== Render Stats Bar =====
  function renderStatsBar() {
    const selectedMap = getSelectedMap();
    const metrics = P.computeScheduleMetrics(selectedMap, state.courses.length);
    const bar = document.getElementById("statsBar");

    const dayLabels = metrics.dayList.map((d) => P.DAY_SHORT[d]).join(", ");
    const daysText = metrics.daysCount > 0 ? `${dayLabels} (${metrics.daysCount} ngày)` : "Chưa có";

    bar.innerHTML = `
      <span class="stat-pill">Đã chọn: <strong>${metrics.selectedCount}/${metrics.totalCourses} môn</strong></span>
      <span class="stat-pill">Ngày đi học: <strong>${escapeHtml(daysText)}</strong></span>
      <span class="stat-pill ${metrics.totalConflicts > 0 ? "danger" : "good"}">
        Trùng lịch: <strong>${metrics.totalConflicts}</strong>
      </span>
      <span class="stat-pill ${metrics.totalLunchWarnings > 0 ? "warn" : "good"}">
        Liền trưa 6–7: <strong>${metrics.totalLunchWarnings}</strong>
      </span>
      ${
        metrics.fullClassesCount > 0
          ? `<span class="stat-pill warn">Lớp đang full: <strong>${metrics.fullClassesCount}</strong></span>`
          : ""
      }
    `;
  }

  // ===== Week Strip =====
  function renderWeekStrip() {
    const selectedMap = getSelectedMap();
    const metrics = P.computeScheduleMetrics(selectedMap, state.courses.length);
    const strip = document.getElementById("weekStrip");
    const infoEl = document.getElementById("weekActiveInfo");

    const allWeeks = metrics.allWeeks.length > 0 ? metrics.allWeeks : Array.from({ length: 21 }, (_, i) => i + 1);
    if (state.activeWeek !== null && !allWeeks.includes(state.activeWeek)) {
      state.activeWeek = null;
    }

    strip.innerHTML = "";
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = `week-pill ${state.activeWeek === null ? "active" : ""}`;
    allBtn.textContent = "Cả kỳ";
    allBtn.addEventListener("click", () => {
      state.activeWeek = null;
      renderWeekStrip();
      renderTkbGrid();
    });
    strip.appendChild(allBtn);

    for (const w of allWeeks) {
      const byDay = metrics.weekMap[w] || {};
      const sessCount = Object.values(byDay).reduce((acc, arr) => acc + arr.length, 0);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `week-pill ${sessCount === 0 ? "off" : ""} ${state.activeWeek === w ? "active" : ""}`;
      btn.textContent = `T${w}`;
      btn.title = sessCount > 0 ? `Tuần ${w}: ${sessCount} buổi học` : `Tuần ${w}: Nghỉ / không có tiết`;
      btn.addEventListener("click", () => {
        state.activeWeek = w;
        renderWeekStrip();
        renderTkbGrid();
      });
      strip.appendChild(btn);
    }

    if (state.activeWeek === null) {
      infoEl.textContent =
        metrics.selectedCount > 0
          ? `Đang xem tổng thể cả kỳ (${metrics.activeWeeksCount} tuần có học)`
          : "Chọn lớp ở cột bên trái để thấy ngay trên TKB";
    } else {
      const byDay = metrics.weekMap[state.activeWeek] || {};
      const items = Object.values(byDay).flat();
      const totalPeriods = items.reduce((s, it) => s + it.session.periods.length, 0);
      infoEl.textContent = items.length
        ? `Tuần ${state.activeWeek}: ${items.length} buổi · ${totalPeriods} tiết`
        : `Tuần ${state.activeWeek}: Không có lịch học`;
    }
  }

  // ===== Render Weekly Timetable Grid (CSS Grid) =====
  function assignOverlapLanes(items) {
    // Sắp xếp theo tiết đầu, gán làn ngang nếu cùng thứ giao khoảng tiết
    const sorted = [...items].sort((a, b) => a.pStart - b.pStart || a.pEnd - b.pEnd);
    const groups = [];
    let currentGroup = [];
    let groupMaxEnd = -1;

    for (const item of sorted) {
      if (currentGroup.length === 0 || item.pStart <= groupMaxEnd) {
        currentGroup.push(item);
        groupMaxEnd = Math.max(groupMaxEnd, item.pEnd);
      } else {
        groups.push(currentGroup);
        currentGroup = [item];
        groupMaxEnd = item.pEnd;
      }
    }
    if (currentGroup.length > 0) groups.push(currentGroup);

    for (const grp of groups) {
      const laneEnds = [];
      for (const item of grp) {
        let placed = -1;
        for (let l = 0; l < laneEnds.length; l++) {
          if (item.pStart > laneEnds[l]) {
            placed = l;
            laneEnds[l] = item.pEnd;
            break;
          }
        }
        if (placed === -1) {
          placed = laneEnds.length;
          laneEnds.push(item.pEnd);
        }
        item.lane = placed;
      }
      const totalLanes = laneEnds.length;
      for (const item of grp) {
        item.laneCount = totalLanes;
      }
    }
  }

  function renderTkbGrid() {
    const gridEl = document.getElementById("tkbGrid");
    const selectedMap = getSelectedMap();
    const draft = getActiveDraft();
    const metrics = P.computeScheduleMetrics(selectedMap, state.courses.length);

    // Thu thập các khối cần hiển thị (lọc theo activeWeek nếu đang chọn 1 tuần cụ thể)
    const blocks = [];
    const activeDays = new Set([2, 3, 4, 5, 6]);
    let minPeriod = 2;
    let maxPeriod = 12;

    function pushClassBlocks(courseCode, cls, isPreview) {
      const course = state.courses.find((c) => c.code === courseCode);
      const color = getCourseColor(courseCode);
      for (const ss of cls.sessions) {
        if (!ss.day || ss.periods.length === 0) continue;
        if (state.activeWeek !== null && ss.weeks.length > 0 && !ss.weeks.includes(state.activeWeek)) {
          continue;
        }
        if (ss.day === 7 || ss.day === 8) activeDays.add(ss.day);
        const pStart = ss.periods[0];
        const pEnd = ss.periods[ss.periods.length - 1];
        if (pStart < minPeriod) minPeriod = pStart;
        if (pEnd > maxPeriod) maxPeriod = pEnd;
        blocks.push({
          courseCode,
          courseName: course ? course.name : courseCode,
          cls,
          session: ss,
          day: ss.day,
          pStart,
          pEnd,
          color,
          isPreview,
        });
      }
    }

    for (const [code, cls] of Object.entries(selectedMap)) {
      pushClassBlocks(code, cls, false);
    }

    if (state.hoveredPreview) {
      const { courseCode, cls } = state.hoveredPreview;
      pushClassBlocks(courseCode, cls, true);
    }

    const daysList = Array.from(activeDays).sort((a, b) => a - b);

    // Xây danh sách các hàng tiết + chèn dòng nghỉ trưa giữa Tiết 6 và Tiết 7
    const rowMap = {}; // period -> grid row (1-based; row 1 là header)
    const periodRows = [];
    let currentRow = 2;
    for (let p = minPeriod; p <= maxPeriod; p++) {
      rowMap[p] = currentRow;
      periodRows.push({ type: "period", period: p, row: currentRow });
      currentRow++;
      if (p === 6 && maxPeriod >= 7) {
        periodRows.push({ type: "lunch", row: currentRow });
        currentRow++;
      }
    }

    gridEl.style.gridTemplateColumns = `112px repeat(${daysList.length}, minmax(130px, 1fr))`;
    const rowTemplates = ["38px"];
    for (const r of periodRows) {
      rowTemplates.push(r.type === "lunch" ? "26px" : "46px");
    }
    gridEl.style.gridTemplateRows = rowTemplates.join(" ");
    gridEl.innerHTML = "";

    // Header cột Tiết & Các thứ
    const h0 = document.createElement("div");
    h0.className = "grid-hdr";
    h0.style.gridRow = "1";
    h0.style.gridColumn = "1";
    h0.textContent = "Tiết / Giờ";
    gridEl.appendChild(h0);

    const colByDay = {};
    daysList.forEach((d, idx) => {
      const col = idx + 2;
      colByDay[d] = col;
      const hd = document.createElement("div");
      const hasClassToday = metrics.dayList.includes(d);
      hd.className = `grid-hdr ${hasClassToday ? "active-day" : ""}`;
      hd.style.gridRow = "1";
      hd.style.gridColumn = String(col);
      hd.textContent = P.DAY_LABELS[d];
      gridEl.appendChild(hd);
    });

    // Nền các hàng tiết và dòng nghỉ trưa
    for (const r of periodRows) {
      if (r.type === "lunch") {
        const lunchEl = document.createElement("div");
        lunchEl.className = "grid-lunch-row";
        lunchEl.style.gridRow = String(r.row);
        lunchEl.textContent = "☕ Nghỉ trưa / Chuyển buổi — Tránh học liên tục Tiết 6 (11:50) sang Tiết 7 (12:00)";
        gridEl.appendChild(lunchEl);
      } else {
        const pInfo = P.BK_PERIODS[r.period];
        const pCell = document.createElement("div");
        pCell.className = "grid-period-cell";
        pCell.style.gridRow = String(r.row);
        pCell.style.gridColumn = "1";
        pCell.innerHTML = `
          <span class="grid-period-num">Tiết ${r.period}</span>
          <span class="grid-period-time">${pInfo ? `${pInfo.start}–${pInfo.end}` : ""}</span>
        `;
        gridEl.appendChild(pCell);

        daysList.forEach((d, idx) => {
          const bg = document.createElement("div");
          bg.className = `grid-slot-bg ${r.period % 2 === 1 ? "alt" : ""}`;
          bg.style.gridRow = String(r.row);
          bg.style.gridColumn = String(idx + 2);
          gridEl.appendChild(bg);
        });
      }
    }

    // Gom theo thứ để tính làn chia đôi khi trùng/chồng tiết
    const byDayBlocks = {};
    for (const b of blocks) {
      if (!byDayBlocks[b.day]) byDayBlocks[b.day] = [];
      byDayBlocks[b.day].push(b);
    }

    for (const d of Object.keys(byDayBlocks)) {
      const list = byDayBlocks[d];
      assignOverlapLanes(list);

      for (const b of list) {
        // Kiểm tra thực tế có xung đột tuần với khối khác cùng ngày không
        let hasWeekConflict = false;
        let hasDiffWeekOverlap = false;
        for (const other of list) {
          if (other === b) continue;
          if (b.courseCode === other.courseCode && (b.isPreview || other.isPreview)) continue;
          const cf = P.sessionsConflict(b.session, other.session);
          if (cf.conflict) {
            hasWeekConflict = true;
            break;
          } else if (Math.max(b.pStart, other.pStart) <= Math.min(b.pEnd, other.pEnd)) {
            hasDiffWeekOverlap = true;
          }
        }

        const rStart = rowMap[b.pStart];
        const rEnd = rowMap[b.pEnd] + 1;
        const col = colByDay[b.day];

        const blockEl = document.createElement("div");
        blockEl.className = `grid-block ${b.isPreview ? "is-preview" : ""} ${hasWeekConflict ? "is-conflict" : ""} ${hasDiffWeekOverlap && !hasWeekConflict ? "is-diff-week" : ""}`;
        blockEl.style.gridColumn = String(col);
        blockEl.style.gridRow = `${rStart} / ${rEnd}`;

        if (b.laneCount > 1) {
          const pct = 100 / b.laneCount;
          blockEl.style.width = `calc(${pct}% - 4px)`;
          blockEl.style.marginLeft = `calc(${b.lane * pct}% + 2px)`;
        } else {
          blockEl.style.width = "calc(100% - 6px)";
          blockEl.style.marginLeft = "3px";
        }
        blockEl.style.justifySelf = "start";

        if (!b.isPreview) {
          blockEl.style.background = b.color.bg;
          blockEl.style.borderColor = hasWeekConflict ? "#dc2626" : "rgba(15, 23, 42, 0.14)";
          blockEl.style.borderLeftColor = hasWeekConflict ? "#dc2626" : b.color.border;
          blockEl.style.color = b.color.text;
        }

        const ss = b.session;
        const pTime = P.formatPeriodTimeRange(ss.periods);
        const csLabel = ss.cs ? `CS${ss.cs}` : "";
        const extraBadge = hasWeekConflict
          ? `<span class="block-badge">⚠ TRÙNG LỊCH</span>`
          : b.cls.isFull
          ? `<span class="block-badge">⚠ FULL ${b.cls.dk}/${b.cls.cap}</span>`
          : hasDiffWeekOverlap
          ? `<span class="block-badge" style="background:#e0f2fe;color:#0369a1;">Khác tuần</span>`
          : "";

        blockEl.innerHTML = `
          <div class="block-top">
            <span class="block-code">${escapeHtml(b.courseCode)} – ${escapeHtml(b.cls.classId)}</span>
            ${
              !b.isPreview
                ? `<button type="button" class="block-remove" title="Bỏ chọn môn này">×</button>`
                : ""
            }
          </div>
          <div class="block-name" title="${escapeHtml(b.courseName)}">${escapeHtml(b.courseName)}</div>
          <div class="block-meta">${escapeHtml(ss.room || "TBA")}${csLabel ? ` · ${csLabel}` : ""} · ${escapeHtml(pTime)}</div>
          <div class="block-weeks">${escapeHtml(ss.weekLabel)}</div>
          ${extraBadge}
        `;

        if (!b.isPreview) {
          blockEl.addEventListener("click", (ev) => {
            if (ev.target.closest(".block-remove")) {
              ev.stopPropagation();
              delete draft.selected[b.courseCode];
              saveState();
              renderAll();
              return;
            }
            // Bấm vào thẻ trên TKB sẽ mở rộng & cuộn tới môn đó ở cột trái
            state.expandedCourses[b.courseCode] = true;
            saveState();
            renderCourseList();
            const targetCard = document.querySelector(`.course-card[data-course-code="${CSS.escape(b.courseCode)}"]`);
            if (targetCard) targetCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
          });
        }

        gridEl.appendChild(blockEl);
      }
    }
  }

  // ===== Render Tab 2: Chi tiết từng Tuần =====
  function renderWeeksBoard() {
    const board = document.getElementById("weeksBoard");
    const selectedMap = getSelectedMap();
    const metrics = P.computeScheduleMetrics(selectedMap, state.courses.length);

    if (metrics.selectedCount === 0) {
      board.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h3>Chưa có lớp nào được chọn</h3>
          <p>Hãy bấm vào các môn ở cột bên trái để mở danh sách lớp và chọn lớp muốn học.</p>
        </div>
      `;
      return;
    }

    board.innerHTML = "";
    for (const w of metrics.allWeeks) {
      const byDay = metrics.weekMap[w] || {};
      const dayKeys = Object.keys(byDay)
        .map(Number)
        .sort((a, b) => a - b);
      const allItems = dayKeys.flatMap((d) => byDay[d]);
      const isEmpty = allItems.length === 0;
      if (state.hideEmptyWeeks && isEmpty) continue;

      const totalPeriods = allItems.reduce((sum, it) => sum + it.session.periods.length, 0);
      const card = document.createElement("div");
      card.className = `week-card ${isEmpty ? "empty-week" : ""}`;

      const hdr = document.createElement("div");
      hdr.className = "week-card-hdr";
      hdr.title = "Bấm để xem riêng tuần này trên Lưới TKB";
      hdr.innerHTML = `
        <span class="week-card-title">Tuần ${w}</span>
        <span class="week-card-stats">${
          isEmpty ? "Nghỉ / Trống lịch" : `${allItems.length} buổi · ${totalPeriods} tiết → Xem lưới`
        }</span>
      `;
      hdr.addEventListener("click", () => {
        state.activeWeek = w;
        switchTab("grid");
      });
      card.appendChild(hdr);

      const body = document.createElement("div");
      body.className = "week-card-body";

      if (isEmpty) {
        body.innerHTML = `<div class="muted">Không có môn nào học trong tuần này.</div>`;
      } else {
        for (const d of dayKeys) {
          const dayGrp = document.createElement("div");
          dayGrp.className = "week-day-group";
          dayGrp.innerHTML = `<div class="week-day-title">${escapeHtml(P.DAY_LABELS[d] || `Thứ ${d}`)}</div>`;

          for (const item of byDay[d]) {
            const color = getCourseColor(item.courseCode);
            const course = state.courses.find((c) => c.code === item.courseCode);
            const ss = item.session;
            const row = document.createElement("div");
            row.className = "week-session-row";
            row.style.borderLeftColor = color.border;
            row.innerHTML = `
              <div class="week-session-left">
                <strong>${escapeHtml(item.courseCode)} – ${escapeHtml(item.classId)}</strong>
                <span>${escapeHtml(course ? course.name : item.courseCode)}</span>
              </div>
              <div class="week-session-right">
                <div><strong>${escapeHtml(ss.timeLabel)}</strong></div>
                <div>${escapeHtml(ss.room || "TBA")}${ss.cs ? ` (CS${ss.cs})` : ""}</div>
              </div>
            `;
            dayGrp.appendChild(row);
          }
          body.appendChild(dayGrp);
        }
      }

      card.appendChild(body);
      board.appendChild(card);
    }
  }

  // ===== Render Tab 3: Bảng mã ĐK & Xuất =====
  function renderSummaryTable() {
    const wrap = document.getElementById("summaryTableWrap");
    const selectedMap = getSelectedMap();
    const entries = state.courses
      .filter((c) => Boolean(selectedMap[c.code]))
      .map((c) => ({ course: c, cls: selectedMap[c.code] }));

    if (entries.length === 0) {
      wrap.innerHTML = `
        <div class="empty-state">
          <h3>Chưa có lớp nào được chọn</h3>
          <p>Chọn lớp ở cột bên trái để tổng hợp danh sách mã môn – mã lớp đăng ký.</p>
        </div>
      `;
      return;
    }

    const rowsHtml = entries
      .map(({ course, cls }, idx) => {
        const sched = cls.sessions
          .map((ss) => `${ss.dayLabel}: ${ss.timeLabel}`)
          .join("<br>");
        const rooms = cls.sessions
          .map((ss) => `${ss.room || "TBA"}${ss.cs ? ` (CS${ss.cs})` : ""}`)
          .join("<br>");
        const weeks = cls.sessions.map((ss) => ss.weekLabel).join("<br>");
        const statusBadge = cls.isFull
          ? `<span class="badge badge-cap full">FULL (${cls.dk}/${cls.cap})</span>`
          : `<span class="badge badge-cap">Còn ${cls.cap - cls.dk} chỗ</span>`;
        return `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${escapeHtml(course.code)}</strong></td>
            <td>${escapeHtml(course.name)} ${cls.lang ? `(${escapeHtml(cls.lang)})` : ""}</td>
            <td><strong>${escapeHtml(cls.classId)}</strong></td>
            <td>${cls.dk}/${cls.cap}</td>
            <td>${statusBadge}</td>
            <td>${sched}</td>
            <td>${rooms}</td>
            <td>${weeks}</td>
          </tr>
        `;
      })
      .join("");

    wrap.innerHTML = `
      <table class="summary-table">
        <thead>
          <tr>
            <th>STT</th>
            <th>Mã MH</th>
            <th>Tên môn học</th>
            <th>Mã lớp</th>
            <th>DK/Sĩ số</th>
            <th>Trạng thái</th>
            <th>Lịch học</th>
            <th>Phòng (CS)</th>
            <th>Tuần học</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-pane").forEach((p) => {
      p.classList.toggle("active", p.id === `pane-${tabName}`);
    });
    if (tabName === "grid") {
      renderWeekStrip();
      renderTkbGrid();
    } else if (tabName === "weeks") {
      renderWeeksBoard();
    } else if (tabName === "summary") {
      renderSummaryTable();
    }
  }

  function renderAll() {
    renderDraftsBar();
    renderCourseList();
    renderStatsBar();
    if (state.activeTab === "grid") {
      renderWeekStrip();
      renderTkbGrid();
    } else if (state.activeTab === "weeks") {
      renderWeeksBoard();
    } else {
      renderSummaryTable();
    }
  }

  // ===== Import Modal & Clipboard =====
  const importModal = document.getElementById("importModal");
  const importTextarea = document.getElementById("importTextarea");
  const importPreviewBar = document.getElementById("importPreviewBar");

  function updateImportPreview() {
    const raw = importTextarea.value;
    if (!raw.trim()) {
      importPreviewBar.className = "import-preview-bar";
      importPreviewBar.textContent = "Chờ dán dữ liệu để nhận diện tự động...";
      return [];
    }
    const parsed = P.parseMyBKInput(raw);
    if (parsed.length === 0) {
      importPreviewBar.className = "import-preview-bar err";
      importPreviewBar.textContent =
        "Chưa nhận diện được môn/lớp nào. Hãy kiểm tra lại bạn đã quét cả dòng tên môn (VD: SK1003 - ...) và bảng lớp chưa.";
      return [];
    }
    const totalClasses = parsed.reduce((s, c) => s + c.classes.length, 0);
    const listSummary = parsed.map((c) => `${c.code} (${c.classes.length} lớp)`).join(", ");
    importPreviewBar.className = "import-preview-bar ok";
    importPreviewBar.textContent = `Nhận diện được ${parsed.length} môn · ${totalClasses} lớp: ${listSummary}`;
    return parsed;
  }

  function openImportModal(prefill) {
    importModal.classList.remove("hidden");
    importModal.setAttribute("aria-hidden", "false");
    if (typeof prefill === "string") {
      importTextarea.value = prefill;
    }
    updateImportPreview();
    setTimeout(() => importTextarea.focus(), 40);
  }

  function closeImportModal() {
    importModal.classList.add("hidden");
    importModal.setAttribute("aria-hidden", "true");
  }

  function applyParsedCourses(parsed, mode) {
    if (!parsed || parsed.length === 0) {
      showToast("Không có dữ liệu hợp lệ để nạp.");
      return;
    }
    if (mode === "merge") {
      state.courses = P.mergeCourses(state.courses, parsed);
    } else {
      state.courses = parsed;
      // Giữ lại các chọn cũ nếu mã môn & mã lớp vẫn tồn tại
      for (const d of state.drafts) {
        const nextSel = {};
        for (const [code, cid] of Object.entries(d.selected || {})) {
          const foundC = state.courses.find((c) => c.code === code);
          if (foundC && foundC.classes.some((x) => x.classId === cid)) {
            nextSel[code] = cid;
          }
        }
        d.selected = nextSel;
      }
    }
    if (Object.keys(state.expandedCourses).length === 0 && state.courses[0]) {
      state.expandedCourses[state.courses[0].code] = true;
    }
    state.activeWeek = null;
    saveState();
    renderAll();
    closeImportModal();
    const totalCls = state.courses.reduce((s, c) => s + c.classes.length, 0);
    showToast(`Đã nạp ${state.courses.length} môn (${totalCls} lớp)!`);
  }

  // ===== Bind Events =====
  function bindEvents() {
    document.getElementById("btnOpenImport").addEventListener("click", () => openImportModal());
    document.getElementById("btnCloseImport").addEventListener("click", closeImportModal);
    document.getElementById("btnCancelImport").addEventListener("click", closeImportModal);
    importModal.addEventListener("click", (ev) => {
      if (ev.target === importModal) closeImportModal();
    });

    importTextarea.addEventListener("input", updateImportPreview);
    importTextarea.addEventListener("paste", (ev) => {
      const plain = ev.clipboardData ? ev.clipboardData.getData("text/plain") : "";
      const html = ev.clipboardData ? ev.clipboardData.getData("text/html") : "";
      if (plain && P.parseMyBKText(plain).length > 0) {
        // Default paste vào textarea là đủ, chỉ cần cập nhật preview sau microtask
        setTimeout(updateImportPreview, 0);
      } else if (html && P.parseMyBKHtml(html).length > 0) {
        ev.preventDefault();
        importTextarea.value = html;
        updateImportPreview();
      } else {
        setTimeout(updateImportPreview, 0);
      }
    });

    document.getElementById("btnPasteClipboard").addEventListener("click", async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          importTextarea.value = text;
          updateImportPreview();
          return;
        }
      } catch (_) {
        // Bị chặn đọc clipboard trực tiếp trên file://
      }
      importTextarea.focus();
      showToast("Hãy bấm Ctrl+V trực tiếp vào ô nhập dữ liệu!");
    });

    document.getElementById("btnLoadSample").addEventListener("click", () => {
      if (window.BK_SAMPLE_RAW_TEXT) {
        importTextarea.value = window.BK_SAMPLE_RAW_TEXT;
        updateImportPreview();
      }
    });

    document.getElementById("btnClearTextarea").addEventListener("click", () => {
      importTextarea.value = "";
      updateImportPreview();
      importTextarea.focus();
    });

    document.getElementById("btnCopySnippet").addEventListener("click", async () => {
      const code = document.getElementById("mybkSnippetCode").textContent;
      const ok = await copyTextSafe(code);
      showToast(ok ? "Đã copy lệnh! Dán vào Console (F12) của trang MyBK." : "Hãy tự bôi đen & copy dòng lệnh.");
    });

    document.getElementById("btnApplyImport").addEventListener("click", () => {
      const parsed = updateImportPreview();
      const modeEl = document.querySelector('input[name="importMode"]:checked');
      applyParsedCourses(parsed, modeEl ? modeEl.value : "replace");
    });

    // Global Ctrl+V khi không focus trong input để dán thẳng bảng MyBK cực nhanh
    document.addEventListener("paste", (ev) => {
      const activeTag = (document.activeElement && document.activeElement.tagName || "").toLowerCase();
      if (activeTag === "input" || activeTag === "textarea") return;
      if (!importModal.classList.contains("hidden")) return;
      const plain = ev.clipboardData ? ev.clipboardData.getData("text/plain") : "";
      const html = ev.clipboardData ? ev.clipboardData.getData("text/html") : "";
      const parsedPlain = plain ? P.parseMyBKText(plain) : [];
      const parsedHtml = parsedPlain.length === 0 && html ? P.parseMyBKHtml(html) : [];
      if (parsedPlain.length > 0) {
        openImportModal(plain);
      } else if (parsedHtml.length > 0) {
        openImportModal(html);
      }
    });

    document.getElementById("btnClearSelection").addEventListener("click", () => {
      const draft = getActiveDraft();
      draft.selected = {};
      state.hoveredPreview = null;
      saveState();
      renderAll();
      showToast("Đã bỏ chọn toàn bộ lớp trong TKB hiện tại.");
    });

    // Filters
    document.getElementById("searchInput").addEventListener("input", (ev) => {
      state.filters.search = ev.target.value;
      renderCourseList();
    });

    document.getElementById("programFilterGroup").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-prog]");
      if (!btn) return;
      state.filters.program = btn.dataset.prog;
      document.querySelectorAll("#programFilterGroup .pill").forEach((p) => p.classList.toggle("active", p === btn));
      renderCourseList();
    });

    document.getElementById("campusFilterGroup").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-cs]");
      if (!btn) return;
      state.filters.campus = btn.dataset.cs;
      document.querySelectorAll("#campusFilterGroup .pill").forEach((p) => p.classList.toggle("active", p === btn));
      renderCourseList();
    });

    document.getElementById("chkHideFull").addEventListener("change", (ev) => {
      state.filters.hideFull = ev.target.checked;
      renderCourseList();
    });

    document.getElementById("chkHideConflict").addEventListener("change", (ev) => {
      state.filters.hideConflict = ev.target.checked;
      renderCourseList();
    });

    document.getElementById("btnExpandAll").addEventListener("click", () => {
      for (const c of state.courses) state.expandedCourses[c.code] = true;
      saveState();
      renderCourseList();
    });

    document.getElementById("btnCollapseAll").addEventListener("click", () => {
      state.expandedCourses = {};
      saveState();
      renderCourseList();
    });

    // Tabs
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Week navigation arrows
    document.getElementById("btnPrevWeek").addEventListener("click", () => {
      const metrics = P.computeScheduleMetrics(getSelectedMap(), state.courses.length);
      const weeks = metrics.allWeeks.length ? metrics.allWeeks : Array.from({ length: 21 }, (_, i) => i + 1);
      if (state.activeWeek === null) {
        state.activeWeek = weeks[weeks.length - 1];
      } else {
        const idx = weeks.indexOf(state.activeWeek);
        state.activeWeek = idx <= 0 ? null : weeks[idx - 1];
      }
      renderWeekStrip();
      renderTkbGrid();
    });

    document.getElementById("btnNextWeek").addEventListener("click", () => {
      const metrics = P.computeScheduleMetrics(getSelectedMap(), state.courses.length);
      const weeks = metrics.allWeeks.length ? metrics.allWeeks : Array.from({ length: 21 }, (_, i) => i + 1);
      if (state.activeWeek === null) {
        state.activeWeek = weeks[0];
      } else {
        const idx = weeks.indexOf(state.activeWeek);
        state.activeWeek = idx >= weeks.length - 1 ? null : weeks[idx + 1];
      }
      renderWeekStrip();
      renderTkbGrid();
    });

    document.getElementById("chkHideEmptyWeeks").addEventListener("change", (ev) => {
      state.hideEmptyWeeks = ev.target.checked;
      renderWeeksBoard();
    });

    // Summary Export / Copy / Print
    document.getElementById("btnCopyCodes").addEventListener("click", async () => {
      const selectedMap = getSelectedMap();
      const lines = state.courses
        .filter((c) => Boolean(selectedMap[c.code]))
        .map((c) => {
          const cls = selectedMap[c.code];
          return `${c.code} - ${cls.classId} (${c.name}) [${cls.dk}/${cls.cap}]`;
        });
      if (lines.length === 0) {
        showToast("Chưa chọn lớp nào để copy.");
        return;
      }
      const ok = await copyTextSafe(lines.join("\n"));
      showToast(ok ? `Đã copy ${lines.length} mã môn – mã lớp!` : "Không thể copy tự động.");
    });

    document.getElementById("btnExportCsv").addEventListener("click", () => {
      const selectedMap = getSelectedMap();
      const entries = state.courses.filter((c) => Boolean(selectedMap[c.code]));
      if (entries.length === 0) {
        showToast("Chưa chọn lớp nào để xuất CSV.");
        return;
      }
      const csvEsc = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
      const header = ["STT", "Ma MH", "Ten MH", "Ma lop", "DK/Si so", "Trang thai", "Lich hoc", "Phong", "Tuan hoc"];
      const rows = [header.map(csvEsc).join(",")];
      entries.forEach((c, idx) => {
        const cls = selectedMap[c.code];
        const sched = cls.sessions.map((ss) => `${ss.dayLabel}: ${ss.timeLabel}`).join(" | ");
        const rooms = cls.sessions.map((ss) => `${ss.room} (CS${ss.cs || ""})`).join(" | ");
        const weeks = cls.sessions.map((ss) => ss.weekLabel).join(" | ");
        const status = cls.isFull ? "FULL" : `Con ${cls.cap - cls.dk} cho`;
        rows.push([idx + 1, c.code, c.name, cls.classId, `${cls.dk}/${cls.cap}`, status, sched, rooms, weeks].map(csvEsc).join(","));
      });
      const blob = new Blob(["\uFEFF" + rows.join("\r\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `BK_Calendar_${getActiveDraft().name.replace(/\s+/g, "_")}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Đã xuất file CSV (mở được bằng Excel có tiếng Việt)!");
    });

    document.getElementById("btnPrint").addEventListener("click", () => window.print());
  }

  // ===== Init =====
  function init() {
    bindEvents();
    const loaded = loadState();
    if (!loaded && window.BK_SAMPLE_RAW_TEXT) {
      state.courses = P.parseMyBKText(window.BK_SAMPLE_RAW_TEXT);
      if (state.courses[0]) {
        state.expandedCourses[state.courses[0].code] = true;
      }
      saveState();
    }
    renderAll();
  }

  init();
})();
