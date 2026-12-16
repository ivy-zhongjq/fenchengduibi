/*!
 * 分成对比工具 - 核心逻辑
 * 负责数据归一化、是否对应判定、分步匹配、编辑删除和筛选统计。
 * 不依赖 DOM，可在浏览器和 Node 中运行。
 */
(function (root) {
  'use strict';

  const FIELDS = ['分成类型', '账单月份', '门店名称', '客户名称', '分成对账收入', '已收款金额', '业务员'];
  const AMOUNT_FIELDS = ['分成对账收入', '已收款金额'];
  const KEY_FIELDS = ['分成类型', '账单月份', '门店名称', '客户名称'];
  // 匹配时依次放宽的两组键。分成类型先按分成类型对应表折算（同一个分成的不同写法算同一种），
  // 折算后仍不同的分成不会被配到一起，保持单边等待人工处理。
  const MATCH_KEY_FIELDS = [
    KEY_FIELDS,
    ['分成类型', '账单月份', '门店名称'],
  ];
  // “匹配”后面带的是 U+2705 和 U+FE0F，与需求中的选项文字保持一致。
  const MATCHED = '匹配\u2705\uFE0F';
  const MISSING = '漏（补整条数据）';
  // 智数有这条数据、台账里没有时人工勾选；与“漏”方向相反，同样是只能单独选择的状态。
  const NO_LEDGER = '未入台账';
  const STATUSES = ['改已收款', '改分成款', '改分成类型', '改门店名称', MISSING, NO_LEDGER, '改业务员', '改客户名称', MATCHED];
  // 两边不一致的字段对应的选项。分成类型以台账的为准。
  const FIELD_STATUS = {
    分成类型: '改分成类型',
    门店名称: '改门店名称',
    客户名称: '改客户名称',
    分成对账收入: '改分成款',
    已收款金额: '改已收款',
    业务员: '改业务员',
  };
  // “是否对应”可以同时选多个选项，用顿号连接。
  const STATUS_SEP = '、';
  // “改…”这几项可以多选，顺序与表格的列一致；“匹配”、“漏”和“未入台账”只能单独选择。
  const CHANGE_STATUSES = FIELDS.map((f) => FIELD_STATUS[f]).filter(Boolean);
  const SINGLE_STATUSES = [MATCHED, MISSING, NO_LEDGER];
  const STATUS_ORDER = CHANGE_STATUSES.concat(SINGLE_STATUSES);
  const SIDES = ['ledger', 'zhishu'];
  const SIDE_LABEL = { ledger: '台账', zhishu: '智数' };
  const NO_STATUS_FILTER = '__empty__';

  // ---------- 归一化 ----------

  function normText(v) {
    if (v === null || v === undefined) return '';
    return String(v).normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  }

  // 两个字符串的编辑次数（改、多、少一个字都算一次），用于门店名称的相似度判定。
  function editDistance(a, b) {
    const prev = [];
    for (let j = 0; j <= b.length; j++) prev.push(j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur.push(Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
      }
      for (let j = 0; j < cur.length; j++) prev[j] = cur[j];
    }
    return prev[b.length];
  }

  // 门店名称相似：两边写法不同，但一方包含另一方、或编辑距离不超过 2 时，
  // 视为同一家店的不同写法。完全一致、或有一边为空时不算相似
  // （完全一致走严格匹配，不会标「改门店名称」）。
  function similarStore(a, b) {
    const x = normText(a);
    const y = normText(b);
    if (!x || !y || x === y) return false;
    if (x.includes(y) || y.includes(x)) return true;
    return editDistance(x, y) <= 2;
  }

  // 把搜索词折成金额数字：支持 ¥/￥ 前缀、千分位逗号（中英文逗号都行）；
  // 不是纯数字写法（比如店名里的文字）返回 null，按纯文本搜索。
  function parseSearchAmount(q) {
    const m = String(q).trim().replace(/[¥￥\s,，]/g, '');
    if (!m || !/^-?\d+(\.\d+)?$/.test(m)) return null;
    const n = Number(m);
    return Number.isFinite(n) ? n : null;
  }

  // 记录里的金额（数值或没解析出来的文本）与搜索金额是否相等（按分精度比较）。
  // 没法解析成数字的金额文本不参与金额搜索。
  function amountEq(v, n) {
    const x = parseAmount(v);
    return typeof x === 'number' && round2(x) === round2(n);
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  // 解析各种写法的账单月份，返回 [年, 月]；无法识别时返回 null。
  function monthParts(v) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      if (Number.isInteger(v) && v >= 190001 && v <= 219912) {
        const y = Math.floor(v / 100);
        const m = v % 100;
        return m >= 1 && m <= 12 ? [y, m] : null;
      }
      if (v >= 20000 && v < 80000) return excelSerialToYM(v);
      return null;
    }
    const s = String(v === null || v === undefined ? '' : v).trim();
    if (!s) return null;
    let m = /^(\d{4})(\d{2})$/.exec(s);
    if (m) {
      const mo = Number(m[2]);
      return mo >= 1 && mo <= 12 ? [Number(m[1]), mo] : null;
    }
    m = /^(\d{4})\D+(\d{1,2})(?:\D.*)?$/.exec(s);
    if (m) {
      const mo = Number(m[2]);
      return mo >= 1 && mo <= 12 ? [Number(m[1]), mo] : null;
    }
    return null;
  }

  function excelSerialToYM(serial) {
    // Excel 日期序列号 25569 对应 1970-01-01。
    const d = new Date(Math.floor(serial - 25569) * 86400000);
    return [d.getUTCFullYear(), d.getUTCMonth() + 1];
  }

  function monthKey(v) {
    const p = monthParts(v);
    return p ? 'm:' + p[0] + '-' + String(p[1]).padStart(2, '0') : 't:' + normText(v);
  }

  // 账单月份的展示值：能识别的统一成 YYYY-MM，识别不了的保留原文。
  function canonMonth(v) {
    const p = monthParts(v);
    return p ? p[0] + '-' + String(p[1]).padStart(2, '0') : String(v === null || v === undefined ? '' : v).trim();
  }

  // 金额解析：数字或常见文本写法返回数字，空值按 0 处理，无法解析时返回原文本。
  function parseAmount(v) {
    if (v === null || v === undefined) return 0;
    if (typeof v === 'number') return Number.isFinite(v) ? round2(v) : v;
    let s = String(v).normalize('NFKC').trim();
    if (!s) return 0;
    let negative = false;
    if (/^\(.*\)$/.test(s)) {
      negative = true;
      s = s.slice(1, -1).trim();
    }
    s = s.replace(/[,，\s]/g, '').replace(/[¥￥$]/g, '').replace(/元$/, '');
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) return String(v).trim();
    const n = parseFloat(s);
    return round2(negative ? -Math.abs(n) : n);
  }

  // 用于比较的金额键：按“分”取整，避免小数误差；空值与 0 视为相同。
  function amtKey(v) {
    if (v === null || v === undefined || v === '') return 'n0';
    if (typeof v === 'number') return Number.isFinite(v) ? 'n' + Math.round(v * 100) : 'x' + String(v);
    const n = parseAmount(v);
    return typeof n === 'number' ? 'n' + Math.round(n * 100) : 't' + normText(v);
  }

  function fieldKey(field, v) {
    if (field === '账单月份') return monthKey(v);
    if (AMOUNT_FIELDS.indexOf(field) >= 0) return amtKey(v);
    return 't' + normText(v);
  }

  function diffFields(a, b) {
    return FIELDS.filter((f) => fieldKey(f, a[f]) !== fieldKey(f, b[f]));
  }

  // 字段存入记录前的整理：金额转成数字（空值为 0，无法解析保留原文），
  // 账单月份统一成 YYYY-MM，文本去掉首尾空格。
  function normalizeValue(field, v) {
    if (AMOUNT_FIELDS.indexOf(field) >= 0) return parseAmount(v);
    if (field === '账单月份') return canonMonth(v);
    return String(v === null || v === undefined ? '' : v).trim();
  }

  // ---------- 是否对应判定 ----------

  // 两边都有数据时按差异判定：没有差异是“匹配”；
  // 否则每个不一致的字段对应一个选项，多个选项用顿号连接，例如“改分成款、改已收款”。
  function judge(a, b) {
    if (!a || !b) return '';
    const d = diffFields(a, b);
    if (d.length === 0) return MATCHED;
    return composeStatuses(d.map((f) => FIELD_STATUS[f]));
  }

  // 一行的“是否对应”拆成选项列表：只保留认识的选项，按固定顺序排列。
  function statusList(status) {
    const parts = String(status || '').split(STATUS_SEP);
    return STATUS_ORDER.filter((s) => parts.indexOf(s) >= 0);
  }

  // 把选项列表整理成保存用的“是否对应”文字。
  function composeStatuses(list) {
    return statusList(list.join(STATUS_SEP)).join(STATUS_SEP);
  }

  // 在一行的“是否对应”里勾选或取消勾选一个选项，返回新的“是否对应”。
  // “匹配”和“漏”只能单独选择：勾上时其它选项都取消。
  // 再次点击已经勾上的这一项就是取消勾选；全部取消后是“未选择”（空字符串）。
  function toggleStatus(status, option) {
    const list = statusList(status);
    const checked = list.indexOf(option) >= 0;
    if (SINGLE_STATUSES.indexOf(option) >= 0) return checked ? '' : option;
    return composeStatuses(checked ? list.filter((s) => s !== option) : list.filter((s) => CHANGE_STATUSES.indexOf(s) >= 0).concat(option));
  }

  function isPending(pair) {
    return pair.status === '';
  }

  // 自动填写是否对应：台账有数据而智数没有的行按“漏（补整条数据）”处理；
  // 两边都有数据的行按两边的差异判定。人工选择过的行不改动。
  function applyDefaults(state) {
    const { lm, zm } = recordMaps(state);
    for (const p of state.pairs) {
      if (p.manual || p.status !== '') continue;
      if (p.l !== null && p.z === null) p.status = MISSING;
      else if (p.l !== null && p.z !== null) p.status = judge(lm.get(p.l), zm.get(p.z));
    }
  }

  // 只有智数一边、且智数的已收款金额不为 0 而分成对账收入为 0 的行：
  // 自动加选「改分成款」，并把已收款金额填到分成对账收入里。
  // 填过之后分成对账收入不再是 0，条件不再成立，不会重复处理；人工选择过的行不动。
  function applyZhishuShareFix(state) {
    const { zm } = recordMaps(state);
    for (const p of state.pairs) {
      if (p.l !== null || p.z === null || p.manual) continue;
      const z = zm.get(p.z);
      if (!z) continue;
      const claimed = parseAmount(z['已收款金额']);
      if (typeof claimed !== 'number' || claimed === 0) continue;
      const share = parseAmount(z['分成对账收入']);
      if (typeof share !== 'number' || share !== 0) continue;
      z['分成对账收入'] = claimed;
      p.status = composeStatuses(statusList(p.status).concat('改分成款'));
    }
  }

  // 只有智数一边的行，分成类型写的却是台账的写法（对应表里的 to，比如「盲盒分成」）时，
  // 自动改成智数自己的写法（对应表里的 from，比如「盲盒宇宙」），并自动勾上「改分成类型」。
  // 匹配不受影响：按对应表折算后两种写法本来就是同一种分成；已经是智数写法的行不动。
  function applyZhishuTypeNorm(state) {
    const { zm } = recordMaps(state);
    for (const p of state.pairs) {
      if (p.l !== null || p.z === null) continue;
      const z = zm.get(p.z);
      if (!z) continue;
      const hit = state.typeMap.find((row) => row.to === z['分成类型']);
      if (!hit || hit.from === hit.to) continue;
      z['分成类型'] = hit.from;
      p.status = composeStatuses(statusList(p.status).concat('改分成类型'));
    }
  }

  // ---------- 数据结构 ----------

  // storeMap 是门店匹配表：[{ from: 智数门店名称, to: 台账门店名称, dir: 'toLedger' | 'toZhishu' }]
  // dir 为空或 'toLedger'（默认）时以台账门店名称为最终写法，调整智数侧；
  // dir 为 'toZhishu' 时以智数门店名称为最终写法，调整台账侧。
  // typeMap 是分成类型对应表：[{ from: 智数的分成类型写法, to: 台账的分成类型写法 }]
  const DEFAULT_TYPE_MAP = [{ from: '盲盒宇宙', to: '盲盒分成' }];

  function emptyState() {
    return {
      v: 1,
      seq: 0,
      ledger: [],
      zhishu: [],
      pairs: [],
      storeMap: [],
      typeMap: DEFAULT_TYPE_MAP.map((row) => ({ from: row.from, to: row.to })),
    };
  }

  function hydrate(saved) {
    if (!saved || !Array.isArray(saved.ledger) || !Array.isArray(saved.zhishu) || !Array.isArray(saved.pairs)) return null;
    // 旧版本把表格里的空金额存成 null，读取时按 0 处理。
    const fixAmounts = (list) =>
      list.map((r) => {
        const rec = Object.assign({}, r);
        for (const f of AMOUNT_FIELDS) if (rec[f] === null) rec[f] = 0;
        return rec;
      });
    const result = {
      v: 1,
      seq: saved.seq || 0,
      ledger: fixAmounts(saved.ledger),
      zhishu: fixAmounts(saved.zhishu),
      pairs: saved.pairs.map((p) => ({
        id: p.id,
        l: p.l || null,
        z: p.z || null,
        // 旧版本的“改分成款和已收款”是一个选项，现在拆成用顿号连接的两个选项
        status: p.status === '改分成款和已收款' ? '改分成款、改已收款' : p.status || '',
        manual: !!p.manual,
        note: p.note || '',
        checked: !!p.checked,
      })),
      // 旧版本保存的数据里没有门店匹配表；dir 是后来加的方向，旧数据默认调整智数侧
      storeMap: (Array.isArray(saved.storeMap) ? saved.storeMap : [])
        .filter((row) => row && typeof row.from === 'string' && typeof row.to === 'string')
        .map((row) => ({ from: row.from, to: row.to, dir: row.dir === 'toZhishu' ? 'toZhishu' : 'toLedger' })),
      // 旧版本保存的数据里没有分成类型对应表，用内置默认
      typeMap: (Array.isArray(saved.typeMap) ? saved.typeMap : DEFAULT_TYPE_MAP)
        .filter((row) => row && typeof row.from === 'string' && typeof row.to === 'string')
        .map((row) => ({ from: row.from, to: row.to })),
    };
    // 保存的数据按当前的规则处理：先按门店匹配表调整只有智数一边的行的门店名称
    // （匹配表或规则更新后，之前没有调整的行也会调整），再按分成类型对应表整理配对：
    // 两边都有、折算后分成类型不同的自动配对行拆开，然后所有单边记录重新匹配。
    applyStoreMap(result);
    splitTypeMismatchPairs(result);
    matchFree(result);
    return result;
  }

  function nextId(state, prefix) {
    state.seq += 1;
    return prefix + state.seq;
  }

  // 来源表格里一行的备注；表格没有备注列或这一格为空时是空字符串。
  function sourceNote(row) {
    return row && row.备注 !== undefined && row.备注 !== null ? String(row.备注).trim() : '';
  }

  // 新建一条明细记录。values 需要包含 FIELDS 中的 7 个字段；
  // values.备注 是来源表格里这一行的备注，配对后写进备注栏。
  function createRecord(state, values) {
    const rec = { id: nextId(state, 'r') };
    for (const f of FIELDS) rec[f] = values[f];
    rec.备注 = sourceNote(values);
    return rec;
  }

  function emptyPair(state, l, z) {
    return { id: nextId(state, 'p'), l, z, status: '', manual: false, note: '', checked: false };
  }

  function joinNotes(a, b) {
    return [a, b].filter(Boolean).join('；');
  }

  // 一条记录的内容签名，用于判断两行数据是否完全相同。
  function signature(rec) {
    return FIELDS.map((f) => fieldKey(f, rec[f])).join('\u0001');
  }

  function recordMaps(state) {
    const lm = new Map();
    const zm = new Map();
    for (const r of state.ledger) lm.set(r.id, r);
    for (const r of state.zhishu) zm.set(r.id, r);
    return { lm, zm };
  }

  function pairMaps(state) {
    const ml = new Map();
    const mz = new Map();
    for (const p of state.pairs) {
      if (p.l) ml.set(p.l, p);
      if (p.z) mz.set(p.z, p);
    }
    return { ml, mz };
  }

  function pairOf(state, side, recId) {
    for (const p of state.pairs) {
      if (side === 'ledger' ? p.l === recId : p.z === recId) return p;
    }
    return null;
  }

  // ---------- 匹配 ----------

  // 分成类型对应表的查询：两边写法都按表里的对应关系折算成同一种写法后再比较。
  // 表里写的「智数写法 → 台账写法」对两边都生效，方向不影响比较结果。
  function typeCanonIndex(typeMap) {
    const map = new Map();
    for (const row of typeMap || []) {
      const from = normText(row.from);
      const to = normText(row.to);
      if (!from || !to || from === to) continue;
      map.set(from, to);
    }
    return map;
  }

  function makeTypeCanon(typeMap) {
    const map = typeCanonIndex(typeMap);
    return (v) => {
      const n = normText(v);
      return map.has(n) ? map.get(n) : n;
    };
  }

  // 在同一组键值相同的记录之间配对：优先配上差异最少的两边记录。
  // 分成类型这一列用折算后的写法参与配对，所以不同分成不会落到同一组。
  function pairByKey(out, used, listL, listZ, keyFields, canonType) {
    const keyOf = (r) =>
      keyFields
        .map((f) => (f === '分成类型' ? 'c' + canonType(r[f]) : fieldKey(f, r[f])))
        .join('\u0001');
    const groupsL = new Map();
    const groupsZ = new Map();
    for (const r of listL) {
      if (used.has(r.id)) continue;
      const k = keyOf(r);
      if (!groupsL.has(k)) groupsL.set(k, []);
      groupsL.get(k).push(r);
    }
    for (const r of listZ) {
      if (used.has(r.id)) continue;
      const k = keyOf(r);
      if (!groupsZ.has(k)) groupsZ.set(k, []);
      groupsZ.get(k).push(r);
    }
    for (const [k, zs] of groupsZ) {
      const ls = groupsL.get(k);
      if (!ls) continue;
      const taken = new Set();
      const diffs = ls.map((l) => zs.map((z) => diffFields(l, z).length));
      for (let target = 0; target <= FIELDS.length; target++) {
        for (let i = 0; i < ls.length; i++) {
          if (taken.has(ls[i].id)) continue;
          for (let j = 0; j < zs.length; j++) {
            if (taken.has(zs[j].id)) continue;
            if (diffs[i][j] !== target) continue;
            taken.add(ls[i].id);
            taken.add(zs[j].id);
            used.add(ls[i].id);
            used.add(zs[j].id);
            out.push([ls[i], zs[j]]);
            break;
          }
        }
      }
    }
  }

  // 第三步放宽匹配：客户名称、账单月份、分成类型（折算后）、分成对账收入都一致，
  // 只是门店名称写法不同（相似）的记录配到一起。配上后按两边差异自动判定，
  // 门店名称不同就会标「改门店名称」，人工确认或改完即可。
  // 同组内优先配上差异最少的一对；仍配不上的保持单边等待人工处理。
  function pairBySimilarStore(out, used, listL, listZ, canonType) {
    const keyOf = (r) =>
      ['c' + canonType(r.分成类型), monthKey(r.账单月份), 't' + normText(r.客户名称), amtKey(r.分成对账收入)].join('\u0001');
    const groupsL = new Map();
    const groupsZ = new Map();
    for (const r of listL) {
      if (used.has(r.id)) continue;
      const k = keyOf(r);
      if (!groupsL.has(k)) groupsL.set(k, []);
      groupsL.get(k).push(r);
    }
    for (const r of listZ) {
      if (used.has(r.id)) continue;
      const k = keyOf(r);
      if (!groupsZ.has(k)) groupsZ.set(k, []);
      groupsZ.get(k).push(r);
    }
    for (const [k, zs] of groupsZ) {
      const ls = groupsL.get(k);
      if (!ls) continue;
      const taken = new Set();
      for (const z of zs) {
        if (taken.has(z.id)) continue;
        let best = null;
        let bestDiff = Infinity;
        for (const l of ls) {
          if (taken.has(l.id)) continue;
          if (!similarStore(l.门店名称, z.门店名称)) continue;
          const d = diffFields(l, z).length;
          if (d < bestDiff) {
            bestDiff = d;
            best = l;
          }
        }
        if (best) {
          taken.add(best.id);
          taken.add(z.id);
          used.add(best.id);
          used.add(z.id);
          out.push([best, z]);
        }
      }
    }
  }

  // 给尚未配上两边的记录重新匹配，按 MATCH_KEY_FIELDS 里的两组键依次各配一次：
  // 1. 分成类型（先按对应表折算）+账单月份+门店名称+客户名称（严格）；
  // 2. 放宽客户名称：分成类型+账单月份+门店名称。
  // 3. 放宽门店名称：分成类型+账单月份+客户名称+分成对账收入一致、门店名称相似。
  // 折算后分成类型仍不同的记录不会被配到一起（比如亿玩赏分成和盲盒分成），
  // 同一个分成的不同写法（比如盲盒分成和盲盒宇宙）会正常配上。
  // 前一步已经配上的记录不再参与后面的匹配；仍然没有对应的记录保持单边一行，
  // 是否对应留空等待人工选择。已经两边配好的行不会被改动。
  function matchFree(state) {
    const canonType = makeTypeCanon(state.typeMap);
    const { ml, mz } = pairMaps(state);
    const freeL = state.ledger.filter((r) => {
      const p = ml.get(r.id);
      return !p || p.z === null;
    });
    const freeZ = state.zhishu.filter((r) => {
      const p = mz.get(r.id);
      return !p || p.l === null;
    });

    const found = [];
    const used = new Set();
    for (const keyFields of MATCH_KEY_FIELDS) pairByKey(found, used, freeL, freeZ, keyFields, canonType);
    pairBySimilarStore(found, used, freeL, freeZ, canonType);

    const handled = new Set();
    let formed = 0;
    for (const [l, z] of found) {
      const pl = ml.get(l.id);
      const pz = mz.get(z.id);
      let pair;
      if (pl && pz) {
        // 两边原本各是一条单边行，合并到台账那一侧的行上。
        pair = pl;
        pair.z = z.id;
        pair.note = joinNotes(pl.note, pz.note);
        state.pairs.splice(state.pairs.indexOf(pz), 1);
      } else if (pl) {
        pair = pl;
        pair.z = z.id;
      } else if (pz) {
        pair = pz;
        pair.l = l.id;
      } else {
        pair = emptyPair(state, l.id, z.id);
        state.pairs.push(pair);
      }
      pair.status = judge(l, z);
      pair.manual = false;
      handled.add(l.id);
      handled.add(z.id);
      formed += 1;
    }

    for (const r of freeL) {
      if (!handled.has(r.id) && !ml.has(r.id)) state.pairs.push(emptyPair(state, r.id, null));
    }
    for (const r of freeZ) {
      if (!handled.has(r.id) && !mz.has(r.id)) state.pairs.push(emptyPair(state, null, r.id));
    }
    applySourceNotes(state);
    applyDefaults(state);
    applyZhishuShareFix(state);
    applyZhishuTypeNorm(state);
    return { formed };
  }

  // 按当前的分成类型对应表整理已有的配对：两边都有数据、折算后分成类型仍不同的行，
  // 如果不是人工选择过的，就拆成两条单边行（智数一条，台账一条），之后由 matchFree
  // 按新规则重新配对。人工选择过的行不动。
  function splitTypeMismatchPairs(state) {
    const canonType = makeTypeCanon(state.typeMap);
    const { lm, zm } = recordMaps(state);
    const mismatched = [];
    for (const p of state.pairs) {
      if (p.manual || p.l === null || p.z === null) continue;
      const l = lm.get(p.l);
      const z = zm.get(p.z);
      if (l && z && canonType(l.分成类型) === canonType(z.分成类型)) continue;
      mismatched.push(p);
    }
    for (const p of mismatched) {
      const zPair = emptyPair(state, null, p.z);
      zPair.note = '';
      p.z = null;
      p.status = '';
      p.manual = false;
      state.pairs.push(zPair);
    }
    return mismatched.length;
  }

  // 单边行的「疑似配对」：在另一边找账单月份相同、门店或客户名称对得上、
  // 且还没有和这一侧配上记录的那条数据，并说明没有自动配上的原因。
  // 返回 { rec, reason }；没有疑似记录时返回 null（说明另一边真的没有这行数据）。
  function nearMatch(state, pair) {
    // 两边都有数据的行、两边都没有数据的行不需要提示
    if ((pair.l !== null) === (pair.z !== null)) return null;
    const isLedger = pair.l !== null;
    const recs = recordMaps(state);
    const mine = isLedger ? recs.lm.get(pair.l) : recs.zm.get(pair.z);
    if (!mine) return null;
    const pmaps = pairMaps(state);
    const pmap = isLedger ? pmaps.mz : pmaps.ml;
    const canonType = makeTypeCanon(state.typeMap);
    const otherSideLabel = isLedger ? '智数' : '台账';
    let best = null;
    let bestScore = -1;
    for (const rec of state[isLedger ? 'zhishu' : 'ledger']) {
      const p = pmap.get(rec.id);
      // 已经和这一侧配上记录的不再参与
      if (p && (isLedger ? p.l !== null : p.z !== null)) continue;
      if (monthKey(rec.账单月份) !== monthKey(mine.账单月份)) continue;
      const sameStore = normText(rec.门店名称) === normText(mine.门店名称);
      const sameCust = normText(rec.客户名称) === normText(mine.客户名称);
      if (!sameStore && !sameCust) continue;
      let reason;
      if (canonType(rec.分成类型) !== canonType(mine.分成类型)) reason = '分成类型写法不同：' + rec.分成类型;
      else if (!sameStore) reason = '门店名称写法不同：' + rec.门店名称;
      else reason = '客户名称写法不同：' + rec.客户名称;
      const score = (sameStore ? 2 : 0) + (sameCust ? 1 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = { rec, reason: otherSideLabel + '疑似有这行（' + reason + '）' };
      }
    }
    return best;
  }

  // 把两边记录带来的来源备注写进所在行的备注栏，先台账后智数。
  // 备注栏里已经有同样的一段时不再重复；每条记录的备注只写一次，之后可以随意修改。
  function applySourceNotes(state) {
    const { lm, zm } = recordMaps(state);
    for (const p of state.pairs) {
      const recs = [];
      if (p.l !== null) recs.push(lm.get(p.l));
      if (p.z !== null) recs.push(zm.get(p.z));
      for (const r of recs) {
        const remark = r && r.备注;
        if (!remark) continue;
        if (p.note.split('；').indexOf(remark) < 0) p.note = joinNotes(p.note, remark);
        r.备注 = '';
      }
    }
  }

  // ---------- 导入 ----------

  function countDuplicates(state, side, rows) {
    const existing = new Set(state[side].map(signature));
    let n = 0;
    for (const row of rows) if (existing.has(signature(row))) n += 1;
    return n;
  }

  // 追加导入：与已有数据完全相同的行跳过，其余加入后参与匹配。
  // 每种内容的第一条记录，用于识别重复行。
  function firstBySignature(list) {
    const m = new Map();
    for (const r of list) {
      const sig = signature(r);
      if (!m.has(sig)) m.set(sig, r);
    }
    return m;
  }

  // 重复行里有多少行带着列表中还没有的备注，导入前用于提示。
  function countNoteUpdates(state, side, rows) {
    const existing = firstBySignature(state[side]);
    const pm = pairMaps(state)[side === 'ledger' ? 'ml' : 'mz'];
    let n = 0;
    for (const row of rows) {
      const rec = existing.get(signature(row));
      const remark = sourceNote(row);
      const pair = rec ? pm.get(rec.id) : null;
      if (pair && remark && pair.note.split('；').indexOf(remark) < 0) n += 1;
    }
    return n;
  }

  // 追加导入：与已有数据完全相同的行跳过，其余加入后参与匹配。
  // 重复行带来的备注仍然补到列表里已有的那一行上。
  function addRecords(state, side, rows) {
    const existing = firstBySignature(state[side]);
    const added = [];
    let skipped = 0;
    for (const row of rows) {
      const dup = existing.get(signature(row));
      if (dup) {
        skipped += 1;
        dup.备注 = joinNotes(sourceNote(dup), sourceNote(row));
        continue;
      }
      const rec = createRecord(state, row);
      state[side].push(rec);
      added.push(rec.id);
    }
    matchFree(state);
    const { ml, mz } = pairMaps(state);
    let matched = 0;
    for (const id of added) {
      const p = side === 'ledger' ? ml.get(id) : mz.get(id);
      if (p && p.l !== null && p.z !== null) matched += 1;
    }
    return { added: added.length, skipped, matched, unmatched: added.length - matched };
  }

  // ---------- 门店匹配表 ----------

  // 门店匹配表的查询：智数门店名称 → 台账门店名称。
  // 同一个智数门店名称在表里出现几行时，去掉与它自己相同的那几行（两边写法本来就一致）：
  // 只剩一个不同的台账门店名称就调整成它；还剩多个不同的台账门店名称时无法确定，不调整。
  // lookup 返回对应的台账门店名称；不需要调整时返回空字符串，包括：
  // 智数门店名称与表里对应的台账门店名称相同、对应多个台账门店名称、表里没有这个名称。
  // renamable 是会被调整的智数门店名称种数，
  // ambiguous 是因为对应多个台账门店名称而不调整的种数。
  // 把一条匹配关系统一展开成「调整侧写法 → 最终侧写法」：
  // dir 为空或 'toLedger'（默认）时调整智数侧：智数写法(from) → 台账写法(to)，最终用台账的写法；
  // dir 为 'toZhishu' 时调整台账侧：台账写法(to) → 智数写法(from)，最终用智数的写法。
  function storeMapDirection(row) {
    return row.dir === 'toZhishu' ? { from: row.to, to: row.from } : { from: row.from, to: row.to };
  }

  function storeNameIndex(storeMap) {
    // 调整侧门店名称（比较键）→ 最终侧门店名称（比较键 → 表里第一次出现的写法）
    const targets = new Map();
    for (const row of storeMap) {
      const d = storeMapDirection(row);
      const to = String(d.to === null || d.to === undefined ? '' : d.to).trim();
      const key = normText(d.from);
      if (!key || !to) continue;
      if (!targets.has(key)) targets.set(key, new Map());
      const list = targets.get(key);
      // 写法不同但比较后相同的最终门店名称，取表里第一次出现的写法
      if (!list.has(normText(to))) list.set(normText(to), to);
    }
    // 与调整侧门店名称不同的那些最终门店名称
    const others = (key) => {
      const list = targets.get(key);
      return list ? [...list].filter(([k]) => k !== key) : [];
    };
    let renamable = 0;
    let ambiguous = 0;
    // 按方向分别统计：toLedger=调整智数侧，toZhishu=调整台账侧
    let renamableLedger = 0;
    let renamableZhishu = 0;
    for (const row of storeMap) {
      const key = normText(storeMapDirection(row).from);
      if (!key) continue;
      const n = others(key).length;
      if (n === 1) {
        renamable += 1;
        if (row.dir === 'toZhishu') renamableZhishu += 1;
        else renamableLedger += 1;
      } else if (n > 1) {
        ambiguous += 1;
      }
    }
    return {
      renamable,
      ambiguous,
      renamableLedger,
      renamableZhishu,
      lookup(name) {
        const list = others(normText(name));
        return list.length === 1 ? list[0][1] : '';
      },
      isAmbiguous(name) {
        return others(normText(name)).length > 1;
      },
    };
  }

  // 导入数据前，把每一行的门店名称按门店匹配表换成最终采用的写法。
  // dir 指定处理哪个方向：'toLedger'（默认，导入智数时用）把智数写法换成台账写法；
  // 'toZhishu'（导入台账时用）把台账写法换成智数写法。
  // 返回 { rows, renamed, renames }：renames 是被调整的写法清单 [{ from, to }]（同一种写法只记一条），
  // 没有匹配表或没有需要调整的行时就是传入的 rows。
  function mapStoreNames(storeMap, rows, dir) {
    const wanted = dir || 'toLedger';
    const list = storeMap.filter((row) => (row.dir === 'toZhishu' ? 'toZhishu' : 'toLedger') === wanted);
    if (!list.length) return { rows, renamed: 0, renames: [] };
    const index = storeNameIndex(list);
    let renamed = 0;
    const renames = new Map();
    const out = rows.map((row) => {
      const name = index.lookup(row.门店名称);
      if (!name) return row;
      renamed += 1;
      if (!renames.has(row.门店名称)) renames.set(row.门店名称, name);
      return Object.assign({}, row, { 门店名称: name });
    });
    if (!renamed) return { rows, renamed: 0, renames: [] };
    return { rows: out, renamed, renames: [...renames].map(([from, to]) => ({ from, to })) };
  }

  // 导入或更换门店匹配表后调用：按匹配表调整已有智数数据的门店名称，
  // 再让只有一边有数据的行重新匹配。已经两边配好的行不改动。
  // 保存门店匹配表后重算：以台账为最终写法的行调整智数单边记录的门店名称，
  // 以智数为最终写法的行调整台账单边记录的门店名称；已经两边匹配的行不动。
  // 然后重新匹配，把因为名称变化重新对得上的记录配上。
  function applyStoreMap(state) {
    const { ml, mz } = pairMaps(state);
    const idxLedger = storeNameIndex(state.storeMap.filter((row) => (row.dir || 'toLedger') !== 'toZhishu'));
    const idxZhishu = storeNameIndex(state.storeMap.filter((row) => row.dir === 'toZhishu'));
    let renamed = 0;
    for (const rec of state.zhishu) {
      const pair = mz.get(rec.id);
      if (pair && pair.l !== null && pair.z !== null) continue;
      const name = idxLedger.lookup(rec.门店名称);
      if (name && name !== rec.门店名称) {
        rec.门店名称 = name;
        renamed += 1;
      }
    }
    for (const rec of state.ledger) {
      const pair = ml.get(rec.id);
      if (pair && pair.l !== null && pair.z !== null) continue;
      const name = idxZhishu.lookup(rec.门店名称);
      if (name && name !== rec.门店名称) {
        rec.门店名称 = name;
        renamed += 1;
      }
    }
    const { formed } = matchFree(state);
    return { renamed, formed };
  }

  // ---------- 编辑 ----------

  // 只有智数一边有数据的行上改动了某个字段：把对应的是否对应选项自动勾上，
  // 省得改完数据还要再手动选一遍（例如改业务员就自动选「改业务员」）。
  // 已勾过的选项不重复加；「漏」「匹配」这类单独选项之外可以累加多个。
  function markZhishuOnlyEdit(pair, field) {
    const option = FIELD_STATUS[field];
    if (!option) return;
    pair.status = composeStatuses(statusList(pair.status).concat(option));
    pair.manual = true;
  }

  // 修改一条记录的字段。
  // 改金额或业务员：两边都有数据的行按新数据重新判定，单边行保留人工选择的是否对应。
  // 改匹配字段（分成类型、账单月份、门店名称、客户名称）：这条记录重新参与匹配。
  // 只有智数一边的行改动数据后，自动勾上对应的是否对应选项。
  function editRecord(state, side, recId, field, value) {
    const rec = state[side].find((r) => r.id === recId);
    if (!rec || FIELDS.indexOf(field) < 0) return false;
    rec[field] = normalizeValue(field, value);
    let pair = pairOf(state, side, recId);
    if (KEY_FIELDS.indexOf(field) < 0) {
      if (pair.l !== null && pair.z !== null) {
        pair.status = judge(state.ledger.find((r) => r.id === pair.l), state.zhishu.find((r) => r.id === pair.z));
        pair.manual = false;
      } else if (side === 'zhishu' && pair.l === null && pair.z !== null) {
        markZhishuOnlyEdit(pair, field);
      }
      return true;
    }

    const saved = { status: pair.status, manual: pair.manual, note: pair.note };
    if (side === 'ledger') pair.l = null;
    else pair.z = null;
    if (pair.l === null && pair.z === null) {
      state.pairs.splice(state.pairs.indexOf(pair), 1);
    } else {
      // 原来配对的另一边变成了单边行，无法判定，留空等待人工选择。
      pair.status = '';
      pair.manual = false;
    }
    matchFree(state);
    const oldPair = pair;
    pair = pairOf(state, side, recId);
    // 这条记录并入其它行时带上原来的备注；改完仍配回原来那一行时备注已经在该行上。
    if (pair && pair !== oldPair) {
      pair.note = joinNotes(pair.note, saved.note);
      if (pair.l === null && pair.z !== null) {
        // 改完仍只有智数一边：改前的状态（人工选择）和重配后自动规则写入的状态
        // （补款、类型写法归一）都保留，再把刚改的字段对应的选项自动勾上。
        pair.status = composeStatuses(statusList(saved.status).concat(statusList(pair.status)));
        pair.manual = saved.manual;
        markZhishuOnlyEdit(pair, field);
      } else if ((pair.l === null || pair.z === null) && saved.manual) {
        // 其它单边情况：保留之前人工选择的是否对应。
        pair.status = saved.status;
        pair.manual = true;
      }
    }
    return true;
  }

  // ---------- 删除与恢复 ----------

  // 删除整行：台账和智数两边的这条数据一起移除。返回可用于恢复的快照。
  function deletePair(state, pairId) {
    const index = state.pairs.findIndex((p) => p.id === pairId);
    if (index < 0) return null;
    const pair = state.pairs[index];
    const snap = { pair, pairIndex: index, ledger: null, zhishu: null };
    state.pairs.splice(index, 1);
    for (const side of SIDES) {
      const recId = side === 'ledger' ? pair.l : pair.z;
      if (recId === null) continue;
      const i = state[side].findIndex((r) => r.id === recId);
      snap[side] = { index: i, rec: state[side][i] };
      state[side].splice(i, 1);
    }
    return snap;
  }

  function restorePair(state, snap) {
    if (!snap) return;
    for (const side of SIDES) {
      if (!snap[side]) continue;
      const i = Math.min(snap[side].index, state[side].length);
      state[side].splice(i, 0, snap[side].rec);
    }
    const i = Math.min(snap.pairIndex, state.pairs.length);
    state.pairs.splice(i, 0, snap.pair);
  }

  // ---------- 筛选、排序、统计、导出 ----------

  function filterOptions(state) {
    const types = new Map();
    const months = new Map();
    // 分成类型按对应表折算后归并：盲盒宇宙/盲盒分成这类同义写法只出一个选项。
    // 选项的显示名用对应表里智数侧的写法（from，比如「盲盒宇宙」），值仍用折算写法，
    // 筛选命中逻辑不受影响。
    const canonType = makeTypeCanon(state.typeMap);
    const typeNames = new Map();
    for (const row of state.typeMap || []) {
      const to = normText(row.to);
      if (to && !typeNames.has(to)) typeNames.set(to, row.from);
    }
    for (const side of SIDES) {
      for (const r of state[side]) {
        const tk = canonType(r.分成类型);
        if (tk && !types.has(tk)) types.set(tk, typeNames.get(tk) || tk);
        const mk = monthKey(r.账单月份);
        if (!months.has(mk)) months.set(mk, mk.startsWith('m:') ? mk.slice(2) : String(r.账单月份).trim());
      }
    }
    const typeList = [...types].sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'zh-Hans-CN'));
    const monthList = [...months].sort((a, b) => a[0].localeCompare(b[0]));
    return { types: typeList, months: monthList };
  }

  // 按筛选条件过滤行。下拉条件任一边的数据满足即命中，搜索同时匹配门店名称、客户名称、业务员。
  function filterPairs(state, pairs, f) {
    const { lm, zm } = recordMaps(state);
    return pairs.filter((pair) => {
      const recs = [];
    if (pair.l !== null && lm.get(pair.l)) recs.push(lm.get(pair.l));
    if (pair.z !== null && zm.get(pair.z)) recs.push(zm.get(pair.z));
      if (!recs.length) return false;
      const canonType = makeTypeCanon(state.typeMap);
      // 分成类型按对应表折算后比较：选「盲盒分成」也能命中写成「盲盒宇宙」的行
      if (f.type && !recs.some((r) => canonType(r.分成类型) === f.type)) return false;
      // 账单月份可以是单选（字符串）或多选（数组），元素是筛选键 'm:YYYY-MM' / 't:原文'；
      // 任一边的数据命中所选月份之一即符合
      const months = Array.isArray(f.month) ? f.month : f.month ? [f.month] : [];
      if (months.length && !recs.some((r) => months.indexOf(monthKey(r.账单月份)) >= 0)) return false;
      if (f.check === 'yes' && !pair.checked) return false;
      if (f.check === 'no' && pair.checked) return false;
      if (f.status === NO_STATUS_FILTER) {
        if (pair.status !== '') return false;
      } else if (f.status && statusList(pair.status).indexOf(f.status) < 0) {
        return false;
      }
      const q = normText(f.q);
      if (q) {
        // 搜索词能解析成数字时同时按金额找：分成对账收入或已收款金额等于这个数
        // 的行也算命中（支持 ¥/￥ 前缀和千分位逗号，如 ¥1,000.00）；
        // 数字同时也按原文搜（比如输 2025 也能搜到 2025 年月份里的文字）
        const amount = parseSearchAmount(f.q);
        const hit = recs.some((r) => {
          if (['门店名称', '客户名称', '业务员'].some((k) => normText(r[k]).includes(q))) return true;
          return amount !== null && (amountEq(r.分成对账收入, amount) || amountEq(r.已收款金额, amount));
        });
        if (!hit) return false;
      }
      return true;
    });
  }

  function sortKey(r) {
    return [monthKey(r.账单月份), normText(r.门店名称), normText(r.客户名称), normText(r.分成类型)];
  }

  // 按账单月份、门店名称、客户名称、分成类型排序。
  function sortPairs(state, pairs) {
    const { lm, zm } = recordMaps(state);
    return pairs
      .map((p) => {
        const r = (p.l !== null && lm.get(p.l)) || (p.z !== null && zm.get(p.z)) || null;
        return { p, k: r ? sortKey(r) : ['', '', '', ''] };
      })
      .sort((a, b) => {
        for (let i = 0; i < a.k.length; i++) {
          const c = a.k[i].localeCompare(b.k[i], 'zh-Hans-CN');
          if (c) return c;
        }
        return 0;
      })
      .map((x) => x.p);
  }

  function cents(v) {
    const k = amtKey(v);
    return k.charAt(0) === 'n' ? Number(k.slice(1)) : 0;
  }

  // 统计一组行：两边的条数与金额合计、是否对应各个选项的条数。金额以“元”为单位返回。
  // 多选的行在它选中的每个选项里各计 1 次。
  function stats(state, pairs) {
    const s = {
      total: pairs.length,
      ledger: { count: 0, income: 0, received: 0 },
      zhishu: { count: 0, income: 0, received: 0 },
      status: {},
    };
    const { lm, zm } = recordMaps(state);
    for (const p of pairs) {
      const l = p.l !== null ? lm.get(p.l) : null;
      const z = p.z !== null ? zm.get(p.z) : null;
      if (l) {
        s.ledger.count += 1;
        s.ledger.income += cents(l.分成对账收入);
        s.ledger.received += cents(l.已收款金额);
      }
      if (z) {
        s.zhishu.count += 1;
        s.zhishu.income += cents(z.分成对账收入);
        s.zhishu.received += cents(z.已收款金额);
      }
      const list = statusList(p.status);
      if (!list.length) s.status[''] = (s.status[''] || 0) + 1;
      for (const st of list) s.status[st] = (s.status[st] || 0) + 1;
    }
    for (const side of SIDES) {
      s[side].income /= 100;
      s[side].received /= 100;
    }
    return s;
  }

  // 导出行：取台账的值；只有智数有数据的行取智数的值。
  // 还没有选择是否对应的行写为“未选择”，方便在表格里筛选。
  function exportRows(state, pairs) {
    const { lm, zm } = recordMaps(state);
    return pairs.map((p) => {
      const r = (p.l !== null && lm.get(p.l)) || (p.z !== null && zm.get(p.z));
      return FIELDS.map((f) => r[f]).concat([p.status || '未选择', p.note]);
    });
  }

  // ---------- 删除零金额行 ----------

  // 找出「分成对账收入」和「已收款金额」都为 0（或空）的行，供“删除零金额行”按钮使用。
  // 参与判定的记录与导出口径一致：两边都有数据、只有台账有数据的行取台账记录，
  // 只有智数有数据的行取智数记录。金额是无法解析的文本（导入的脏值）时不视为 0，
  // 这种行不会被删；负数金额也不算 0。
  function findZeroAmountPairs(state) {
    const { lm, zm } = recordMaps(state);
    const isZero = (v) => {
      const n = parseAmount(v);
      return typeof n === 'number' && n === 0;
    };
    return state.pairs.filter((p) => {
      const r = (p.l !== null && lm.get(p.l)) || (p.z !== null && zm.get(p.z));
      return !!r && isZero(r.分成对账收入) && isZero(r.已收款金额);
    });
  }

  // 月租机台类分成（类型名称含「夹趣」，如夹趣盲宝）按月固定收租，金额重复是正常业务，
  // 不算入金额重复
  const MONTHLY_RENT_TYPE_HINT = '夹趣';

  // 找出金额重复的行：分成类型（按对应表折算后算同一种，月租机台类除外）和账单月份都一样的
  // 记录里，分成对账收入相同的出现了多条，这些行都是疑似重复，返回涉及的 pair id 集合。
  // 与门店名称、客户名称无关——同一个月份里不同门店/客户出现相同金额也算。
  // scope 可选：只在这个范围里找（传入其它筛选条件过滤后的行，用于按钮计数和筛选展示）；
  // 不传就是全部数据。参与判定的记录与导出口径一致：
  // 配对行/台账单边行取台账记录，智数单边行取智数记录。
  function findDuplicateAmountPairs(state, scope) {
    const { lm, zm } = recordMaps(state);
    const canonType = makeTypeCanon(state.typeMap);
    // 一级分组：分成类型折算 + 账单月份；二级分组：分成对账收入
    const groups = new Map();
    for (const p of scope || state.pairs) {
      const r = (p.l !== null && lm.get(p.l)) || (p.z !== null && zm.get(p.z));
      if (!r) continue;
      const type = canonType(r.分成类型);
      if (normText(type).includes(MONTHLY_RENT_TYPE_HINT)) continue;
      const key = [type, monthKey(r.账单月份)].join('\u0001');
      if (!groups.has(key)) groups.set(key, new Map());
      const amts = groups.get(key);
      const amt = amtKey(r.分成对账收入);
      if (!amts.has(amt)) amts.set(amt, []);
      amts.get(amt).push(p.id);
    }
    const dup = new Set();
    for (const amts of groups.values()) {
      for (const ids of amts.values()) {
        if (ids.length > 1) for (const id of ids) dup.add(id);
      }
    }
    return dup;
  }

  // 金额重复筛选时把同组（同类型同月同金额）的行排在一起：组与组之间按账单月份、
  // 分成类型折算、金额排序，同组内保持原有顺序。这样重复的金额行会相邻展示。
  function sortByDupGroups(state, pairs) {
    const { lm, zm } = recordMaps(state);
    const canonType = makeTypeCanon(state.typeMap);
    const groupKey = (p) => {
      const r = (p.l !== null && lm.get(p.l)) || (p.z !== null && zm.get(p.z));
      if (!r) return ['', '', ''];
      return [monthKey(r.账单月份), canonType(r.分成类型), amtKey(r.分成对账收入)];
    };
    return pairs
      .map((p, i) => ({ p, i }))
      .sort((a, b) => {
        const ka = groupKey(a.p);
        const kb = groupKey(b.p);
        if (ka[0] !== kb[0]) return ka[0] < kb[0] ? -1 : 1;
        if (ka[1] !== kb[1]) return ka[1] < kb[1] ? -1 : 1;
        if (ka[2] !== kb[2]) return ka[2] < kb[2] ? -1 : 1;
        return a.i - b.i; // 同组内保持原顺序
      })
      .map((x) => x.p);
  }

  // ---------- 业务员汇总 ----------

  const NO_SALES_NAME = '（未填写业务员）';

  // 按业务员聚合收款情况，供“业务员汇总”页签使用。口径以台账为准：
  // - 两边都有数据的行、只有台账有数据的行：计入分成与收款，金额一律取台账记录；
  // - 只有智数有数据的行：不计入分成金额、欠款和完成率，按业务员单独累计到
  //   zhishuOnly，页面上作为“仅有智数数据”的提示展示；
  // - 欠款按行算（分成对账收入 − 已收款金额），行内多收（差额为负）不冲抵欠款，
  //   只累计差额为正的部分；
  // - 完成率 = 已收款合计 ÷ 分成对账收入合计（分成合计为 0 时为 null，页面上显示为 —）；
  // - month 传筛选选项值（'YYYY-MM' 或原文）时只统计该月的行，配对行按台账的
  //   账单月份判断，传空统计全部。是否已核对的勾选不影响汇总（统计全部行）。
  // 分成类型分布按对应表折算归并，显示名优先用对应表里智数侧的写法（与筛选下拉一致）。
  function salesSummary(state, month) {
    const { lm, zm } = recordMaps(state);
    const canonType = makeTypeCanon(state.typeMap);
    const typeNames = new Map();
    for (const row of state.typeMap || []) {
      const to = normText(row.to);
      if (to && !typeNames.has(to)) typeNames.set(to, row.from);
    }
    const byName = new Map();
    // 金额全部用“分”累计，避免浮点误差，返回前统一换算成元
    const totals = {
      count: 0,
      income: 0,
      received: 0,
      outstanding: 0,
      zhishuOnly: { count: 0, income: 0, received: 0 },
    };

    function bucket(name) {
      let b = byName.get(name);
      if (!b) {
        b = {
          name,
          count: 0,
          income: 0,
          received: 0,
          outstanding: 0,
          types: new Map(),
          zhishuOnly: { count: 0, income: 0, received: 0 },
        };
        byName.set(name, b);
      }
      return b;
    }

    function addCounted(rec) {
      const b = bucket(String(rec.业务员 === null || rec.业务员 === undefined ? '' : rec.业务员).trim() || NO_SALES_NAME);
      const ci = cents(rec.分成对账收入);
      const cr = cents(rec.已收款金额);
      b.count += 1;
      b.income += ci;
      b.received += cr;
      if (ci - cr > 0) b.outstanding += ci - cr;
      const tk = canonType(rec.分成类型);
      if (tk) {
        let t = b.types.get(tk);
        if (!t) {
          t = { count: 0, income: 0, received: 0 };
          b.types.set(tk, t);
        }
        t.count += 1;
        t.income += ci;
        t.received += cr;
      }
      totals.count += 1;
      totals.income += ci;
      totals.received += cr;
      if (ci - cr > 0) totals.outstanding += ci - cr;
    }

    function addZhishuOnly(rec) {
      const b = bucket(String(rec.业务员 === null || rec.业务员 === undefined ? '' : rec.业务员).trim() || NO_SALES_NAME);
      const ci = cents(rec.分成对账收入);
      const cr = cents(rec.已收款金额);
      b.zhishuOnly.count += 1;
      b.zhishuOnly.income += ci;
      b.zhishuOnly.received += cr;
      totals.zhishuOnly.count += 1;
      totals.zhishuOnly.income += ci;
      totals.zhishuOnly.received += cr;
    }

    // month 可以是单个筛选值（带 'm:' 前缀或 'YYYY-MM' 原文）或多选数组（元素同上），
    // 统一折成键再比较；空（或空数组）统计全部
    const normalizeKey = (m) => (String(m).startsWith('m:') ? m : monthKey(m));
    const monthKeys = (Array.isArray(month) ? month : month ? [month] : []).map(normalizeKey);
    const hitMonth = (rec) => !monthKeys.length || monthKeys.indexOf(monthKey(rec.账单月份)) >= 0;

    for (const p of state.pairs) {
      const l = p.l !== null ? lm.get(p.l) : null;
      const z = p.z !== null ? zm.get(p.z) : null;
      if (l && hitMonth(l)) addCounted(l);
      else if (!l && z && hitMonth(z)) addZhishuOnly(z);
    }

    const rate = (countedIncome, received) => (countedIncome > 0 ? received / countedIncome : null);
    const sales = [...byName.values()]
      .map((b) => {
        const income = b.income / 100;
        const received = b.received / 100;
        return {
          name: b.name,
          count: b.count,
          income,
          received,
          outstanding: b.outstanding / 100,
          rate: rate(b.income, b.received),
          types: [...b.types]
            .map(([tk, t]) => ({
              type: tk,
              display: typeNames.get(tk) || tk,
              count: t.count,
              income: t.income / 100,
              received: t.received / 100,
            }))
            .sort((a, c) => c.income - a.income),
          zhishuOnly: { count: b.zhishuOnly.count, income: b.zhishuOnly.income / 100, received: b.zhishuOnly.received / 100 },
        };
      })
    // 有计入行（配对/台账单边）的业务员排在前面，名下只有“仅有智数数据”的排在后面
    .sort((a, c) => {
      const aHas = a.count > 0 ? 0 : 1;
      const cHas = c.count > 0 ? 0 : 1;
      return aHas - cHas || c.outstanding - a.outstanding || c.income - a.income || String(a.name).localeCompare(String(c.name), 'zh-Hans-CN');
    });
    return {
      month: month || '',
      totals: {
        count: totals.count,
        income: totals.income / 100,
        received: totals.received / 100,
        outstanding: totals.outstanding / 100,
        rate: rate(totals.income, totals.received),
        salesCount: sales.filter((x) => x.count > 0).length,
        zhishuOnly: {
          count: totals.zhishuOnly.count,
          income: totals.zhishuOnly.income / 100,
          received: totals.zhishuOnly.received / 100,
        },
      },
      sales,
    };
  }

  const api = {
    FIELDS,
    AMOUNT_FIELDS,
    KEY_FIELDS,
    STATUSES,
    CHANGE_STATUSES,
    SINGLE_STATUSES,
    STATUS_SEP,
    MATCHED,
    MISSING,
    NO_LEDGER,
    SIDES,
    SIDE_LABEL,
    NO_STATUS_FILTER,
    normText,
    editDistance,
    similarStore,
    parseSearchAmount,
    amountEq,
    round2,
    monthParts,
    monthKey,
    canonMonth,
    parseAmount,
    normalizeValue,
    amtKey,
    fieldKey,
    diffFields,
    judge,
    statusList,
    composeStatuses,
    toggleStatus,
    isPending,
    emptyState,
    hydrate,
    createRecord,
    signature,
    recordMaps,
    pairMaps,
    matchFree,
    splitTypeMismatchPairs,
    typeCanonIndex,
    nearMatch,
    countDuplicates,
    countNoteUpdates,
    addRecords,
    storeNameIndex,
    storeMapDirection,
    mapStoreNames,
    applyStoreMap,
    applyZhishuTypeNorm,
    editRecord,
    deletePair,
    restorePair,
    filterOptions,
    filterPairs,
    sortPairs,
    stats,
    exportRows,
    salesSummary,
    findZeroAmountPairs,
    findDuplicateAmountPairs,
    sortByDupGroups,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.SC = root.SC || {};
    root.SC.logic = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
