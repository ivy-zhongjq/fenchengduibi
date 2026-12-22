/* mock.js — 机台SN生命周期 唯一数据源（window.DB / window.META）
 * 原型 v4 口径：
 *   状态轴（机台物理位置）：1 未入库（在制） → 2 在库 → 3 门店在用 → 4 已报废（可回流）
 *   条码维度：0 未启用条码（不占阶段位，剥离为统计条）
 *   动作（质检绑定/激活/维修/换绑…）全部为事件：facts=单据摘要键值、diff=变更前后、approval=审批留痕
 *   pending=由同步数据推导的悬置态（只亮灯，不发起流程）
 */
(function () {
  "use strict";

  const META = {
    machines: [
      "极速赛车 4 座", "狂野摩托 2 座", "欢乐马戏团", "篮球先锋", "星际穿越射击",
      "儿童摇摆机", "海洋大冒险", "舞立方", "魔法学院", "财神爷推币机",
      "魔法飞车 6 座", "萌趣摇摆机",
    ],
    stores: [
      "广州天河旗舰店", "广州白云店", "佛山南海店", "佛山顺德店", "中山石岐店",
      "珠海拱北店", "珠海九州港店", "深圳龙华店", "江门新会店",
    ],
    customers: [
      "广州星辉游乐设备有限公司", "佛山欢客隆游乐设备有限公司", "中山乐派动漫有限公司",
      "珠海海玩城", "深圳动次打次娱乐有限公司", "江门金逸游乐有限公司",
    ],
    warehouses: [
      "中山总仓·新机库", "中山总仓·二手仓", "中山总仓·暂存区", "中山总仓·报废区", "佛山外仓·新机区",
    ],
    salesmen: ["陈志明", "林晓彤", "黄伟强", "吴俊杰"],
    bizTypes: ["合作", "销售", "测试"],
    // 源单类型选项 = 需求 6.2 全量清单（补充"报废单"以覆盖终态记录，需与需求方确认）
    sourceDocTypes: [
      "生产订单", "采购订单", "生产入库", "采购入库", "其他入库", "简单生产入库",
      "销售出库", "其他出库", "合作出库", "调拨", "测试出库",
      "销售退货单", "其他出库单(退货)", "WMS条码", "excel条码", "报废单",
    ],
  };

  const DB = {
    records: [
      /* ───────────── ⓪ 未启用条码 · 条码维度（3，不占阶段位） ───────────── */
      {
        sn: "SN261218021", stage: 0, machineName: null, k3: null, mainboard: null, zlb: null,
        bizType: null, repair: null, pending: null, printed: false, createdAt: "2026-12-18 10:24",
        batch: "TM-B20261218-A", sourceDocType: "WMS条码", sourceDocNo: "WMS-TM-20261218-07",
        owner: { type: "none" }, oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-18 10:24", docType: "WMS条码", docNo: "WMS-TM-20261218-07", place: "中山总仓·条码库", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "TM-B20261218-A" }, { k: "生成方式", v: "WMS 批量生成" }, { k: "打印状态", v: "未打印" }], note: "尚未关联机台使用。" },
        ],
      },
      {
        sn: "SN261212034", stage: 0, machineName: null, k3: null, mainboard: null, zlb: null,
        bizType: null, repair: null, pending: null, printed: false, createdAt: "2026-12-12 15:40",
        batch: "EX-20261212", sourceDocType: "excel条码", sourceDocNo: "EX-TM-20261212-03",
        owner: { type: "none" }, oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-12 15:40", docType: "excel条码", docNo: "EX-TM-20261212-03", place: "—", by: "郑文斌", sys: "Excel导入", facts: [{ k: "批次", v: "EX-20261212" }, { k: "生成方式", v: "Excel 导入" }, { k: "导入范围", v: "供应商条码清单 · 共 40 枚" }], note: "尚未关联机台使用。" },
        ],
      },
      {
        sn: "SN261205018", stage: 0, machineName: null, k3: null, mainboard: null, zlb: null,
        bizType: null, repair: null, pending: null, printed: false, createdAt: "2026-12-05 09:12",
        batch: "TM-B20261205-C", sourceDocType: "WMS条码", sourceDocNo: "WMS-TM-20261205-22",
        owner: { type: "none" }, oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-05 09:12", docType: "WMS条码", docNo: "WMS-TM-20261205-22", place: "中山总仓·条码库", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "TM-B20261205-C" }, { k: "生成方式", v: "WMS 号段生成" }, { k: "打印状态", v: "未打印" }], note: "待生产领用。" },
        ],
      },

      /* ───────────── ① 未入库（在制）（2） ───────────── */
      {
        sn: "SN261208035", stage: 1, machineName: "极速赛车 4 座", k3: "JTWL.A01.0035",
        mainboard: "MB-8823-6121", zlb: "ZLB-4C77-0233", bizType: null, repair: null, pending: null,
        printed: true, createdAt: "2026-12-08 08:30", batch: "PB-202612-A",
        sourceDocType: "生产订单", sourceDocNo: "SCDD-20261208-12",
        owner: { type: "warehouse", warehouse: "品质检测线2 · 总装车间" },
        oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-08 08:30", docType: "WMS条码", docNo: "WMS-TM-20261208-35", place: "总装线A", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202612-A" }, { k: "生成方式", v: "生产领用生成" }, { k: "打印状态", v: "待绑定后打印" }], note: "" },
          { t: "质检绑定", time: "2026-12-15 14:05", docType: "生产订单", docNo: "SCDD-20261208-12", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-6121" }, { k: "智联宝", v: "ZLB-4C77-0233" }, { k: "标签", v: "绑定完成后生成并打印" }, { k: "同步", v: "主板→世宇后台 ✔ · 智联宝→游艺宝 ✔" }], note: "绑定动作不占状态位，机台当前为未入库（在制）。" },
        ],
      },
      {
        sn: "SN261210036", stage: 1, machineName: "狂野摩托 2 座", k3: "JTWL.A02.0012",
        mainboard: "MB-9125-0088", zlb: "ZLB-4C77-0310", bizType: null, repair: null, pending: null,
        printed: true, createdAt: "2026-12-10 11:02", batch: "PB-202612-B",
        sourceDocType: "采购订单", sourceDocNo: "CGDD-20261210-04",
        owner: { type: "warehouse", warehouse: "品质检测线1 · 总装车间" },
        oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-10 11:02", docType: "WMS条码", docNo: "WMS-TM-20261210-36", place: "总装线B", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202612-B" }, { k: "生成方式", v: "外协整机到厂补录" }], note: "" },
          { t: "质检绑定", time: "2026-12-16 16:20", docType: "采购订单", docNo: "CGDD-20261210-04", place: "品质检测线1", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-9125-0088" }, { k: "智联宝", v: "ZLB-4C77-0310" }, { k: "标签", v: "已生成并打印" }, { k: "同步", v: "主板→世宇后台 ✔ · 智联宝→游艺宝 ✔" }], note: "" },
        ],
      },

      /* ───────────── ② 在库（4） ───────────── */
      {
        sn: "SN261216040", stage: 2, machineName: "欢乐马戏团", k3: "JTWL.B03.0007",
        mainboard: "MB-8801-1145", zlb: "ZLB-4C77-0189", bizType: null, repair: null, pending: null,
        printed: true, createdAt: "2026-12-08 08:30", batch: "PB-202612-A",
        sourceDocType: "生产入库", sourceDocNo: "SCRK-20261216-09",
        owner: { type: "warehouse", warehouse: "中山总仓·新机库" },
        oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-08 08:30", docType: "WMS条码", docNo: "WMS-TM-20261208-40", place: "总装线A", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202612-A" }, { k: "生成方式", v: "生产领用生成" }], note: "" },
          { t: "质检绑定", time: "2026-12-15 15:10", docType: "生产订单", docNo: "SCDD-20261208-13", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8801-1145" }, { k: "智联宝", v: "ZLB-4C77-0189" }], note: "" },
          { t: "生产入库", time: "2026-12-16 17:45", docType: "生产入库", docNo: "SCRK-20261216-09", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", facts: [{ k: "仓库", v: "中山总仓·新机库" }], note: "整装入库，待出货。" },
        ],
      },
      {
        sn: "SN261214041", stage: 2, machineName: "篮球先锋", k3: "JTWL.B01.0021",
        mainboard: "MB-8801-1162", zlb: null, bizType: null, repair: null, pending: null,
        printed: true, createdAt: "2026-12-09 09:20", batch: "PB-202612-B",
        sourceDocType: "采购入库", sourceDocNo: "CGRK-20261214-03",
        owner: { type: "warehouse", warehouse: "佛山外仓·新机区" },
        oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-09 09:20", docType: "WMS条码", docNo: "WMS-TM-20261209-41", place: "总装线B", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202612-B" }, { k: "生成方式", v: "生产领用生成" }], note: "" },
          { t: "质检绑定", time: "2026-12-13 11:30", docType: "生产订单", docNo: "SCDD-20261209-05", place: "品质检测线1", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8801-1162" }, { k: "智联宝", v: "未绑定" }, { k: "补绑节点", v: "出货扫码时补绑（5.4）" }], note: "" },
          { t: "采购入库", time: "2026-12-14 10:05", docType: "采购入库", docNo: "CGRK-20261214-03", place: "佛山外仓·新机区", by: "郑文斌", sys: "WMS条码系统", facts: [{ k: "仓库", v: "佛山外仓·新机区" }], note: "入佛山外仓待发。" },
        ],
      },
      {
        sn: "SN260511018", stage: 2, machineName: "星际穿越射击", k3: "JTWL.A05.0030",
        mainboard: "MB-8823-4032", zlb: "ZLB-4C77-0077", bizType: null, repair: null, pending: null,
        printed: true, createdAt: "2026-05-20 09:00", batch: "PB-202605-A",
        sourceDocType: "销售退货单", sourceDocNo: "XSTH-20261209-02",
        owner: { type: "warehouse", warehouse: "中山总仓·二手仓" },
        oaContract: "OA-HT-2026-0063", warrantyEnd: "2027-06-02", salesman: "黄伟强", outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-05-20 09:00", docType: "WMS条码", docNo: "WMS-TM-20260520-18", place: "总装线A", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202605-A" }], note: "" },
          { t: "质检绑定", time: "2026-05-26 14:40", docType: "生产订单", docNo: "SCDD-20260520-08", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-4032" }, { k: "智联宝", v: "ZLB-4C77-0077" }], note: "" },
          { t: "生产入库", time: "2026-05-28 16:20", docType: "生产入库", docNo: "SCRK-20260528-02", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", facts: [{ k: "仓库", v: "中山总仓·新机库" }], note: "" },
          { t: "销售出库", time: "2026-06-02 10:15", docType: "销售出库", docNo: "XSCK-20260602-15", place: "佛山顺德店", by: "李嘉豪", sys: "K3", facts: [{ k: "客户", v: "佛山欢客隆游乐设备有限公司" }, { k: "业务类型", v: "销售" }, { k: "OA 合同", v: "OA-HT-2026-0063" }, { k: "过保日期", v: "2027-06-02" }], note: "初次绑定客户与门店。" },
          { t: "退货", time: "2026-12-09 09:30", docType: "销售退货单", docNo: "XSTH-20261209-02", place: "中山总仓·二手仓", by: "何美玲", sys: "机台出货跟踪", facts: [{ k: "OA 流程", v: "OA-TH-2026-0118" }, { k: "OA 完成时间", v: "2026-12-11" }, { k: "是否到仓", v: "是（2026-12-12）" }, { k: "检验判定", v: "可再用 → 入二手仓" }], note: "待二次销售 / 再合作。" },
        ],
      },
      {
        sn: "SN261210043", stage: 2, machineName: "儿童摇摆机", k3: "JTWL.C01.0005",
        mainboard: "MB-8102-0221", zlb: "ZLB-4C77-0154", bizType: null, repair: null, pending: null,
        printed: true, createdAt: "2026-09-01 10:10", batch: "PB-202609-C",
        sourceDocType: "其他入库", sourceDocNo: "QTRK-20261210-01",
        owner: { type: "warehouse", warehouse: "中山总仓·暂存区" },
        oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-09-01 10:10", docType: "WMS条码", docNo: "WMS-TM-20260901-43", place: "总装线A", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202609-C" }], note: "" },
          { t: "质检绑定", time: "2026-09-05 15:35", docType: "生产订单", docNo: "SCDD-20260901-02", place: "品质检测线1", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8102-0221" }, { k: "智联宝", v: "ZLB-4C77-0154" }], note: "" },
          { t: "其他入库", time: "2026-12-10 14:50", docType: "其他入库", docNo: "QTRK-20261210-01", place: "中山总仓·暂存区", by: "郑文斌", sys: "WMS条码系统", facts: [{ k: "仓库", v: "中山总仓·暂存区" }], note: "展会样机撤展回仓，暂存待评估。" },
        ],
      },

      /* ───────────── ③ 门店在用（6） ───────────── */
      {
        sn: "SN260311007", stage: 3, machineName: "海洋大冒险", k3: "JTWL.A03.0011",
        mainboard: "MB-8823-2150", zlb: "ZLB-4C77-0098", bizType: "合作", repair: null, pending: null,
        printed: true, createdAt: "2026-03-11 08:50", batch: "PB-202603-A",
        sourceDocType: "合作出库", sourceDocNo: "HZCK-20260402-11",
        owner: { type: "store", customer: "珠海海玩城", store: "珠海拱北店" },
        oaContract: "OA-HT-2026-0036", warrantyEnd: "2027-06-01", salesman: "黄伟强", outboundDate: "2026-04-02",
        events: [
          { t: "条码生成", time: "2026-03-11 08:50", docType: "WMS条码", docNo: "WMS-TM-20260311-07", place: "总装线A", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202603-A" }], note: "" },
          { t: "质检绑定", time: "2026-03-18 14:15", docType: "生产订单", docNo: "SCDD-20260311-06", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-2150" }, { k: "智联宝", v: "ZLB-4C77-0098" }], note: "" },
          { t: "生产入库", time: "2026-03-20 17:30", docType: "生产入库", docNo: "SCRK-20260320-06", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", facts: [{ k: "仓库", v: "中山总仓·新机库" }], note: "" },
          { t: "合作出库", time: "2026-04-02 09:40", docType: "合作出库", docNo: "HZCK-20260402-11", place: "珠海九州港店", by: "李嘉豪", sys: "K3", facts: [{ k: "客户", v: "珠海海玩城" }, { k: "业务类型", v: "合作" }, { k: "OA 合同", v: "OA-HT-2026-0036" }, { k: "过保日期", v: "2027-06-01" }], note: "初次绑定客户与门店。" },
          { t: "关联绑定", time: "2026-04-06 11:20", docType: "合作机台SN管理", docNo: null, place: "珠海九州港店", by: "蒋宇凡", sys: "合作机台SN管理", facts: [{ k: "入口", v: "合作机台SN管理" }, { k: "场景", v: "无门店激活，此处关联绑定" }], note: "" },
          { t: "调整门店", time: "2026-08-19 15:05", docType: "合作机台SN管理", docNo: null, place: "珠海拱北店", by: "蒋宇凡", sys: "合作机台SN管理", diff: [{ label: "门店", from: "珠海九州港店", to: "珠海拱北店" }], facts: [{ k: "调整原因", v: "客户新址搬迁" }, { k: "留痕", v: "调整前后门店 · 时间 · 操作人" }], note: "" },
        ],
      },
      {
        sn: "SN260309009", stage: 3, machineName: "极速赛车 4 座", k3: "JTWL.A01.0028",
        mainboard: "MB-8823-6244", zlb: "ZLB-4C77-0121", bizType: "合作",
        repair: { wo: "RWO-20261214-06", since: "2026-12-10", place: "海外售后维修区" }, pending: null,
        printed: true, createdAt: "2026-03-09 09:30", batch: "PB-202603-A",
        sourceDocType: "合作出库", sourceDocNo: "HZCK-20260315-08",
        owner: { type: "store", customer: "中山乐派动漫有限公司", store: "中山石岐店" },
        oaContract: "OA-HT-2026-0021", warrantyEnd: "2027-03-15", salesman: "陈志明", outboundDate: "2026-03-15",
        events: [
          { t: "条码生成", time: "2026-03-09 09:30", docType: "WMS条码", docNo: "WMS-TM-20260309-09", place: "总装线A", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202603-A" }], note: "" },
          { t: "质检绑定", time: "2026-03-12 13:25", docType: "生产订单", docNo: "SCDD-20260309-03", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-5017" }, { k: "智联宝", v: "ZLB-4C77-0121" }], note: "" },
          { t: "生产入库", time: "2026-03-13 16:40", docType: "生产入库", docNo: "SCRK-20260313-04", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", facts: [{ k: "仓库", v: "中山总仓·新机库" }], note: "" },
          { t: "合作出库", time: "2026-03-15 10:20", docType: "合作出库", docNo: "HZCK-20260315-08", place: "中山石岐店", by: "李嘉豪", sys: "K3", facts: [{ k: "客户", v: "中山乐派动漫有限公司" }, { k: "业务类型", v: "合作" }, { k: "OA 合同", v: "OA-HT-2026-0021" }, { k: "过保日期", v: "2027-03-15" }], note: "初次绑定客户与门店。" },
          { t: "维修登记", time: "2026-12-10 11:00", docType: "维修工单", docNo: "RWO-20261214-06", place: "海外售后维修区", by: "罗嘉怡", sys: "海外售后平台", facts: [{ k: "维修工单", v: "RWO-20261214-06" }, { k: "位置", v: "海外售后维修区" }, { k: "归属口径", v: "当前归属保持原门店（Q2）" }], note: "返厂维修，不改变门店在用状态。" },
          { t: "主板换绑", time: "2026-12-14 17:10", docType: "维修工单", docNo: "RWO-20261214-06", place: "海外售后维修区", by: "罗嘉怡", sys: "海外售后平台", diff: [{ label: "主板序列号", from: "MB-8823-5017", to: "MB-8823-6244" }], facts: [{ k: "同步", v: "换绑记录已同步世宇后台 ✔" }], note: "" },
        ],
      },
      {
        sn: "SN260428013", stage: 3, machineName: "舞立方", k3: "JTWL.D02.0009",
        mainboard: "MB-7300-0506", zlb: "ZLB-4C77-0106", bizType: "销售", repair: null, pending: null,
        printed: true, createdAt: "2026-04-11 08:45", batch: "PB-202604-B",
        sourceDocType: "销售出库", sourceDocNo: "XSCK-20260428-21",
        owner: { type: "store", customer: "深圳动次打次娱乐有限公司", store: "深圳龙华店" },
        oaContract: "OA-HT-2026-0048", warrantyEnd: "2027-04-28", salesman: "林晓彤", outboundDate: "2026-04-28",
        events: [
          { t: "条码生成", time: "2026-04-11 08:45", docType: "WMS条码", docNo: "WMS-TM-20260411-13", place: "总装线B", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202604-B" }], note: "" },
          { t: "质检绑定", time: "2026-04-18 15:50", docType: "生产订单", docNo: "SCDD-20260411-09", place: "品质检测线1", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-7300-0506" }, { k: "智联宝", v: "ZLB-4C77-0106" }], note: "" },
          { t: "生产入库", time: "2026-04-22 10:30", docType: "生产入库", docNo: "SCRK-20260422-07", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", facts: [{ k: "仓库", v: "中山总仓·新机库" }], note: "" },
          { t: "销售出库", time: "2026-04-28 14:00", docType: "销售出库", docNo: "XSCK-20260428-21", place: "深圳龙华店", by: "李嘉豪", sys: "K3", facts: [{ k: "客户", v: "深圳动次打次娱乐有限公司" }, { k: "业务类型", v: "销售" }, { k: "OA 合同", v: "OA-HT-2026-0048" }, { k: "过保日期", v: "2027-04-28" }], note: "初次绑定客户与门店。" },
          { t: "门店激活", time: "2026-05-03 10:12", docType: "门店激活", docNo: null, place: "深圳龙华店", by: "门店自助 · 王璐", sys: "游艺宝", facts: [{ k: "激活方式", v: "门店自助" }, { k: "所在门店", v: "深圳龙华店" }, { k: "关联客户", v: "深圳动次打次娱乐有限公司（固定）" }], approval: { state: "运营审批通过", by: "刘芳", time: "2026-05-04 09:12" }, note: "激活不占状态位，仅事件记录。" },
        ],
      },
      {
        sn: "SN260310004", stage: 3, machineName: "魔法学院", k3: "JTWL.B04.0016",
        mainboard: "MB-8801-0921", zlb: "ZLB-4C77-0065", bizType: "销售", repair: null,
        pending: [{ label: "退货 OA 进行中 · 货未到仓" }],
        printed: true, createdAt: "2026-02-10 09:05", batch: "PB-202602-A",
        sourceDocType: "销售出库", sourceDocNo: "XSCK-20260310-17",
        owner: { type: "store", customer: "广州星辉游乐设备有限公司", store: "广州天河旗舰店" },
        oaContract: "OA-HT-2026-0052", warrantyEnd: "2027-03-10", salesman: "林晓彤", outboundDate: "2026-03-10",
        events: [
          { t: "条码生成", time: "2026-02-10 09:05", docType: "WMS条码", docNo: "WMS-TM-20260210-04", place: "总装线A", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202602-A" }], note: "" },
          { t: "质检绑定", time: "2026-02-25 14:20", docType: "生产订单", docNo: "SCDD-20260210-11", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8801-0921" }, { k: "智联宝", v: "ZLB-4C77-0065" }], note: "" },
          { t: "生产入库", time: "2026-02-27 16:10", docType: "生产入库", docNo: "SCRK-20260227-03", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", facts: [{ k: "仓库", v: "中山总仓·新机库" }], note: "" },
          { t: "销售出库", time: "2026-03-10 10:35", docType: "销售出库", docNo: "XSCK-20260310-17", place: "广州天河旗舰店", by: "李嘉豪", sys: "K3", facts: [{ k: "客户", v: "广州星辉游乐设备有限公司" }, { k: "业务类型", v: "销售" }, { k: "OA 合同", v: "OA-HT-2026-0052" }, { k: "过保日期", v: "2027-03-10" }], note: "初次绑定客户与门店。" },
          { t: "退货", time: "2026-12-20 09:15", docType: "OA退货流程", docNo: "OA-TH-2026-0127", place: "—（货未到仓）", by: "蒋宇凡", sys: "机台出货跟踪", facts: [{ k: "OA 流程", v: "OA-TH-2026-0127" }, { k: "OA 状态", v: "进行中（2026-12-20 发起）" }, { k: "是否到仓", v: "否" }, { k: "后续", v: "到仓后由仓库检验判定去向" }], note: "货未到仓，状态保持门店在用。" },
        ],
      },
      {
        sn: "SN260718026", stage: 3, machineName: "财神爷推币机", k3: "JTWL.C03.0002",
        mainboard: "MB-8102-0307", zlb: "ZLB-4C77-0141", bizType: "测试", repair: null,
        pending: [{ label: "测试期已到期 · 未转合作" }],
        printed: true, createdAt: "2026-06-11 10:25", batch: "PB-202606-B",
        sourceDocType: "测试出库", sourceDocNo: "CSCK-20260718-02",
        owner: { type: "store", customer: "中山乐派动漫有限公司", store: "中山石岐店" },
        oaContract: null, warrantyEnd: null, salesman: "陈志明", outboundDate: "2026-07-18",
        events: [
          { t: "条码生成", time: "2026-06-11 10:25", docType: "WMS条码", docNo: "WMS-TM-20260611-26", place: "总装线B", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202606-B" }], note: "" },
          { t: "质检绑定", time: "2026-06-30 15:45", docType: "生产订单", docNo: "SCDD-20260611-07", place: "品质检测线1", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8102-0307" }, { k: "智联宝", v: "ZLB-4C77-0141" }], note: "" },
          { t: "生产入库", time: "2026-07-02 11:20", docType: "生产入库", docNo: "SCRK-20260702-05", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", facts: [{ k: "仓库", v: "中山总仓·新机库" }], note: "" },
          { t: "测试出库", time: "2026-07-18 09:55", docType: "测试出库", docNo: "CSCK-20260718-02", place: "中山石岐店", by: "何美玲", sys: "K3", facts: [{ k: "客户", v: "中山乐派动漫有限公司" }, { k: "业务类型", v: "测试" }, { k: "测试期", v: "90 天（至 2026-10-16）" }, { k: "转合作规则", v: "重开出库单 or 沿用原单 · 待确认（Q6）" }], note: "" },
        ],
      },
      {
        sn: "SN260411015", stage: 3, machineName: "魔法飞车 6 座", k3: "JTWL.A04.0019",
        mainboard: "MB-8823-3120", zlb: "ZLB-4C77-0118", bizType: "合作", repair: null, pending: null,
        printed: true, createdAt: "2026-04-11 09:10", batch: "PB-202604-B",
        sourceDocType: "合作出库", sourceDocNo: "HZCK-20261215-05",
        owner: { type: "store", customer: "佛山欢客隆游乐设备有限公司", store: "佛山南海店" },
        oaContract: "OA-HT-2026-0104", warrantyEnd: "2027-12-15", salesman: "黄伟强", outboundDate: "2026-12-15",
        events: [
          { t: "条码生成", time: "2026-04-11 09:10", docType: "WMS条码", docNo: "WMS-TM-20260411-15", place: "总装线A", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202604-B" }], note: "" },
          { t: "质检绑定", time: "2026-04-16 14:30", docType: "生产订单", docNo: "SCDD-20260411-04", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-3120" }, { k: "智联宝", v: "ZLB-4C77-0118" }], note: "" },
          { t: "生产入库", time: "2026-04-18 17:00", docType: "生产入库", docNo: "SCRK-20260418-06", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", facts: [{ k: "仓库", v: "中山总仓·新机库" }], note: "" },
          { t: "销售出库", time: "2026-05-10 10:40", docType: "销售出库", docNo: "XSCK-20260510-09", place: "广州白云店", by: "李嘉豪", sys: "K3", facts: [{ k: "客户", v: "广州星辉游乐设备有限公司" }, { k: "业务类型", v: "销售" }], note: "初次绑定客户与门店。" },
          { t: "退货", time: "2026-09-22 09:20", docType: "销售退货单", docNo: "XSTH-20260922-04", place: "中山总仓·二手仓", by: "何美玲", sys: "机台出货跟踪", facts: [{ k: "OA 流程", v: "OA-TH-2026-0089" }, { k: "是否到仓", v: "是（2026-09-24）" }, { k: "检验判定", v: "可再用 → 入二手仓" }], note: "" },
          { t: "合作出库", time: "2026-12-15 11:35", docType: "合作出库", docNo: "HZCK-20261215-05", place: "佛山南海店", by: "李嘉豪", sys: "K3", facts: [{ k: "客户", v: "佛山欢客隆游乐设备有限公司" }, { k: "业务类型", v: "合作" }, { k: "OA 合同", v: "OA-HT-2026-0104" }, { k: "来源", v: "二手仓再发出" }], note: "重新绑定客户与门店。" },
        ],
      },

      /* ───────────── ④ 已报废（1） ───────────── */
      {
        sn: "SN250111002", stage: 4, machineName: "萌趣摇摆机", k3: "JTWL.C01.0001",
        mainboard: "MB-8102-0011", zlb: "ZLB-4C77-0009", bizType: "合作", repair: null, pending: null,
        printed: true, createdAt: "2025-01-11 08:30", batch: "PB-202501-A",
        sourceDocType: "报废单", sourceDocNo: "BF-20261130-01",
        owner: { type: "warehouse", warehouse: "中山总仓·报废区" },
        oaContract: "OA-HT-2025-0012", warrantyEnd: "2026-01-11", salesman: "陈志明", outboundDate: null,
        events: [
          { t: "条码生成", time: "2025-01-11 08:30", docType: "WMS条码", docNo: "WMS-TM-20250111-02", place: "总装线A", by: "张敏", sys: "WMS条码系统", facts: [{ k: "批次", v: "PB-202501-A" }], note: "" },
          { t: "质检绑定", time: "2025-01-18 14:10", docType: "生产订单", docNo: "SCDD-20250111-01", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8102-0011" }, { k: "智联宝", v: "ZLB-4C77-0009" }], note: "" },
          { t: "生产入库", time: "2025-01-20 16:00", docType: "生产入库", docNo: "SCRK-20250120-01", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", facts: [{ k: "仓库", v: "中山总仓·新机库" }], note: "" },
          { t: "合作出库", time: "2025-03-05 10:10", docType: "合作出库", docNo: "HZCK-20250305-03", place: "江门新会店", by: "陈志明", sys: "K3", facts: [{ k: "客户", v: "江门金逸游乐有限公司" }, { k: "业务类型", v: "合作" }, { k: "OA 合同", v: "OA-HT-2025-0012" }], note: "初次绑定客户与门店。" },
          { t: "退货", time: "2026-11-18 09:40", docType: "销售退货单", docNo: "XSTH-20261118-07", place: "中山总仓·暂存区", by: "何美玲", sys: "机台出货跟踪", facts: [{ k: "OA 流程", v: "OA-TH-2026-0102" }, { k: "是否到仓", v: "是（2026-11-20）" }, { k: "入仓", v: "中山总仓·暂存区" }], note: "" },
          { t: "报废", time: "2026-11-30 15:20", docType: "报废单", docNo: "BF-20261130-01", place: "中山总仓·报废区", by: "郑文斌", sys: "K3", facts: [{ k: "检验判定", v: "不可用" }, { k: "去向", v: "报废终态 · 不再细分回收拆解" }, { k: "可回收部件", v: "另行入库记录" }], note: "" },
        ],
      },
    ],
  };

  window.DB = DB;
  window.META = META;
})();
