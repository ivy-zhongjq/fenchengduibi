/* mock.js — 机台SN生命周期 唯一数据源（window.DB / window.META）
 * 业务口径依据《机台SN生命周期管理需求说明》v1.0（2026-12-22）
 * 阶段：①条码待关联 ②质检绑定 ③在库 ④门店在用 ⑤已报废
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
      /* ───────────── ① 条码待关联（3） ───────────── */
      {
        sn: "SN261218021", stage: 1, machineName: null, k3: null, mainboard: null, zlb: null,
        bizType: null, repair: null, printed: false, createdAt: "2026-12-18 10:24",
        batch: "TM-B20261218-A", sourceDocType: "WMS条码", sourceDocNo: "WMS-TM-20261218-07",
        owner: { type: "none" }, oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-18 10:24", docType: "WMS条码", docNo: "WMS-TM-20261218-07", place: "中山总仓·条码库", by: "张敏", sys: "WMS条码系统", note: "20261218 批次第 07 枚，尚未关联机台使用。" },
        ],
      },
      {
        sn: "SN261212034", stage: 1, machineName: null, k3: null, mainboard: null, zlb: null,
        bizType: null, repair: null, printed: false, createdAt: "2026-12-12 15:40",
        batch: "EX-20261212", sourceDocType: "excel条码", sourceDocNo: "EX-TM-20261212-03",
        owner: { type: "none" }, oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-12 15:40", docType: "excel条码", docNo: "EX-TM-20261212-03", place: "—", by: "郑文斌", sys: "Excel导入", note: "供应商条码清单批量导入，本批共 40 枚。" },
        ],
      },
      {
        sn: "SN261205018", stage: 1, machineName: null, k3: null, mainboard: null, zlb: null,
        bizType: null, repair: null, printed: false, createdAt: "2026-12-05 09:12",
        batch: "TM-B20261205-C", sourceDocType: "WMS条码", sourceDocNo: "WMS-TM-20261205-22",
        owner: { type: "none" }, oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-05 09:12", docType: "WMS条码", docNo: "WMS-TM-20261205-22", place: "中山总仓·条码库", by: "张敏", sys: "WMS条码系统", note: "号段批量生成，待生产领用。" },
        ],
      },

      /* ───────────── ② 质检绑定（2） ───────────── */
      {
        sn: "SN261208035", stage: 2, machineName: "极速赛车 4 座", k3: "JTWL.A01.0035",
        mainboard: "MB-8823-6121", zlb: "ZLB-4C77-0233", bizType: null, repair: null,
        printed: true, createdAt: "2026-12-08 08:30", batch: "PB-202612-A",
        sourceDocType: "生产订单", sourceDocNo: "SCDD-20261208-12",
        owner: { type: "warehouse", warehouse: "品质检测线2 · 总装车间" },
        oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-08 08:30", docType: "WMS条码", docNo: "WMS-TM-20261208-35", place: "总装线A", by: "张敏", sys: "WMS条码系统", note: "生产领用号段，绑定完成后打印标签。" },
          { t: "质检绑定", time: "2026-12-15 14:05", docType: "生产订单", docNo: "SCDD-20261208-12", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", note: "SN ↔ 主板 MB-8823-6121 ↔ 智联宝 ZLB-4C77-0233 绑定完成，已生成并打印标签。", extra: "同步：主板序列号 → 世宇后台 ✔ ／ 智联宝 → 游艺宝 ✔" },
        ],
      },
      {
        sn: "SN261210036", stage: 2, machineName: "狂野摩托 2 座", k3: "JTWL.A02.0012",
        mainboard: "MB-9125-0088", zlb: "ZLB-4C77-0310", bizType: null, repair: null,
        printed: true, createdAt: "2026-12-10 11:02", batch: "PB-202612-B",
        sourceDocType: "采购订单", sourceDocNo: "CGDD-20261210-04",
        owner: { type: "warehouse", warehouse: "品质检测线1 · 总装车间" },
        oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-10 11:02", docType: "WMS条码", docNo: "WMS-TM-20261210-36", place: "总装线B", by: "张敏", sys: "WMS条码系统", note: "外协采购整机到厂后补录条码。" },
          { t: "质检绑定", time: "2026-12-16 16:20", docType: "采购订单", docNo: "CGDD-20261210-04", place: "品质检测线1", by: "欧阳倩", sys: "WMS条码系统", note: "SN ↔ 主板 MB-9125-0088 ↔ 智联宝 ZLB-4C77-0310 绑定完成，标签已打印。", extra: "同步：主板序列号 → 世宇后台 ✔ ／ 智联宝 → 游艺宝 ✔" },
        ],
      },

      /* ───────────── ③ 在库（4） ───────────── */
      {
        sn: "SN261216040", stage: 3, machineName: "欢乐马戏团", k3: "JTWL.B03.0007",
        mainboard: "MB-8801-1145", zlb: "ZLB-4C77-0189", bizType: null, repair: null,
        printed: true, createdAt: "2026-12-08 08:30", batch: "PB-202612-A",
        sourceDocType: "生产入库", sourceDocNo: "SCRK-20261216-09",
        owner: { type: "warehouse", warehouse: "中山总仓·新机库" },
        oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-08 08:30", docType: "WMS条码", docNo: "WMS-TM-20261208-40", place: "总装线A", by: "张敏", sys: "WMS条码系统", note: "生产领用号段。" },
          { t: "质检绑定", time: "2026-12-15 15:10", docType: "生产订单", docNo: "SCDD-20261208-13", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", note: "SN ↔ 主板 ↔ 智联宝 绑定完成。" },
          { t: "生产入库", time: "2026-12-16 17:45", docType: "生产入库", docNo: "SCRK-20261216-09", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", note: "整装入新机库，待出货。" },
        ],
      },
      {
        sn: "SN261214041", stage: 3, machineName: "篮球先锋", k3: "JTWL.B01.0021",
        mainboard: "MB-8801-1162", zlb: null, bizType: null, repair: null,
        printed: true, createdAt: "2026-12-09 09:20", batch: "PB-202612-B",
        sourceDocType: "采购入库", sourceDocNo: "CGRK-20261214-03",
        owner: { type: "warehouse", warehouse: "佛山外仓·新机区" },
        oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-12-09 09:20", docType: "WMS条码", docNo: "WMS-TM-20261209-41", place: "总装线B", by: "张敏", sys: "WMS条码系统", note: "生产领用号段。" },
          { t: "质检绑定", time: "2026-12-13 11:30", docType: "生产订单", docNo: "SCDD-20261209-05", place: "品质检测线1", by: "欧阳倩", sys: "WMS条码系统", note: "智联宝暂未绑定，出货扫码时补绑（需求 5.4）。" },
          { t: "采购入库", time: "2026-12-14 10:05", docType: "采购入库", docNo: "CGRK-20261214-03", place: "佛山外仓·新机区", by: "郑文斌", sys: "WMS条码系统", note: "入佛山外仓待发。" },
        ],
      },
      {
        sn: "SN260511018", stage: 3, machineName: "星际穿越射击", k3: "JTWL.A05.0030",
        mainboard: "MB-8823-4032", zlb: "ZLB-4C77-0077", bizType: null, repair: null,
        printed: true, createdAt: "2026-05-20 09:00", batch: "PB-202605-A",
        sourceDocType: "销售退货单", sourceDocNo: "XSTH-20261209-02",
        owner: { type: "warehouse", warehouse: "中山总仓·二手仓" },
        oaContract: "OA-HT-2026-0063", warrantyEnd: "2027-06-02", salesman: "黄伟强", outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-05-20 09:00", docType: "WMS条码", docNo: "WMS-TM-20260520-18", place: "总装线A", by: "张敏", sys: "WMS条码系统", note: "生产领用号段。" },
          { t: "质检绑定", time: "2026-05-26 14:40", docType: "生产订单", docNo: "SCDD-20260520-08", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", note: "SN ↔ 主板 ↔ 智联宝 绑定完成。" },
          { t: "生产入库", time: "2026-05-28 16:20", docType: "生产入库", docNo: "SCRK-20260528-02", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", note: "整装入库。" },
          { t: "销售出库", time: "2026-06-02 10:15", docType: "销售出库", docNo: "XSCK-20260602-15", place: "佛山顺德店", by: "李嘉豪", sys: "K3", note: "初次绑定客户：佛山欢客隆游乐设备有限公司 · 业务类型：销售。", extra: "OA 合同 OA-HT-2026-0063 · 过保日期 2027-06-02" },
          { t: "退货", time: "2026-12-09 09:30", docType: "销售退货单", docNo: "XSTH-20261209-02", place: "中山总仓·二手仓", by: "何美玲", sys: "机台出货跟踪", note: "OA 退货流程 OA-TH-2026-0118 于 2026-12-11 完成，2026-12-12 到仓。", extra: "到仓检验判定可再用 → 入二手仓，待二次销售 / 再合作。" },
        ],
      },
      {
        sn: "SN261210043", stage: 3, machineName: "儿童摇摆机", k3: "JTWL.C01.0005",
        mainboard: "MB-8102-0221", zlb: "ZLB-4C77-0154", bizType: null, repair: null,
        printed: true, createdAt: "2026-09-01 10:10", batch: "PB-202609-C",
        sourceDocType: "其他入库", sourceDocNo: "QTRK-20261210-01",
        owner: { type: "warehouse", warehouse: "中山总仓·暂存区" },
        oaContract: null, warrantyEnd: null, salesman: null, outboundDate: null,
        events: [
          { t: "条码生成", time: "2026-09-01 10:10", docType: "WMS条码", docNo: "WMS-TM-20260901-43", place: "总装线A", by: "张敏", sys: "WMS条码系统", note: "生产领用号段。" },
          { t: "质检绑定", time: "2026-09-05 15:35", docType: "生产订单", docNo: "SCDD-20260901-02", place: "品质检测线1", by: "欧阳倩", sys: "WMS条码系统", note: "SN ↔ 主板 ↔ 智联宝 绑定完成。" },
          { t: "其他入库", time: "2026-12-10 14:50", docType: "其他入库", docNo: "QTRK-20261210-01", place: "中山总仓·暂存区", by: "郑文斌", sys: "WMS条码系统", note: "展会样机撤展回仓，暂存待评估。" },
        ],
      },

      /* ───────────── ④ 门店在用（6） ───────────── */
      {
        sn: "SN260311007", stage: 4, machineName: "海洋大冒险", k3: "JTWL.A03.0011",
        mainboard: "MB-8823-2150", zlb: "ZLB-4C77-0098", bizType: "合作", repair: null,
        printed: true, createdAt: "2026-03-11 08:50", batch: "PB-202603-A",
        sourceDocType: "合作出库", sourceDocNo: "HZCK-20260402-11",
        owner: { type: "store", customer: "珠海海玩城", store: "珠海拱北店" },
        oaContract: "OA-HT-2026-0036", warrantyEnd: "2027-06-01", salesman: "黄伟强", outboundDate: "2026-04-02",
        events: [
          { t: "条码生成", time: "2026-03-11 08:50", docType: "WMS条码", docNo: "WMS-TM-20260311-07", place: "总装线A", by: "张敏", sys: "WMS条码系统", note: "生产领用号段。" },
          { t: "质检绑定", time: "2026-03-18 14:15", docType: "生产订单", docNo: "SCDD-20260311-06", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", note: "SN ↔ 主板 ↔ 智联宝 绑定完成。" },
          { t: "生产入库", time: "2026-03-20 17:30", docType: "生产入库", docNo: "SCRK-20260320-06", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", note: "整装入库。" },
          { t: "合作出库", time: "2026-04-02 09:40", docType: "合作出库", docNo: "HZCK-20260402-11", place: "珠海九州港店", by: "李嘉豪", sys: "K3", note: "初次绑定客户：珠海海玩城 · 业务类型：合作。", extra: "OA 合同 OA-HT-2026-0036 · 过保日期 2027-06-01" },
          { t: "关联绑定", time: "2026-04-06 11:20", docType: "合作机台SN管理", docNo: null, place: "珠海九州港店", by: "蒋宇凡", sys: "合作机台SN管理", note: "无门店激活场景，在合作机台SN管理处完成关联绑定。" },
          { t: "调整门店", time: "2026-08-19 15:05", docType: "合作机台SN管理", docNo: null, place: "珠海拱北店", by: "蒋宇凡", sys: "合作机台SN管理", note: "珠海九州港店 → 珠海拱北店（客户新址搬迁），调整留痕。" },
        ],
      },
      {
        sn: "SN260309009", stage: 4, machineName: "极速赛车 4 座", k3: "JTWL.A01.0028",
        mainboard: "MB-8823-6244", zlb: "ZLB-4C77-0121", bizType: "合作",
        repair: { wo: "RWO-20261214-06", since: "2026-12-10", place: "海外售后维修区" },
        printed: true, createdAt: "2026-03-09 09:30", batch: "PB-202603-A",
        sourceDocType: "合作出库", sourceDocNo: "HZCK-20260315-08",
        owner: { type: "store", customer: "中山乐派动漫有限公司", store: "中山石岐店" },
        oaContract: "OA-HT-2026-0021", warrantyEnd: "2027-03-15", salesman: "陈志明", outboundDate: "2026-03-15",
        events: [
          { t: "条码生成", time: "2026-03-09 09:30", docType: "WMS条码", docNo: "WMS-TM-20260309-09", place: "总装线A", by: "张敏", sys: "WMS条码系统", note: "生产领用号段。" },
          { t: "质检绑定", time: "2026-03-12 13:25", docType: "生产订单", docNo: "SCDD-20260309-03", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", note: "SN ↔ 主板 MB-8823-5017 ↔ 智联宝 绑定完成。" },
          { t: "生产入库", time: "2026-03-13 16:40", docType: "生产入库", docNo: "SCRK-20260313-04", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", note: "整装入库。" },
          { t: "合作出库", time: "2026-03-15 10:20", docType: "合作出库", docNo: "HZCK-20260315-08", place: "中山石岐店", by: "李嘉豪", sys: "K3", note: "初次绑定客户：中山乐派动漫有限公司 · 业务类型：合作。", extra: "OA 合同 OA-HT-2026-0021 · 过保日期 2027-03-15" },
          { t: "维修登记", time: "2026-12-10 11:00", docType: "维修工单", docNo: "RWO-20261214-06", place: "海外售后维修区", by: "罗嘉怡", sys: "海外售后平台", note: "返厂维修：当前归属保持中山石岐店，位置另记维修区（Q2 口径）。" },
          { t: "主板换绑", time: "2026-12-14 17:10", docType: "维修工单", docNo: "RWO-20261214-06", place: "海外售后维修区", by: "罗嘉怡", sys: "海外售后平台", note: "维修换绑：主板 MB-8823-5017 → MB-8823-6244。", extra: "换绑记录已同步世宇后台 ✔" },
        ],
      },
      {
        sn: "SN260428013", stage: 4, machineName: "舞立方", k3: "JTWL.D02.0009",
        mainboard: "MB-7300-0506", zlb: "ZLB-4C77-0106", bizType: "销售", repair: null,
        printed: true, createdAt: "2026-04-11 08:45", batch: "PB-202604-B",
        sourceDocType: "销售出库", sourceDocNo: "XSCK-20260428-21",
        owner: { type: "store", customer: "深圳动次打次娱乐有限公司", store: "深圳龙华店" },
        oaContract: "OA-HT-2026-0048", warrantyEnd: "2027-04-28", salesman: "林晓彤", outboundDate: "2026-04-28",
        events: [
          { t: "条码生成", time: "2026-04-11 08:45", docType: "WMS条码", docNo: "WMS-TM-20260411-13", place: "总装线B", by: "张敏", sys: "WMS条码系统", note: "生产领用号段。" },
          { t: "质检绑定", time: "2026-04-18 15:50", docType: "生产订单", docNo: "SCDD-20260411-09", place: "品质检测线1", by: "欧阳倩", sys: "WMS条码系统", note: "SN ↔ 主板 ↔ 智联宝 绑定完成。" },
          { t: "生产入库", time: "2026-04-22 10:30", docType: "生产入库", docNo: "SCRK-20260422-07", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", note: "整装入库。" },
          { t: "销售出库", time: "2026-04-28 14:00", docType: "销售出库", docNo: "XSCK-20260428-21", place: "深圳龙华店", by: "李嘉豪", sys: "K3", note: "初次绑定客户：深圳动次打次娱乐有限公司 · 业务类型：销售。", extra: "OA 合同 OA-HT-2026-0048 · 过保日期 2027-04-28" },
          { t: "门店激活", time: "2026-05-03 10:12", docType: "门店激活", docNo: null, place: "深圳龙华店", by: "门店自助 · 王璐", sys: "游艺宝", note: "门店自助激活：选择所在门店并关联客户（客户固定、收货人固定）。", approval: { state: "运营审批通过", by: "刘芳", time: "2026-05-04 09:12" }, extra: "激活时间 2026-05-04 · 激活不占状态位，仅事件记录。" },
        ],
      },
      {
        sn: "SN260310004", stage: 4, machineName: "魔法学院", k3: "JTWL.B04.0016",
        mainboard: "MB-8801-0921", zlb: "ZLB-4C77-0065", bizType: "销售", repair: null,
        printed: true, createdAt: "2026-02-10 09:05", batch: "PB-202602-A",
        sourceDocType: "销售出库", sourceDocNo: "XSCK-20260310-17",
        owner: { type: "store", customer: "广州星辉游乐设备有限公司", store: "广州天河旗舰店" },
        oaContract: "OA-HT-2026-0052", warrantyEnd: "2027-03-10", salesman: "林晓彤", outboundDate: "2026-03-10",
        events: [
          { t: "条码生成", time: "2026-02-10 09:05", docType: "WMS条码", docNo: "WMS-TM-20260210-04", place: "总装线A", by: "张敏", sys: "WMS条码系统", note: "生产领用号段。" },
          { t: "质检绑定", time: "2026-02-25 14:20", docType: "生产订单", docNo: "SCDD-20260210-11", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", note: "SN ↔ 主板 ↔ 智联宝 绑定完成。" },
          { t: "生产入库", time: "2026-02-27 16:10", docType: "生产入库", docNo: "SCRK-20260227-03", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", note: "整装入库。" },
          { t: "销售出库", time: "2026-03-10 10:35", docType: "销售出库", docNo: "XSCK-20260310-17", place: "广州天河旗舰店", by: "李嘉豪", sys: "K3", note: "初次绑定客户：广州星辉游乐设备有限公司 · 业务类型：销售。", extra: "OA 合同 OA-HT-2026-0052 · 过保日期 2027-03-10" },
          { t: "退货", time: "2026-12-20 09:15", docType: "OA退货流程", docNo: "OA-TH-2026-0127", place: "—（货未到仓）", by: "蒋宇凡", sys: "机台出货跟踪", note: "OA 退货流程进行中（发起 2026-12-20），机台未到仓；当前仍计门店在用，到仓后由仓库检验判定去向。" },
        ],
      },
      {
        sn: "SN260718026", stage: 4, machineName: "财神爷推币机", k3: "JTWL.C03.0002",
        mainboard: "MB-8102-0307", zlb: "ZLB-4C77-0141", bizType: "测试", repair: null,
        printed: true, createdAt: "2026-06-11 10:25", batch: "PB-202606-B",
        sourceDocType: "测试出库", sourceDocNo: "CSCK-20260718-02",
        owner: { type: "store", customer: "中山乐派动漫有限公司", store: "中山石岐店" },
        oaContract: null, warrantyEnd: null, salesman: "陈志明", outboundDate: "2026-07-18",
        events: [
          { t: "条码生成", time: "2026-06-11 10:25", docType: "WMS条码", docNo: "WMS-TM-20260611-26", place: "总装线B", by: "张敏", sys: "WMS条码系统", note: "生产领用号段。" },
          { t: "质检绑定", time: "2026-06-30 15:45", docType: "生产订单", docNo: "SCDD-20260611-07", place: "品质检测线1", by: "欧阳倩", sys: "WMS条码系统", note: "SN ↔ 主板 ↔ 智联宝 绑定完成。" },
          { t: "生产入库", time: "2026-07-02 11:20", docType: "生产入库", docNo: "SCRK-20260702-05", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", note: "整装入库。" },
          { t: "测试出库", time: "2026-07-18 09:55", docType: "测试出库", docNo: "CSCK-20260718-02", place: "中山石岐店", by: "何美玲", sys: "K3", note: "测试期 90 天；测试转合作的流转规则待确认（Q6）。" },
        ],
      },
      {
        sn: "SN260411015", stage: 4, machineName: "魔法飞车 6 座", k3: "JTWL.A04.0019",
        mainboard: "MB-8823-3120", zlb: "ZLB-4C77-0118", bizType: "合作", repair: null,
        printed: true, createdAt: "2026-04-11 09:10", batch: "PB-202604-B",
        sourceDocType: "合作出库", sourceDocNo: "HZCK-20261215-05",
        owner: { type: "store", customer: "佛山欢客隆游乐设备有限公司", store: "佛山南海店" },
        oaContract: "OA-HT-2026-0104", warrantyEnd: "2027-12-15", salesman: "黄伟强", outboundDate: "2026-12-15",
        events: [
          { t: "条码生成", time: "2026-04-11 09:10", docType: "WMS条码", docNo: "WMS-TM-20260411-15", place: "总装线A", by: "张敏", sys: "WMS条码系统", note: "生产领用号段。" },
          { t: "质检绑定", time: "2026-04-16 14:30", docType: "生产订单", docNo: "SCDD-20260411-04", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", note: "SN ↔ 主板 ↔ 智联宝 绑定完成。" },
          { t: "生产入库", time: "2026-04-18 17:00", docType: "生产入库", docNo: "SCRK-20260418-06", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", note: "整装入库。" },
          { t: "销售出库", time: "2026-05-10 10:40", docType: "销售出库", docNo: "XSCK-20260510-09", place: "广州白云店", by: "李嘉豪", sys: "K3", note: "初次绑定客户：广州星辉游乐设备有限公司 · 业务类型：销售。" },
          { t: "退货", time: "2026-09-22 09:20", docType: "销售退货单", docNo: "XSTH-20260922-04", place: "中山总仓·二手仓", by: "何美玲", sys: "机台出货跟踪", note: "OA-TH-2026-0089 已完成，2026-09-24 到仓检验判定可再用 → 入二手仓。" },
          { t: "合作出库", time: "2026-12-15 11:35", docType: "合作出库", docNo: "HZCK-20261215-05", place: "佛山南海店", by: "李嘉豪", sys: "K3", note: "二手再发出：重新绑定客户 佛山欢客隆游乐设备有限公司 · 业务类型：合作。", extra: "OA 合同 OA-HT-2026-0104 · 过保日期 2027-12-15" },
        ],
      },

      /* ───────────── ⑤ 已报废（1） ───────────── */
      {
        sn: "SN250111002", stage: 5, machineName: "萌趣摇摆机", k3: "JTWL.C01.0001",
        mainboard: "MB-8102-0011", zlb: "ZLB-4C77-0009", bizType: "合作", repair: null,
        printed: true, createdAt: "2025-01-11 08:30", batch: "PB-202501-A",
        sourceDocType: "报废单", sourceDocNo: "BF-20261130-01",
        owner: { type: "warehouse", warehouse: "中山总仓·报废区" },
        oaContract: "OA-HT-2025-0012", warrantyEnd: "2026-01-11", salesman: "陈志明", outboundDate: null,
        events: [
          { t: "条码生成", time: "2025-01-11 08:30", docType: "WMS条码", docNo: "WMS-TM-20250111-02", place: "总装线A", by: "张敏", sys: "WMS条码系统", note: "生产领用号段。" },
          { t: "质检绑定", time: "2025-01-18 14:10", docType: "生产订单", docNo: "SCDD-20250111-01", place: "品质检测线2", by: "欧阳倩", sys: "WMS条码系统", note: "SN ↔ 主板 ↔ 智联宝 绑定完成。" },
          { t: "生产入库", time: "2025-01-20 16:00", docType: "生产入库", docNo: "SCRK-20250120-01", place: "中山总仓·新机库", by: "何美玲", sys: "WMS条码系统", note: "整装入库。" },
          { t: "合作出库", time: "2025-03-05 10:10", docType: "合作出库", docNo: "HZCK-20250305-03", place: "江门新会店", by: "陈志明", sys: "K3", note: "初次绑定客户：江门金逸游乐有限公司 · 业务类型：合作。", extra: "OA 合同 OA-HT-2025-0012" },
          { t: "退货", time: "2026-11-18 09:40", docType: "销售退货单", docNo: "XSTH-20261118-07", place: "中山总仓·暂存区", by: "何美玲", sys: "机台出货跟踪", note: "OA-TH-2026-0102 已完成，2026-11-20 到仓。" },
          { t: "报废", time: "2026-11-30 15:20", docType: "报废单", docNo: "BF-20261130-01", place: "中山总仓·报废区", by: "郑文斌", sys: "K3", note: "到仓检验判定不可用 → 报废终态；可回收部件另行入库记录。" },
        ],
      },
    ],
  };

  window.DB = DB;
  window.META = META;
})();
