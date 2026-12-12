/*!
 * 分成对比工具 - 文件导入与导出
 * 依赖 SheetJS（页面中先于本文件加载 xlsx.full.min.js）。
 */
(function (root) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const L = isNode ? require('./logic.js') : root.SC.logic;
  const XLSX = isNode ? require('../vendor/xlsx.full.min.js') : root.XLSX;

  const EXPORT_HEADER = L.FIELDS.concat(['是否对应', '备注']);
  const AMOUNT_COLS = [4, 5];

  // 表头列名的识别规则：每项第一个是标准列名，其余是常见的其它写法。
  const ALIASES = {
    分成类型: ['分成类型', '分成方式', '类型'],
    账单月份: ['账单月份', '账单月', '所属月份', '结算月份', '账期', '月份'],
    门店名称: ['门店名称', '门店名', '店铺名称', '分店名称', '门店'],
    客户名称: ['客户名称', '客户名', '客户全称', '公司名称', '客户'],
    分成对账收入: ['分成对账收入', '对账收入', '分成收入', '分成款', '分成金额'],
    已收款金额: ['已收款金额', '已收款', '已收金额', '已收'],
    业务员: ['业务员', '业务人员', '业务代表', '销售员', '销售人员', '销售'],
  };
  // 备注列是可选的：表格里有这一列时，内容写进对应行的备注栏。
  const NOTE_FIELD = '备注';
  const NOTE_ALIASES = ['备注', '备注说明', '备注信息', '说明'];
  // 门店匹配表用到的两列：智数门店名称 和 台账-门店名称。
  // 只有“门店名称”一列的表也认可，那张表里的门店名称指的就是台账的。
  const STORE_MAP_COLS = {
    from: ['智数门店名称'],
    to: ['台账门店名称', '台账门店名', '门店名称'],
  };

  function normKey(v) {
    return String(v === null || v === undefined ? '' : v)
      .normalize('NFKC')
      .replace(/\s+/g, '')
      .replace(/[*＊]/g, '');
  }

  // 门店匹配表的列名比较键：去掉连接符后，“台账-门店名称”和“台账门店名称”视为相同。
  function colKey(v) {
    return normKey(v).replace(/[-－—–]/g, '');
  }

  // 在表头行里找出门店匹配表的两列，返回 { from, to }；两列不全时返回 null。
  function findStoreCols(cells) {
    const keys = cells.map(colKey);
    // 先找名称完全相同的列，再找以这些名称开头的列，例如“智数门店名称（原始）”。
    const pick = (aliases) => {
      for (const alias of aliases) {
        const exact = keys.indexOf(alias);
        if (exact >= 0) return exact;
      }
      for (const alias of aliases) {
        const prefix = keys.findIndex((k) => k.startsWith(alias));
        if (prefix >= 0) return prefix;
      }
      return -1;
    };
    const from = pick(STORE_MAP_COLS.from);
    const to = pick(STORE_MAP_COLS.to);
    if (from < 0 || to < 0 || from === to) return null;
    return { from, to };
  }

  function hasText(v) {
    return v !== null && v !== undefined && String(v).trim() !== '';
  }

  // 把表头的每一列对应到 7 个字段（以及可选的备注列）上，返回 { map, missing }。
  function mapHeader(cells) {
    const map = {};
    const missing = [];
    const used = new Set();
    const keys = cells.map(normKey);
    for (const field of L.FIELDS) {
      let index = -1;
      for (const alias of ALIASES[field]) {
        index = keys.findIndex((k, i) => !used.has(i) && k === alias);
        if (index >= 0) break;
      }
      // 标准列名开头的列也认可，例如“分成对账收入（元）”。
      if (index < 0) {
        const primary = ALIASES[field][0];
        index = keys.findIndex((k, i) => !used.has(i) && k.startsWith(primary));
      }
      if (index >= 0) {
        map[field] = index;
        used.add(index);
      } else {
        missing.push(field);
      }
    }
    // 备注，或“备注说明”“备注（…）”这类以备注开头的列。
    let note = -1;
    for (const alias of NOTE_ALIASES) {
      note = keys.findIndex((k, i) => !used.has(i) && k === alias);
      if (note >= 0) break;
    }
    if (note < 0) note = keys.findIndex((k, i) => !used.has(i) && k.startsWith('备注'));
    if (note >= 0) map[NOTE_FIELD] = note;
    return { map, missing };
  }

  function findHeader(grid) {
    let best = null;
    const limit = Math.min(grid.length, 20);
    for (let i = 0; i < limit; i++) {
      const cells = grid[i] || [];
      if (!cells.some(hasText)) continue;
      const mapped = mapHeader(cells);
      if (!mapped.missing.length) return { row: i, map: mapped.map, missing: [] };
      if (!best || mapped.missing.length < best.missing.length) {
        best = { row: i, missing: mapped.missing };
      }
    }
    return { missing: best ? best.missing : L.FIELDS.slice(), row: best ? best.row : -1 };
  }

  function toRows(grid, headerIndex, map) {
    const rows = [];
    for (let i = headerIndex + 1; i < grid.length; i++) {
      const line = grid[i];
      if (!line) continue;
      const row = {};
      let hasValue = false;
      for (const field of L.FIELDS) {
        const raw = line[map[field]];
        row[field] = L.normalizeValue(field, raw);
        // 空金额按 0 入库，所以是否为空行要看表格里的原始单元格。
        if (hasText(raw)) hasValue = true;
      }
      if (hasValue) {
        const remark = map[NOTE_FIELD] === undefined ? null : line[map[NOTE_FIELD]];
        row[NOTE_FIELD] = hasText(remark) ? String(remark).trim() : '';
        rows.push(row);
      }
    }
    return rows;
  }

  // CSV 一般是 UTF-8，Excel 直接另存的也可能是 GBK，按此顺序尝试解码。
  function decodeText(buf) {
    const bytes = new Uint8Array(buf);
    const body = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? bytes.subarray(3) : bytes;
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(body);
    } catch (e) {
      try {
        return new TextDecoder('gbk').decode(body);
      } catch (e2) {
        return new TextDecoder('utf-8').decode(body);
      }
    }
  }

  // 读取表格文件的内容。
  async function readWorkbook(file) {
    const buf = await file.arrayBuffer();
    if (/\.(csv|txt)$/i.test(String(file.name || ''))) {
      return XLSX.read(decodeText(buf), { type: 'string' });
    }
    try {
      return XLSX.read(buf, { type: 'array' });
    } catch (e) {
      return XLSX.read(decodeText(buf), { type: 'string' });
    }
  }

  // 解析导入的文件，返回 { sheetName, headerRow, rows }；表头不完整时抛出说明原因的错误。
  async function parseFile(file) {
    const wb = await readWorkbook(file);
    let nearest = null;
    for (const sheetName of wb.SheetNames) {
      // 保留空行，让行号与表格中的实际行号一致。
      const grid = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, raw: true, defval: null });
      const header = findHeader(grid);
      if (!header.missing.length) {
        return { sheetName, headerRow: header.row + 1, rows: toRows(grid, header.row, header.map) };
      }
      if (header.row >= 0 && (!nearest || header.missing.length < nearest.missing.length)) {
        nearest = { sheetName, headerRow: header.row + 1, missing: header.missing };
      }
    }
    let message = '没有找到完整的表头，需要同时包含这 7 列：' + L.FIELDS.join('、') + '。';
    if (nearest) {
      message +=
        '最接近的是工作表“' + nearest.sheetName + '”第 ' + nearest.headerRow + ' 行，缺少：' + nearest.missing.join('、') + '。';
    }
    throw new Error(message);
  }

  // 解析门店匹配表，返回 { sheetName, headerRow, rows }；
  // rows 是 [{ from: 智数门店名称, to: 台账门店名称 }]，两个名称都填写的行才算一条对应关系。
  // 找不到需要的两列时抛出说明原因的错误。
  async function parseStoreMap(file) {
    const wb = await readWorkbook(file);
    for (const sheetName of wb.SheetNames) {
      const grid = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, raw: true, defval: null });
      const limit = Math.min(grid.length, 20);
      for (let i = 0; i < limit; i++) {
        const cols = findStoreCols(grid[i] || []);
        if (!cols) continue;
        const rows = [];
        for (let j = i + 1; j < grid.length; j++) {
          const line = grid[j] || [];
          const from = line[cols.from];
          const to = line[cols.to];
          if (hasText(from) && hasText(to)) rows.push({ from: String(from).trim(), to: String(to).trim() });
        }
        return { sheetName, headerRow: i + 1, rows };
      }
    }
    throw new Error('没有找到门店匹配表的表头，需要同时包含“智数门店名称”和“台账-门店名称”两列。');
  }

  function setAmountFormat(ws, r, c) {
    const cell = ws[XLSX.utils.encode_cell({ r, c })];
    if (cell && typeof cell.v === 'number') cell.z = '#,##0.00';
  }

  function buildSummary(state, pairs) {
    const s = L.stats(state, pairs);
    const diff = (a, b) => Math.round((a - b) * 100) / 100;
    const aoa = [
      ['汇总', '', '', ''],
      ['统计范围', '本次导出的行', '', ''],
      ['导出行数', pairs.length, '', ''],
      [],
      ['', '行数', '分成对账收入合计', '已收款金额合计'],
      ['台账', s.ledger.count, s.ledger.income, s.ledger.received],
      ['智数', s.zhishu.count, s.zhishu.income, s.zhishu.received],
      ['差额（台账 − 智数）', s.ledger.count - s.zhishu.count, diff(s.ledger.income, s.zhishu.income), diff(s.ledger.received, s.zhishu.received)],
      [],
      ['是否对应', '行数', '', ''],
    ];
    for (const status of L.STATUSES) aoa.push([status, s.status[status] || 0, '', '']);
    aoa.push(['未选择', s.status[''] || 0, '', '']);
    // 说明文字靠右侧的空白单元格显示完整，这一行后面几列不写内容
    aoa.push(['说明', '一行选择了多个选项时，在每个选项中各计 1 次；有这种行时，各项行数之和会大于导出行数']);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 24 }, { wch: 16 }, { wch: 20 }, { wch: 20 }];
    for (let r = 5; r <= 7; r++) {
      setAmountFormat(ws, r, 2);
      setAmountFormat(ws, r, 3);
    }
    return ws;
  }

  // 生成导出的工作簿：第一个工作表是最终结果，第二个是汇总。
  function buildWorkbook(state, pairs) {
    const rows = L.exportRows(state, pairs);
    const ws = XLSX.utils.aoa_to_sheet([EXPORT_HEADER].concat(rows));
    ws['!cols'] = [14, 12, 26, 28, 16, 16, 12, 34, 40].map((wch) => ({ wch }));
    for (let r = 1; r <= rows.length; r++) {
      for (const c of AMOUNT_COLS) setAmountFormat(ws, r, c);
    }
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '对比结果');
    XLSX.utils.book_append_sheet(wb, buildSummary(state, pairs), '汇总');
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = '' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '_' + pad(now.getHours()) + pad(now.getMinutes());
    return { wb, fileName: '分成对比结果_' + stamp + '.xlsx', rowCount: rows.length };
  }

  const api = {
    EXPORT_HEADER,
    mapHeader,
    findHeader,
    toRows,
    decodeText,
    parseFile,
    findStoreCols,
    parseStoreMap,
    buildWorkbook,
  };

  if (isNode) module.exports = api;
  else {
    root.SC = root.SC || {};
    root.SC.io = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
