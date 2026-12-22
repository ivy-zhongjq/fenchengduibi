/* app.js — 机台SN生命周期 · 原型 v4 交互层（state / 渲染 / 事件）
 * v4 口径：状态轴只留物理位置（未入库在制 / 在库 / 门店在用 / 已报废）；
 * 条码维度剥离为统计条；动作全部为事件（凭证 facts + 变更 diff 直接平铺展示）；
 * 悬置态轻量标记（列表 tag + 抽屉横幅），只亮灯不发起流程。
 */
(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);

  /* ───────── Lucide 内联图标（stroke 1.8 / currentColor） ───────── */
  const P = {
    barcode: '<path d="M3 5v14"/><path d="M8 5v14"/><path d="M12 5v14"/><path d="M17 5v14"/><path d="M21 5v14"/>',
    "scan-line": '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
    archive: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 13h20"/>',
    "trash-2": '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
    truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35a1 1 0 0 0-.78-.38H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    "link-2": '<path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><line x1="8" x2="16" y1="12" y2="12"/>',
    "arrow-left-right": '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    "undo-2": '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    "external-link": '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    "circle-check": '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v4l2 2"/>',
    list: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
    "triangle-alert": '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  };
  const icon = (name, size = 16) =>
    `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.info}</svg>`;

  /* ───────── 常量（v4 状态轴：只留机台物理位置） ───────── */
  const STAGES = [
    { id: 1, name: "未入库（在制）", cls: "sc1", tag: "tg-st1", icon: "scan-line", def: "生产完成 · 质检绑定 · 待入库", tbd: "替代「质检绑定」" },
    { id: 2, name: "在库", cls: "sc2", tag: "tg-st2", icon: "archive", def: "已入库未出库 · 新机 / 二手 / 暂存", tbd: null },
    { id: 3, name: "门店在用", cls: "sc3", tag: "tg-st3", icon: "store", def: "已出库绑定客户与门店 · 合作 / 销售 / 测试", tbd: "不拆分 · Q1" },
    { id: 4, name: "已报废", cls: "sc4", tag: "tg-st4", icon: "trash-2", def: "流程终点 · 不再细分回收拆解", tbd: "名称待定 · Q4" },
  ];
  const UNLINKED = { id: 0, name: "未启用条码", cls: "sc0", tag: "tg-st0", icon: "barcode" };
  const stageOf = (id) => (Number(id) === 0 ? UNLINKED : STAGES.find((s) => s.id === Number(id)) || UNLINKED);
  const BIZ_TAG = { 合作: "tg-biz-coop", 销售: "tg-biz-sale", 测试: "tg-biz-test" };
  const EVENT_META = {
    条码生成: ["barcode", "ev-gray"],
    质检绑定: ["scan-line", "ev-blue"],
    生产入库: ["archive", "ev-amber"],
    采购入库: ["archive", "ev-amber"],
    其他入库: ["archive", "ev-amber"],
    简单生产入库: ["archive", "ev-amber"],
    销售出库: ["truck", "ev-green"],
    合作出库: ["truck", "ev-green"],
    测试出库: ["truck", "ev-green"],
    其他出库: ["truck", "ev-green"],
    调拨: ["truck", "ev-green"],
    门店激活: ["zap", "ev-teal"],
    关联绑定: ["link-2", "ev-teal"],
    调整门店: ["arrow-left-right", "ev-teal"],
    主板换绑: ["cpu", "ev-blue"],
    维修登记: ["wrench", "ev-amber"],
    退货: ["undo-2", "ev-red"],
    报废: ["trash-2", "ev-dark"],
  };

  /* ───────── 状态 ───────── */
  const state = {
    filters: { docNo: "", machine: "", store: "", customer: "", stage: "", bizType: "", k3: "", docType: "", printed: "", oa: "", salesman: "", warehouse: "" },
    moreOpen: false,
    loading: false,
  };
  const MORE_KEYS = ["k3", "docType", "printed", "oa", "salesman", "warehouse"];
  const FILTER_IDS = {
    docNo: "f-docno", machine: "f-machine", store: "f-store", customer: "f-customer",
    stage: "f-stage", bizType: "f-biztype", k3: "f-k3", docType: "f-doctype",
    printed: "f-printed", oa: "f-oa", salesman: "f-salesman", warehouse: "f-warehouse",
  };

  const ownerText = (r) =>
    !r.owner || r.owner.type === "none" ? "—（未关联机台）"
      : r.owner.type === "warehouse" ? r.owner.warehouse
      : `${r.owner.store}｜${r.owner.customer}`;

  /* ───────── Toast ───────── */
  let toastTimer = null;
  function toast(msg, ico = "circle-check") {
    const wrap = $("#toast-wrap");
    wrap.innerHTML = `<div class="toast show">${icon(ico)}<span>${msg}</span></div>`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { const t = wrap.firstElementChild; if (t) t.classList.remove("show"); }, 2600);
  }

  /* ───────── 阶段看板（4 卡）+ 条码剥离条 ───────── */
  function renderKanban() {
    const all = window.DB.records;
    const others = window.SNQuery.filterRecords(all, state.filters, { excludeStage: true });
    const machineRows = others.filter((r) => r.stage >= 1);
    const unlinkedRows = others.filter((r) => r.stage === 0);
    const total = machineRows.length || 1;
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    machineRows.forEach((r) => { counts[r.stage]++; });

    const subline = (sid) => {
      const rows = machineRows.filter((r) => r.stage === sid);
      if (sid === 1) return `本月新增 ${rows.filter((r) => (r.createdAt || "").startsWith("2026-12")).length} 台 · 标签已打印`;
      if (sid === 2) {
        const g = {};
        rows.forEach((r) => { if (r.owner && r.owner.warehouse) { const k = r.owner.warehouse.split("·")[1] || r.owner.warehouse; g[k] = (g[k] || 0) + 1; } });
        return Object.entries(g).map(([k, v]) => `${k} ${v}`).join(" · ") || "仓库暂无机台";
      }
      if (sid === 3) {
        const g = { 合作: 0, 销售: 0, 测试: 0 };
        rows.forEach((r) => { if (r.bizType && g[r.bizType] !== undefined) g[r.bizType]++; });
        const repairing = rows.filter((r) => r.repair).length;
        let s = `合作 ${g["合作"]} · 销售 ${g["销售"]} · 测试 ${g["测试"]}`;
        if (repairing) s += ` · 维修中 ${repairing}`;
        return s;
      }
      return "流程终点 · 不再细分回收拆解";
    };

    $("#kanban").innerHTML = STAGES.map((s) => {
      const n = counts[s.id];
      const pct = Math.round((n / total) * 100);
      const active = String(state.filters.stage) === String(s.id);
      return `
      <button type="button" class="stage-card ${s.cls} ${active ? "active" : ""}" data-stage="${s.id}" style="animation-delay:${80 + s.id * 55}ms" aria-pressed="${active}">
        <div class="stage-top">
          <span class="stage-ico">${icon(s.icon, 15)}</span>
          <span class="stage-name">${s.name}</span>
          ${s.tbd ? `<span class="tbd-chip">${s.tbd}</span>` : ""}
        </div>
        <div class="stage-def">${s.def}</div>
        <div class="stage-num"><b>${n}</b><span>台 · 占 ${pct}%</span></div>
        <div class="stage-bar"><i style="width:${pct}%"></i></div>
        <div class="stage-sub">${subline(s.id)}</div>
      </button>`;
    }).join("");

    // 条码维度剥离条
    const stripActive = String(state.filters.stage) === "0";
    const strip = $("#stage-strip");
    strip.classList.toggle("active", stripActive);
    strip.setAttribute("aria-pressed", String(stripActive));
    strip.innerHTML = `
      <span class="ss-ico">${icon("barcode", 15)}</span>
      <span>未启用条码 <span class="ss-count">${unlinkedRows.length}</span> 枚 · 未关联机台</span>
      <span class="tbd-chip">条码维度 · 不占阶段位（Q3）</span>
      <span class="ss-hint">${stripActive ? "点击取消筛选" : "点击筛选清单"}</span>`;
  }

  /* ───────── 清单表格 ───────── */
  function skeletonRows() {
    let html = "";
    for (let i = 0; i < 6; i++) html += `<tr class="skel-row"><td colspan="11"><div class="skel" style="width:${72 + (i % 4) * 6}%"></div></td></tr>`;
    $("#table-body").innerHTML = html;
  }

  function bizCell(r) {
    return r.bizType ? `<span class="tag ${BIZ_TAG[r.bizType]}">${r.bizType}</span>` : `<span class="dash">—</span>`;
  }

  function renderRows(rows) {
    if (!rows.length) {
      $("#table-body").innerHTML = `
        <tr><td colspan="11" class="empty-cell">
          <div class="empty-box">${icon("inbox", 34)}
            <span>没有符合条件的机台 SN，试试放宽筛选条件</span>
            <button type="button" class="btn btn-ghost" id="btn-empty-reset">清空筛选</button>
          </div>
        </td></tr>`;
      const b = $("#btn-empty-reset");
      if (b) b.addEventListener("click", resetFilters);
      return;
    }
    $("#table-body").innerHTML = rows.map((r) => {
      const st = stageOf(r.stage);
      const repairChip = r.repair ? `<span class="tag-repair">${icon("wrench", 11)}维修中</span>` : "";
      const pendChips = (r.pending || []).map((p) => `<span class="pend-tag">${icon("triangle-alert", 11)}${p.label}</span>`).join("");
      let owner;
      if (!r.owner || r.owner.type === "none") owner = `<span class="dash">—（未关联机台）</span>`;
      else if (r.owner.type === "warehouse") owner = `<div>${r.owner.warehouse}</div><span class="cell-sub">${r.stage === 1 ? "生产现场" : "在库位置"}</span>`;
      else owner = `<div>${r.owner.store}</div><span class="cell-sub">${r.owner.customer}</span>`;
      return `
      <tr data-sn="${r.sn}" title="查看 ${r.sn} 详情">
        <td><span class="sn-code">${r.sn}</span></td>
        <td>${r.machineName || `<span class="dash">—（未关联）</span>`}</td>
        <td>${r.k3 ? `<span class="mono">${r.k3}</span>` : `<span class="dash">—</span>`}</td>
        <td><span class="tag ${st.tag}">${st.name}</span>${repairChip}${pendChips}</td>
        <td><span class="mono">${r.sourceDocNo}</span></td>
        <td>${r.sourceDocType}</td>
        <td>${r.printed ? `<span class="tag tg-st3">已打印</span>` : `<span class="tag tg-st0">未打印</span>`}</td>
        <td>${r.createdAt}</td>
        <td>${bizCell(r)}</td>
        <td>${owner}</td>
        <td class="td-op"><button type="button" class="btn btn-ghost btn-view">${icon("eye", 13)}查看</button></td>
      </tr>`;
    }).join("");
  }

  async function refresh() {
    state.loading = true;
    skeletonRows();
    renderKanban();
    updateCountLabel(null);
    const res = await window.API.fetchSnRecords({ ...state.filters });
    state.loading = false;
    renderRows(res.data);
    updateCountLabel(res.total);
  }

  function updateCountLabel(n) {
    if (n === null) { $("#count-text").innerHTML = `加载中…`; return; }
    $("#count-text").innerHTML = `共 <b>${n}</b> 条`;
  }

  /* ───────── 只读详情抽屉 ───────── */
  function infoItem(label, val, wide = false, sub = "") {
    return `<div class="info-item ${wide ? "wide" : ""}">
      <div class="info-label">${label}</div>
      <div class="info-val">${val}</div>
      ${sub ? `<div class="info-val sub-note">${sub}</div>` : ""}
    </div>`;
  }
  const dash = `<span class="dash">—</span>`;

  function renderTimeline(events) {
    return `<div class="timeline">` + events.map((ev) => {
      const meta = EVENT_META[ev.t] || ["info", "ev-gray"];
      const docPart = ev.docNo
        ? `<span>${ev.docType}</span><button type="button" class="doc-link" data-doc="${ev.docNo}" data-sys="${ev.sys}">${ev.docNo}${icon("external-link", 11)}</button>`
        : "";
      const place = ev.place && ev.place !== "—" ? `<span>· ${ev.place}</span>` : "";
      // 单据摘要：直接平铺展示（不弹浮层）
      const facts = (ev.facts && ev.facts.length)
        ? `<div class="tl-facts">${ev.facts.map((f) => `<div class="tf"><span class="fk">${f.k}</span><span class="fv">${f.v}</span></div>`).join("")}</div>`
        : "";
      // 变更前后对比（旧值 → 新值）
      const diffs = (ev.diff && ev.diff.length)
        ? `<div class="tl-diffs">${ev.diff.map((d) => `<span class="diff-chip"><b>${d.label}</b><span class="mono">${d.from}</span><span class="arrow">→</span><span class="mono">${d.to}</span></span>`).join("")}</div>`
        : "";
      const approval = ev.approval
        ? `<div class="tl-approval">${icon("circle-check", 13)}<span>${ev.approval.state} · 审批人 ${ev.approval.by} · ${ev.approval.time}</span></div>`
        : "";
      return `
      <div class="tl-item">
        <span class="tl-dot ${meta[1]}">${icon(meta[0], 12)}</span>
        <div class="tl-title-row"><span class="tl-action">${ev.t}</span><span class="tl-time">${ev.time}</span></div>
        <div class="tl-meta">${docPart}${place}<span class="sys-chip">${ev.sys}</span></div>
        ${facts}${diffs}
        ${ev.note ? `<div class="tl-note">${ev.note}</div>` : ""}
        ${ev.extra ? `<div class="tl-extra">${ev.extra}</div>` : ""}
        ${approval}
      </div>`;
    }).join("") + `</div>`;
  }

  async function openDrawer(sn) {
    const res = await window.API.fetchSnDetail(sn);
    if (res.code !== 0 || !res.data) { toast("未找到该 SN 记录", "info"); return; }
    const r = res.data;
    const st = stageOf(r.stage);

    let ownerVal, ownerSub;
    if (!r.owner || r.owner.type === "none") { ownerVal = `—（未关联机台）`; ownerSub = "条码尚未关联机台"; }
    else if (r.owner.type === "warehouse") { ownerVal = r.owner.warehouse; ownerSub = r.stage === 1 ? "生产现场 · 未入库" : "机台在库 · 非客户门店归属"; }
    else { ownerVal = r.owner.store; ownerSub = `客户：${r.owner.customer}`; }

    const pendBanner = (r.pending && r.pending.length)
      ? `<div class="d-pend">${icon("triangle-alert", 15)}<span><b>悬置提示</b> · ${r.pending.map((p) => `<b>${p.label}</b>`).join("")} —— 由同步数据推导，仅亮灯提示，处理请到对应源系统</span></div>`
      : "";
    const repairBanner = r.repair
      ? `<div class="d-repair">${icon("wrench", 15)}<span><b>维修中</b> · 维修工单 <span class="mono">${r.repair.wo}</span>（${r.repair.since} 起）· 返厂维修期间当前归属保持原门店，位置另记「${r.repair.place}」（Q2 口径）</span></div>`
      : "";

    $("#drawer-inner").innerHTML = `
      <div class="d-head">
        <div style="min-width:0">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <span class="d-sn">${r.sn}</span>
            <button type="button" class="copy-btn" id="btn-copy-sn">${icon("copy", 12)}复制 SN</button>
          </div>
          <div class="d-tags">
            <span class="tag ${st.tag}">${st.name}</span>
            ${r.bizType ? `<span class="tag ${BIZ_TAG[r.bizType]}">${r.bizType}</span>` : (r.stage === 0 ? `` : `<span class="tag-plain">业务类型 —</span>`)}
            ${r.repair ? `<span class="tag-repair">${icon("wrench", 11)}维修中</span>` : ""}
            <span class="sys-chip">源单 ${r.sourceDocNo}</span>
          </div>
        </div>
        <button type="button" class="d-close" id="btn-drawer-close" aria-label="关闭详情">${icon("x", 17)}</button>
      </div>
      ${pendBanner}${repairBanner}
      <section class="d-sec">
        <h3 class="d-sec-title">${icon("list", 15)}基础信息</h3>
        <div class="info-grid">
          ${infoItem("号段 / 批次", r.batch)}
          ${infoItem("机台名称", r.machineName || dash)}
          ${infoItem("机台 K3 编码", r.k3 ? `<span class="mono">${r.k3}</span>` : dash)}
          ${infoItem("主板序列号", r.mainboard ? `<span class="mono">${r.mainboard}</span>` : dash)}
          ${infoItem("智联宝", r.zlb ? `<span class="mono">${r.zlb}</span>` : (r.stage === 0 ? dash : `<span class="mono">—</span><span class="sub-note">未绑定 · 出货扫码时补绑（5.4）</span>`))}
          ${infoItem("OA 合同编号", r.oaContract ? `<span class="mono">${r.oaContract}</span>` : dash)}
          ${infoItem("过保日期", r.warrantyEnd || dash)}
          ${infoItem("K3 业务员", r.salesman || dash)}
          ${infoItem("当前阶段", st.name)}
          ${infoItem("是否打印", r.printed ? "已打印" : "未打印")}
          ${infoItem("出库日期", r.outboundDate || dash)}
          ${infoItem("创建时间", r.createdAt)}
          ${infoItem("当前归属", ownerVal, true, ownerSub)}
        </div>
      </section>
      <section class="d-sec">
        <h3 class="d-sec-title">${icon("history", 15)}生命周期记录 · ${r.events.length} 条（时间倒序 · 凭证直显）</h3>
        ${renderTimeline(r.events)}
      </section>
      <div class="d-foot">${icon("info", 14)}<span>本页只读：生成条码、调整门店、退货 / 维修 / 报废等流程均请在对应源系统发起与纠错；点击单号可跳转源系统页面查看明细。</span></div>
    `;

    $("#btn-copy-sn").addEventListener("click", () => copyText(r.sn));
    $("#btn-drawer-close").addEventListener("click", closeDrawer);
    $("#drawer-inner").querySelectorAll(".doc-link").forEach((el) =>
      el.addEventListener("click", () => toast(`演示：将跳转至「${el.dataset.sys}」打开单据 ${el.dataset.doc}（跳转地址规则与权限待确认）`, "external-link"))
    );

    $("#drawer-mask").hidden = false;
    $("#drawer").setAttribute("aria-hidden", "false");
    document.body.classList.add("drawer-open");
    requestAnimationFrame(() => {
      $("#drawer-mask").classList.add("show");
      $("#drawer").classList.add("show");
    });
  }

  let closeTimer = null;
  function closeDrawer() {
    $("#drawer-mask").classList.remove("show");
    $("#drawer").classList.remove("show");
    $("#drawer").setAttribute("aria-hidden", "true");
    document.body.classList.remove("drawer-open");
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => { $("#drawer-mask").hidden = true; }, 260);
  }

  function copyText(text) {
    const done = () => toast(`已复制：${text}`);
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done).catch(done); return; }
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) { /* 原型环境忽略 */ }
    document.body.removeChild(ta); done();
  }

  /* ───────── 导出（当前筛选结果 → CSV） ───────── */
  function exportCSV() {
    const rows = window.SNQuery.filterRecords(window.DB.records, state.filters);
    const header = ["SN码", "机台名称", "机台K3编码", "当前阶段", "源单号", "源单类型", "是否打印", "创建时间", "业务类型", "当前归属", "悬置提示"];
    const lines = rows.map((r) => [
      r.sn, r.machineName || "", r.k3 || "", stageOf(r.stage).name, r.sourceDocNo, r.sourceDocType,
      r.printed ? "已打印" : "未打印", r.createdAt, r.bizType || "", ownerText(r),
      (r.pending || []).map((p) => p.label).join("；"),
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
    const csv = "\uFEFF" + header.join(",") + "\n" + lines.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    a.href = URL.createObjectURL(blob);
    a.download = `机台SN生命周期清单_${stamp}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
    toast(`已导出 ${rows.length} 条记录`);
  }

  /* ───────── 筛选 ───────── */
  function applyFilter(key, value) {
    state.filters[key] = value;
    if (key === "stage") renderKanban();
    refresh();
    if (MORE_KEYS.includes(key)) updateMoreBadge();
  }

  function updateMoreBadge() {
    const n = MORE_KEYS.filter((k) => state.filters[k] !== "").length;
    const badge = $("#more-badge");
    badge.hidden = n === 0;
    badge.textContent = n;
  }

  function resetFilters() {
    Object.keys(state.filters).forEach((k) => { state.filters[k] = ""; });
    Object.values(FILTER_IDS).forEach((id) => { const el = $("#" + id); if (el) el.value = ""; });
    renderKanban();
    refresh();
    updateMoreBadge();
  }

  function toggleMore(force) {
    state.moreOpen = force !== undefined ? force : !state.moreOpen;
    $("#filter-more").hidden = !state.moreOpen;
    $("#btn-more").setAttribute("aria-expanded", String(state.moreOpen));
    $("#btn-more").classList.toggle("btn-more-open", state.moreOpen);
  }

  /* ───────── 事件绑定 ───────── */
  function bind() {
    // 常显 + 更多筛选控件
    Object.entries(FILTER_IDS).forEach(([key, id]) => {
      const el = $("#" + id);
      const ev = el.tagName === "SELECT" ? "change" : "input";
      el.addEventListener(ev, () => applyFilter(key, el.value.trim()));
    });

    // 阶段看板卡片 = 筛选入口（点击切换，再点取消）
    $("#kanban").addEventListener("click", (e) => {
      const card = e.target.closest(".stage-card");
      if (!card) return;
      const id = card.dataset.stage;
      const next = String(state.filters.stage) === id ? "" : id;
      state.filters.stage = next;
      $("#f-stage").value = next;
      renderKanban();
      refresh();
    });

    // 条码剥离条 = 未启用条码筛选入口
    $("#stage-strip").addEventListener("click", () => {
      const next = String(state.filters.stage) === "0" ? "" : "0";
      state.filters.stage = next;
      $("#f-stage").value = next;
      renderKanban();
      refresh();
    });

    // 更多筛选展开 / 重置 / 导出
    $("#btn-more").addEventListener("click", () => toggleMore());
    $("#btn-reset").addEventListener("click", resetFilters);
    $("#btn-export").addEventListener("click", exportCSV);

    // 行点击 / 空态重置（事件委托）
    $("#table-body").addEventListener("click", (e) => {
      if (e.target.closest("#btn-empty-reset")) return;
      const tr = e.target.closest("tr[data-sn]");
      if (tr) openDrawer(tr.dataset.sn);
    });

    // 抽屉关闭：遮罩 + ESC
    $("#drawer-mask").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); });
  }

  /* ───────── 下拉选项填充 ───────── */
  function fillSelects() {
    const opt = (v, label) => `<option value="${v}">${label}</option>`;
    const all = (label) => `<option value="">${label}</option>`;
    const M = window.META;
    $("#f-machine").innerHTML = all("全部机台") + M.machines.map((v) => opt(v, v)).join("");
    $("#f-store").innerHTML = all("全部门店") + M.stores.map((v) => opt(v, v)).join("");
    $("#f-customer").innerHTML = all("全部客户") + M.customers.map((v) => opt(v, v)).join("");
    $("#f-stage").innerHTML = all("全部阶段") + opt("0", "未启用条码（条码维度）") + STAGES.map((s) => opt(s.id, `${s.id} · ${s.name}`)).join("");
    $("#f-biztype").innerHTML = all("全部类型") + M.bizTypes.map((v) => opt(v, v)).join("");
    $("#f-doctype").innerHTML = all("全部源单类型") + M.sourceDocTypes.map((v) => opt(v, v)).join("");
    $("#f-printed").innerHTML = all("全部") + opt("true", "已打印") + opt("false", "未打印");
    $("#f-salesman").innerHTML = all("全部业务员") + M.salesmen.map((v) => opt(v, v)).join("");
    $("#f-warehouse").innerHTML = all("全部仓库") + M.warehouses.map((v) => opt(v, v)).join("");
  }

  /* ───────── 启动 ───────── */
  fillSelects();
  bind();
  refresh();
})();
