/* 条码管理系统 · 后台原型 v12.2（条码管理 + SN 档案 · 对齐流程图 v12 · 6 主状态 · 报修归维修域，仅换件入台账） */
(function () {
  "use strict";

  var RECORDS = window.RECORDS || [];
  var SRC_SYS = window.SRC_SYS || [];

  /* ---------- 阶段定义 ---------- */
  var STAGES = [
    { id: 1, name: "待使用", cls: "sc1", tag: "tg-st1", icon: "barcode", def: "SN 已生成 · 未关联机台使用" },
    { id: 2, name: "已绑定", cls: "sc2", tag: "tg-st2", icon: "scan-line", def: "已绑定主板（+智联宝）· 待入库" },
    { id: 3, name: "在仓中", cls: "sc3", tag: "tg-st3", icon: "archive", def: "新机库 / 二手仓 / 暂存区" },
    { id: 4, name: "运营中", cls: "sc5", tag: "tg-st5", icon: "store", def: "出货绑定完成 · 归属已定 · 门店侧" },
    { id: 5, name: "退货中", cls: "sc6", tag: "tg-st6", icon: "undo-2", def: "退机流程已发起 · 退出运营中" },
    { id: 6, name: "已报废", cls: "sc7", tag: "tg-st7", icon: "trash-2", def: "流程终点 · 报废即终结" }
  ];
  function stageOf(n) { for (var i = 0; i < STAGES.length; i++) if (STAGES[i].id === n) return STAGES[i]; return STAGES[0]; }

  /* ---------- 内联 SVG 图标（lucide 风格） ---------- */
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
  function recById(id) {
    for (var i = 0; i < RECORDS.length; i++) if (RECORDS[i].id === id) return RECORDS[i];
    return null;
  }
  function uniq(arr) {
    var seen = {}, out = [];
    arr.forEach(function (v) {
      if (v != null && v !== "" && !seen[v]) { seen[v] = 1; out.push(v); }
    });
    return out.sort(function (a, b) { return String(a).localeCompare(String(b), "zh"); });
  }
  /* 仓库口径：data.js 无 warehouse 字段，stage 3 的仓库名存于 store；stage<=2 在生产现场，stage>=4 不在仓 */
  function warehouseOf(r) {
    if (r.warehouse) return r.warehouse;
    if (r.stage <= 2) return "生产现场";
    if (r.stage === 3 && r.store) return r.store;
    return "—";
  }
  function warehouseOptions() {
    return uniq(RECORDS.map(function (r) {
      return r.warehouse || (r.stage === 3 ? r.store : null);
    }));
  }
  /* 单据号提取（不动 data.js）：入库 / 出库 / 退货 */
  function inboundDocNo(r) {
    var ev = r.events || [];
    for (var i = 0; i < ev.length; i++) if (ev[i].action === "入库") return ev[i].docNo || "";
    return "";
  }
  function outboundDocNo(r) {
    var ev = r.events || [];
    for (var i = 0; i < ev.length; i++) if (String(ev[i].action || "").indexOf("出库") >= 0) return ev[i].docNo || "";
    return "";
  }
  function returnDocNo(r) {
    var ev = r.events || [];
    for (var i = 0; i < ev.length; i++) {
      if (String(ev[i].action || "").indexOf("退货") >= 0 || String(ev[i].docType || "").indexOf("退货") >= 0) return ev[i].docNo || "";
    }
    return "";
  }
  function todayStr() {
    var d = new Date();
    function p(n) { return n < 10 ? "0" + n : "" + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  var sortState = { key: null, dir: 1 };
  function sortLedger(list) {
    if (!sortState.key) return list;
    var dir = sortState.dir;
    return list.slice().sort(function (a, b) {
      var ka, kb;
      if (sortState.key === "sn") { ka = a.sn || ""; kb = b.sn || ""; }
      else if (sortState.key === "createdAt") { ka = a.createdAt || ""; kb = b.createdAt || ""; }
      else { ka = a.docNo || ""; kb = b.docNo || ""; }
      return ka === kb ? 0 : (ka > kb ? dir : -dir);
    });
  }

  /* ---------- 视图切换与 hash 路由 ---------- */
  var TITLES = { ledger: "条码管理", profile: "SN 档案" };
  function showView(name) {
    $$(".view").forEach(function (sec) {
      sec.style.display = (sec.getAttribute("data-view") === name) ? "" : "none";
    });
    var navKey = (name === "profile") ? "ledger" : name;
    $$("[data-nav]").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-nav") === navKey);
    });
    $("#page-title").textContent = TITLES[name] || TITLES.ledger;
    window.scrollTo(0, 0);
  }
  function route() {
    var h = location.hash || "#ledger";
    var m = h.match(/^#profile-(.+)$/);
    if (m) { openProfile(m[1]); return; }
    showView("ledger");
    renderLedger();
  }

  /* ---------- 页面 1 · 条码管理 ---------- */
  function renderLedgerStats() {
    var counts = {};
    STAGES.forEach(function (s) { counts[s.id] = 0; });
    RECORDS.forEach(function (r) { if (counts[r.stage] != null) counts[r.stage]++; });
    $("#stats-ledger").innerHTML = STAGES.map(function (s) {
      return '<div class="stat-card stat-click ' + s.cls + '" data-stage="' + s.id + '" title="点击筛选「' + esc(s.name) + '」">' +
        '<div class="stat-num">' + counts[s.id] + '</div>' +
        '<div class="stat-label">' + I(s.icon, 13) + esc(s.name) + '</div></div>';
    }).join("");
    $$("#stats-ledger .stat-card").forEach(function (c) {
      c.addEventListener("click", function () {
        var sel = $("#f-stage");
        var v = c.getAttribute("data-stage");
        sel.value = (sel.value === v) ? "" : v;
        renderLedger();
      });
    });
  }
  function applyLedgerFilters() {
    var doc = $("#f-doc").value.trim().toUpperCase();
    var mname = $("#f-mname").value.trim().toUpperCase();
    var mcode = $("#f-mcode").value.trim().toUpperCase();
    var store = $("#f-store").value.trim().toUpperCase();
    var cust = $("#f-cust").value.trim().toUpperCase();
    var doctype = $("#f-doctype").value;
    var oa = $("#f-oa").value.trim().toUpperCase();
    var salesman = $("#f-salesman").value;
    var wh = $("#f-wh").value;
    var stage = $("#f-stage").value;
    var biz = $("#f-biz").value;
    var d1 = $("#f-d1").value;
    var d2 = $("#f-d2").value;
    return RECORDS.filter(function (r) {
      if (doc) {
        var hay = [r.docNo].concat((r.events || []).map(function (e) { return e.docNo; })).join(" ").toUpperCase();
        if (hay.indexOf(doc) < 0) return false;
      }
      if (mname && String(r.mname || "").toUpperCase().indexOf(mname) < 0) return false;
      if (mcode && String(r.mcode || "").toUpperCase().indexOf(mcode) < 0) return false;
      if (store && String(r.store || "").toUpperCase().indexOf(store) < 0) return false;
      if (cust && String(r.customer || "").toUpperCase().indexOf(cust) < 0) return false;
      if (doctype && r.doctype !== doctype) return false;
      if (oa && String(r.oaContract || "").toUpperCase().indexOf(oa) < 0) return false;
      if (salesman && r.salesman !== salesman) return false;
      if (wh && warehouseOf(r) !== wh) return false;
      if (stage && String(r.stage) !== stage) return false;
      if (biz && r.biz !== biz) return false;
      if (d1 && (!r.createdAt || r.createdAt < d1)) return false;
      if (d2 && (!r.createdAt || r.createdAt > d2)) return false;
      return true;
    });
  }
  function renderLedger() {
    renderLedgerStats();
    var list = sortLedger(applyLedgerFilters());
    var tb = $("#ledger-tbody");
    if (!list.length) {
      $("#ledger-empty").style.display = "block";
      tb.innerHTML = "";
    } else {
      $("#ledger-empty").style.display = "none";
      tb.innerHTML = list.map(function (r) {
        var s = stageOf(r.stage);
        return '<tr class="row-link" data-id="' + esc(r.id) + '">' +
          '<td><span class="sn mono">' + esc(r.sn) + '</span></td>' +
          '<td>' + esc(dash(r.mname)) + '</td>' +
          '<td class="mono hw">' + esc(dash(r.mcode)) + '</td>' +
          '<td class="mono hw">' + esc(dash(r.docNo)) + '</td>' +
          '<td>' + esc(dash(r.doctype)) + '</td>' +
          '<td><div class="cell-chips"><span class="stage-tag ' + s.tag + '">' + esc(s.name) + '</span>' + markChips(r) + '</div></td>' +
          '<td>' + (r.biz ? '<span class="biz-tag">' + esc(r.biz) + '</span>' : '<span class="dim">—</span>') + '</td>' +
          '<td>' + esc(warehouseOf(r)) + '</td>' +
          '<td>' + esc(dash(r.customer)) + '</td>' +
          '<td>' + esc(dash(r.store)) + '</td>' +
          '<td>' + esc(dash(r.salesman)) + '</td>' +
          '<td class="mono hw">' + esc(dash(inboundDocNo(r))) + '</td>' +
          '<td class="mono hw">' + esc(dash(outboundDocNo(r))) + '</td>' +
          '<td class="mono hw">' + esc(dash(returnDocNo(r))) + '</td>' +
          '<td class="mono hw">' + esc(dash(r.createdAt)) + '</td>' +
          '<td><button class="link-btn" type="button" data-id="' + esc(r.id) + '">查看档案</button></td>' +
          '</tr>';
      }).join("");
    }
    $("#ledger-count").textContent = "共 " + list.length + " 条记录 / 总 " + RECORDS.length + " 条";
  }
  function exportLedgerCsv() {
    var heads = ["SN码", "机台名称", "机台 K3 编码", "原单号", "原单类型", "当前状态", "业务状态", "当前仓库", "客户名称", "门店名称", "K3 业务员", "入库单号", "出库单号", "退货单号", "创建时间"];
    var rows = sortLedger(applyLedgerFilters()).map(function (r) {
      return [r.sn, r.mname, r.mcode, r.docNo, r.doctype, stageOf(r.stage).name, r.biz || "", warehouseOf(r), r.customer, r.store, r.salesman, inboundDocNo(r), outboundDocNo(r), returnDocNo(r), r.createdAt];
    });
    downloadCsv("条码管理-导出-" + todayStr() + ".csv", heads, rows);
  }
  function downloadCsv(filename, heads, rows) {
    var q = function (v) { v = v == null ? "" : String(v); return '"' + v.replace(/"/g, '""') + '"'; };
    var csv = "\uFEFF" + heads.map(q).join(",") + "\n" + rows.map(function (r) { return r.map(q).join(","); }).join("\n");
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
  }

  /* ---------- 页面 2 · SN 档案 ---------- */
  function markChips(r) {
    return (r.marks || []).map(function (m) {
      return '<span class="mark-tag">' + I("triangle-alert", 11) + esc(m) + '</span>';
    }).join("");
  }
  function actInfo(r) {
    if (r.activated) return "已激活 · " + r.activated;
    if (r.biz === "销售") return "销售机台 · 无需手续";
    if (r.marks && r.marks.length) return "手续未完 · " + r.marks.join(" / ");
    return "—";
  }
  function infoItem(k, v, mono) {
    return '<div class="info-item"><span class="info-k">' + esc(k) + '</span><span class="info-v' + (mono && v ? " mono" : "") + '">' + esc(dash(v)) + '</span></div>';
  }
  function bindChips(r) {
    var chip = function (label, val) {
      return '<span class="bind-chip"><b class="mono">' + esc(dash(val)) + '</b><i>' + esc(label) + '</i></span>';
    };
    var arrow = '<span class="bind-arrow">↔</span>';
    return '<div class="bind-row">' +
      chip("SN", r.sn) + arrow +
      chip("主板序列号", r.mb) + arrow +
      chip("智联宝序列号", r.zlb) + arrow +
      chip("门店 / 仓库", r.store) +
      '</div>';
  }
  function rebindTable(r) {
    var rows = [];
    (r.events || []).forEach(function (e) {
      if (e.diff) e.diff.forEach(function (d) {
        rows.push({ ts: e.ts, label: d.label, from: d.from, to: d.to, by: e.by });
      });
    });
    if (!rows.length) return '<div class="empty-hint">暂无换绑记录</div>';
    return '<table class="grid mini"><thead><tr><th>时间</th><th>字段</th><th>旧值 → 新值</th><th>操作人</th></tr></thead><tbody>' +
      rows.map(function (x) {
        return '<tr><td class="mono">' + esc(x.ts) + '</td><td>' + esc(x.label) + '</td>' +
          '<td class="mono"><span class="diff-from">' + esc(x.from) + '</span> → <span class="diff-to">' + esc(x.to) + '</span></td>' +
          '<td>' + esc(dash(x.by)) + '</td></tr>';
      }).join("") + '</tbody></table>';
  }
  function docChip(e) {
    return '<span class="doc-chip mono doc-link" data-doc="' + esc(e.docNo || "") + '" title="单号可跳源系统">' + I("file-text", 11) + esc(dash(e.docType)) + ' · ' + esc(dash(e.docNo)) + '</span>';
  }
  function approvalBlock(ap) {
    if (!ap) return "";
    return '<div class="approval-block">' +
      '<div class="approval-title">' + I("clipboard-list", 12) + '激活审批</div>' +
      '<div class="approval-line">' + I("user", 11) + '提交：' + esc(ap.submit) + '</div>' +
      '<div class="approval-line">' + I("clipboard-list", 11) + '审批：' + esc(ap.approve) + '</div>' +
      '<div class="approval-line">' + I("git-compare", 11) + '写入去向：' + esc(ap.to) + '</div></div>';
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
        '<div class="tl-chips">' + docChip(e) +
        '<span class="doc-hint">单号可跳源系统</span>' +
        '<span class="sys-chip">' + I("git-compare", 11) + '来源 ' + esc(dash(e.sys)) + '</span>' +
        (e.place ? '<span class="place-chip">' + I("map-pin", 11) + esc(e.place) + '</span>' : "") +
        '</div>' +
        approvalBlock(e.approval) + factsGrid(e) + diffBlock(e) +
        (e.note ? '<div class="tl-note">' + esc(e.note) + '</div>' : "") +
        '</div>';
    }).join("");
  }
  function renderProfile(r) {
    var s = stageOf(r.stage);
    $("#profile-header").innerHTML =
      '<div class="profile-title"><span class="mono profile-sn">' + esc(r.sn) + '</span>' +
      '<span class="stage-tag ' + s.tag + '">' + esc(s.name) + '</span>' +
      (r.biz ? '<span class="biz-tag">' + esc(r.biz) + '</span>' : "") +
      '<span class="sys-chip">' + I("git-compare", 11) + '来源 ' + esc(r.src) + '</span>' +
      markChips(r) + '</div>' +
      ((r.pending && r.pending.length)
        ? '<div class="profile-pending">' + I("triangle-alert", 13) + (r.pending.map(function (p) { return esc(p.label); }).join("；")) + '</div>'
        : "");
    $("#tab-info").innerHTML =
      '<div class="card sec-card"><div class="card-title">' + I("clipboard-list", 13) + '基础信息</div>' +
      '<div class="info-grid">' +
      infoItem("机台编码", r.mcode, true) + infoItem("机台状态", r.biz) +
      infoItem("客户", r.customer) + infoItem("门店 / 仓库", r.store) +
      infoItem("业务员", r.salesman) + infoItem("OA 合同编号", r.oaContract, true) +
      infoItem("过保日期", r.warranty) + infoItem("建档时间", r.createdAt) +
      infoItem("SN 生成时间", r.createdAt) + infoItem("激活 · 登记", actInfo(r)) +
      '</div></div>' +
      '<div class="card sec-card"><div class="card-title">' + I("git-compare", 13) + '绑定关系</div>' +
      bindChips(r) +
      '<div class="rebind-title">换绑历史</div>' + rebindTable(r) + '</div>' +
      '<div class="card sec-card"><div class="card-title">' + I("file-text", 13) + '源单信息</div>' +
      '<div class="info-grid">' +
      infoItem("源单类型", r.doctype) + infoItem("源单号", r.docNo, true) +
      infoItem("来源系统", r.src) +
      '</div></div>';
    $("#tab-flow").innerHTML =
      '<div class="card sec-card"><div class="card-title">' + I("clipboard-list", 13) + '流程明细（时间正序）</div>' +
      '<div class="timeline">' + timelineHtml(r) + '</div></div>';
    setTab("info");
  }
  function openProfile(id) {
    var r = recById(id);
    if (!r) { showView("ledger"); renderLedger(); return; }
    showView("profile");
    renderProfile(r);
  }
  function setTab(tab) {
    $$(".tab-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });
    $("#tab-info").style.display = (tab === "info") ? "" : "none";
    $("#tab-flow").style.display = (tab === "flow") ? "" : "none";
  }

  /* ---------- 初始化 ---------- */
  function fillSelects() {
    $("#f-stage").innerHTML = '<option value="">全部</option>' + STAGES.map(function (s) {
      return '<option value="' + s.id + '">' + esc(s.name) + '</option>';
    }).join("");
    $("#f-doctype").innerHTML = '<option value="">全部</option>' + uniq(RECORDS.map(function (r) { return r.doctype; })).map(function (v) {
      return '<option value="' + esc(v) + '">' + esc(v) + '</option>';
    }).join("");
    $("#f-salesman").innerHTML = '<option value="">全部</option>' + uniq(RECORDS.map(function (r) { return r.salesman; })).map(function (v) {
      return '<option value="' + esc(v) + '">' + esc(v) + '</option>';
    }).join("");
    $("#f-wh").innerHTML = '<option value="">全部</option>' + warehouseOptions().map(function (v) {
      return '<option value="' + esc(v) + '">' + esc(v) + '</option>';
    }).join("");
  }
  function resetLedger() {
    ["#f-doc", "#f-mname", "#f-mcode", "#f-store", "#f-cust", "#f-doctype", "#f-oa", "#f-salesman", "#f-wh", "#f-stage", "#f-biz", "#f-d1", "#f-d2"].forEach(function (s) { $(s).value = ""; });
    renderLedger();
  }
  function bindOnce() {
    /* 导航图标 */
    $$("[data-icon]").forEach(function (el) { el.innerHTML = I(el.getAttribute("data-icon"), 16); });
    /* 台账筛选 */
    ["#f-doc", "#f-mname", "#f-mcode", "#f-store", "#f-cust", "#f-oa"].forEach(function (s) {
      $(s).addEventListener("input", renderLedger);
    });
    ["#f-doctype", "#f-salesman", "#f-wh", "#f-stage", "#f-biz", "#f-d1", "#f-d2"].forEach(function (s) {
      $(s).addEventListener("change", renderLedger);
    });
    $("#btn-ledger-reset").addEventListener("click", resetLedger);
    $("#btn-ledger-csv").addEventListener("click", exportLedgerCsv);
    $$(".th-sort").forEach(function (th) {
      th.addEventListener("click", function () {
        var k = th.getAttribute("data-key");
        if (sortState.key === k) sortState.dir = -sortState.dir;
        else { sortState.key = k; sortState.dir = 1; }
        $$(".th-sort").forEach(function (t) { t.classList.remove("asc", "desc"); });
        th.classList.add(sortState.dir === 1 ? "asc" : "desc");
        renderLedger();
      });
    });
    $("#ledger-tbody").addEventListener("click", function (ev) {
      var tr = ev.target.closest("tr[data-id]");
      if (!tr) return;
      location.hash = "#profile-" + tr.getAttribute("data-id");
    });
    /* 档案 */
    $("#btn-back").addEventListener("click", function () { location.hash = "#ledger"; });
    $$(".tab-btn").forEach(function (b) {
      b.addEventListener("click", function () { setTab(b.getAttribute("data-tab")); });
    });
    $("#view-profile").addEventListener("click", function (ev) {
      var doc = ev.target.closest(".doc-link");
      if (doc) alert("演示原型：单号跳转源系统页面（" + doc.getAttribute("data-doc") + "）");
    });
    /* 路由 */
    window.addEventListener("hashchange", route);
  }
  document.addEventListener("DOMContentLoaded", function () {
    fillSelects();
    bindOnce();
    route();
  });
})();
