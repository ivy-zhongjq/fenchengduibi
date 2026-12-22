// app.js —— 状态与视图。所有数据经由 api.js 获取，页面不直接读取 DB。
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = { sn: '', flowStatus: '', machineStatus: '', page: 1, pageSize: 8, total: 0, list: [], loading: false, current: null };

/* ---------- 工具 ---------- */
function tag(tone, text, plain) {
  return `<span class="tag ${plain ? 'plain' : 'tone-' + tone}"><i class="tag-dot"></i>${esc(text)}</span>`;
}
function flowTag(key) { const f = FLOW_STATUS[key]; return tag(f.tone, f.label); }
function machineTag(ms) { return ms ? tag('', MACHINE_STATUS[ms], true) : '<span class="dash">—</span>'; }
function fillSelect(id, obj, formatter) {
  const el = $(id);
  Object.keys(obj).forEach((k) => { const o = document.createElement('option'); o.value = k; o.textContent = formatter(obj[k]); el.appendChild(o); });
}

/* ---------- 列表 ---------- */
async function load() {
  state.loading = true;
  renderSkeleton();
  const res = await fetchSnList({ sn: state.sn, flowStatus: state.flowStatus, machineStatus: state.machineStatus, page: state.page, pageSize: state.pageSize });
  state.loading = false;
  state.list = res.data.list;
  state.total = res.data.total;
  renderTable();
  renderPager();
}

function renderSkeleton() {
  const row = `<tr class="skeleton">${'<td><div class="sk"></div></td>'.repeat(8)}</tr>`;
  $('#tbody').innerHTML = row.repeat(5);
  $('#pager').innerHTML = '';
}

