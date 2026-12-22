/* api.js — API stub 层（签名即未来真实 API，内部返回 mock）
 * TODO: 替换为真实接口（同步方式/频率/回填范围待技术确认 · Q10）
 *   GET /api/sn-records?filters...  → { code, data: SnRecord[], total }
 *   GET /api/sn-records/:sn         → { code, data: SnRecord }
 */
(function () {
  "use strict";

  const delay = (ms) => new Promise((r) => setTimeout(r, ms));

  /* 同步查询核心：api.js 与看板统计共用同一谓词，保证口径一致 */
  function filterRecords(records, f, { excludeStage = false } = {}) {
    const contains = (v, q) => (v || "").toLowerCase().includes((q || "").toLowerCase());
    return records.filter((r) => {
      if (f.docNo && !(contains(r.sourceDocNo, f.docNo) || contains(r.sn, f.docNo))) return false;
      if (f.machine && r.machineName !== f.machine) return false;
      if (f.store && !(r.owner && r.owner.store === f.store)) return false;
      if (f.customer && !(r.owner && r.owner.customer === f.customer)) return false;
      if (!excludeStage && f.stage && String(r.stage) !== String(f.stage)) return false;
      if (f.bizType && r.bizType !== f.bizType) return false;
      if (f.k3 && !contains(r.k3, f.k3)) return false;
      if (f.docType && r.sourceDocType !== f.docType) return false;
      if (f.printed && String(r.printed) !== f.printed) return false;
      if (f.oa && !(contains(r.oaContract, f.oa))) return false;
      if (f.salesman && r.salesman !== f.salesman) return false;
      if (f.warehouse && !(r.owner && r.owner.warehouse === f.warehouse)) return false;
      return true;
    });
  }

  const API = {
    /* GET /api/sn-records — 列表查询（带模拟网络延迟，供骨架屏演示） */
    async fetchSnRecords(filters = {}) {
      await delay(320);
      // TODO: replace with fetch('/api/sn-records') — 保持返回结构一致
      const rows = filterRecords(window.DB.records, filters);
      return { code: 0, data: rows, total: rows.length };
    },

    /* GET /api/sn-records/:sn — 详情（含生命周期记录，按时间倒序） */
    async fetchSnDetail(sn) {
      await delay(160);
      // TODO: replace with fetch('/api/sn-records/' + sn)
      const rec = window.DB.records.find((r) => r.sn === sn);
      if (!rec) return { code: 404, data: null };
      const events = [...rec.events].sort((a, b) => (a.time < b.time ? 1 : -1));
      return { code: 0, data: { ...rec, events } };
    },
  };

  window.API = API;
  window.SNQuery = { filterRecords };
})();
