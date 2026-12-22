/* 机台SN生命周期 · 原型 v10（对齐流程图 v10 · 6 主状态 · 报修归维修域，仅换件入台账） */
(function () {
  "use strict";

  var RECORDS = window.RECORDS || [];
  var SRC_SYS = window.SRC_SYS || [];

  /* ---------- 1. 阶段定义 ---------- */
  var STAGES = [
    { id: 1, name: "待使用", cls: "sc1", tag: "tg-st1", icon: "barcode", def: "SN 已生成 · 未关联机台使用" },
    { id: 2, name: "已绑定", cls: "sc2", tag: "tg-st2", icon: "scan-line", def: "已绑定主板（+智联宝）· 待入库" },
    { id: 3, name: "在仓中", cls: "sc3", tag: "tg-st3", icon: "archive", def: "新机库 / 二手仓 / 暂存区" },
    { id: 4, name: "运营中", cls: "sc5", tag: "tg-st5", icon: "store", def: "出货绑定完成 · 归属已定 · 门店侧" },
    { id: 5, name: "退货中", cls: "sc6", tag: "tg-st6", icon: "undo-2", def: "退机流程已发起 · 退出运营中" },
    { id: 6, name: "已报废", cls: "sc7", tag: "tg-st7", icon: "trash-2", def: "流程终点 · 报废即终结" }
  ];
  function stageOf(n) { for (var i = 0; i < STAGES.length; i++) if (STAGES[i].id === n) return STAGES[i]; return STAGES[0]; }

  /* ---------- 2. 内联 SVG 图标（lucide 风格） ---------- */
  var PATHS = {
    "barcode": '<path d="M3 5v14"/><path d="M8 5v14"/><path d="M12 5v14"/><path d="M17 5v14"/><path d="M21 5v14"/>',
    "scan-line": '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="7" y1="12" x2="17" y2="12"/>',
    "archive": '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    "store": '<path d="M2 7l2-4h16l2 4"/><path d="M2 7h20"/><path d="M4 7v13a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V7"/><path d="M9 21v-7h6v7"/>',
    "undo-2": '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/>',
    "trash-2": '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
    "search": '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    "chevron-down": '<path d="M6 9l6 6 6-6"/>',
    "download": '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    "rotate-ccw": '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    "x": '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    "clipboard-list": '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
    "triangle-alert": '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    "git-compare": '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><path d="M11 18H8a2 2 0 0 1-2-2V9"/>',
    "calendar": '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    "user": '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    "file-text": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    "building-2": '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v8h4"/><path d="M18 9h2a2 2 0 0 1 2 2v11h-4"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
    "map-pin": '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>'
  };
  function I(name, size) {
    size = size || 14;
    var p = PATHS[name] || PATHS["file-text"];
    return '<svg class="ic" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }

  /* ---------- 工具函数 ---------- */
  function $(s) { return document.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function dash(v) { return (v == null || v === "") ? "—" : v; }
  function lastEv(r) { return (r.events && r.events.length) ? r.events[r.events.length - 1] : null; }

  /* ---------- 状态 ---------- */
  var state = { sortKey: null, sortDir: 1, stage: "", moreOpen: false };

  /* ---------- 3. 统计条 ---------- */
  function renderStats() {
    var el = $("#stats");
    var cnt = [0, 0, 0, 0, 0, 0];
    var undone = 0;
    RECORDS.forEach(function (r) { cnt[r.stage - 1]++; if (r.marks && r.marks.length) undone++; });
    var html = '<div class="stat-card stat-total"><div class="stat-num">' + RECORDS.length + '</div><div class="stat-label">SN 总数</div></div>';
    STAGES.forEach(function (s) {
      html += '<div class="stat-card"><div class="stat-num">' + cnt[s.id - 1] + '</div><div class="stat-label"><span class="stat-dot ' + s.cls + '"></span>' + esc(s.name) + '</div></div>';
    });
    html += '<div class="stat-card stat-warn"><div class="stat-num">' + undone + '</div><div class="stat-label">' + I("triangle-alert", 12) + ' 手续未完</div></div>';
    el.innerHTML = html;
  }

  /* ---------- 4. 看板 ---------- */
  function sublineOf(s) {
    var list = RECORDS.filter(function (r) { return r.stage === s.id; });
    var n = list.length;
    switch (s.id) {
      case 1: return "本月新增 " + n + " 枚 · 待生产领用";
      case 2: return "本月绑定 " + n + " 台 · 待入库";
      case 3: {
        var c = { "新机库": 0, "二手仓": 0, "暂存区": 0 };
        list.forEach(function (r) {
          var st = String(r.store || "");
          if (st.indexOf("新机库") >= 0) c["新机库"]++;
          else if (st.indexOf("二手仓") >= 0) c["二手仓"]++;
          else if (st.indexOf("暂存区") >= 0 || st.indexOf("退货仓") >= 0) c["暂存区"]++;
        });
        return "新机库 " + c["新机库"] + " · 二手仓 " + c["二手仓"] + " · 暂存区 " + c["暂存区"];
      }
      case 4: {
        var x = 0, y = 0, z = 0, m = 0;
        list.forEach(function (r) {
          if (r.biz === "合作") x++; else if (r.biz === "销售") y++; else if (r.biz === "测试") z++;
          if (r.marks && r.marks.length) m++;
        });
        return "合作 " + x + " · 销售 " + y + " · 测试 " + z + " · 手续未完 " + m;
      }
      case 5: {
        var oa = 0, noArrive = 0;
        list.forEach(function (r) {
          (r.pending || []).forEach(function (p) {
            oa++;
            if (String(p.label).indexOf("货未到仓") >= 0) noArrive++;
          });
        });
        return "OA 进行中 " + oa + " · 货未到仓 " + noArrive;
      }
      default: return "流程终点 · 报废即终结";
    }
  }
  function renderKanban() {
    var strip = $("#stage-strip"), kan = $("#kanban");
    var total = RECORDS.length || 1;
    var stripHtml = "", kanHtml = "";
    STAGES.forEach(function (s) {
      var n = RECORDS.filter(function (r) { return r.stage === s.id; }).length;
      var w = Math.round(n / total * 100);
      stripHtml += '<div class="stage-chip ' + s.cls + '" data-stage="' + s.id + '">' + esc(s.name) + ' <b>' + n + '</b><i class="strip-bar" style="width:' + w + '%"></i></div>';
      kanHtml += '<div class="stage-card ' + s.cls + '" data-stage="' + s.id + '" title="点击按该阶段筛选">' +
        '<div class="stage-head">' + I(s.icon, 16) + '<span class="stage-name">' + esc(s.name) + '</span><span class="stage-count">' + n + '</span></div>' +
        '<div class="stage-def">' + esc(s.def) + '</div>' +
        '<div class="stage-subline">' + esc(sublineOf(s)) + '</div></div>';
    });
    strip.innerHTML = stripHtml;
    kan.innerHTML = kanHtml;
    $$("#kanban .stage-card").forEach(function (c) {
      c.addEventListener("click", function () {
        var v = c.getAttribute("data-stage");
        $("#f-stage").value = (state.stage === v) ? "" : v;
        state.stage = $("#f-stage").value;
        renderAll();
      });
    });
    $$("#stage-strip .stage-chip").forEach(function (c) {
      c.addEventListener("click", function () {
        var v = c.getAttribute("data-stage");
        $("#f-stage").value = (state.stage === v) ? "" : v;
        state.stage = $("#f-stage").value;
        renderAll();
      });
    });
  }

  /* ---------- 5. 筛选 ---------- */
  function uniq(arr) {
    var seen = {}, out = [];
    arr.forEach(function (v) { if (v != null && v !== "" && !seen[v]) { seen[v] = 1; out.push(v); } });
    return out.sort(function (a, b) { return String(a).localeCompare(String(b), "zh"); });
  }
  function renderFilterOptions() {
    var places = uniq(RECORDS.map(function (r) { return r.store; }));
    var custs = uniq(RECORDS.map(function (r) { return r.customer; }));
    var doctypes = uniq(RECORDS.map(function (r) { return r.doctype; }));
    fillSelect("#f-place", places, "全部门店 / 仓库");
    fillSelect("#f-cust", custs, "全部客户");
    fillSelect("#f-doctype", doctypes, "全部源单类型");
    var srcSel = $("#f-src");
    var cur = srcSel.value;
    srcSel.innerHTML = '<option value="">全部来源系统</option>' + SRC_SYS.map(function (s) {
      return '<option value="' + esc(s) + '">' + esc(s) + '</option>';
    }).join("");
    srcSel.value = cur;
  }
  function fillSelect(sel, arr, label) {
    var el = $(sel), cur = el.value;
    el.innerHTML = '<option value="">' + label + '</option>' + arr.map(function (v) {
      return '<option value="' + esc(v) + '">' + esc(v) + '</option>';
    }).join("");
    el.value = cur;
  }
  function applyFilters() {
    var kw = $("#f-sn").value.trim().toUpperCase();
    var stage = $("#f-stage").value;
    var biz = $("#f-biz").value;
    var place = $("#f-place").value;
    var cust = $("#f-cust").value;
    var doctype = $("#f-doctype").value;
    var src = $("#f-src").value;
    var act = $("#f-act").value;
    var d1 = $("#f-d1").value;
    var d2 = $("#f-d2").value;
    var out = RECORDS.filter(function (r) {
      if (kw) {
        var hay = [r.sn, r.mb, r.zlb, r.docNo].concat((r.events || []).map(function (e) { return e.docNo; })).join(" ").toUpperCase();
        if (hay.indexOf(kw) < 0) return false;
      }
      if (stage && String(r.stage) !== stage) return false;
      if (biz && r.biz !== biz) return false;
      if (place && r.store !== place) return false;
      if (cust && r.customer !== cust) return false;
      if (doctype && r.doctype !== doctype) return false;
      if (src && r.src !== src) return false;
      if (act === "已激活" && !r.activated) return false;
      if (act === "未激活" && r.activated) return false;
      var le = lastEv(r);
      var ts = le ? String(le.ts).slice(0, 10) : "";
      if (d1 && (!ts || ts < d1)) return false;
      if (d2 && (!ts || ts > d2)) return false;
      return true;
    });
    return out;
  }
  function moreBadge() {
    var n = 0;
    ["#f-doctype", "#f-src", "#f-act", "#f-d1", "#f-d2"].forEach(function (s) { if ($(s).value) n++; });
    var b = $("#more-badge");
    b.textContent = n > 0 ? String(n) : "";
    b.style.display = n > 0 ? "flex" : "none";
  }
  function bindFilters() {
    ["#f-sn", "#f-stage", "#f-biz", "#f-place", "#f-cust", "#f-doctype", "#f-src", "#f-act", "#f-d1", "#f-d2"].forEach(function (s) {
      var ev = (s === "#f-sn") ? "input" : "change";
      $(s).addEventListener(ev, function () {
        if (s === "#f-stage") state.stage = $(s).value;
        renderAll();
      });
    });
    $("#btn-more").addEventListener("click", function () {
      state.moreOpen = !state.moreOpen;
      $("#more-filters").style.display = state.moreOpen ? "flex" : "none";
      $("#btn-more").classList.toggle("active", state.moreOpen);
    });
    $("#btn-reset").addEventListener("click", function () {
      ["#f-sn", "#f-stage", "#f-biz", "#f-place", "#f-cust", "#f-doctype", "#f-src", "#f-act", "#f-d1", "#f-d2"].forEach(function (s) { $(s).value = ""; });
      state.stage = "";
      state.sortKey = null; state.sortDir = 1;
      renderAll();
    });
  }

  /* ---------- 6. 表格 ---------- */
  function sortRecords(list) {
    if (!state.sortKey) return list;
    var dir = state.sortDir;
    return list.slice().sort(function (a, b) {
      if (state.sortKey === "sn") return a.sn === b.sn ? 0 : (a.sn > b.sn ? dir : -dir);
      var ea = lastEv(a), eb = lastEv(b);
      var ta = ea ? ea.ts : "", tb = eb ? eb.ts : "";
      return ta === tb ? 0 : (ta > tb ? dir : -dir);
    });
  }
  function chips(r) {
    var h = "";
    (r.marks || []).forEach(function (m) { h += '<span class="mark-tag">' + I("triangle-alert", 11) + esc(m) + '</span>'; });
    (r.pending || []).forEach(function (p) { h += '<span class="pend-tag">' + I("triangle-alert", 11) + esc(p.label) + '</span>'; });
    return h;
  }
  function ownerCell(r) {
    if (r.stage <= 2) return '<div class="own-main">生产现场 · 未入库</div><div class="sub">归属未定</div>';
    if (r.stage === 3) return '<div class="own-main">' + esc(dash(r.store)) + '</div><div class="sub">机台在仓归属</div>';
    return '<div class="own-main">' + esc(dash(r.customer)) + '</div><div class="sub">' + esc(dash(r.store)) + '</div>';
  }
  function renderTable(list) {
    var tb = $("#tbody");
    var rows = sortRecords(list);
    if (!rows.length) {
      $("#empty").style.display = "block";
      tb.innerHTML = "";
      return;
    }
    $("#empty").style.display = "none";
    var html = "";
    rows.forEach(function (r) {
      var s = stageOf(r.stage);
      var le = lastEv(r);
      html += '<tr>' +
        '<td><span class="sn mono sn-link" data-id="' + esc(r.id) + '" title="点击查看生命周期详情">' + esc(r.sn) + '</span></td>' +
        '<td><div class="m-main">' + esc(dash(r.mname)) + '</div><div class="sub mono">' + esc(dash(r.mcode)) + '</div></td>' +
        '<td><div class="cell-chips"><span class="stage-tag ' + s.tag + '">' + esc(s.name) + '</span>' + chips(r) + '</div></td>' +
        '<td>' + (r.biz ? '<span class="biz-tag">' + esc(r.biz) + '</span>' : '<span class="dim">—</span>') + '</td>' +
        '<td class="col-owner">' + ownerCell(r) + '</td>' +
        '<td class="mono hw-line"><div>' + esc(dash(r.mb)) + '</div><div>' + esc(r.zlb ? r.zlb : "无智联宝") + '</div></td>' +
        '<td><div class="m-main">' + esc(dash(r.doctype)) + '</div><div class="sub mono doc-link" data-doc="' + esc(r.docNo) + '" title="单号可跳源系统">' + esc(dash(r.docNo)) + '</div></td>' +
        '<td><div class="m-main">' + esc(le ? le.action : "—") + '</div><div class="sub mono">' + esc(le ? le.ts : "—") + '</div></td>' +
        '</tr>';
    });
    tb.innerHTML = html;
    $$(".sn-link").forEach(function (el) { el.addEventListener("click", function () { openDrawer(el.getAttribute("data-id")); }); });
    $$(".doc-link").forEach(function (el) {
      el.addEventListener("click", function () { alert("演示原型：单号跳转源系统页面（" + el.getAttribute("data-doc") + "）"); });
    });
  }
  function bindSort() {
    $$(".th-sort").forEach(function (th) {
      th.addEventListener("click", function () {
        var k = th.getAttribute("data-key");
        if (state.sortKey === k) state.sortDir = -state.sortDir;
        else { state.sortKey = k; state.sortDir = 1; }
        $$(".th-sort").forEach(function (t) { t.classList.remove("asc", "desc"); });
        th.classList.add(state.sortDir === 1 ? "asc" : "desc");
        renderAll();
      });
    });
  }

  /* ---------- 7. 详情抽屉 ---------- */
  function docChip(e) {
    return '<span class="doc-chip mono doc-link" data-doc="' + esc(e.docNo || "") + '" title="单据可跳源系统 · 单号可跳源系统">' + I("file-text", 11) + esc(dash(e.docType)) + ' · ' + esc(dash(e.docNo)) + '</span>';
  }
  function sysChip(e) {
    return '<span class="sys-chip">' + I("git-compare", 11) + '来源 ' + esc(dash(e.sys)) + '</span>';
  }
  function approvalBlock(ap) {
    if (!ap) return "";
    return '<div class="approval-block">' +
      '<div class="approval-title">' + I("clipboard-list", 12) + '激活审批</div>' +
      '<div class="approval-line">' + I("user", 11) + '提交：' + esc(ap.submit) + '</div>' +
      '<div class="approval-line">' + I("clipboard-list", 11) + '审批：' + esc(ap.approve) + '</div>' +
      '<div class="approval-line">' + I("git-compare", 11) + '流向：' + esc(ap.to) + '</div></div>';
  }
  function diffBlock(e) {
    if (!e.diff || !e.diff.length) return "";
    return '<div class="diff-block">' + e.diff.map(function (d) {
      return '<div class="diff-line"><span class="diff-label">' + esc(d.label) + '</span>' +
        '<span class="diff-from mono">' + esc(d.from) + '</span><span class="diff-arrow">→</span><span class="diff-to mono">' + esc(d.to) + '</span></div>';
    }).join("") + '</div>';
  }
  function factsGrid(e) {
    if (!e.facts || !e.facts.length) return "";
    return '<div class="facts-grid">' + e.facts.map(function (f) {
      return '<div class="fact"><span class="fact-k">' + esc(f.k) + '</span><span class="fact-v">' + esc(f.v) + '</span></div>';
    }).join("") + '</div>';
  }
  function timelineHtml(r) {
    return (r.events || []).map(function (e) {
      return '<div class="tl-item">' +
        '<div class="tl-dot"></div>' +
        '<div class="tl-ts mono">' + esc(e.ts) + '</div>' +
        '<div class="tl-action">' + esc(e.action) + '</div>' +
        (e.by ? '<div class="tl-by">' + I("user", 11) + esc(e.by) + '</div>' : "") +
        '<div class="tl-chips">' + docChip(e) + sysChip(e) + (e.place ? '<span class="place-chip">' + I("map-pin", 11) + esc(e.place) + '</span>' : "") + '</div>' +
        approvalBlock(e.approval) + factsGrid(e) + diffBlock(e) +
        (e.note ? '<div class="tl-note">' + esc(e.note) + '</div>' : "") +
        '</div>';
    }).join("");
  }
  function openDrawer(id) {
    var r = RECORDS.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    var s = stageOf(r.stage);
    var actInfo = r.activated ? ("已激活 · " + r.activated)
      : (r.biz === "销售" ? "销售机台 · 无需手续"
        : (r.marks && r.marks.length ? "手续未完 · " + r.marks.join(" / ") : "—"));
    var head =
      '<div class="drawer-top"><span class="mono drawer-sn">' + esc(r.sn) + '</span>' +
      '<span class="stage-tag ' + s.tag + '">' + esc(s.name) + '</span>' +
      (r.marks || []).map(function (m) { return '<span class="mark-tag">' + I("triangle-alert", 11) + esc(m) + '</span>'; }).join("") +
      (r.biz ? '<span class="biz-tag">' + esc(r.biz) + '</span>' : "") +
      '<span class="sys-chip">' + I("git-compare", 11) + '来源 ' + esc(r.src) + '</span>' +
      '<button class="icon-btn" id="btn-close" title="关闭">' + I("x", 16) + '</button></div>';
    var pend = (r.pending && r.pending.length)
      ? '<div class="drawer-pending">' + I("triangle-alert", 13) + (r.pending.map(function (p) { return esc(p.label); }).join("；")) + '</div>'
      : "";
    var grid =
      '<div class="info-grid">' +
      info("机台编码", r.mcode, true) + info("机台状态", r.biz) + info("客户", r.customer) +
      info("门店 / 仓库", r.store) + info("业务员", r.salesman) + info("OA 合同编号", r.oaContract, true) +
      info("过保日期", r.warranty) + info("主板序列号", r.mb, true) +
      info("智联宝序列号", r.zlb, true) + info("SN 生成时间", r.createdAt) +
      info("激活 · 登记", actInfo) +
      '</div>';
    $("#drawer-body").innerHTML = head + pend +
      '<div class="drawer-sec">' + grid + '</div>' +
      '<div class="drawer-sec"><div class="drawer-sec-title">' + I("clipboard-list", 13) + '生命周期时间线 <span class="tl-hint">单据附「单号可跳源系统」提示</span></div>' +
      '<div class="timeline">' + timelineHtml(r) + '</div></div>';
    $("#drawer").classList.add("open");
    $("#mask").classList.add("show");
    $("#btn-close").addEventListener("click", closeDrawer);
    $$("#drawer-body .doc-link").forEach(function (el) {
      el.addEventListener("click", function () { alert("演示原型：单号跳转源系统页面（" + el.getAttribute("data-doc") + "）"); });
    });
  }
  function info(k, v, mono) {
    return '<div class="info-item"><span class="info-k">' + esc(k) + '</span><span class="info-v' + (mono && v ? " mono" : "") + '">' + esc(dash(v)) + '</span></div>';
  }
  function closeDrawer() {
    $("#drawer").classList.remove("open");
    $("#mask").classList.remove("show");
  }

  /* ---------- 8. CSV 导出 ---------- */
  function exportCsv() {
    var heads = ["SN码", "机台名称", "机台编码", "当前阶段", "机台状态", "客户", "门店/仓库", "主板序列号", "智联宝序列号", "源单类型", "源单号", "最近事件时间", "最近动作", "悬置提示"];
    var list = sortRecords(applyFilters());
    var rows = list.map(function (r) {
      var s = stageOf(r.stage);
      var le = lastEv(r);
      var pend = (r.pending || []).map(function (p) { return p.label; }).join("；");
      return [r.sn, r.mname, r.mcode, s.name, r.biz, r.customer, r.store, r.mb, r.zlb, r.doctype, r.docNo, le ? le.ts : "", le ? le.action : "", pend];
    });
    var q = function (v) { v = v == null ? "" : String(v); return '"' + v.replace(/"/g, '""') + '"'; };
    var csv = "\uFEFF" + heads.map(q).join(",") + "\n" + rows.map(function (r) { return r.map(q).join(","); }).join("\n");
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "机台SN生命周期.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
  }

  /* ---------- 9. 渲染入口 ---------- */
  function renderAll() {
    var list = applyFilters();
    renderTable(list);
    $("#row-count").textContent = "共 " + list.length + " 条记录 / 总 " + RECORDS.length + " 条";
    moreBadge();
    var tip = $("#sort-tip");
    if (state.sortKey) {
      var label = state.sortKey === "sn" ? "SN码" : "最近事件";
      tip.textContent = "已按「" + label + "」" + (state.sortDir === 1 ? "升序" : "降序") + "排列";
    } else {
      tip.textContent = "点击表头可按 SN码 / 最近事件 排序";
    }
  }
  function renderSortTips() { /* 排序提示在 renderAll 内统一更新 */ }

  function init() {
    renderStats();
    renderKanban();
    renderFilterOptions();
    bindFilters();
    bindSort();
    $("#btn-csv").addEventListener("click", exportCsv);
    $("#mask").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });
    renderAll();
  }
  document.addEventListener("DOMContentLoaded", init);
})();