function renderTable() {
  const tbody = $('#tbody');
  $('#totalText').textContent = `共 ${state.total} 条`;
  if (!state.list.length) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>
      没有符合条件的 SN<br><span style="font-size:12px">换个条件试试，或点击“重置”</span></div></td></tr>`;
    return;
  }
  tbody.innerHTML = state.list.map((it) => {
    return `<tr data-sn="${it.sn}" tabindex="0" aria-label="查看 ${it.sn} 详情">
      <td class="mono sn-cell">${esc(it.sn)}</td>
      <td><div class="cell-main">${esc(it.name)}</div><div class="cell-sub mono">${esc(it.code)}</div></td>
      <td>${flowTag(it.flowStatus)}</td>
      <td>${machineTag(it.machineStatus)}</td>
      <td>${it.customer ? esc(it.customer) : '<span class="dash">—</span>'}</td>
      <td>${it.store ? esc(it.store) : '<span class="dash">—</span>'}</td>
      <td class="mono cell-sub">${esc(it.updatedAt)}</td>
      <td>${tag('blue', '查看详情')}</td>
    </tr>`;
  }).join('');
}

function renderPager() {
  const pages = Math.max(1, Math.ceil(state.total / state.pageSize));
  const btn = (p, label, dis) => `<button type="button" data-page="${p}" ${dis ? 'disabled' : ''} class="${p === state.page ? 'active' : ''}">${label}</button>`;
  let nums = '';
  for (let p = 1; p <= pages; p++) nums += btn(p, p, false);
  $('#pager').innerHTML = `
    <span>第 ${state.page} / ${pages} 页 · 每页 ${state.pageSize} 条</span>
    <div class="pager-btns">
      <button type="button" data-page="${state.page - 1}" ${state.page <= 1 ? 'disabled' : ''} aria-label="上一页"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></button>
      ${nums}
      <button type="button" data-page="${state.page + 1}" ${state.page >= pages ? 'disabled' : ''} aria-label="下一页"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></button>
    </div>`;
}

/* ---------- 详情抽屉 ---------- */
function kv(pairs) {
  return `<dl class="kv">${pairs.map(([k, v, mono]) => `<dt>${esc(k)}</dt><dd class="${mono ? 'mono' : ''}">${v ? esc(v) : '<span class="dash">—</span>'}</dd>`).join('')}</dl>`;
}

async function openDrawer(sn) {
  const res = await fetchSnDetail(sn);
  if (!res.data) return;
  state.current = res.data;
  renderDetail();
  const mask = $('#drawerMask'), drawer = $('#drawer');
  mask.hidden = false; drawer.hidden = false;
  requestAnimationFrame(() => { mask.classList.add('open'); drawer.classList.add('open'); });
}

function closeDrawer() {
  const mask = $('#drawerMask'), drawer = $('#drawer');
  mask.classList.remove('open'); drawer.classList.remove('open');
  setTimeout(() => { mask.hidden = true; drawer.hidden = true; }, 250);
}

function renderDetail() {
  const item = state.current;
  const flow = getFlow(item), ms = getMachineStatus(item);
  const last = item.records[item.records.length - 1];
  const reached = new Set(item.records.map((r) => r.step));
  const first = item.records[0];

  $('#dSn').textContent = item.sn;
  $('#dSub').textContent = `${item.name} · ${item.code}`;
  $('#dTags').innerHTML = flowTag(flow) + (ms ? machineTag(ms) : '');

  const steps = STEPS.map((label, i) => {
    const n = i + 1;
    return `<div class="step ${reached.has(n) ? 'reached' : ''} ${n === last.step ? 'current' : ''}"><span class="step-dot">${n}</span>${label}</div>`;
  }).join('');

  const c = item.current;
  const outboundCount = item.records.filter((r) => r.step === 4).length;
  const records = item.records.map((r, i) => {
    const chips = r.fields.map(([k, v]) => `<span class="chip ${/序列号|单号|订单号|编号|编码/.test(k) ? 'mono' : ''}">${esc(k)}<b>${esc(v)}</b></span>`).join('');
    return `<li class="tl-item ${i === item.records.length - 1 ? 'current' : ''}">
      <span class="tl-dot">${r.step}</span>
      <div class="tl-head"><span class="tl-title">${r.title}</span>${r.sub ? `<span class="tl-sub">${r.sub}</span>` : ''}<span class="tl-time">${r.time}</span></div>
      <div class="tl-meta">操作人 ${esc(r.operator)} · 数据来源 ${esc(r.source)}</div>
      <div class="chips">${chips}</div>
    </li>`;
  }).join('');

  $('#drawerBody').innerHTML = `
    <div class="sec"><div class="sec-title">流转进度</div><div class="steps">${steps}</div></div>
    <div class="sec"><div class="sec-title">基本信息</div>${kv([
      ['机台编码', item.code, 1], ['机台名称', item.name],
      ['单据类型', first.fields[0][1]], ['订单号', first.fields[1][1], 1], ['创建时间', first.time, 1],
    ])}</div>
    <div class="sec"><div class="sec-title">当前绑定</div>${kv([
      ['主板序列号', c.board, 1], ['智联宝序列号', c.dongle, 1],
      ['客户', c.customer], ['门店', c.store], ['业务员', c.salesman],
      ['OA 合同编号', c.contract, 1], ['最近出库单号', c.outboundNo, 1],
    ])}${outboundCount > 1 ? `<p class="muted" style="margin-top:10px;font-size:12px">该 SN 已出库 ${outboundCount} 次，每次出库的绑定见下方流转记录。</p>` : ''}</div>
    <div class="sec"><div class="sec-title">流转记录</div><ol class="timeline">${records}</ol></div>`;
}

/* ---------- 事件 ---------- */
function applyFilters(goFirst = true) {
  if (goFirst) state.page = 1;
  state.sn = $('#fSn').value;
  state.flowStatus = $('#fFlow').value;
  state.machineStatus = $('#fMachine').value;
  load();
}

fillSelect('#fFlow', FLOW_STATUS, (f) => f.label);
fillSelect('#fMachine', MACHINE_STATUS, (v) => v);

$('#btnSearch').addEventListener('click', () => applyFilters());
$('#fSn').addEventListener('keydown', (e) => { if (e.key === 'Enter') applyFilters(); });
$('#fFlow').addEventListener('change', () => applyFilters());
$('#fMachine').addEventListener('change', () => applyFilters());
$('#btnReset').addEventListener('click', () => { $('#fSn').value = ''; $('#fFlow').value = ''; $('#fMachine').value = ''; applyFilters(); });

$('#tbody').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-sn]'); if (tr) openDrawer(tr.dataset.sn); });
$('#tbody').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const tr = e.target.closest('tr[data-sn]'); if (tr) { e.preventDefault(); openDrawer(tr.dataset.sn); }
});
$('#pager').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-page]'); if (!b || b.disabled) return;
  state.page = Number(b.dataset.page); load();
});

$('#btnClose').addEventListener('click', closeDrawer);
$('#drawerMask').addEventListener('click', closeDrawer);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#drawer').hidden) closeDrawer(); });

load();
