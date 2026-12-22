/* 机台SN生命周期 · 原型 v7（对齐流程图 v7 · 6 主状态） */
(function () {
  "use strict";

  /* ── 图标 ── */
  var P = {
    "barcode": '<path d="M4 6v12"/><path d="M8 6v12"/><path d="M12 6v12"/><path d="M16 6v12"/><path d="M20 6v12"/>',
    "scan-line": '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
    "archive": '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    "truck": '<path d="M10 17h4V5H2v12h3"/><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    "store": '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/>',
    "undo-2": '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/>',
    "trash-2": '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    "wrench": '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    "triangle-alert": '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    "x": '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    "file-text": '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    "external-link": '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    "download": '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>'
  };
  function I(n, s) {
    s = s || 15;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || "") + "</svg>";
  }

  /* ── 6 主状态（对齐流程图 v7 · 已出货并入运营中） ── */
  var STAGES = [
    { id: 1, name: "已赋码", cls: "sc1", tag: "tg-st1", icon: "barcode",   def: "SN 已按单号生成 · 未贴码绑定", tbd: null },
    { id: 2, name: "已绑定", cls: "sc2", tag: "tg-st2", icon: "scan-line", def: "已绑定主板（+智联宝）· 待入库", tbd: null },
    { id: 3, name: "在库",   cls: "sc3", tag: "tg-st3", icon: "archive",   def: "新机库 / 二手仓 / 暂存区", tbd: null },
    { id: 4, name: "运营中", cls: "sc5", tag: "tg-st5", icon: "store",     def: "出货绑定完成 · 归属已定 · 门店侧", tbd: null },
    { id: 5, name: "退货中", cls: "sc6", tag: "tg-st6", icon: "undo-2",    def: "退机流程已发起 · 退出运营中", tbd: null },
    { id: 6, name: "已报废", cls: "sc7", tag: "tg-st7", icon: "trash-2",   def: "流程终点 · 报废即终结", tbd: null }
  ];
  function stageOf(id) { for (var i = 0; i < STAGES.length; i++) if (STAGES[i].id === id) return STAGES[i]; return STAGES[0]; }
  function lastEv(r) { return r.events[r.events.length - 1]; }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function dash(v) { return v ? esc(v) : "—"; }

  /* ── 状态 ── */
  var filters = { q: "", stage: "", biz: "", place: "", cust: "", doctype: "", src: "", repair: "", d1: "", d2: "", act: "" };
  var current = null;

  /* ── DOM ── */
  var $ = function (id) { return document.getElementById(id); };
  var elKanban = $("kanban"), elRows = $("rows"), elCount = $("result-count"),
      elOverlay = $("overlay"), elDrawer = $("drawer"), elToast = $("toast"),
      elMore = $("more-filters"), elMoreCount = $("more-count");

  /* ── 筛选 ── */
  function opt(list, val) { return '<option value="' + esc(val) + '">' + esc(val) + "</option>"; }
  function fillSelects() {
    var s = $("f-stage"), html = '<option value="">全部</option>';
    STAGES.forEach(function (st) { html += '<option value="' + st.id + '">' + st.name + "</option>"; });
    s.innerHTML = html;
    $("f-biz").innerHTML = '<option value="">全部</option>' + opt(null, "合作") + opt(null, "销售") + opt(null, "测试");
    var places = {}, custs = {}, r = window.RECORDS;
    r.forEach(function (x) {
      if (x.warehouse) places[x.warehouse] = 1;
      if (x.store) places[x.store] = 1;
      if (x.customer) custs[x.customer] = 1;
    });
    $("f-place").innerHTML = '<option value="">全部</option>' + Object.keys(places).sort().map(function (p) { return opt(null, p); }).join("");
    $("f-cust").innerHTML = '<option value="">全部</option>' + Object.keys(custs).sort().map(function (c) { return opt(null, c); }).join("");
    $("f-doctype").innerHTML = '<option value="">全部</option>' + window.DOC_TYPES.map(function (d) { return opt(null, d); }).join("");
    $("f-src").innerHTML = '<option value="">全部</option>' + window.SRC_SYS.map(function (d) { return opt(null, d); }).join("");
  }

  function inDateRange(ts) {
    var d = ts.slice(0, 10);
    if (filters.d1 && d < filters.d1) return false;
    if (filters.d2 && d > filters.d2) return false;
    return true;
  }
  function filterRecords() {
    var q = filters.q.trim().toUpperCase();
    return window.RECORDS.filter(function (r) {
      if (filters.stage !== "" && String(r.stage) !== filters.stage) return false;
      if (filters.biz && r.biz !== filters.biz) return false;
      if (filters.place && r.warehouse !== filters.place && r.store !== filters.place) return false;
      if (filters.cust && r.customer !== filters.cust) return false;
      if (filters.doctype && r.doctype !== filters.doctype) return false;
      if (filters.src && r.src !== filters.src) return false;
      if (filters.repair === "1" && !r.repair) return false;
      if (filters.act === "1" && !r.activated) return false;
      if (filters.act === "0" && r.activated) return false;
      if (!inDateRange(lastEv(r).ts)) return false;
      if (q) {
        var hay = (r.sn + " " + r.mainboard + " " + r.zlb + " " + r.mname + " " + r.mcode).toUpperCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }
  function moreCount() {
    var n = 0;
    ["src", "repair", "d1", "d2", "act"].forEach(function (k) { if (filters[k]) n++; });
    return n;
  }
  function refresh() {
    renderKanban();
    renderRows();
    var m = moreCount();
    elMoreCount.hidden = m === 0;
    elMoreCount.textContent = m;
  }
  function bind(id, key) {
    $(id).addEventListener("input", function (e) { filters[key] = e.target.value; refresh(); });
    $(id).addEventListener("change", function (e) { filters[key] = e.target.value; refresh(); });
  }
  function bindAll() {
    bind("f-sn", "q"); bind("f-stage", "stage"); bind("f-biz", "biz"); bind("f-place", "place");
    bind("f-cust", "cust"); bind("f-doctype", "doctype"); bind("f-src", "src"); bind("f-repair", "repair");
    bind("f-d1", "d1"); bind("f-d2", "d2"); bind("f-act", "act");
    $("btn-more").addEventListener("click", function () { elMore.hidden = !elMore.hidden; });
    $("btn-reset").addEventListener("click", function () {
      Object.keys(filters).forEach(function (k) { filters[k] = ""; });
      ["f-sn", "f-stage", "f-biz", "f-place", "f-cust", "f-doctype", "f-src", "f-repair", "f-d1", "f-d2", "f-act"].forEach(function (id) { $(id).value = ""; });
      elMore.hidden = true;
      refresh();
    });
  }

  /* ── 看板（7 卡） ── */
  function renderKanban() {
    var r = window.RECORDS, html = "";
    STAGES.forEach(function (st) {
      var list = r.filter(function (x) { return x.stage === st.id; });
      var pct = list.length ? Math.round(list.length / r.length * 100) : 0;
      var sub = subline(st.id, list);
      var active = filters.stage !== "" && String(st.id) === filters.stage;
      html += '<button class="kc ' + st.cls + (active ? " active" : "") + '" data-stage="' + st.id + '" type="button">' +
        '<span class="kc-head">' + I(st.icon) + "<b>" + st.name + "</b>" +
        (st.tbd ? '<span class="tbd-chip">' + esc(st.tbd) + "</span>" : "") + "</span>" +
        '<span class="kc-count">' + list.length + "</span>" +
        '<span class="kc-pct"><i style="width:' + pct + '%"></i></span>' +
        '<span class="kc-sub">' + sub + "</span>" +
        '<span class="kc-def">' + esc(st.def) + "</span></button>";
    });
    elKanban.innerHTML = html;
    elKanban.querySelectorAll(".kc").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var v = btn.getAttribute("data-stage");
        filters.stage = filters.stage === v ? "" : v;
        $("f-stage").value = filters.stage;
        refresh();
      });
    });
  }
  function subline(id, list) {
    var c = function (fn) { return list.filter(fn).length; };
    switch (id) {
      case 1: return "本月新增 " + c(function (x) { return x.createdAt.slice(5, 7) === "12"; }) + " 枚 · 待生产领用";
      case 2: return "标签已打印 " + c(function (x) { return lastEv(x).facts && lastEv(x).facts.some(function (f) { return /打印/.test(f.v); }); }) + "/" + list.length + " · 待入库";
      case 3: return "新机库 " + c(function (x) { return /新机库/.test(x.warehouse); }) + " · 二手仓 " + c(function (x) { return /二手仓/.test(x.warehouse); }) + " · 暂存区 " + c(function (x) { return /暂存区/.test(x.warehouse); });
      case 4: return "合作 " + c(function (x) { return x.biz === "合作"; }) + " · 销售 " + c(function (x) { return x.biz === "销售"; }) + " · 测试 " + c(function (x) { return x.biz === "测试"; }) + " · 维修中 " + c(function (x) { return !!x.repair; }) + " · 手续未完 " + c(function (x) { return (x.marks || []).length > 0; });
      case 5: return "OA 进行中 " + list.length + " · 货未到仓";
      default: return "流程终点 · 报废即终结";
    }
  }

  /* ── 清单 ── */
  function ownerCell(r) {
    if (r.customer) return '<div class="o-main">' + dash(r.customer) + "</div><div class='o-sub'>" + dash(r.store) + "</div>";
    if (r.warehouse) return '<div class="o-main">' + dash(r.warehouse) + "</div><div class='o-sub'>" + (r.stage <= 2 ? "生产现场 · 未入库" : "机台在库归属") + "</div>";
    return '<div class="o-main">—</div><div class="o-sub">条码维度 · 未关联机台</div>';
  }
  function renderRows() {
    var list = filterRecords();
    elCount.textContent = "共 " + list.length + " 台";
    var html = "";
    list.forEach(function (r) {
      var st = stageOf(r.stage), ev = lastEv(r);
      var marksHtml = (r.marks || []).map(function (m) { return "<span class='mark-tag'>" + esc(m) + "</span>"; }).join("");
      html += "<tr data-id=" + r.id + "><td><span class='mono sn-link'>" + esc(r.sn) + "</span></td>" +
        "<td>" + dash(r.mname) + "<div class='cell-sub mono'>" + dash(r.mcode) + "</div></td>" +
        "<td><span class='stage-tag " + st.tag + "'>" + st.name + "</span>" + marksHtml +
        (r.repair ? "<span class='repair-chip'>" + I("wrench", 11) + "维修中</span>" : "") +
        (r.pending || []).map(function (p) { return "<span class='pend-tag'>" + I("triangle-alert", 11) + esc(p.label) + "</span>"; }).join("") +
        "</td>" +
        "<td>" + (r.biz ? "<span class='biz-tag'>" + esc(r.biz) + "</span>" : "<span class='cell-dim'>—</span>") + "</td>" +
        "<td>" + ownerCell(r) + "</td>" +
        "<td class='mono'>" + dash(r.mainboard) + "</td>" +
        "<td class='mono'>" + dash(r.zlb) + "</td>" +
        "<td>" + esc(r.doctype) + "<div class='cell-sub mono'>" + esc(r.docNo) + "</div></td>" +
        "<td>" + esc(ev.ts.slice(5, 10)) + " " + esc(ev.action) + "</td>" +
        "<td><button class='row-btn' data-id=" + r.id + " type='button'>查看</button></td></tr>";
    });
    elRows.innerHTML = html || "<tr><td colspan='10' class='empty'>没有符合条件的记录，试试重置筛选。</td></tr>";
    elRows.querySelectorAll("[data-id]").forEach(function (n) {
      n.addEventListener("click", function (e) {
        if (e.target.closest(".row-btn") || e.target.closest(".sn-link") || n.tagName === "TR") openDrawer(n.getAttribute("data-id"));
      });
    });
  }

  /* ── 详情抽屉（只读） ── */
  function openDrawer(id) {
    var r = window.RECORDS.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    current = r;
    var st = stageOf(r.stage);
    var marksHtml = (r.marks || []).map(function (m) { return "<span class='mark-tag'>" + esc(m) + "</span>"; }).join("");
    var tags = "<span class='stage-tag " + st.tag + "'>" + st.name + "</span>" + marksHtml +
      (r.biz ? "<span class='biz-tag'>" + esc(r.biz) + "</span>" : "") +
      "<span class='tag-plain'>来源 " + esc(r.src) + "</span>";
    var banner = "";
    if (r.repair) banner += "<div class='d-repair'>" + I("wrench", 14) + "维修中 · 工单 " + esc(r.repair.wo) + "（" + esc(r.repair.area) + "）· 主状态不变，归属保持原门店</div>";
    (r.pending || []).forEach(function (p) {
      banner += "<div class='d-pend'>" + I("triangle-alert", 14) + esc(p.label) + " · 由同步数据推导，仅亮灯不发起流程</div>";
    });
    var facts = [
      ["机台名称", r.mname], ["机台编码", r.mcode], ["主板序列号", r.mainboard], ["智联宝序列号", r.zlb],
      ["客户", r.customer], ["门店 / 仓库", r.store || r.warehouse], ["源单类型", r.doctype], ["源单号", r.docNo],
      ["SN 生成时间", r.createdAt], ["激活 / 登记", r.activated ? "已激活 · " + r.activated : (r.biz === "销售" ? "销售机台 · 无需手续" : ((r.marks || []).length ? "手续未完 · " + r.marks.join(" / ") : "—"))]
    ].map(function (f) { return "<div class='di'><span class='dk'>" + f[0] + "</span><span class='dv'>" + dash(f[1]) + "</span></div>"; }).join("");
    var tl = r.events.slice().reverse().map(function (ev, i) {
      var diff = (ev.diff || []).map(function (d) {
        return "<span class='diff-chip'><b>" + esc(d.label) + "</b><span class='mono'>" + esc(d.from) + "</span><span class='arrow'>→</span><span class='mono'>" + esc(d.to) + "</span></span>";
      }).join("");
      var kv = (ev.facts || []).map(function (f) { return "<div class='tf'><span class='fk'>" + esc(f.k) + "</span><span class='fv'>" + esc(f.v) + "</span></div>"; }).join("");
      return "<div class='tl-item" + (i === 0 ? " first" : "") + "'>" +
        "<span class='tl-dot'></span><div class='tl-body'>" +
        "<div class='tl-title'><b>" + esc(ev.action) + "</b><span class='tl-time mono'>" + esc(ev.ts) + "</span></div>" +
        "<div class='tl-meta'>" + (ev.docType ? "<span class='tl-doc'>" + esc(ev.docType) + " <a href='#' class='doc-link mono' data-doc='" + esc(ev.docNo) + "'>" + esc(ev.docNo) + " " + I("external-link", 11) + "</a></span>" : "") +
        (ev.place && ev.place !== "—" ? "<span>" + esc(ev.place) + "</span>" : "") +
        (ev.by ? "<span>操作人 " + esc(ev.by) + "</span>" : "") +
        (ev.checkby ? "<span>检验人 " + esc(ev.checkby) + "</span>" : "") +
        "<span class='sys-chip'>" + esc(ev.sys) + "</span></div>" +
        (kv ? "<div class='tl-facts'>" + kv + "</div>" : "") +
        (diff ? "<div class='tl-diffs'>" + diff + "</div>" : "") +
        (ev.note ? "<div class='tl-note'>" + esc(ev.note) + "</div>" : "") +
        (ev.approval ? "<div class='tl-approval'>审批留痕：" + esc(ev.approval.submit) + " → " + esc(ev.approval.approve) + " → " + esc(ev.approval.to) + "</div>" : "") +
        "</div></div>";
    }).join("");
    elDrawer.innerHTML =
      "<div class='d-head'><div><div class='d-sn mono'>" + esc(r.sn) + "</div><div class='d-tags'>" + tags + "</div></div>" +
      "<button class='icon-btn' id='d-close' type='button'>" + I("x", 16) + "</button></div>" +
      banner +
      "<div class='d-sec'><h3>基础信息</h3><div class='d-info'>" + facts + "</div></div>" +
      "<div class='d-sec'><h3>生命周期时间线 <span class='h-note'>倒序 · 单号可跳转源系统 · 凭证字段直接展示</span></h3><div class='timeline'>" + tl + "</div></div>";
    elOverlay.hidden = false;
    document.body.style.overflow = "hidden";
    $("d-close").addEventListener("click", closeDrawer);
    elDrawer.querySelectorAll(".doc-link").forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        toast("「" + a.getAttribute("data-doc") + "」为源系统单据，原型不模拟跳转（归属源系统）");
      });
    });
  }
  function closeDrawer() { elOverlay.hidden = true; current = null; document.body.style.overflow = ""; }
  elOverlay.addEventListener("click", function (e) { if (e.target === elOverlay) closeDrawer(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !elOverlay.hidden) closeDrawer(); });

  /* ── Toast / 导出 ── */
  var toastTimer = null;
  function toast(msg) {
    elToast.textContent = msg;
    elToast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { elToast.hidden = true; }, 2600);
  }
  $("btn-export").addEventListener("click", function () {
    var head = ["SN码", "机台名称", "机台编码", "当前阶段", "机台状态", "客户", "门店/仓库", "主板序列号", "智联宝序列号", "源单类型", "源单号", "最近事件时间", "最近动作", "维修中", "悬置提示"];
    var list = filterRecords();
    var lines = [head.join(",")];
    list.forEach(function (r) {
      var ev = lastEv(r);
      lines.push([r.sn, r.mname, r.mcode, stageOf(r.stage).name, r.biz, r.customer, r.store || r.warehouse, r.mainboard, r.zlb,
        r.doctype, r.docNo, ev.ts, ev.action, r.repair ? "是" : "", (r.pending || []).map(function (p) { return p.label; }).join("；")]
        .map(function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }).join(","));
    });
    var blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "机台SN清单.csv";
    a.click();
    toast("已导出 " + list.length + " 条记录");
  });

  /* ── init ── */
  fillSelects();
  bindAll();
  refresh();
})();
