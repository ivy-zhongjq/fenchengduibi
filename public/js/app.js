/*!
 * 分成对比工具 - 页面逻辑
 * 负责页面渲染、行内编辑、筛选统计、弹窗提示和浏览器本地保存。
 */
(function (global) {
  'use strict';

  const L = global.SC.logic;
  const IO = global.SC.io;
  const doc = global.document;

  // 是否对应各个选项在列表和统计中使用的颜色
  const STATUS_CLASS = {
    '改已收款': 'st-change',
    '改分成款': 'st-change',
    '改分成类型': 'st-change',
    '改门店名称': 'st-change',
    '漏（补整条数据）': 'st-miss',
    '改业务员': 'st-change',
    '改客户名称': 'st-change',
  };
  STATUS_CLASS[L.MATCHED] = 'st-match';
  STATUS_CLASS[L.NO_LEDGER] = 'st-noinput';
  STATUS_CLASS[''] = 'st-empty';
  const PENDING_LABEL = '未选择';
  const SEARCH_FIELDS = ['门店名称', '客户名称', '业务员'];

  // 是否对应文字对应的颜色；多选的几项颜色相同，取第一项即可
  function statusClass(status) {
    const list = L.statusList(status);
    return list.length ? STATUS_CLASS[list[0]] : STATUS_CLASS[''];
  }

  // ---------- 本地保存 ----------
  // 数据保存在当前浏览器：优先用 IndexedDB，不可用时改用 localStorage。

  const storage = (function () {
    const KEY = 'split-compare:state:v1';
    let db = null;

    function openDb() {
      return new Promise((resolve) => {
        if (!global.indexedDB) return resolve(null);
        let req;
        try {
          req = global.indexedDB.open('split-compare', 1);
        } catch (e) {
          return resolve(null);
        }
        req.onupgradeneeded = function () {
          this.result.createObjectStore('kv');
        };
        req.onsuccess = function () {
          resolve(this.result);
        };
        req.onerror = function () {
          resolve(null);
        };
      });
    }

    function run(mode, action) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction('kv', mode);
        action(tx.objectStore('kv'));
        tx.oncomplete = function () {
          resolve();
        };
        tx.onerror = function () {
          reject(tx.error);
        };
        tx.onabort = function () {
          reject(tx.error);
        };
      });
    }

    function readDb() {
      return new Promise((resolve, reject) => {
        const req = db.transaction('kv', 'readonly').objectStore('kv').get(KEY);
        req.onsuccess = function () {
          resolve(req.result);
        };
        req.onerror = function () {
          reject(req.error);
        };
      });
    }

    return {
      async init() {
        db = await openDb();
      },
      async load() {
        if (db) {
          try {
            const saved = await readDb();
            if (saved) return saved;
          } catch (e) {
            db = null;
          }
        }
        try {
          const raw = global.localStorage.getItem(KEY);
          return raw ? JSON.parse(raw) : null;
        } catch (e) {
          return null;
        }
      },
      async save(state) {
        if (db) {
          try {
            await run('readwrite', (store) => store.put(state, KEY));
            return true;
          } catch (e) {
            db = null;
          }
        }
        try {
          global.localStorage.setItem(KEY, JSON.stringify(state));
          return true;
        } catch (e) {
          return false;
        }
      },
    };
  })();

  // ---------- 状态 ----------

  let state = L.emptyState();
  // 月份筛选支持多选：month 保存所选月份的筛选键数组，空数组=全部；
  // dupAmount=true 时只显示金额重复的行
  const filters = { type: '', month: [], status: '', check: '', q: '', dupAmount: false };
  // 批量删除的选中行（pair id），跨筛选和重绘保留
  const selection = new Set();
  // 记录与行的索引：lm / zm 是记录 id 到记录，pm 是行 id 到行
  const index = { lm: new Map(), zm: new Map(), pm: new Map() };
  let view = [];
  let saveTimer = 0;
  // 页签：detail=对比明细，summary=业务员汇总。汇总页有自己的月份筛选和 TOP10 排序方式
  let currentPage = 'detail';
  let sumTopMode = 'outstanding';
  // 月份多选筛选组件（明细页与汇总页各一个），在 bind 时创建
  let detailMonthFilter = null;
  let sumMonthFilter = null;

  const $ = (id) => doc.getElementById(id);
  const els = {
    tbody: $('tbody'),
    table: $('table'),
    scroll: $('tableScroll'),
    stats: $('stats'),
    notice: $('notice'),
    empty: $('empty'),
    fType: $('fType'),
    fMonthField: $('fMonthField'),
    fMonthFace: $('fMonthFace'),
    fStatus: $('fStatus'),
    fStatusFace: $('fStatusFace'),
    fCheck: $('fCheck'),
    fSearch: $('fSearch'),
    exportBtn: $('btnExport'),
    exportCount: $('exportCount'),
    saveState: $('saveState'),
    toasts: $('toasts'),
    tpl: $('rowTpl'),
    storeMapState: $('storeMapState'),
    storeMapStateText: $('storeMapStateText'),
    btnDelSelected: $('btnDelSelected'),
    delSelCount: $('delSelCount'),
    btnBulkStatus: $('btnBulkStatus'),
    bulkSelCount: $('bulkSelCount'),
    btnDelZero: $('btnDelZero'),
    delZeroCount: $('delZeroCount'),
    btnDupAmount: $('btnDupAmount'),
    dupCount: $('dupCount'),
    mapTpl: $('mapRowTpl'),
    typeTpl: $('typeRowTpl'),
    tabDetail: $('tabDetail'),
    tabSummary: $('tabSummary'),
    pageDetail: $('pageDetail'),
    pageSummary: $('pageSummary'),
    sumMonthField: $('sumMonthField'),
    sumMonthFace: $('sumMonthFace'),
    sumNote: $('sumNote'),
    sumCards: $('sumCards'),
    sumTable: $('sumTable'),
    sumTableBody: $('sumTableBody'),
    sumTableCount: $('sumTableCount'),
    sumEmpty: $('sumEmpty'),
    sumTopTitle: $('sumTopTitle'),
    sumTopTip: $('sumTopTip'),
    sumTopOutstanding: $('sumTopOutstanding'),
    sumTopReceived: $('sumTopReceived'),
    sumTopList: $('sumTopList'),
  };

  const numberFormat = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function el(tag, className, text) {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function fmtAmount(v) {
    if (v === null || v === undefined || v === '') return '';
    return typeof v === 'number' ? numberFormat.format(v) : String(v);
  }

  // 带正负号的差额，0 显示为 “0”
  function signed(n, format) {
    const v = L.round2(n);
    if (v === 0) return '0';
    return (v > 0 ? '+' : '−') + format(Math.abs(v));
  }

  function reindex() {
    const maps = L.recordMaps(state);
    index.lm = maps.lm;
    index.zm = maps.zm;
    index.pm = new Map(state.pairs.map((p) => [p.id, p]));
  }

  function recordOf(side, id) {
    return (side === 'ledger' ? index.lm : index.zm).get(id);
  }

  function saveSoon() {
    global.clearTimeout(saveTimer);
    saveTimer = global.setTimeout(persist, 300);
  }

  function saveNow() {
    global.clearTimeout(saveTimer);
    persist();
  }

  async function persist() {
    const ok = await storage.save(state);
    if (ok) {
      els.saveState.textContent = '已自动保存 ' + new Date().toLocaleTimeString('zh-CN', { hour12: false });
      els.saveState.classList.remove('is-error');
    } else {
      els.saveState.textContent = '保存失败，请先导出结果';
      els.saveState.classList.add('is-error');
    }
  }

  // ---------- 渲染 ----------

  function render() {
    const hasData = state.pairs.length > 0;
    els.empty.hidden = hasData;
    els.scroll.hidden = !hasData;
    renderOptions();
    refresh();
    updateSticky();
  }

  // 筛选条件或数据变化后，重新计算列表、统计和导出条数
  function refresh() {
    view = L.sortPairs(state, L.filterPairs(state, state.pairs, filters));
    if (filters.dupAmount) {
      // 只看金额重复的行：与其它筛选条件叠加（重复判定也在同一范围内算），
      // 同组（同类型同月同金额）的行排在一起展示
      const dup = L.findDuplicateAmountPairs(state, view);
      view = L.sortByDupGroups(state, view.filter((p) => dup.has(p.id)));
    }
    renderStats();
    renderTable();
    renderNotice();
    updateExport();
    updateZeroButton();
    updateDupButton();
    fitScroll();
    // 数据变化时汇总页跟着刷新（页签在明细页时不渲染，切过去时再算）
    if (currentPage === 'summary') renderSummary();
  }

  // ---------- 页签与业务员汇总 ----------

  function switchPage(page) {
    if (currentPage === page) return;
    currentPage = page;
    // 月份筛选面板挂在 body 上不会随页面隐藏，切页时先收起，避免两个面板同时开着互相干扰
    if (detailMonthFilter) detailMonthFilter.close();
    if (sumMonthFilter) sumMonthFilter.close();
    const isSum = page === 'summary';
    els.pageDetail.hidden = isSum;
    els.pageSummary.hidden = !isSum;
    els.tabDetail.classList.toggle('is-active', !isSum);
    els.tabDetail.setAttribute('aria-selected', String(!isSum));
    els.tabSummary.classList.toggle('is-active', isSum);
    els.tabSummary.setAttribute('aria-selected', String(isSum));
    if (isSum) {
      renderSummary();
    } else {
      // 回到明细页时表格高度按当前视口重新计算
      closePopover();
      updateSticky();
      fitScroll();
    }
  }

  function renderSummary() {
    // 先同步月份选项（与明细页一致），再按当前所选月份聚合（数组，空=全部月份）
    sumMonthFilter.sync(L.filterOptions(state).months);
    const keys = sumMonthFilter.keys();
    const s = L.salesSummary(state, keys);
    renderSumCards(s);
    renderSumTable(s);
    renderSumTop(s);
    els.sumNote.textContent = keys.length ? '当前统计：' + sumMonthFilter.text() : '当前统计：全部月份';
  }

  function ratePct(rate) {
    if (rate === null || rate === undefined || !Number.isFinite(rate)) return null;
    return Math.round(rate * 1000) / 10;
  }

  function fmtRate(rate) {
    const pct = ratePct(rate);
    return pct === null ? '—' : pct + '%';
  }

  function rateBar(rate, cls) {
    const wrap = el('div', 'rate-bar' + (cls ? ' ' + cls : ''));
    const fill = el('div', 'rate-fill');
    const pct = ratePct(rate);
    if (pct === null) {
      fill.classList.add('is-none');
      fill.style.width = '100%';
    } else {
      fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
      fill.classList.toggle('is-full', pct >= 100);
      fill.classList.toggle('is-low', pct < 60);
    }
    wrap.appendChild(fill);
    return wrap;
  }

  function renderSumCards(s) {
    const t = s.totals;
    const note = t.zhishuOnly.count
      ? [[ '仅有智数数据', t.zhishuOnly.count + ' 行 · ' + numberFormat.format(t.zhishuOnly.income) + ' 元（未计入）' ]]
      : [];
    const cards = [
      statCard('stat-ledger', '分成总额', numberFormat.format(t.income), [
        ['计入行数', t.count + ' 行'],
        ['业务员', t.salesCount + ' 人'],
      ]),
      statCard('stat-zhishu', '已收款总额', numberFormat.format(t.received), [
        ['整体完成率', fmtRate(t.rate)],
      ]),
      statCard('stat-diff', '欠款总额', numberFormat.format(t.outstanding), [
        ['有欠款', s.sales.filter((x) => x.outstanding > 0).length + ' 人'],
      ]),
    ];
    // 整体回款完成率：带进度条
    const rateCard = el('div', 'stat stat-status stat-rate');
    const head = el('div', 'stat-head');
    head.append(el('span', 'stat-title', '整体回款完成率'), el('span', 'stat-total', fmtRate(t.rate)));
    const body = el('div', 'stat-sub stat-sub-rate');
    body.appendChild(rateBar(t.rate));
    for (const [label, value] of note) {
      const span = el('span', '', label);
      span.appendChild(el('b', '', value));
      body.appendChild(span);
    }
    rateCard.append(head, body);
    els.sumCards.replaceChildren(cards[0], cards[1], cards[2], rateCard);
  }

  // 业务员名旁边“仅有智数数据”的小提示（该业务员名下有只有智数的行时显示）
  function zhishuOnlyChip(item) {
    if (!item.zhishuOnly.count) return null;
    const chip = el('span', 'zonly-chip');
    chip.textContent = '仅智数 ' + numberFormat.format(item.zhishuOnly.income);
    chip.title = item.zhishuOnly.count + ' 行只有智数有数据（' + numberFormat.format(item.zhishuOnly.income) + ' 元），未计入分成金额、欠款和完成率。';
    return chip;
  }

  function renderSumTable(s) {
    const hasSales = s.sales.length > 0;
    els.sumEmpty.hidden = hasSales;
    els.sumTable.hidden = !hasSales;
    els.sumTableCount.textContent = hasSales ? s.sales.length + ' 位业务员' : '';
    const frag = doc.createDocumentFragment();
    for (const item of s.sales) {
      const tr = el('tr');
      const tdName = el('td', 'c-sum-name');
      if (item.name === '（未填写业务员）') {
        tdName.append(el('span', 'sum-name-none', item.name));
      } else {
        const btn = el('button', 'link-btn sum-name');
        btn.type = 'button';
        btn.textContent = item.name;
        btn.title = '点击跳到「对比明细」，按业务员搜索查看TA的行';
        btn.addEventListener('click', () => drillToSales(item.name));
        tdName.appendChild(btn);
      }
      const zchip = zhishuOnlyChip(item);
      if (zchip) tdName.appendChild(zchip);
      tr.appendChild(tdName);
      tr.appendChild(el('td', 'num', String(item.count)));
      tr.appendChild(el('td', 'num', numberFormat.format(item.income)));
      tr.appendChild(el('td', 'num', numberFormat.format(item.received)));
      const tdOut = el('td', 'num', numberFormat.format(item.outstanding));
      if (item.outstanding > 0) tdOut.classList.add('is-neg');
      tr.appendChild(tdOut);
      const tdRate = el('td', 'c-rate');
      const rateWrap = el('div', 'rate-wrap');
      rateWrap.append(rateBar(item.rate), el('span', 'rate-text', fmtRate(item.rate)));
      tdRate.appendChild(rateWrap);
      tr.appendChild(tdRate);
      const tdTypes = el('td', 'c-types');
      const types = el('div', 'type-chips');
      for (const t of item.types) {
        const chip = el('span', 'type-chip');
        chip.textContent = t.display + ' ' + t.count + ' 笔 · ' + numberFormat.format(t.income);
        chip.title = t.display + '：' + t.count + ' 笔，分成 ' + numberFormat.format(t.income) + ' 元，已收款 ' + numberFormat.format(t.received) + ' 元';
        types.appendChild(chip);
      }
      tdTypes.appendChild(types);
      tr.appendChild(tdTypes);
      frag.appendChild(tr);
    }
    els.sumTableBody.replaceChildren(frag);
  }

  function renderSumTop(s) {
    const byOut = sumTopMode === 'outstanding';
    els.sumTopOutstanding.classList.toggle('is-active', byOut);
    els.sumTopOutstanding.setAttribute('aria-pressed', String(byOut));
    els.sumTopReceived.classList.toggle('is-active', !byOut);
    els.sumTopReceived.setAttribute('aria-pressed', String(!byOut));
    els.sumTopTitle.textContent = byOut ? '欠款 TOP10' : '已收款 TOP10';
    els.sumTopTip.textContent = byOut
      ? '按欠款金额从高到低，取前 10 位业务员。'
      : '按已收款金额从高到低，取前 10 位业务员。';
    const list = s.sales
      .filter((x) => (byOut ? x.outstanding > 0 : x.received > 0))
      .sort((a, b) => (byOut ? b.outstanding - a.outstanding : b.received - a.received))
      .slice(0, 10);
    const max = list.length ? Math.max(...list.map((x) => (byOut ? x.outstanding : x.received))) : 0;
    const frag = doc.createDocumentFragment();
    list.forEach((item, i) => {
      const value = byOut ? item.outstanding : item.received;
      const li = el('li', 'top-row');
      li.append(el('span', 'top-rank', String(i + 1)));
      const name = el('span', 'top-name', item.name);
      name.title = '分成 ' + numberFormat.format(item.income) + ' 元，已收款 ' + numberFormat.format(item.received) + ' 元，欠款 ' + numberFormat.format(item.outstanding) + ' 元';
      li.append(name, el('span', 'top-amt', numberFormat.format(value)));
      const bar = el('div', 'top-bar');
      const fill = el('div', 'top-fill' + (byOut ? ' is-neg' : ''));
      fill.style.width = (max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0) + '%';
      bar.appendChild(fill);
      li.appendChild(bar);
      frag.appendChild(li);
    });
    els.sumTopList.replaceChildren(frag);
  }

  // 从汇总页下钻：切回明细页并按业务员搜索（搜索框覆盖门店/客户/业务员，业务员名可命中）
  function drillToSales(name) {
    switchPage('detail');
    filters.q = name;
    els.fSearch.value = name;
    refresh();
    global.scrollTo(0, 0);
  }

  function bindSummary() {
    els.tabDetail.addEventListener('click', () => switchPage('detail'));
    els.tabSummary.addEventListener('click', () => switchPage('summary'));
    sumMonthFilter = createMonthFilter(els.sumMonthField, () => renderSummary());
    els.sumTopOutstanding.addEventListener('click', () => {
      sumTopMode = 'outstanding';
      renderSumTop(L.salesSummary(state, sumMonthFilter.keys()));
    });
    els.sumTopReceived.addEventListener('click', () => {
      sumTopMode = 'received';
      renderSumTop(L.salesSummary(state, sumMonthFilter.keys()));
    });
  }

  function fillSelect(select, options, current) {
    select.replaceChildren(new Option('全部', ''), ...options.map(([value, label]) => new Option(label, value)));
    select.value = options.some((o) => o[0] === current) ? current : '';
    return select.value;
  }

  function renderOptions() {
    const options = L.filterOptions(state);
    filters.type = fillSelect(els.fType, options.types, filters.type);
    detailMonthFilter.sync(options.months);
    filters.month = detailMonthFilter.keys();
  }

  function statCard(cls, title, totalText, items) {
    const card = el('div', 'stat ' + cls);
    const head = el('div', 'stat-head');
    head.append(el('span', 'stat-title', title), el('span', 'stat-total', totalText));
    const sub = el('div', 'stat-sub');
    for (const [label, value, neg] of items) {
      const span = el('span', '', label);
      span.appendChild(el('b', neg ? 'is-neg' : '', value));
      sub.appendChild(span);
    }
    card.append(head, sub);
    return card;
  }

  function statusCard(s) {
    const pending = s.status[''] || 0;
    const card = el('div', 'stat stat-status');
    const head = el('div', 'stat-head');
    const total = s.total === 0 ? '暂无数据' : pending ? pending + ' 行待处理' : '全部已判定';
    head.append(el('span', 'stat-title', '是否对应分布（点击可筛选）'), el('span', 'stat-total', total));
    const chips = el('div', 'chips');
    const list = [[L.NO_STATUS_FILTER, PENDING_LABEL]].concat(L.STATUSES.map((st) => [st, st]));
    for (const [value, label] of list) {
      const status = value === L.NO_STATUS_FILTER ? '' : value;
      const count = s.status[status] || 0;
      const chip = el('button', 'chip ' + STATUS_CLASS[status] + (filters.status === value ? ' is-active' : ''));
      chip.type = 'button';
      chip.dataset.status = value;
      chip.dataset.zero = count ? '0' : '1';
      chip.append(el('span', '', label), el('span', 'n', String(count)));
      chips.appendChild(chip);
    }
    card.append(head, chips);
    card.title = '一行选择了多个选项时，在每个选项中各计 1 次';
    return card;
  }

  function renderStats() {
    const s = L.stats(state, view);
    const count = (n) => String(n);
    els.stats.replaceChildren(
      statCard('stat-ledger', '台账分成', s.ledger.count + ' 条', [
        ['分成对账收入', fmtAmount(s.ledger.income)],
        ['已收款金额', fmtAmount(s.ledger.received)],
      ]),
      statCard('stat-zhishu', '智数分成', s.zhishu.count + ' 条', [
        ['分成对账收入', fmtAmount(s.zhishu.income)],
        ['已收款金额', fmtAmount(s.zhishu.received)],
      ]),
      statCard('stat-diff', '差额（台账 − 智数）', signed(s.ledger.count - s.zhishu.count, count) + ' 条', [
        ['分成对账收入', signed(s.ledger.income - s.zhishu.income, (n) => numberFormat.format(n)), true],
        ['已收款金额', signed(s.ledger.received - s.zhishu.received, (n) => numberFormat.format(n)), true],
      ]),
      statusCard(s)
    );
  }

  function displayValue(field, v) {
    return L.AMOUNT_FIELDS.indexOf(field) >= 0 ? fmtAmount(v) : String(v === null || v === undefined ? '' : v);
  }

  // 高亮的行里，把两边不一致的单元格标出来
  function fillCell(td, rec, field, diffFields) {
    td.classList.toggle('is-empty', !rec);
    td.classList.toggle('is-diff', !!(rec && diffFields && diffFields.has(field)));
    if (!rec) {
      td.textContent = '—';
      td.title = '';
      return;
    }
    const text = displayValue(field, rec[field]);
    td.textContent = text;
    td.title = text;
  }

  function fillRow(tr, pair) {
    const ledger = pair.l !== null ? recordOf('ledger', pair.l) : null;
    const zhishu = pair.z !== null ? recordOf('zhishu', pair.z) : null;
    const list = L.statusList(pair.status);
    const pending = list.length === 0;
    // 还没有选择的行，或者选择了多个选项的行，把两边不一致的单元格标出来
    const diff = ledger && zhishu && (pending || list.length > 1) ? new Set(L.diffFields(ledger, zhishu)) : null;
    tr.className = pending ? 'is-pending' : '';
    tr.dataset.id = pair.id;
    for (let i = 0; i < L.FIELDS.length; i++) {
      const field = L.FIELDS[i];
      // 第 1 格是选择列，台账从第 2 格开始；中间隔了是否对应、是否已核对、备注 4 列，智数从第 12 格开始
      fillCell(tr.children[1 + i], ledger, field, diff);
      fillCell(tr.children[11 + i], zhishu, field, diff);
    }
    const open = pop.pair === pair;
    const pill = tr.querySelector('.status-pill');
    pill.className = 'status-pill ' + statusClass(pair.status) + (open ? ' is-open' : '');
    pill.setAttribute('aria-expanded', String(open));
    // 多个选项各占一段、用顿号连接，放不下时只在选项之间换行
    const labels = list.length ? list : [PENDING_LABEL];
    pill.firstElementChild.replaceChildren(
      ...labels.map((st, i) => el('span', 'status-item', i === labels.length - 1 ? st : st + L.STATUS_SEP))
    );
    const hint = tr.querySelector('.side-hint');
    if (ledger && zhishu) hint.textContent = '';
    else {
      let text = ledger ? '台账有，智数没有' : '智数有，台账没有';
      const near = L.nearMatch(state, pair);
      if (near) text += '；' + near.reason;
      hint.textContent = text;
      hint.title = near ? '另一边有月份相同、门店或客户对得上的数据，但写法不同没有自动配上。可以把另一边这一格改成与这边一致的写法，或把这种写法加进顶栏的对应表。' : '';
    }
    tr.querySelector('.note-input').value = pair.note;
    tr.querySelector('.check-input').checked = !!pair.checked;
    tr.querySelector('.sel-row').checked = selection.has(pair.id);
  }

  function buildRow(pair) {
    const tr = els.tpl.content.firstElementChild.cloneNode(true);
    fillRow(tr, pair);
    return tr;
  }

  function renderTable() {
    closePopover();
    const frag = doc.createDocumentFragment();
    for (const pair of view) frag.appendChild(buildRow(pair));
    if (!view.length) {
      const tr = doc.createElement('tr');
      const td = el('td', 'no-match', '没有符合当前筛选条件的行。');
      td.colSpan = L.FIELDS.length * 2 + 5;
      const reset = el('button', 'link-btn', '重置筛选');
      reset.type = 'button';
      reset.addEventListener('click', resetFilters);
      td.appendChild(reset);
      tr.appendChild(td);
      frag.appendChild(tr);
    }
    els.tbody.replaceChildren(frag);
    // 清掉已经不存在的选中行（单行删除等操作后），再同步全选框和按钮
    for (const id of [...selection]) if (!index.pm.has(id)) selection.delete(id);
    syncSelAll();
    updateDeleteButton();
  }

  // 只刷新某一行，避免整张表重绘
  function refreshRow(pair) {
    const tr = els.tbody.querySelector('tr[data-id="' + pair.id + '"]');
    if (tr) tr.replaceWith(buildRow(pair));
  }

  function renderNotice() {
    const pending = view.reduce((n, p) => n + (L.isPending(p) ? 1 : 0), 0);
    els.notice.hidden = pending === 0;
    if (!pending) return;
    els.notice.replaceChildren(
      el('b', '', pending + ' 行'),
      doc.createTextNode('还没有选择是否对应（黄色高亮）。只有智数有数据的行不会自动判定，请点击该行的“是否对应”进行选择；需要修正数据时，点击单元格可以直接修改——在只有智数的行上改完数据，会自动勾上对应的选项，不用再手动选一遍。')
    );
  }

  function updateExport() {
    els.exportBtn.disabled = view.length === 0;
    els.exportCount.textContent = view.length ? '（' + view.length + ' 行）' : '';
  }

  // 让表格在页面内滚动，表头和筛选条件始终可见
  function fitScroll() {
    if (els.scroll.hidden) return;
    const top = els.scroll.getBoundingClientRect().top;
    els.scroll.style.maxHeight = Math.max(220, global.innerHeight - top - 16) + 'px';
  }

  // 左侧固定列的位置跟随实际列宽
  function updateSticky() {
    const ths = els.table.querySelectorAll('thead tr.cols th');
    els.table.style.setProperty('--w1', ths[0].getBoundingClientRect().width + 'px');
    els.table.style.setProperty('--w2', ths[1].getBoundingClientRect().width + 'px');
  }

  // ---------- 弹窗与提示 ----------

  // wide 用于内容较宽的弹窗（例如带表格的列表）；initialFocus 是打开时聚焦的元素，默认聚焦确定按钮；
  // sticky 为 true 时只能通过按钮关闭，用于编辑中的列表，避免点弹窗外面时丢掉修改。
  function dialog({ title, message, node, okText = '确定', cancelText = '取消', danger = false, wide = false, initialFocus = null, sticky = false }) {
    return new Promise((resolve) => {
      const overlay = el('div', 'overlay');
      const box = el('div', 'dialog' + (wide ? ' dialog-wide' : ''));
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      const body = el('div', 'dialog-body');
      if (node) body.appendChild(node);
      else if (message) body.appendChild(el('p', '', message));
      const actions = el('div', 'dialog-actions');
      const ok = el('button', 'btn ' + (danger ? 'btn-danger' : 'btn-primary'), okText);
      ok.type = 'button';
      let cancel = null;
      if (cancelText !== null) {
        cancel = el('button', 'btn', cancelText);
        cancel.type = 'button';
        actions.appendChild(cancel);
      }
      actions.appendChild(ok);
      box.append(el('h2', '', title), body, actions);
      overlay.appendChild(box);

      let closed = false;
      const close = (value) => {
        if (closed) return;
        closed = true;
        doc.removeEventListener('keydown', onKey);
        overlay.remove();
        resolve(value);
      };
      const onKey = (e) => {
        if (e.key === 'Escape' && !sticky) close(false);
      };
      ok.addEventListener('click', () => close(true));
      if (cancel) cancel.addEventListener('click', () => close(false));
      overlay.addEventListener('mousedown', (e) => {
        if (e.target === overlay && !sticky) close(false);
      });
      doc.addEventListener('keydown', onKey);
      doc.body.appendChild(overlay);
      // 删除类的弹窗默认聚焦“取消”，避免回车误删
      (danger && cancel ? cancel : initialFocus || ok).focus();
    });
  }

  function toast(message, action) {
    const item = el('div', 'toast', message);
    if (action) {
      const button = el('button', 'toast-action', action.label);
      button.type = 'button';
      button.addEventListener('click', () => {
        item.remove();
        action.onClick();
      });
      item.appendChild(button);
    }
    els.toasts.appendChild(item);
    global.setTimeout(() => item.remove(), action ? 8000 : 4000);
  }

  // 没有被接住的脚本报错也用提示亮出来：静默失败最耽误事，看得见才能定位问题。
  // 同一个错误只提示一次，最多提示 5 种，避免连环报错刷屏。
  const reportedErrors = new Set();
  function reportScriptError(text) {
    const key = String(text || '').trim();
    if (!key || reportedErrors.has(key) || reportedErrors.size >= 5) return;
    reportedErrors.add(key);
    toast('页面脚本报错：' + key + '。请把这个提示截图发给开发者。');
  }
  global.addEventListener('error', (e) => {
    if (!e.message && !e.error) return; // 图片、脚本加载失败这类没有信息的事件不提示
    reportScriptError((e.error && e.error.message) || e.message || '未知错误');
  });
  global.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    reportScriptError(r && r.message ? r.message : r === undefined || r === null ? '未知错误' : String(r));
  });

  // ---------- 筛选 ----------

  function resetFilters() {
    filters.type = '';
    filters.month = [];
    detailMonthFilter.reset();
    filters.status = '';
    filters.check = '';
    filters.q = '';
    filters.dupAmount = false;
    els.fSearch.value = '';
    els.fCheck.value = '';
    render();
  }

  // 是否对应筛选框显示的文字和颜色
  function renderStatusFace() {
    const status = filters.status === L.NO_STATUS_FILTER ? '' : filters.status;
    const face = els.fStatusFace;
    face.textContent = filters.status === '' ? '全部' : status || PENDING_LABEL;
    face.className = 'select-face ' + (filters.status === '' ? '' : STATUS_CLASS[status]);
  }

  // ---------- 月份多选筛选 ----------
  // 账单月份支持多选：点开筛选字段弹出复选面板，勾选即生效，面板保持打开可以继续勾选。
  // 没有勾选任何月份时统计全部。selected 保存筛选键（'m:YYYY-MM' 或 't:原文'）。
  function createMonthFilter(anchor, onChange) {
    const face = anchor.querySelector('.month-face');
    const pop = el('div', 'month-pop');
    pop.setAttribute('role', 'group');
    pop.setAttribute('aria-label', '选择账单月份，可多选');
    doc.body.appendChild(pop);
    const picker = { selected: [], options: [], open: false };

    // 按钮上的文字：没有勾选显示“全部”；一两个直接列出；更多显示“xx 等 N 个月”
    function faceText() {
      if (!picker.selected.length) return '全部';
      const names = picker.selected.map((k) => {
        const hit = picker.options.find((o) => o[0] === k);
        return hit ? hit[1] : k.startsWith('m:') ? k.slice(2) : k;
      });
      return names.length <= 2 ? names.join('、') : names[0] + ' 等 ' + names.length + ' 个月';
    }

    function syncFace() {
      face.textContent = faceText();
      face.classList.toggle('is-active', picker.selected.length > 0);
    }

    function renderList() {
      const frag = doc.createDocumentFragment();
      const all = el('button', 'month-opt' + (picker.selected.length ? '' : ' is-on'), '全部月份');
      all.type = 'button';
      all.addEventListener('click', () => {
        picker.selected = [];
        syncFace();
        onChange(picker.selected.slice());
        renderList();
      });
      frag.appendChild(all);
      for (const [value, label] of picker.options) {
        const on = picker.selected.indexOf(value) >= 0;
        const opt = el('button', 'month-opt' + (on ? ' is-on' : ''), label);
        opt.type = 'button';
        opt.dataset.value = value;
        opt.addEventListener('click', () => {
          const i = picker.selected.indexOf(value);
          if (i >= 0) picker.selected.splice(i, 1);
          else picker.selected.push(value);
          // 按选项顺序排列，按钮文字里的月份始终保持从小到大
          picker.selected.sort((a, b) => picker.options.findIndex((o) => o[0] === a) - picker.options.findIndex((o) => o[0] === b));
          syncFace();
          onChange(picker.selected.slice());
          renderList();
        });
        frag.appendChild(opt);
      }
      pop.replaceChildren(frag);
    }

    // 面板挂在按钮下方；下方放不下时往上挪，左右贴边时收进来
    function place() {
      const r = face.getBoundingClientRect();
      const left = Math.max(8, Math.min(r.left, global.innerWidth - pop.offsetWidth - 8));
      let top = r.bottom + 4;
      if (top + pop.offsetHeight > global.innerHeight - 8) top = Math.max(8, r.top - pop.offsetHeight - 4);
      pop.style.left = left + 'px';
      pop.style.top = top + 'px';
    }

    function open() {
      picker.open = true;
      renderList();
      pop.hidden = false;
      place();
      face.classList.add('is-open');
      face.setAttribute('aria-expanded', 'true');
    }

    function close() {
      if (!picker.open) return;
      picker.open = false;
      pop.hidden = true;
      face.classList.remove('is-open');
      face.setAttribute('aria-expanded', 'false');
    }

    face.addEventListener('click', () => (picker.open ? close() : open()));
    // 点面板外面、按 Esc 关闭；页面或表格滚动时面板跟着锚点走，窗口大小变化时重新定位
    doc.addEventListener('pointerdown', (e) => {
      if (picker.open && !pop.contains(e.target) && !face.contains(e.target)) close();
    });
    doc.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && picker.open) {
        face.focus();
        close();
      }
    });
    doc.addEventListener('scroll', () => {
      if (picker.open) place();
    }, true);
    global.addEventListener('resize', () => {
      if (picker.open) place();
    });

    return {
      sync(options) {
        picker.options = options;
        // 数据变化后已经不存在的月份不再保留选择
        picker.selected = picker.selected.filter((k) => options.some((o) => o[0] === k));
        syncFace();
      },
      reset() {
        picker.selected = [];
        syncFace();
      },
      keys: () => picker.selected.slice(),
      text: () => faceText(),
      close,
    };
  }

  function bindFilters() {
    detailMonthFilter = createMonthFilter(els.fMonthField, (keys) => {
      filters.month = keys;
      refresh();
    });
    // 「金额重复」筛选：同一月份+门店+客户+分成对账收入出现多条的行才显示；
    // 没有重复行时点击只提示，不进入筛选状态
    // 「金额重复」筛选：同一分成类型、同一账单月份内分成对账收入相同的出现多条才显示
    // （月租机台类不算）；没有重复行时点击只提示，不进入筛选状态
    els.btnDupAmount.addEventListener('click', () => {
      if (!filters.dupAmount) {
        const others = Object.assign({}, filters, { dupAmount: false });
        const scoped = L.filterPairs(state, state.pairs, others);
        if (!L.findDuplicateAmountPairs(state, scoped).size) {
          toast('当前筛选范围内没有金额重复的行（按分成类型 + 账单月份内相同分成对账收入出现多条判断）');
          return;
        }
      }
      filters.dupAmount = !filters.dupAmount;
      refresh();
    });
    els.fType.addEventListener('change', () => {
      filters.type = els.fType.value;
      refresh();
    });
    els.fCheck.addEventListener('change', () => {
      filters.check = els.fCheck.value;
      refresh();
    });
    els.fStatus.replaceChildren(
      new Option('全部', ''),
      new Option(PENDING_LABEL, L.NO_STATUS_FILTER),
      ...L.STATUSES.map((st) => new Option(st, st))
    );
    els.fStatus.addEventListener('change', () => {
      filters.status = els.fStatus.value;
      renderStatusFace();
      refresh();
    });
    let searchTimer = 0;
    els.fSearch.addEventListener('input', () => {
      global.clearTimeout(searchTimer);
      searchTimer = global.setTimeout(() => {
        filters.q = els.fSearch.value;
        refresh();
      }, 250);
    });
    doc.getElementById('btnReset').addEventListener('click', resetFilters);
    els.stats.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      const value = chip.dataset.status;
      filters.status = filters.status === value ? '' : value;
      els.fStatus.value = filters.status;
      renderStatusFace();
      refresh();
    });
    global.addEventListener('resize', () => {
      closePopover();
      updateSticky();
      fitScroll();
    });
  }

  // ---------- 是否对应的选择面板 ----------

  // 是否对应可以多选：点击行里的标签打开面板，勾选或取消勾选选项时面板保持打开。
  // 点击面板外面、按 Esc、页面或表格滚动、窗口大小变化、列表重新绘制时关闭。
  const pop = { el: $('statusPop'), anchor: null, pair: null };

  function closePopover() {
    if (!pop.pair) return;
    pop.anchor.setAttribute('aria-expanded', 'false');
    pop.anchor.classList.remove('is-open');
    pop.el.hidden = true;
    pop.anchor = null;
    pop.pair = null;
  }

  // 面板挂在标签的下方；右边或下方放不下时往左或往上挪
  function placePopover() {
    const r = pop.anchor.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, global.innerWidth - pop.el.offsetWidth - 8));
    let top = r.bottom + 4;
    if (top + pop.el.offsetHeight > global.innerHeight - 8) top = Math.max(8, r.top - pop.el.offsetHeight - 4);
    pop.el.style.left = left + 'px';
    pop.el.style.top = top + 'px';
  }

  function renderPopover() {
    const list = L.statusList(pop.pair.status);
    for (const input of pop.el.querySelectorAll('input')) input.checked = list.indexOf(input.value) >= 0;
    pop.el.querySelector('.pop-clear').disabled = !list.length;
  }

  function openPopover(anchor, pair) {
    closeBulkPop();
    pop.anchor = anchor;
    pop.pair = pair;
    pop.el.hidden = false;
    renderPopover();
    fillRow(anchor.closest('tr'), pair);
    placePopover();
    pop.el.querySelector('input').focus({ preventScroll: true });
  }

  // 修改一行的“是否对应”。改完后这一行不再符合当前筛选时整张表重新绘制，面板随之关闭；
  // 否则只更新这一行和统计，面板保持打开，可以继续勾选。
  function setStatus(pair, status) {
    pair.status = status;
    // 人工选择过就记为人工，包括主动改回“未选择”
    pair.manual = true;
    saveSoon();
    if (!L.filterPairs(state, [pair], filters).length) {
      refresh();
      return;
    }
    const tr = els.tbody.querySelector('tr[data-id="' + pair.id + '"]');
    if (tr) fillRow(tr, pair);
    renderStats();
    renderNotice();
    updateExport();
    if (pop.pair === pair) {
      renderPopover();
      placePopover();
    }
  }

  function bindPopover() {
    pop.el.addEventListener('change', (e) => {
      if (e.target.matches('input')) setStatus(pop.pair, L.toggleStatus(pop.pair.status, e.target.value));
    });
    pop.el.querySelector('.pop-clear').addEventListener('click', () => setStatus(pop.pair, ''));
    doc.addEventListener('pointerdown', (e) => {
      if (pop.pair && !pop.el.contains(e.target) && !pop.anchor.contains(e.target)) closePopover();
    });
    doc.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !pop.pair) return;
      pop.anchor.focus();
      closePopover();
    });
    // scroll 事件不冒泡，用捕获方式同时监听页面和表格的滚动
    doc.addEventListener('scroll', closePopover, true);
  }

  // 面板里的选项：“改…”可以多选，“匹配”和“漏”只能单独选择
  function buildPopover() {
    for (const [label, statuses] of [
      ['可以多选', L.CHANGE_STATUSES],
      ['只能单独选择', L.SINGLE_STATUSES],
    ]) {
      const group = el('div', 'pop-group');
      group.appendChild(el('div', 'pop-group-label', label));
      for (const st of statuses) {
        const input = doc.createElement('input');
        input.type = 'checkbox';
        input.value = st;
        const option = el('label', 'pop-opt');
        option.append(input, el('span', 'opt-text ' + STATUS_CLASS[st], st));
        group.appendChild(option);
      }
      pop.el.appendChild(group);
    }
  }

  // ---------- 列表内操作 ----------

  function beginEdit(td, pair) {
    const side = td.dataset.side;
    const field = td.dataset.field;
    const rec = recordOf(side, side === 'ledger' ? pair.l : pair.z);
    if (!rec) return;
    const original = rec[field];
    const input = doc.createElement('input');
    input.className = 'cell-input';
    input.type = 'text';
    if (L.AMOUNT_FIELDS.indexOf(field) >= 0) input.inputMode = 'decimal';
    input.value = original === null || original === undefined ? '' : String(original);
    td.textContent = '';
    td.title = '';
    td.classList.add('is-editing');
    td.appendChild(input);
    input.focus();
    input.select();

    let done = false;
    const finish = (commit) => {
      if (done) return;
      done = true;
      if (commit && L.normalizeValue(field, input.value) !== original) {
        L.editRecord(state, side, rec.id, field, input.value);
        saveSoon();
        // 改了匹配字段时行会重新配对，索引和整张表都需要刷新
        if (L.KEY_FIELDS.indexOf(field) >= 0) {
          reindex();
          refresh();
          return;
        }
      }
      refreshRow(pair);
      renderStats();
      renderNotice();
      updateExport();
    };
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur();
      else if (e.key === 'Escape') finish(false);
    });
  }

  async function confirmDelete(pair) {
    const ledger = pair.l !== null ? recordOf('ledger', pair.l) : null;
    const zhishu = pair.z !== null ? recordOf('zhishu', pair.z) : null;
    const rec = ledger || zhishu;
    const scope = ledger && zhishu ? '台账和智数两边的这条数据都会移除。' : ledger ? '只会移除台账的这条数据。' : '只会移除智数的这条数据。';
    const ok = await dialog({
      title: '删除这一行？',
      message: '「' + rec.账单月份 + ' · ' + rec.门店名称 + ' · ' + rec.客户名称 + '」' + scope + '删除后可以在提示中撤销。',
      okText: '删除',
      danger: true,
    });
    if (!ok) return;
    const snapshot = L.deletePair(state, pair.id);
    reindex();
    saveSoon();
    render(); // 删掉最后一行时也要把空状态显示出来，render 里会连带刷新列表
    toast('已删除 1 行', {
      label: '撤销',
      onClick: () => {
        L.restorePair(state, snapshot);
        reindex();
        saveSoon();
        render();
      },
    });
  }

  // 「是否已核对」的锚点行：Shift 批量勾选时，从这一行勾到当前点击的行
  let checkAnchor = null;

  // 批量删除选择列的锚点行：Shift 批量勾选时从这一行选到当前点击的行
  let selAnchor = null;

  // 勾选/取消一行，输入框的显示状态稍后同步（点击事件里浏览器可能还会改一次）
  function setSel(pair, value) {
    if (value) selection.add(pair.id);
    else selection.delete(pair.id);
    global.setTimeout(() => {
      const tr = els.tbody.querySelector('tr[data-id="' + pair.id + '"]');
      const box = tr && tr.querySelector('.sel-row');
      if (box) box.checked = value;
    }, 0);
  }

  function handleSelClick(e, pair) {
    // 不依赖浏览器原生的勾选行为，以 selection 为准手动设置
    e.preventDefault();
    const target = !selection.has(pair.id);
    const cur = view.indexOf(pair);
    const from = selAnchor ? view.findIndex((p) => p.id === selAnchor.id) : -1;
    if (e.shiftKey && cur >= 0 && from >= 0) {
      const lo = Math.min(from, cur);
      const hi = Math.max(from, cur);
      for (let i = lo; i <= hi; i++) setSel(view[i], target);
    } else {
      setSel(pair, target);
    }
    selAnchor = { id: pair.id };
    updateDeleteButton();
    syncSelAll();
  }

  // ---------- 批量删除 ----------
  // 勾选要删除的行，点「删除所选」确认后一次删除，可在提示中撤销。

  // ---------- 批量设置是否对应 ----------
  // 勾选列表第一列的复选框后，点「批量设置是否对应」打开与单行相同的选择面板；
  // 点选项会把同样的勾选应用到所有选中的行（每行按单行面板的规则勾选/取消），
  // 可在提示中撤销。匹配、漏、未入台账只能单独选，会覆盖行上已有的其它选项。

  const bulkPop = { el: null, clear: null, open: false };

  function buildBulkPop() {
    const popEl = el('div', 'status-pop');
    popEl.setAttribute('role', 'group');
    popEl.setAttribute('aria-label', '批量设置是否对应');
    popEl.hidden = true;
    const head = el('div', 'pop-head');
    head.append(el('span', 'pop-title', '批量设置是否对应'));
    const clear = el('button', 'link-btn pop-clear', '清除选择');
    clear.type = 'button';
    head.appendChild(clear);
    popEl.appendChild(head);
    for (const [label, statuses] of [
      ['可以多选', L.CHANGE_STATUSES],
      ['只能单独选择', L.SINGLE_STATUSES],
    ]) {
      const group = el('div', 'pop-group');
      group.appendChild(el('div', 'pop-group-label', label));
      for (const st of statuses) {
        const input = doc.createElement('input');
        input.type = 'checkbox';
        input.value = st;
        const option = el('label', 'pop-opt');
        option.append(input, el('span', 'opt-text ' + STATUS_CLASS[st], st));
        group.appendChild(option);
      }
      popEl.appendChild(group);
    }
    popEl.addEventListener('change', (e) => {
      if (e.target.matches('input')) applyBulkStatus(e.target.value);
    });
    clear.addEventListener('click', () => {
      for (const input of popEl.querySelectorAll('input')) input.checked = false;
      applyBulkStatus('');
    });
    doc.body.appendChild(popEl);
    bulkPop.el = popEl;
    bulkPop.clear = clear;
    // 点面板外面、按 Esc 关闭；页面或表格滚动、窗口大小变化时面板跟着按钮走
    doc.addEventListener('pointerdown', (e) => {
      if (bulkPop.open && !popEl.contains(e.target) && !els.btnBulkStatus.contains(e.target)) closeBulkPop();
    });
    doc.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && bulkPop.open) closeBulkPop();
    });
    doc.addEventListener('scroll', () => {
      if (bulkPop.open) placeBulkPop();
    }, true);
    global.addEventListener('resize', () => {
      if (bulkPop.open) placeBulkPop();
    });
  }

  // value 是所选选项；空字符串表示清除所选行的「是否对应」。
  function applyBulkStatus(value) {
    const targets = [...selection].map((id) => index.pm.get(id)).filter(Boolean);
    if (!targets.length) return;
    const snaps = targets.map((p) => ({ id: p.id, status: p.status, manual: p.manual }));
    for (const p of targets) {
      p.status = value ? L.toggleStatus(p.status, value) : '';
      p.manual = true;
    }
    saveSoon();
    refresh();
    bulkPop.clear.disabled = !targets.length;
    toast('已更新 ' + targets.length + ' 行「是否对应」' + (value ? '：' + value : '：已清除'), {
      label: '撤销',
      onClick: () => {
        for (const s of snaps) {
          const p = index.pm.get(s.id);
          if (p) {
            p.status = s.status;
            p.manual = s.manual;
          }
        }
        saveSoon();
        refresh();
        bulkPop.clear.disabled = false;
      },
    });
  }

  function placeBulkPop() {
    const r = els.btnBulkStatus.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, global.innerWidth - bulkPop.el.offsetWidth - 8));
    let top = r.bottom + 4;
    if (top + bulkPop.el.offsetHeight > global.innerHeight - 8) top = Math.max(8, r.top - bulkPop.el.offsetHeight - 4);
    bulkPop.el.style.left = left + 'px';
    bulkPop.el.style.top = top + 'px';
  }

  function openBulkPop() {
    if (!selection.size) return;
    closePopover();
    bulkPop.open = true;
    bulkPop.el.hidden = false;
    bulkPop.clear.disabled = false;
    placeBulkPop();
    bulkPop.el.querySelector('input').focus({ preventScroll: true });
  }

  function closeBulkPop() {
    if (!bulkPop.open) return;
    bulkPop.open = false;
    bulkPop.el.hidden = true;
  }

  function updateDeleteButton() {
    const n = selection.size;
    els.btnDelSelected.hidden = n === 0;
    els.delSelCount.textContent = n ? '（' + n + '）' : '';
    els.btnBulkStatus.hidden = n === 0;
    els.bulkSelCount.textContent = n ? '（' + n + '）' : '';
    // 一行都不选时批量面板没有作用对象，自动收起
    if (!n) closeBulkPop();
  }

  // 表头的全选框：只作用于当前显示出来的行；部分选中时显示半选状态
  function syncSelAll() {
    const all = [...els.tbody.querySelectorAll('tr[data-id]')];
    const sel = all.filter((tr) => selection.has(tr.dataset.id));
    const box = els.tbody.closest('.table-card').querySelector('.sel-all') || doc.querySelector('.sel-all');
    if (!box) return;
    box.checked = all.length > 0 && sel.length === all.length;
    box.indeterminate = sel.length > 0 && sel.length < all.length;
  }

  async function deleteSelected() {
    const ids = [...selection];
    if (!ids.length) return;
    let records = 0;
    for (const id of ids) {
      const p = index.pm.get(id);
      if (!p) continue;
      records += (p.l !== null ? 1 : 0) + (p.z !== null ? 1 : 0);
    }
    const ok = await dialog({
      title: '删除所选 ' + ids.length + ' 行？',
      message: '将移除这 ' + ids.length + ' 行（含台账/智数两边共 ' + records + ' 条数据）。删除后可以在提示中撤销。',
      okText: '删除',
      danger: true,
    });
    if (!ok) return;
    const snaps = [];
    for (const id of ids) {
      const snap = L.deletePair(state, id);
      if (snap) snaps.push(snap);
    }
    selection.clear();
    reindex();
    saveSoon();
    render(); // 全部删掉时显示空状态
    toast('已删除 ' + snaps.length + ' 行', {
      label: '撤销',
      onClick: () => {
        for (const snap of snaps.slice().reverse()) L.restorePair(state, snap);
        reindex();
        saveSoon();
        render();
      },
    });
  }

  // 「删除零金额行」：分成对账收入和已收款金额都是 0（或空）的行（多半是导入带来的空行）
  // 一次删除，台账和智数两边的数据一起移除，可在提示中撤销。
  async function deleteZeroAmounts() {
    const targets = L.findZeroAmountPairs(state);
    if (!targets.length) {
      toast('当前没有零金额行');
      return;
    }
    // 确认弹窗里预览前几行，让人知道删的是什么
    const label = (p) => {
      const r = (p.l !== null ? index.lm.get(p.l) : null) || (p.z !== null ? index.zm.get(p.z) : null);
      return r ? r.账单月份 + ' · ' + r.门店名称 + ' · ' + r.客户名称 : '（未知行）';
    };
    const preview = targets.slice(0, 3).map(label).join('；');
    const ok = await dialog({
      title: '删除 ' + targets.length + ' 行零金额数据？',
      message:
        '这些行的分成对账收入和已收款金额都是 0（或空）：' + preview + (targets.length > 3 ? '；等共 ' + targets.length + ' 行' : '') +
        '。对应的台账和智数数据会一起移除，删除后可以在提示中撤销。',
      okText: '删除',
      danger: true,
    });
    if (!ok) return;
    const snaps = [];
    for (const p of targets) {
      const snap = L.deletePair(state, p.id);
      if (snap) snaps.push(snap);
    }
    selection.clear();
    reindex();
    saveSoon();
    render(); // 全部删掉时显示空状态，refresh 里会同步更新零金额按钮
    toast('已删除 ' + snaps.length + ' 行零金额数据', {
      label: '撤销',
      onClick: () => {
        for (const snap of snaps.slice().reverse()) L.restorePair(state, snap);
        reindex();
        saveSoon();
        render();
      },
    });
  }

  // 零金额行的数量随数据变化更新按钮的显示和计数；一行都没有时隐藏
  function updateZeroButton() {
    const n = L.findZeroAmountPairs(state).length;
    els.btnDelZero.hidden = n === 0;
    els.delZeroCount.textContent = n ? '（' + n + '）' : '';
  }

  // 「金额重复」按钮：计数按当前其它筛选条件的范围算（先按月份/类型/状态/搜索过滤，
  // 再在范围里找金额重复），一条数据都没有时隐藏
  function updateDupButton() {
    els.btnDupAmount.hidden = !state.pairs.length;
    const others = Object.assign({}, filters, { dupAmount: false });
    const scoped = L.filterPairs(state, state.pairs, others);
    const n = L.findDuplicateAmountPairs(state, scoped).size;
    els.dupCount.textContent = n ? '（' + n + '）' : '';
    els.btnDupAmount.classList.toggle('is-on', filters.dupAmount);
  }

  function setChecked(pair, value) {
    pair.checked = value;
    // 点击事件结束后再改勾选框：浏览器取消点击时会回滚勾选框状态，事件过程中改会被覆盖
    global.setTimeout(() => {
      const tr = els.tbody.querySelector('tr[data-id="' + pair.id + '"]');
      const box = tr && tr.querySelector('.check-input');
      if (box) box.checked = value;
    }, 0);
  }

  function handleCheckClick(e, pair) {
    // 不依赖浏览器原生的勾选行为，以 pair.checked 为准手动设置，避免各浏览器时序差异
    e.preventDefault();
    const target = !pair.checked;
    const cur = view.indexOf(pair);
    const from = checkAnchor ? view.findIndex((p) => p.id === checkAnchor.id) : -1;
    if (e.shiftKey && cur >= 0 && from >= 0) {
      const lo = Math.min(from, cur);
      const hi = Math.max(from, cur);
      for (let i = lo; i <= hi; i++) setChecked(view[i], target);
    } else {
      setChecked(pair, target);
    }
    checkAnchor = { id: pair.id };
    saveSoon();
  }

  function bindTable() {
    els.tbody.addEventListener('change', (e) => {
      if (!e.target.matches('.note-input')) return;
      const pair = index.pm.get(e.target.closest('tr').dataset.id);
      pair.note = e.target.value;
      saveSoon();
    });
    // 表头全选框在 thead，change 冒泡到 table；行勾选框用 click 处理（要支持 Shift 范围选择）
    els.table.addEventListener('change', (e) => {
      if (!e.target.matches('.sel-all')) return;
      const checked = e.target.checked;
      for (const tr of els.tbody.querySelectorAll('tr[data-id]')) {
        if (checked) selection.add(tr.dataset.id);
        else selection.delete(tr.dataset.id);
        tr.querySelector('.sel-row').checked = checked;
      }
      selAnchor = null;
      updateDeleteButton();
      syncSelAll();
    });
    els.tbody.addEventListener('input', (e) => {
      if (!e.target.matches('.note-input')) return;
      const pair = index.pm.get(e.target.closest('tr').dataset.id);
      pair.note = e.target.value;
      saveSoon();
    });
    els.tbody.addEventListener('click', (e) => {
      const tr = e.target.closest('tr');
      if (!tr || !tr.dataset.id) return;
      const pair = index.pm.get(tr.dataset.id);
      if (e.target.closest('.sel-row')) {
        handleSelClick(e, pair);
        return;
      }
      if (e.target.closest('.check-input')) {
        handleCheckClick(e, pair);
        return;
      }
      const pill = e.target.closest('.status-pill');
      if (pill) {
        // 再点一次同一个标签时关闭面板
        if (pop.pair === pair) closePopover();
        else {
          closePopover();
          openPopover(pill, pair);
        }
        return;
      }
      const del = e.target.closest('.btn-del');
      if (del) {
        confirmDelete(pair);
        return;
      }
      const td = e.target.closest('td[data-field]');
      if (!td || td.querySelector('input')) return;
      // 上一个单元格的编辑提交后这一行可能已被替换，按位置找到当前的单元格
      const position = Array.prototype.indexOf.call(td.parentElement.children, td);
      const current = els.tbody.querySelector('tr[data-id="' + tr.dataset.id + '"]');
      const live = current && current.children[position];
      if (live && !live.classList.contains('is-empty')) beginEdit(live, pair);
    });
  }

  // ---------- 导入 ----------

  function pickFile(accept) {
    return new Promise((resolve) => {
      const input = doc.createElement('input');
      input.type = 'file';
      input.accept = accept || '.xlsx,.xls,.csv';
      let settled = false;
      const done = (file) => {
        if (settled) return;
        settled = true;
        global.removeEventListener('focus', onFocus);
        resolve(file);
      };
      // 个别浏览器里 change 事件比窗口重新获得焦点晚到：焦点回来后先等文件出现（最多约 1.5 秒），
      // 等不到才按取消处理——兼容不触发 cancel 事件的旧浏览器，也不会把慢选中的文件弄丢。
      const onFocus = () => {
        let tries = 0;
        const timer = global.setInterval(() => {
          tries += 1;
          if (settled || input.files[0]) {
            global.clearInterval(timer);
            done(input.files[0] || null);
          } else if (tries >= 10) {
            global.clearInterval(timer);
            done(null);
          }
        }, 150);
      };
      input.addEventListener('change', () => done(input.files[0] || null));
      input.addEventListener('cancel', () => done(null));
      global.addEventListener('focus', onFocus);
      input.click();
    });
  }

  // 把解析好的数据导入到某一边，返回是否导入成功
  async function importRows(side, rows, meta) {
    const label = L.SIDE_LABEL[side];
    if (!rows.length) {
      await dialog({ title: '没有可导入的数据', message: '文件中没有识别到数据行，请检查表格内容。', cancelText: null });
      return false;
    }
    // 导入智数数据时，先按门店匹配表把门店名称换成台账的门店名称，再判断重复和匹配
    // 导入前按门店匹配表换名：导入智数时按「以台账为准」的行把智数写法换成台账写法，
    // 导入台账时按「以智数为准」的行把台账写法换成智数写法
    const mapped = L.mapStoreNames(state.storeMap, rows, side === 'zhishu' ? 'toLedger' : 'toZhishu');
    rows = mapped.rows;
    const renamed = mapped.renamed;
    const duplicate = L.countDuplicates(state, side, rows);
    const fresh = rows.length - duplicate;
    // 重复行虽然不再导入数据，但表格里填写的备注会补到已有的那一行
    const extraNotes = duplicate ? L.countNoteUpdates(state, side, rows) : 0;
    const list = doc.createElement('dl');
    const add = (term, value) => list.append(el('dt', '', term), el('dd', '', value));
    add('数据来源', meta && meta.fileName ? meta.fileName : '导入的数据');
    if (meta && meta.sheetName) add('工作表', meta.sheetName);
    add('识别到的数据', rows.length + ' 行');
    if (meta && meta.headerNote) add('表头对应', meta.headerNote);
    if (renamed) {
      // 把改了哪些写法直接亮出来：改名改错会让数据对不上、又搜不到，是最容易困惑的地方
      const distinct = mapped.renames || [];
      let text = renamed + ' 行';
      if (distinct.length) {
        const preview = distinct.slice(0, 3).map((r) => r.from + ' → ' + r.to).join('；');
        text += '（' + preview + (distinct.length > 3 ? '；等共 ' + distinct.length + ' 种写法' : '') + '）';
      }
      add('按门店匹配表调整门店名称', text);
    }
    if (duplicate) add('与已有数据相同', duplicate + ' 行，自动跳过');
    if (extraNotes) add('其中补充备注', extraNotes + ' 行');
    add('本次导入', fresh + ' 行');
    if (!fresh && duplicate && !extraNotes) {
      list.append(
        el(
          'p',
          'dialog-tip',
          '这些行之前已经导入过。如果当前列表里看不到它们，多半是搜索/筛选条件没覆盖到，或门店名称被匹配表改成了其他写法——点「重置筛选」或用客户名称搜索看看；也可以到顶栏「门店匹配表」里检查这条对应关系改得对不对。'
        )
      );
    }
    const ok = await dialog({
      title: '导入' + label + '分成明细',
      node: list,
      okText: fresh ? '确认导入' : extraNotes ? '补充备注' : '关闭',
      cancelText: fresh || extraNotes ? '取消' : null,
    });
    if (!ok || (!fresh && !extraNotes)) return false;

    const result = L.addRecords(state, side, rows);
    reindex();
    saveSoon();
    render();
    let message;
    if (result.added) {
      message =
        label + '分成已导入 ' + result.added + ' 行：' + result.matched + ' 行已与另一边匹配，' + result.unmatched + ' 行暂时只有一边有数据。';
      if (result.skipped) message += '另有 ' + result.skipped + ' 行与已有数据相同，已跳过。';
    } else {
      message = '没有新增数据，' + result.skipped + ' 行与已有数据相同。';
    }
    if (extraNotes) message += extraNotes + ' 行已有数据的备注已写入备注栏。';
    if (renamed) message += '其中 ' + renamed + ' 行的门店名称已按门店匹配表调整。';
    toast(message);
    return true;
  }

  // 从文件导入某一边的分成明细。
  // 表头不完整时，如果表头里有列名只差一个字的列（例如“分成类形”），先问用户是不是这一列，确认后按此导入。
  async function importFromPicker(side) {
    const file = await pickFile();
    if (!file) return;
    let parsed = null;
    let failure = null;
    try {
      parsed = await IO.parseFile(file);
    } catch (e) {
      failure = e;
    }
    if (!parsed && failure.nearest) {
      const nearest = failure.nearest;
      const suggest = IO.suggestColumns(nearest.cells, nearest.missing);
      const fields = Object.keys(suggest);
      if (fields.length) {
        const items = fields.map((field) => '「' + String(nearest.cells[suggest[field]]).trim() + '」按「' + field + '」');
        const ok = await dialog({
          title: '没有识别出' + nearest.missing.map((field) => '“' + field + '”').join('') + (nearest.missing.length > 1 ? '这几列' : '这一列'),
          message: '工作表“' + nearest.sheetName + '”第 ' + nearest.headerRow + ' 行的表头与需要的列名不一致，是否按下面的对应关系导入：' + items.join('，') + '？',
          okText: '按此导入',
        });
        if (ok) {
          try {
            parsed = await IO.parseFile(file, { sheetName: nearest.sheetName, row: nearest.headerRow - 1, cols: suggest });
          } catch (e) {
            failure = e;
          }
        }
      }
    }
    if (!parsed) {
      await dialog({ title: '无法导入这个文件', message: failure.message, cancelText: null });
      return;
    }
    await importRows(side, parsed.rows, {
      fileName: file.name,
      sheetName: parsed.sheetName,
      headerNote: parsed.assumed && parsed.assumed.length ? parsed.assumed.join('，') : '',
    });
  }

  // ---------- 门店匹配表 ----------

  // 顶栏的门店匹配表入口常驻显示：已设置时显示条数，未设置时提示可以点开手动填写
  function renderStoreMapState() {
    els.storeMapState.hidden = false;
    els.storeMapStateText.textContent = state.storeMap.length
      ? '门店匹配表：' + state.storeMap.length + ' 条'
      : '门店匹配表：未设置';
    els.storeMapState.classList.toggle('is-empty', !state.storeMap.length);
    els.storeMapState.title = state.storeMap.length
      ? '点击查看、修改门店匹配表里的对应关系；也可以导出成文件'
      : '点击手动填写智数门店名称与台账门店名称的对应关系；也可以用「导入门店匹配表」导入文件';
  }

  // 导入门店匹配表：导入后替换已有的匹配表，已有的智数数据按新表调整名称并重新匹配。
  async function importStoreMapFromPicker() {
    const file = await pickFile();
    if (!file) return;
    let parsed;
    try {
      parsed = await IO.parseStoreMap(file);
    } catch (e) {
      await dialog({ title: '无法导入这个文件', message: e.message, cancelText: null });
      return;
    }
    if (!parsed.rows.length) {
      await dialog({
        title: '没有可导入的数据',
        message: '文件中没有识别到同时填写了智数门店名称和台账门店名称的行，请检查表格内容。',
        cancelText: null,
      });
      return;
    }
    const info = L.storeNameIndex(parsed.rows);
    const node = doc.createElement('div');
    const list = doc.createElement('dl');
    const add = (term, value) => list.append(el('dt', '', term), el('dd', '', value));
    add('数据来源', file.name);
    add('工作表', parsed.sheetName);
    add('门店对应关系', parsed.rows.length + ' 条');
    add('需要调整的名称', info.renamable + ' 种智数门店名称');
    if (info.ambiguous) add('不调整的名称', info.ambiguous + ' 种，各对应多个台账门店名称');
    if (state.storeMap.length) add('已有的匹配表', state.storeMap.length + ' 条，导入后替换');
    node.append(list);
    node.append(
      el(
        'p',
        'dialog-tip',
        '导入智数分成时，会按这张表把智数的门店名称换成台账的门店名称后再匹配。已有的智数数据中，只有一边有数据的行也会按此调整并重新匹配，已经两边匹配的行不变。导入后，点击顶栏的“门店匹配表：已导入”可以查看和修改这些对应关系。'
      )
    );
    const ok = await dialog({ title: '导入门店匹配表', node, okText: '确认导入' });
    if (!ok) return;

    state.storeMap = parsed.rows;
    const result = L.applyStoreMap(state);
    reindex();
    saveSoon();
    render();
    renderStoreMapState();
    let message = '门店匹配表已导入 ' + parsed.rows.length + ' 条，' + info.renamable + ' 种智数门店名称会调整为台账门店名称。';
    if (state.zhishu.length) {
      message += '已有的智数数据中 ' + result.renamed + ' 行门店名称已调整，' + result.formed + ' 行重新匹配成功。';
    }
    toast(message);
  }

  // 门店匹配表列表：点击顶栏的“已导入”打开，可以搜索、修改、添加、删除对应关系。
  // 点“保存”后按新的匹配表调整已有的智数数据并保存，点“取消”则放弃全部修改。
  async function openStoreMapList() {
    // 修改的是匹配表的副本，保存之前不影响已有的数据
    // 草稿：弹窗里的编辑不影响已生效的匹配表，点保存才应用。「全部反向」会整体替换，所以用 let
    let draft = state.storeMap.map((row) => ({ from: row.from, to: row.to, dir: row.dir === 'toZhishu' ? 'toZhishu' : 'toLedger' }));
    let query = '';
    const search = doc.createElement('input');
    search.type = 'search';
    search.className = 'map-search';
    search.placeholder = '搜索智数门店名称或台账门店名称';
    search.setAttribute('aria-label', '搜索门店名称');
    const add = el('button', 'btn', '添加一行');
    add.type = 'button';
    const exportBtn = el('button', 'btn', '导出');
    exportBtn.type = 'button';
    exportBtn.title = '把左侧填写完整的对应关系按原样式（智数门店名称 / 台账门店名称）导出成 Excel 文件，可以再次导入或传给其他电脑';
    const flipAll = el('button', 'btn', '全部反向');
    flipAll.type = 'button';
    flipAll.title = '把所有行的两列内容一起对调：适合导入的匹配表两列顺序和这里相反的情况';
    const tools = el('div', 'map-tools');
    tools.append(search, add, exportBtn, flipAll);
    const summary = el('p', 'map-summary');
    const headRow = el('tr');
    for (const text of ['智数门店名称', '', '台账门店名称', '调整方向', '说明', '']) {
      const th = el('th', '', text);
      th.scope = 'col';
      headRow.appendChild(th);
    }
    const thead = el('thead');
    thead.appendChild(headRow);
    const body = el('tbody');
    const table = el('table', 'map-table');
    table.append(thead, body);
    const scroll = el('div', 'map-scroll');
    scroll.appendChild(table);
    const node = el('div', 'map-list');
    node.append(tools, summary, scroll);
    node.append(
      el(
        'p',
        'dialog-tip',
        '导入智数分成时，会按这张表把智数的门店名称换成台账的门店名称后再匹配；也可以反过来以智数的写法为准，把台账的门店名称换成智数写法——每行用「调整方向」按钮选择以哪边为最终写法。保存后，对应侧只有一边有数据的行会按新的表调整名称并重新匹配，已经两边匹配的行不变。点「导出」可把左侧填写完整的对应关系（含调整方向）按原样式存成 Excel 文件，方便再次导入或传给其他电脑。'
      )
    );

    // “说明”栏：没有填写完整的行保存时忽略；调整侧的门店名称对应多个最终写法时不调整；
    // 会被采用的对应关系标出“会调整”，其余的行两边名称本来就一致。
    // 说明按行的方向描述：以台账为准调智数侧，以智数为准调台账侧。
    function noteOf(row, info) {
      if (!row.from.trim() || !row.to.trim()) return ['is-incomplete', '没有填写完整，保存时忽略'];
      const d = L.storeMapDirection(row);
      const side = row.dir === 'toZhishu' ? '台账' : '智数';
      const finalSide = row.dir === 'toZhishu' ? '智数' : '台账';
      if (info.isAmbiguous(d.from)) return ['is-warn', '同一个' + side + '门店名称对应多个' + finalSide + '门店名称，不调整'];
      if (L.normText(info.lookup(d.from)) === L.normText(d.to)) return ['is-ok', '会调整' + side + '门店名称'];
      return ['', ''];
    }

    function setNote(tr, info) {
      const [cls, text] = noteOf(draft[Number(tr.dataset.index)], info);
      const cell = tr.querySelector('.map-note');
      cell.className = 'map-note ' + cls;
      cell.textContent = text;
    }

    function renderSummary(info) {
      let text = '共 ' + draft.length + ' 条对应关系';
      if (draft.length) {
        if (info.renamableLedger) text += '，' + info.renamableLedger + ' 种智数门店名称会调整为台账写法';
        if (info.renamableZhishu) text += '，' + info.renamableZhishu + ' 种台账门店名称会调整为智数写法';
        if (info.ambiguous) text += '，' + info.ambiguous + ' 种对应多个门店名称，不调整';
      }
      summary.textContent = text + '。';
    }

    function renderRows() {
      const info = L.storeNameIndex(draft);
      const q = L.normText(query);
      const frag = doc.createDocumentFragment();
      draft.forEach((row, i) => {
        if (q && !L.normText(row.from).includes(q) && !L.normText(row.to).includes(q)) return;
        const tr = els.mapTpl.content.firstElementChild.cloneNode(true);
        tr.dataset.index = i;
        tr.querySelector('[data-side="from"]').value = row.from;
        tr.querySelector('[data-side="to"]').value = row.to;
        setDirBtn(tr.querySelector('.btn-dir'), row);
        frag.appendChild(tr);
        setNote(tr, info);
      });
      if (!frag.childNodes.length) {
        const td = el('td', 'no-match', draft.length ? '没有符合搜索条件的对应关系。' : '还没有对应关系，点击“添加一行”新建。');
        td.colSpan = 6;
        const tr = el('tr');
        tr.appendChild(td);
        frag.appendChild(tr);
      }
      body.replaceChildren(frag);
      renderSummary(info);
    }

    // 方向按钮：显示这一行以哪边的门店名称为最终写法，点击切换
    function setDirBtn(btn, row) {
      const toZhishu = row.dir === 'toZhishu';
      btn.textContent = toZhishu ? '台账→智数' : '智数→台账';
      btn.dataset.dir = toZhishu ? 'toZhishu' : 'toLedger';
      btn.title = toZhishu
        ? '以智数门店名称为最终写法：台账门店名称会改成智数的写法。点击切换为以台账为准'
        : '以台账门店名称为最终写法：智数门店名称会改成台账的写法。点击切换为以智数为准';
    }

    // 修改名称后只更新“说明”栏和汇总，不重绘输入框
    function updateNotes() {
      const info = L.storeNameIndex(draft);
      for (const tr of body.querySelectorAll('tr[data-index]')) setNote(tr, info);
      renderSummary(info);
    }

    search.addEventListener('input', () => {
      query = search.value;
      renderRows();
    });
    add.addEventListener('click', () => {
      // 新行放在最前面，并清空搜索，保证新行看得见
      draft.unshift({ from: '', to: '' });
      query = '';
      search.value = '';
      renderRows();
      body.querySelector('input').focus();
    });
    // 全部反向：把所有行的两列内容一起对调。适合导入的匹配表两列顺序
    // 和这里相反（左边是台账、右边是智数）的情况，一次点完不用逐行调。
    flipAll.addEventListener('click', () => {
      draft = draft.map((row) => ({ from: row.to, to: row.from }));
      renderRows();
    });
    // 导出：把当前列表里填写完整的对应关系按原导入样式导出，
    // 调整后的匹配表可以存档、再次导入或传给其他电脑继续用。
    exportBtn.addEventListener('click', () => {
      const rows = draft.filter((row) => row.from.trim() && row.to.trim());
      if (!rows.length) {
        toast('还没有填写完整的对应关系，无法导出');
        return;
      }
      const result = IO.buildStoreMapWorkbook(rows);
      global.XLSX.writeFile(result.wb, result.fileName);
      toast('已导出 ' + result.rowCount + ' 条对应关系：' + result.fileName);
    });
    body.addEventListener('input', (e) => {
      const input = e.target.closest('input[data-side]');
      if (!input) return;
      draft[Number(input.closest('tr').dataset.index)][input.dataset.side] = input.value;
      updateNotes();
    });
    body.addEventListener('click', (e) => {
      // 点中间的 ⇄ 对调这一行的方向：两边填的内容互换
      const flip = e.target.closest('.btn-arrow');
      if (flip) {
        const tr = flip.closest('tr');
        const i = Number(tr.dataset.index);
        const row = draft[i];
        draft[i] = { from: row.to, to: row.from, dir: row.dir };
        renderRows();
        return;
      }
      // 点「调整方向」切换以哪边的门店名称为最终写法
      const dirBtn = e.target.closest('.btn-dir');
      if (dirBtn) {
        const i = Number(dirBtn.closest('tr').dataset.index);
        draft[i] = Object.assign({}, draft[i], { dir: draft[i].dir === 'toZhishu' ? 'toLedger' : 'toZhishu' });
        renderRows();
        return;
      }
      const del = e.target.closest('.btn-del');
      if (!del) return;
      draft.splice(Number(del.closest('tr').dataset.index), 1);
      renderRows();
    });

    renderRows();
    const ok = await dialog({ title: '门店匹配表', node, okText: '保存', wide: true, initialFocus: search, sticky: true });
    if (!ok) return;

    // 没有填写完整的行不保存；方向一起保存
    const rows = draft
      .filter((row) => row.from.trim() && row.to.trim())
      .map((row) => ({ from: row.from.trim(), to: row.to.trim(), dir: row.dir === 'toZhishu' ? 'toZhishu' : 'toLedger' }));
    state.storeMap = rows;
    const result = L.applyStoreMap(state);
    reindex();
    saveSoon();
    render();
    renderStoreMapState();
    let message = rows.length
      ? '门店匹配表已保存 ' + rows.length + ' 条，' + L.storeNameIndex(rows).renamable + ' 种智数门店名称会调整为台账门店名称。'
      : '门店匹配表已清空。';
    if (rows.length && state.zhishu.length) {
      message += '已有的智数数据中 ' + result.renamed + ' 行门店名称已调整，' + result.formed + ' 行重新匹配成功。';
    }
    const dropped = draft.length - rows.length;
    if (dropped) message += dropped + ' 行没有填写完整，没有保存。';
    toast(message);
  }

  // 分成类型对应表列表：两边是同一个分成但写法不同时，把智数的写法对应到台账的写法。
  // 配对时两边折算成同一写法再比较；折算后仍不同的分成不会被配到一起。
  // 点“保存”后按新表拆开折算后分成不同的自动配对行并重新匹配，点“取消”放弃全部修改。
  async function openTypeMapList() {
    // 修改的是对应表的副本，保存之前不影响已有的数据和配对
    const draft = state.typeMap.map((row) => ({ from: row.from, to: row.to }));
    const add = el('button', 'btn', '添加一行');
    add.type = 'button';
    const tools = el('div', 'map-tools');
    tools.append(add);
    const summary = el('p', 'map-summary');
    const headRow = el('tr');
    for (const text of ['智数的分成类型写法', '', '台账的分成类型写法', '说明', '']) {
      const th = el('th', '', text);
      th.scope = 'col';
      headRow.appendChild(th);
    }
    const thead = el('thead');
    thead.appendChild(headRow);
    const body = el('tbody');
    const table = el('table', 'map-table');
    table.append(thead, body);
    const scroll = el('div', 'map-scroll');
    scroll.appendChild(table);
    const node = el('div', 'map-list');
    node.append(tools, summary, scroll);
    node.append(
      el(
        'p',
        'dialog-tip',
        '两边是同一个分成、只是写法不同时（例如盲盒分成和盲盒宇宙），把智数的写法对应到台账的写法。配对时两边折算成同一写法后再比较，所以不同的分成（例如亿玩赏分成和盲盒分成）不会被配到一起。保存后，已有数据里两边分成折算后不同的自动配对行会拆开并按新表重新配对，人工选择过的行不变。'
      )
    );

    // “说明”栏：没有填写完整的行保存时忽略；两边写法一样的不需要；
    // 同一个智数写法对应了多个不同台账写法时提醒只保留最后一条。
    function noteOf(row, dup) {
      if (!row.from.trim() || !row.to.trim()) return ['is-incomplete', '没有填写完整，保存时忽略'];
      if (L.normText(row.from) === L.normText(row.to)) return ['', '两边写法相同，这条不需要'];
      if (dup.has(L.normText(row.from))) return ['is-warn', '同一个写法对应了多个分成，只保留最后一条'];
      return ['is-ok', '是同一个分成的不同写法'];
    }

    function setNote(tr, dup) {
      const [cls, text] = noteOf(draft[Number(tr.dataset.index)], dup);
      const cell = tr.querySelector('.map-note');
      cell.className = 'map-note ' + cls;
      cell.textContent = text;
    }

    function renderSummary() {
      const info = L.typeCanonIndex(draft);
      summary.textContent = '共 ' + draft.length + ' 条对应关系，' + info.size + ' 种写法会折算成台账写法后参与配对。';
    }

    function dupFromKeys() {
      const seen = new Map();
      const dup = new Set();
      for (const row of draft) {
        const k = L.normText(row.from);
        if (!k) continue;
        if (!seen.has(k)) seen.set(k, new Set());
        seen.get(k).add(L.normText(row.to));
      }
      for (const [k, tos] of seen) if (tos.size > 1) dup.add(k);
      return dup;
    }

    function renderRows() {
      const dup = dupFromKeys();
      const frag = doc.createDocumentFragment();
      draft.forEach((row, i) => {
        const tr = els.typeTpl.content.firstElementChild.cloneNode(true);
        tr.dataset.index = i;
        tr.querySelector('[data-side="from"]').value = row.from;
        tr.querySelector('[data-side="to"]').value = row.to;
        frag.appendChild(tr);
        setNote(tr, dup);
      });
      if (!frag.childNodes.length) {
        const td = el('td', 'no-match', '还没有对应关系，点击“添加一行”新建。');
        td.colSpan = 5;
        const tr = el('tr');
        tr.appendChild(td);
        frag.appendChild(tr);
      }
      body.replaceChildren(frag);
      renderSummary();
    }

    function updateNotes() {
      const dup = dupFromKeys();
      for (const tr of body.querySelectorAll('tr[data-index]')) setNote(tr, dup);
      renderSummary();
    }

    add.addEventListener('click', () => {
      draft.unshift({ from: '', to: '' });
      renderRows();
      body.querySelector('input').focus();
    });
    body.addEventListener('input', (e) => {
      const input = e.target.closest('input[data-side]');
      if (!input) return;
      draft[Number(input.closest('tr').dataset.index)][input.dataset.side] = input.value;
      updateNotes();
    });
    body.addEventListener('click', (e) => {
      const del = e.target.closest('.btn-del');
      if (!del) return;
      draft.splice(Number(del.closest('tr').dataset.index), 1);
      renderRows();
    });

    renderRows();
    const ok = await dialog({ title: '分成类型对应表', node, okText: '保存', wide: true, sticky: true, initialFocus: body.querySelector('input') });
    if (!ok) return;

    // 没有填写完整、或两边写法本来一样的行不保存
    const rows = draft
      .filter((row) => row.from.trim() && row.to.trim() && L.normText(row.from) !== L.normText(row.to))
      .map((row) => ({ from: row.from.trim(), to: row.to.trim() }));
    state.typeMap = rows;
    const split = L.splitTypeMismatchPairs(state);
    L.matchFree(state);
    reindex();
    saveSoon();
    render();
    let message = rows.length
      ? '分成类型对应表已保存 ' + rows.length + ' 条，配对时这些写法会折算成台账写法。'
      : '分成类型对应表已清空，分成类型按写法严格配对。';
    if (split) message += '已有 ' + split + ' 行两边分成折算后不同，已拆开按新规则重新配对。';
    const dropped = draft.length - rows.length;
    if (dropped) message += '另有 ' + dropped + ' 行没有填写完整或两边写法相同，没有保存。';
    toast(message);
  }

  // ---------- 导出与清空 ----------
  async function exportFile() {
    if (!view.length) return;
    const pending = view.filter(L.isPending).length;
    if (pending) {
      const ok = await dialog({
        title: '还有未选择是否对应的行',
        message: '本次导出的 ' + view.length + ' 行中有 ' + pending + ' 行没有选择是否对应，导出后这些行的“是否对应”会写为“未选择”。仍要导出吗？',
        okText: '仍要导出',
      });
      if (!ok) return;
    }
    const result = IO.buildWorkbook(state, view);
    global.XLSX.writeFile(result.wb, result.fileName);
    toast('已导出 ' + result.rowCount + ' 行：' + result.fileName);
  }

  async function clearAll() {
    if (!state.pairs.length) {
      toast('当前没有数据');
      return;
    }
    const ok = await dialog({
      title: '清空全部数据？',
      message: '台账和智数的全部导入数据，以及所有是否对应的选择和备注都会被删除，无法恢复；门店匹配表会保留。请确认已经导出了需要保留的结果。',
      okText: '清空',
      danger: true,
    });
    if (!ok) return;
    // 门店匹配表不属于对比数据，清空后保留
    const storeMap = state.storeMap;
    state = L.emptyState();
    state.storeMap = storeMap;
    reindex();
    saveNow();
    render();
    toast('已清空全部数据');
  }

  // ---------- 备份与恢复 ----------

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  // 把当前全部数据保存成一个 JSON 备份文件，换电脑时用「恢复备份」导入。
  function backupData() {
    if (!state.pairs.length && !state.storeMap.length) {
      toast('当前没有数据，无需备份');
      return;
    }
    const payload = {
      type: 'split-compare-backup',
      v: 1,
      exportedAt: new Date().toISOString(),
      state: JSON.parse(JSON.stringify(state)),
    };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = doc.createElement('a');
    const now = new Date();
    a.download = '分成对比备份-' + now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '-' + pad2(now.getHours()) + pad2(now.getMinutes()) + '.json';
    a.href = url;
    doc.body.appendChild(a);
    a.click();
    a.remove();
    global.setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('已下载备份文件，换电脑时点「恢复备份」导入即可继续');
  }

  // 从备份文件恢复全部数据，整体替换当前浏览器里的数据。
  async function restoreBackup() {
    if (state.pairs.length) {
      const ok = await dialog({
        title: '恢复备份会替换当前数据',
        message: '当前浏览器里保存的数据会被备份文件里的数据整体替换（包括是否对应、备注、是否已核对和门店匹配表），替换后无法撤销。继续吗？',
        okText: '选择文件',
      });
      if (!ok) return;
    }
    const file = await pickFile('.json');
    if (!file) return;
    let payload = null;
    try {
      payload = JSON.parse(await file.text());
    } catch (e) {
      payload = null;
    }
    if (!payload || payload.type !== 'split-compare-backup' || !payload.state) {
      await dialog({
        title: '无法恢复',
        message: '这不是本工具导出的备份文件。请选择「备份数据」下载的 .json 文件。',
        cancelText: null,
      });
      return;
    }
    const restored = L.hydrate(payload.state);
    if (!restored) {
      await dialog({
        title: '无法恢复',
        message: '备份文件的内容不完整，缺少台账或智数数据。',
        cancelText: null,
      });
      return;
    }
    state = restored;
    reindex();
    saveNow();
    render();
    renderStoreMapState();
    toast(
      '已恢复备份：台账 ' + restored.ledger.length + ' 条、智数 ' + restored.zhishu.length + ' 条' +
      (restored.storeMap.length ? '、匹配表 ' + restored.storeMap.length + ' 条' : '')
    );
  }

  // ---------- 云端同步 ----------
  // 数据在浏览器里用口令加密后上传，服务端只保存密文；口令不对时解不开。
  // 上传/拉取都是手动操作，浏览器本地始终保留一份数据。

  async function apiJson(url, options) {
    let res;
    try {
      res = await global.fetch(url, options);
    } catch (e) {
      throw new Error('无法连接云端服务，请检查网络后重试。');
    }
    let body = null;
    try {
      body = await res.json();
    } catch (e) {
      body = null;
    }
    if (!res.ok || !body || body.ok === false) {
      if (body && body.error === 'rate_limited') throw new Error('操作太频繁，请一分钟后再试。');
      if (res.status === 404) throw new Error('云端还没有数据。');
      throw new Error('云端服务返回异常（' + res.status + '），请稍后重试。');
    }
    return body;
  }

  // 口令弹窗：口令太短时反复提示重填，取消则返回 null
  async function askCloudPassword(options) {
    let note = options.note || '';
    for (;;) {
      const wrap = el('div', 'cloud-form');
      if (note) wrap.appendChild(el('p', 'cloud-note', note));
      if (options.hintText) wrap.appendChild(el('p', 'cloud-hint', '口令提示：' + options.hintText));
      const pass = doc.createElement('input');
      pass.type = 'password';
      pass.className = 'cloud-input';
      pass.placeholder = options.showHintField ? '设置口令（至少 8 位，拉取时需输入）' : '输入上传时设置的口令';
      pass.autocomplete = 'new-password';
      wrap.appendChild(pass);
      let hintField = null;
      if (options.showHintField) {
        hintField = doc.createElement('input');
        hintField.type = 'text';
        hintField.className = 'cloud-input';
        hintField.placeholder = '口令提示（选填，拉取时会显示）';
        hintField.maxLength = 50;
        wrap.appendChild(hintField);
      }
      const ok = await dialog({ title: options.title, node: wrap, okText: options.okText, initialFocus: pass });
      if (!ok) return null;
      const value = pass.value;
      if (value.length < 8) {
        note = '口令至少需要 8 位，请重新输入。';
        continue;
      }
      return { pass: value, hint: hintField ? hintField.value.trim() : '' };
    }
  }

  async function uploadToCloud() {
    if (!state.pairs.length) {
      toast('当前没有数据，无需上传');
      return;
    }
    let meta;
    try {
      meta = await apiJson('/api/cloud/meta');
    } catch (e) {
      await dialog({ title: '无法连接云端', message: e.message, cancelText: null });
      return;
    }
    const note = meta.exists
      ? '云端已有 ' + (meta.updatedAt || '更早') + ' 上传的数据' + (meta.hint ? '（口令提示：' + meta.hint + '）' : '') + '，本次上传会覆盖它。数据会用口令加密后再上传，服务端只保存密文。'
      : '数据会用口令加密后再上传，服务端只保存密文，不知道口令就解不开。请记好口令，换电脑拉取时需要输入。';
    const got = await askCloudPassword({
      title: meta.exists ? '覆盖云端数据' : '上传到云端',
      note: note,
      showHintField: true,
      okText: '加密并上传',
    });
    if (!got) return;
    let pack;
    try {
      pack = await SC.cloud.encrypt(got.pass, state);
    } catch (e) {
      await dialog({ title: '加密失败', message: '当前浏览器不支持所需的加密功能，请换用较新的 Chrome/Edge 浏览器。', cancelText: null });
      return;
    }
    pack.hint = got.hint;
    let result;
    try {
      result = await apiJson('/api/cloud/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pack),
      });
    } catch (e) {
      await dialog({ title: '上传失败', message: e.message, cancelText: null });
      return;
    }
    toast('已上传到云端 ' + (result.updatedAt || '').replace('T', ' ').slice(0, 16) + '（浏览器本地数据同时保留）');
  }

  async function pullFromCloud() {
    let meta;
    try {
      meta = await apiJson('/api/cloud/meta');
    } catch (e) {
      await dialog({ title: '无法连接云端', message: e.message, cancelText: null });
      return;
    }
    if (!meta.exists) {
      await dialog({
        title: '云端暂无数据',
        message: '云端还没有上传过数据。先在当前电脑点「上传云端」，再到其他电脑「从云端拉取」。',
        cancelText: null,
      });
      return;
    }
    for (;;) {
      const got = await askCloudPassword({
        title: '从云端拉取',
        note: '云端数据于 ' + (meta.updatedAt || '') + ' 上传。拉取后会整体替换当前浏览器里的数据' + (state.pairs.length ? '（当前已有 ' + state.pairs.length + ' 行）' : '') + '。',
        hintText: meta.hint || '',
        okText: '拉取并恢复',
      });
      if (!got) return;
      let pack;
      try {
        pack = await apiJson('/api/cloud/state');
      } catch (e) {
        await dialog({ title: '拉取失败', message: e.message, cancelText: null });
        return;
      }
      let plain = null;
      try {
        plain = await SC.cloud.decrypt(got.pass, pack);
      } catch (e) {
        const retry = await dialog({
          title: '口令不正确',
          message: '用这个口令解不开云端数据（口令错误或数据已损坏）。要重新输入口令吗？',
          okText: '重新输入',
        });
        if (retry) continue;
        return;
      }
      const restored = L.hydrate(plain);
      if (!restored) {
        await dialog({ title: '云端数据不完整', message: '解密成功，但内容不是本工具的数据。', cancelText: null });
        return;
      }
      state = restored;
      reindex();
      saveNow();
      render();
      renderStoreMapState();
      toast('已从云端恢复：台账 ' + restored.ledger.length + ' 条、智数 ' + restored.zhishu.length + ' 条' + (restored.storeMap.length ? '、匹配表 ' + restored.storeMap.length + ' 条' : ''));
      return;
    }
  }

  // ---------- 启动 ----------

  async function boot() {
    const saved = L.hydrate(await storage.load());
    if (saved) state = saved;
    reindex();

    buildPopover();
    buildBulkPop();
    // 导入过程里的任何意外报错都弹窗说明，不让按钮点了没反应
    const guardImport = (fn) => (...args) => {
      Promise.resolve().then(() => fn(...args)).catch((e) => {
        dialog({ title: '导入出错', message: (e && e.message ? e.message : String(e)) || '未知错误', cancelText: null });
      });
    };
    doc.getElementById('btnImportLedger').addEventListener('click', guardImport(() => importFromPicker('ledger')));
    doc.getElementById('btnImportLedgerEmpty').addEventListener('click', guardImport(() => importFromPicker('ledger')));
    doc.getElementById('btnImportZhishu').addEventListener('click', guardImport(() => importFromPicker('zhishu')));
    doc.getElementById('btnImportZhishuEmpty').addEventListener('click', guardImport(() => importFromPicker('zhishu')));
    doc.getElementById('btnImportStoreMap').addEventListener('click', guardImport(importStoreMapFromPicker));
    els.storeMapState.addEventListener('click', openStoreMapList);
    els.exportBtn.addEventListener('click', exportFile);
    doc.getElementById('btnTypeMap').addEventListener('click', openTypeMapList);
    doc.getElementById('btnBackup').addEventListener('click', backupData);
    doc.getElementById('btnRestore').addEventListener('click', restoreBackup);
    doc.getElementById('btnCloudUp').addEventListener('click', uploadToCloud);
    doc.getElementById('btnCloudDown').addEventListener('click', pullFromCloud);
    doc.getElementById('btnClear').addEventListener('click', clearAll);
    els.btnDelSelected.addEventListener('click', deleteSelected);
    els.btnBulkStatus.addEventListener('click', () => (bulkPop.open ? closeBulkPop() : openBulkPop()));
    els.btnDelZero.addEventListener('click', deleteZeroAmounts);
    bindFilters();
    bindTable();
    bindPopover();
    bindSummary();

    render();
    renderStoreMapState();
    if (saved) {
      els.saveState.textContent = '已恢复上次保存的数据';
      saveSoon();
    }
  }

  storage.init().then(boot);

  global.SC.app = {
    importRows,
    buildExport: () => IO.buildWorkbook(state, view),
  };
})(window);
