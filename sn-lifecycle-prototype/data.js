/* 演示用假数据 · 对齐流程图 v5（7 主状态） */
window.META = {
  title: "机台SN生命周期管理",
  note: "跟踪与查询页 · 只读，操作在源系统完成 · 原型 v5 · 数据为演示用假数据"
};

window.RECORDS = [
  /* ── 已赋码（条码维度：未关联机台） ── */
  {
    id: "r1", sn: "SN261218021", mname: "—", mcode: "—", stage: 1, biz: "",
    customer: "", store: "", warehouse: "", mainboard: "", zlb: "",
    doctype: "WMS条码", docNo: "TM-B20261218-A", src: "SN生成", createdAt: "2026-12-18 10:24", activated: null,
    pending: [],
    events: [
      { action: "条码生成", ts: "2026-12-18 10:24", docType: "WMS条码", docNo: "TM-B20261218-A", place: "—", sys: "SN生成",
        facts: [{ k: "生成方式", v: "号段批量生成" }, { k: "打印状态", v: "未打印" }],
        note: "尚未关联机台使用。" }
    ]
  },
  {
    id: "r2", sn: "SN261212034", mname: "—", mcode: "—", stage: 1, biz: "",
    customer: "", store: "", warehouse: "", mainboard: "", zlb: "",
    doctype: "excel条码", docNo: "EX-20261212", src: "SN生成", createdAt: "2026-12-12 15:02", activated: null,
    pending: [],
    events: [
      { action: "条码生成", ts: "2026-12-12 15:02", docType: "excel条码", docNo: "EX-20261212", place: "—", sys: "SN生成",
        facts: [{ k: "生成方式", v: "Excel 导入" }, { k: "导入范围", v: "供应商条码清单 · 共 40 枚" }],
        note: "尚未关联机台使用。" }
    ]
  },
  {
    id: "r3", sn: "SN261205018", mname: "—", mcode: "—", stage: 1, biz: "",
    customer: "", store: "", warehouse: "", mainboard: "", zlb: "",
    doctype: "WMS条码", docNo: "TM-B20261205-C", src: "SN生成", createdAt: "2026-12-05 09:40", activated: null,
    pending: [],
    events: [
      { action: "条码生成", ts: "2026-12-05 09:40", docType: "WMS条码", docNo: "TM-B20261205-C", place: "—", sys: "SN生成",
        facts: [{ k: "生成方式", v: "号段生成" }, { k: "打印状态", v: "未打印" }],
        note: "待生产领用。" }
    ]
  },

  /* ── 已绑定（车间质检绑定完成，待入库） ── */
  {
    id: "r4", sn: "SN261208035", mname: "萌猴跳跳机", mcode: "JZ-2026-1208-05", stage: 2, biz: "",
    customer: "", store: "", warehouse: "品质检测线2 · 总装车间", mainboard: "MB-8823-6121", zlb: "ZLB-4C77-0233",
    doctype: "生产订单", docNo: "MO-20261208-11", src: "仓库扫码", createdAt: "2026-12-08 14:10", activated: null,
    pending: [],
    events: [
      { action: "条码生成", ts: "2026-12-08 14:10", docType: "生产订单", docNo: "MO-20261208-11", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按生产订单生成" }, { k: "打印状态", v: "待绑定后打印" }] },
      { action: "质检绑定", ts: "2026-12-15 16:30", docType: "送检单", docNo: "SJ-20261215-03", place: "品质检测线2", sys: "自检录入",
        by: "欧阳倩", checkby: "刘志明",
        facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-6121 ↔ 智联宝 ZLB-4C77-0233" }, { k: "标签", v: "绑定后已生成并打印 · 打印 1 次" }],
        note: "绑定完成后才生成并打印标签（5.2）。" }
    ]
  },
  {
    id: "r5", sn: "SN261210036", mname: "疯狂赛车", mcode: "JZ-2026-1210-06", stage: 2, biz: "",
    customer: "", store: "", warehouse: "品质检测线3 · 总装车间", mainboard: "MB-8823-6208", zlb: "ZLB-4C77-0241",
    doctype: "简单生产入库", docNo: "SCRK-20261210-02", src: "仓库扫码", createdAt: "2026-12-10 11:35", activated: null,
    pending: [],
    events: [
      { action: "条码生成", ts: "2026-12-10 11:35", docType: "简单生产入库", docNo: "SCRK-20261210-02", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按简单生产入库生成" }] },
      { action: "质检绑定", ts: "2026-12-16 10:05", docType: "送检单", docNo: "SJ-20261216-01", place: "品质检测线3", sys: "自检录入",
        by: "郑海燕", checkby: "刘志明",
        facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-6208 ↔ 智联宝 ZLB-4C77-0241" }, { k: "标签", v: "已生成并打印" }] }
    ]
  },

  /* ── 在库 ── */
  {
    id: "r6", sn: "SN261216040", mname: "萌猴跳跳机", mcode: "JZ-2026-1216-01", stage: 3, biz: "",
    customer: "", store: "", warehouse: "中山总仓·新机库", mainboard: "MB-8823-6310", zlb: "ZLB-4C78-0102",
    doctype: "生产入库", docNo: "SCRK-20261216-09", src: "仓库扫码", createdAt: "2026-12-16 09:20", activated: null,
    pending: [],
    events: [
      { action: "条码生成", ts: "2026-12-16 09:20", docType: "生产订单", docNo: "MO-20261216-04", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按生产订单生成" }] },
      { action: "质检绑定", ts: "2026-12-18 15:44", docType: "送检单", docNo: "SJ-20261218-02", place: "品质检测线1", sys: "自检录入",
        by: "欧阳倩", checkby: "刘志明",
        facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-6310 ↔ 智联宝 ZLB-4C78-0102" }, { k: "标签", v: "已打印 · 1 次" }] },
      { action: "入库", ts: "2026-12-20 17:08", docType: "生产入库", docNo: "SCRK-20261216-09", place: "中山总仓·新机库", sys: "仓库扫码",
        by: "何俊杰",
        facts: [{ k: "仓库", v: "中山总仓·新机库" }],
        note: "整装入库，待出货。" }
    ]
  },
  {
    id: "r7", sn: "SN261214041", mname: "疯狂赛车", mcode: "JZ-2026-1214-02", stage: 3, biz: "",
    customer: "", store: "", warehouse: "中山总仓·新机库", mainboard: "MB-8823-6256", zlb: "",
    doctype: "采购入库", docNo: "CGRK-20261214-05", src: "仓库扫码", createdAt: "2026-12-14 13:50", activated: null,
    pending: [],
    events: [
      { action: "条码生成", ts: "2026-12-14 13:50", docType: "采购订单", docNo: "PO-20261214-01", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按采购订单生成" }] },
      { action: "质检绑定", ts: "2026-12-19 11:22", docType: "送检单", docNo: "SJ-20261219-01", place: "品质检测线2", sys: "自检录入",
        by: "郑海燕", checkby: "刘志明",
        facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-6256" }, { k: "智联宝", v: "未绑定 · 出货扫码补绑（5.4）" }] },
      { action: "入库", ts: "2026-12-21 16:02", docType: "采购入库", docNo: "CGRK-20261214-05", place: "中山总仓·新机库", sys: "仓库扫码",
        by: "何俊杰",
        facts: [{ k: "仓库", v: "中山总仓·新机库" }] }
    ]
  },
  {
    id: "r8", sn: "SN260511018", mname: "欢乐马戏团", mcode: "JZ-2026-0511-07", stage: 3, biz: "",
    customer: "", store: "", warehouse: "中山总仓·二手仓", mainboard: "MB-8823-1102", zlb: "ZLB-4C66-0033",
    doctype: "其他入库", docNo: "QTRK-20261212-03", src: "仓库扫码", createdAt: "2026-05-11 10:18", activated: null,
    pending: [{ label: "待二次销售 / 再合作" }],
    events: [
      { action: "条码生成", ts: "2026-05-11 10:18", docType: "生产订单", docNo: "MO-20260511-07", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按生产订单生成" }] },
      { action: "质检绑定", ts: "2026-05-14 14:26", docType: "送检单", docNo: "SJ-20260514-06", place: "品质检测线1", sys: "自检录入",
        by: "欧阳倩", checkby: "刘志明",
        facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-1102 ↔ 智联宝 ZLB-4C66-0033" }] },
      { action: "入库", ts: "2026-05-15 09:12", docType: "生产入库", docNo: "SCRK-20260515-01", place: "中山总仓·新机库", sys: "仓库扫码",
        facts: [{ k: "仓库", v: "中山总仓·新机库" }] },
      { action: "出库 · 销售", ts: "2026-06-02 15:30", docType: "销售出库", docNo: "XSCK-20260602-04", place: "中山总仓·新机库", sys: "仓库扫码",
        by: "黄伟强",
        facts: [{ k: "客户", v: "佛山欢客隆游乐设备有限公司" }, { k: "机台状态", v: "销售" }, { k: "OA 合同", v: "OA-HT-2026-0063" }, { k: "过保日期", v: "2027-06-02" }, { k: "主板 / 智联宝快照", v: "MB-8823-1102 / ZLB-4C66-0033" }],
        note: "初次绑定客户与门店。" },
      { action: "退货 · 入库", ts: "2026-12-12 14:05", docType: "销售退货单", docNo: "XSTH-20261211-01", place: "中山总仓·退货仓", sys: "仓库扫码",
        by: "何俊杰",
        facts: [{ k: "OA 流程", v: "OA-TH-2026-0118" }, { k: "OA 完成", v: "2026-12-11" }, { k: "是否到仓", v: "是（12-12）" }, { k: "解绑", v: "已解除门店绑定（主板 / 智联宝保留）" }],
        note: "退货入库，退出运营中。" },
      { action: "退货仓质检", ts: "2026-12-13 10:40", docType: "送检单", docNo: "SJ-20261213-02", place: "中山总仓·退货仓", sys: "自检录入",
        checkby: "刘志明",
        facts: [{ k: "检验结论", v: "可再用" }, { k: "判定去向", v: "转二手仓" }],
        note: "转二手仓后状态保持「在库」。" }
    ]
  },
  {
    id: "r9", sn: "SN261210043", mname: "梦幻旋转杯", mcode: "JZ-2026-1210-03", stage: 3, biz: "",
    customer: "", store: "", warehouse: "中山总仓·暂存区", mainboard: "MB-8823-6187", zlb: "",
    doctype: "其他入库", docNo: "QTRK-20261221-01", src: "仓库扫码", createdAt: "2026-12-10 16:44", activated: null,
    pending: [],
    events: [
      { action: "条码生成", ts: "2026-12-10 16:44", docType: "简单生产入库", docNo: "SCRK-20261210-02", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按简单生产入库生成" }] },
      { action: "质检绑定", ts: "2026-12-15 09:58", docType: "送检单", docNo: "SJ-20261215-04", place: "品质检测线3", sys: "自检录入",
        by: "郑海燕", checkby: "刘志明",
        facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-6187" }, { k: "智联宝", v: "无智联宝" }] },
      { action: "入库", ts: "2026-12-21 15:30", docType: "其他入库", docNo: "QTRK-20261221-01", place: "中山总仓·暂存区", sys: "仓库扫码",
        by: "何俊杰",
        facts: [{ k: "仓库", v: "中山总仓·暂存区" }, { k: "原因", v: "展会样机撤展回仓" }],
        note: "暂存待评估。" }
    ]
  },

  /* ── 已出货（归属确认未走完） ── */
  {
    id: "r10", sn: "SN260311007", mname: "欢乐马戏团", mcode: "JZ-2026-0311-04", stage: 4, biz: "合作",
    customer: "珠海海玩城游乐发展有限公司", store: "珠海拱北店", warehouse: "", mainboard: "MB-8823-4155", zlb: "ZLB-4C81-0091",
    doctype: "合作出库", docNo: "HZCK-20260311-02", src: "仓库扫码", createdAt: "2026-03-11 11:05", activated: null,
    marks: ["未激活", "未登记"],
    pending: [],
    events: [
      { action: "条码生成", ts: "2026-03-11 11:05", docType: "生产订单", docNo: "MO-20260311-02", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按生产订单生成" }] },
      { action: "质检绑定", ts: "2026-03-12 10:15", docType: "送检单", docNo: "SJ-20260312-01", place: "品质检测线1", sys: "自检录入",
        by: "欧阳倩", checkby: "刘志明",
        facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-4155 ↔ 智联宝 ZLB-4C81-0091" }] },
      { action: "入库", ts: "2026-03-12 16:20", docType: "生产入库", docNo: "SCRK-20260312-03", place: "中山总仓·新机库", sys: "仓库扫码",
        facts: [{ k: "仓库", v: "中山总仓·新机库" }] },
      { action: "出库 · 合作", ts: "2026-03-15 14:48", docType: "合作出库", docNo: "HZCK-20260311-02", place: "中山总仓·新机库", sys: "仓库扫码",
        by: "陈晓东",
        facts: [{ k: "客户", v: "珠海海玩城游乐发展有限公司" }, { k: "机台状态", v: "合作" }, { k: "OA 合同", v: "OA-HT-2026-0036" }, { k: "过保日期", v: "2027-06-01" }, { k: "业务员", v: "陈晓东" }, { k: "主板 / 智联宝快照", v: "MB-8823-4155 / ZLB-4C81-0091" }],
        note: "出库 + 首次绑定完成 → 状态「运营中」（归属已定）；激活 / 登记手续未完成，挂「未激活 / 未登记」标记，不影响状态。" }
    ]
  },

  /* ── 在用 ── */
  {
    id: "r11", sn: "SN260309009", mname: "舞法舞女", mcode: "JZ-2026-0309-02", stage: 4, biz: "合作",
    customer: "中山乐派动漫科技有限公司", store: "中山金沙店", warehouse: "", mainboard: "MB-8823-6244", zlb: "ZLB-4C70-0157",
    doctype: "合作出库", docNo: "HZCK-20260309-01", src: "仓库扫码", createdAt: "2026-03-09 09:32", activated: "2026-03-14",
    repair: { wo: "RWO-20261214-06", area: "维修区" },
    pending: [{ label: "维修中 · 主板已换绑（Q2 回写待确认）" }],
    events: [
      { action: "条码生成", ts: "2026-03-09 09:32", docType: "生产订单", docNo: "MO-20260309-01", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按生产订单生成" }] },
      { action: "质检绑定", ts: "2026-03-10 11:40", docType: "送检单", docNo: "SJ-20260310-02", place: "品质检测线2", sys: "自检录入",
        by: "欧阳倩", checkby: "刘志明",
        facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-5017 ↔ 智联宝 ZLB-4C70-0157" }] },
      { action: "入库", ts: "2026-03-10 15:05", docType: "生产入库", docNo: "SCRK-20260310-02", place: "中山总仓·新机库", sys: "仓库扫码",
        facts: [{ k: "仓库", v: "中山总仓·新机库" }] },
      { action: "出库 · 合作", ts: "2026-03-12 10:26", docType: "合作出库", docNo: "HZCK-20260309-01", place: "中山总仓·新机库", sys: "仓库扫码",
        by: "陈晓东",
        facts: [{ k: "客户", v: "中山乐派动漫科技有限公司" }, { k: "机台状态", v: "合作" }, { k: "OA 合同", v: "OA-HT-2026-0041" }, { k: "过保日期", v: "2027-03-12" }, { k: "业务员", v: "陈晓东" }],
        note: "同步世宇后台：CRM门店 + 机台SN + 主板序列号。" },
      { action: "门店激活 · 审批通过", ts: "2026-03-14 11:20", docType: "激活审批", docNo: "OA-JH-20260314-05", place: "中山金沙店", sys: "运营审批",
        approval: { submit: "门店店长 · 03-14 09:10", approve: "运营管理员 · 03-14 11:20 · 通过", to: "数据写入合作机台SN管理" },
        facts: [{ k: "激活方式", v: "门店扫码激活" }, { k: "激活后状态", v: "在用（归属确认完成）" }],
        note: "激活只作为事件记录，不占状态位。" },
      { action: "维修登记", ts: "2026-12-14 13:15", docType: "维修工单", docNo: "RWO-20261214-06", place: "维修区", sys: "世宇商城",
        by: "王磊",
        facts: [{ k: "故障描述", v: "投币器不识别" }, { k: "报修时间", v: "2026-12-13 18:40" }, { k: "归属口径", v: "保持原门店（Q2 口径）" }],
        note: "在用 + 维修标记，主状态不变。" },
      { action: "主板换绑", ts: "2026-12-18 16:50", docType: "世宇商城换绑", docNo: "SY-HB-20261218-11", place: "维修区", sys: "世宇商城",
        by: "王磊",
        diff: [{ label: "主板序列号", from: "MB-8823-5017", to: "MB-8823-6244" }],
        facts: [{ k: "换件时间", v: "2026-12-18 16:50" }, { k: "数据来源", v: "世宇商城（回写待确认 · Q2）" }],
        note: "换绑记录已同步世宇后台。" }
    ]
  },
  {
    id: "r12", sn: "SN260428013", mname: "疯狂赛车", mcode: "JZ-2026-0428-06", stage: 4, biz: "销售",
    customer: "深圳动次打次娱乐有限公司", store: "深圳龙华店", warehouse: "", mainboard: "MB-8823-4518", zlb: "ZLB-4C79-0220",
    doctype: "销售出库", docNo: "XSCK-20260428-03", src: "仓库扫码", createdAt: "2026-04-28 14:22", activated: "2026-05-06",
    pending: [],
    events: [
      { action: "条码生成", ts: "2026-04-28 14:22", docType: "采购订单", docNo: "PO-20260428-02", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按采购订单生成" }] },
      { action: "质检绑定", ts: "2026-04-30 10:08", docType: "送检单", docNo: "SJ-20260430-03", place: "品质检测线1", sys: "自检录入",
        by: "郑海燕", checkby: "刘志明",
        facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-4518 ↔ 智联宝 ZLB-4C79-0220" }] },
      { action: "入库", ts: "2026-04-30 17:30", docType: "采购入库", docNo: "CGRK-20260430-01", place: "中山总仓·新机库", sys: "仓库扫码",
        facts: [{ k: "仓库", v: "中山总仓·新机库" }] },
      { action: "出库 · 销售", ts: "2026-05-02 14:15", docType: "销售出库", docNo: "XSCK-20260428-03", place: "中山总仓·新机库", sys: "仓库扫码",
        by: "黄伟强",
        facts: [{ k: "客户", v: "深圳动次打次娱乐有限公司" }, { k: "机台状态", v: "销售" }, { k: "OA 合同", v: "OA-HT-2026-0058" }, { k: "过保日期", v: "2027-05-02" }, { k: "业务员", v: "黄伟强" }, { k: "主板 / 智联宝快照", v: "MB-8823-4518 / ZLB-4C79-0220" }],
        note: "销售机台不需激活，归属以出货绑定为准。" },
      { action: "门店激活 · 审批通过", ts: "2026-05-06 10:02", docType: "激活审批", docNo: "OA-JH-20260506-02", place: "深圳龙华店", sys: "运营审批",
        approval: { submit: "门店店长 · 05-05 16:40", approve: "运营管理员 · 05-06 10:02 · 通过", to: "数据写入合作机台SN管理" },
        facts: [{ k: "激活方式", v: "门店扫码激活" }, { k: "激活后状态", v: "在用" }] }
    ]
  },
  {
    id: "r13", sn: "SN260718026", mname: "萌猴跳跳机", mcode: "JZ-2026-0718-08", stage: 4, biz: "测试",
    customer: "深圳星球电玩科技有限公司", store: "深圳福田店", warehouse: "", mainboard: "MB-8823-5033", zlb: "ZLB-4C80-0077",
    doctype: "测试出库", docNo: "CSCK-20260718-01", src: "仓库扫码", createdAt: "2026-07-18 10:55", activated: null,
    pending: [{ label: "测试期已到期 · 未转合作（Q6）" }],
    events: [
      { action: "条码生成", ts: "2026-07-18 10:55", docType: "生产订单", docNo: "MO-20260718-05", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按生产订单生成" }] },
      { action: "质检绑定", ts: "2026-07-20 11:31", docType: "送检单", docNo: "SJ-20260720-02", place: "品质检测线2", sys: "自检录入",
        by: "欧阳倩", checkby: "刘志明",
        facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-5033 ↔ 智联宝 ZLB-4C80-0077" }] },
      { action: "入库", ts: "2026-07-20 16:44", docType: "生产入库", docNo: "SCRK-20260720-04", place: "中山总仓·新机库", sys: "仓库扫码",
        facts: [{ k: "仓库", v: "中山总仓·新机库" }] },
      { action: "出库 · 测试", ts: "2026-07-22 09:36", docType: "测试出库", docNo: "CSCK-20260718-01", place: "中山总仓·新机库", sys: "仓库扫码",
        by: "陈晓东",
        facts: [{ k: "客户", v: "深圳星球电玩科技有限公司" }, { k: "机台状态", v: "测试" }, { k: "测试期", v: "90 天（至 2026-10-20）" }, { k: "业务员", v: "陈晓东" }, { k: "关联绑定", v: "不做激活 · 合作机台SN管理登记" }],
        note: "测试到期未转，悬置亮灯。" }
    ]
  },
  {
    id: "r14", sn: "SN260411015", mname: "欢乐马戏团", mcode: "JZ-2026-0411-09", stage: 4, biz: "合作",
    customer: "佛山欢客隆游乐设备有限公司", store: "佛山禅城店", warehouse: "", mainboard: "MB-8823-3390", zlb: "ZLB-4C75-0114",
    doctype: "合作出库", docNo: "HZCK-20261104-01", src: "仓库扫码", createdAt: "2026-04-11 13:47", activated: null,
    pending: [],
    events: [
      { action: "条码生成", ts: "2026-04-11 13:47", docType: "生产订单", docNo: "MO-20260411-03", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按生产订单生成" }] },
      { action: "质检绑定", ts: "2026-04-13 09:26", docType: "送检单", docNo: "SJ-20260413-01", place: "品质检测线1", sys: "自检录入",
        by: "欧阳倩", checkby: "刘志明",
        facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-3390 ↔ 智联宝 ZLB-4C75-0114" }] },
      { action: "入库", ts: "2026-04-13 15:12", docType: "生产入库", docNo: "SCRK-20260413-02", place: "中山总仓·新机库", sys: "仓库扫码",
        facts: [{ k: "仓库", v: "中山总仓·新机库" }] },
      { action: "出库 · 销售（首次）", ts: "2026-04-15 10:33", docType: "销售出库", docNo: "XSCK-20260415-02", place: "中山总仓·新机库", sys: "仓库扫码",
        by: "黄伟强",
        facts: [{ k: "客户", v: "广州星辉动漫科技有限公司" }, { k: "机台状态", v: "销售" }, { k: "OA 合同", v: "OA-HT-2026-0049" }, { k: "业务员", v: "黄伟强" }],
        note: "初次绑定客户与门店。" },
      { action: "退货 · 入库", ts: "2026-09-24 15:20", docType: "销售退货单", docNo: "XSTH-20260922-01", place: "中山总仓·退货仓", sys: "仓库扫码",
        by: "何俊杰",
        facts: [{ k: "OA 流程", v: "OA-TH-2026-0089" }, { k: "是否到仓", v: "是（09-24）" }, { k: "解绑", v: "已解除门店绑定" }],
        note: "退货入库，退出运营中。" },
      { action: "退货仓质检", ts: "2026-09-25 11:05", docType: "送检单", docNo: "SJ-20260925-03", place: "中山总仓·退货仓", sys: "自检录入",
        checkby: "刘志明",
        facts: [{ k: "检验结论", v: "可再用" }, { k: "判定去向", v: "转二手仓" }] },
      { action: "出库 · 合作（二手再发出）", ts: "2026-11-04 14:29", docType: "合作出库", docNo: "HZCK-20261104-01", place: "中山总仓·二手仓", sys: "仓库扫码",
        by: "陈晓东",
        facts: [{ k: "客户", v: "佛山欢客隆游乐设备有限公司" }, { k: "机台状态", v: "合作" }, { k: "OA 合同", v: "OA-HT-2026-0104" }, { k: "过保日期", v: "2027-11-04" }, { k: "业务员", v: "陈晓东" }, { k: "来源", v: "二手仓再发出 · 重新走出库与首次绑定" }],
        note: "在库 → 已出货 → 在用，回流闭环。" }
    ]
  },

  /* ── 退货中（OA 进行中 · 货未到仓） ── */
  {
    id: "r15", sn: "SN260310004", mname: "梦幻旋转杯", mcode: "JZ-2026-0310-05", stage: 5, biz: "销售",
    customer: "中山蒸汽街区游乐有限公司", store: "中山石岐店", warehouse: "", mainboard: "MB-8823-4021", zlb: "ZLB-4C78-0155",
    doctype: "销售出库", docNo: "XSCK-20260310-01", src: "仓库扫码", createdAt: "2026-03-10 09:15", activated: "2026-03-18",
    pending: [{ label: "退货 OA 进行中 · 货未到仓" }],
    events: [
      { action: "条码生成", ts: "2026-03-10 09:15", docType: "生产订单", docNo: "MO-20260310-01", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按生产订单生成" }] },
      { action: "质检绑定", ts: "2026-03-11 14:22", docType: "送检单", docNo: "SJ-20260311-01", place: "品质检测线2", sys: "自检录入",
        by: "郑海燕", checkby: "刘志明",
        facts: [{ k: "绑定对象", v: "SN ↔ 主板 MB-8823-4021 ↔ 智联宝 ZLB-4C78-0155" }] },
      { action: "入库", ts: "2026-03-11 17:02", docType: "生产入库", docNo: "SCRK-20260311-01", place: "中山总仓·新机库", sys: "仓库扫码",
        facts: [{ k: "仓库", v: "中山总仓·新机库" }] },
      { action: "出库 · 销售", ts: "2026-03-14 11:40", docType: "销售出库", docNo: "XSCK-20260310-01", place: "中山总仓·新机库", sys: "仓库扫码",
        by: "黄伟强",
        facts: [{ k: "客户", v: "中山蒸汽街区游乐有限公司" }, { k: "机台状态", v: "销售" }, { k: "OA 合同", v: "OA-HT-2026-0038" }, { k: "过保日期", v: "2027-03-14" }, { k: "业务员", v: "黄伟强" }] },
      { action: "门店激活 · 审批通过", ts: "2026-03-18 09:26", docType: "激活审批", docNo: "OA-JH-20260318-01", place: "中山石岐店", sys: "运营审批",
        approval: { submit: "门店店长 · 03-17 15:30", approve: "运营管理员 · 03-18 09:26 · 通过", to: "数据写入合作机台SN管理" },
        facts: [{ k: "激活后状态", v: "在用" }] },
      { action: "退货 · 发起", ts: "2026-12-20 16:12", docType: "销售退货单", docNo: "XSTH-20261220-02", place: "—", sys: "OA",
        by: "李静怡",
        facts: [{ k: "OA 流程", v: "OA-TH-2026-0127" }, { k: "OA 状态", v: "进行中（2026-12-20 发起）" }, { k: "是否到仓", v: "否" }, { k: "解绑计划", v: "到仓扫码入库时解除绑定（Q8）" }],
        note: "货未到仓，状态置「退货中」，退出运营中统计；到仓后检验判定去向。" }
    ]
  },

  /* ── 已报废 ── */
  {
    id: "r16", sn: "SN250111002", mname: "舞法舞女", mcode: "JZ-2025-0111-02", stage: 6, biz: "合作",
    customer: "江门金逸动漫有限公司", store: "江门蓬江店", warehouse: "", mainboard: "MB-8823-0917", zlb: "ZLB-4C61-0025",
    doctype: "报废单", docNo: "BF-20261201-01", src: "OA", createdAt: "2025-01-11 10:20", activated: "2025-01-20",
    pending: [],
    events: [
      { action: "条码生成", ts: "2025-01-11 10:20", docType: "生产订单", docNo: "MO-20250111-01", place: "总装车间", sys: "SN生成",
        facts: [{ k: "生成方式", v: "按生产订单生成" }] },
      { action: "出库 · 合作", ts: "2025-01-15 14:05", docType: "合作出库", docNo: "HZCK-20250115-01", place: "中山总仓·新机库", sys: "仓库扫码",
        by: "陈晓东",
        facts: [{ k: "客户", v: "江门金逸动漫有限公司" }, { k: "机台状态", v: "合作" }, { k: "OA 合同", v: "OA-HT-2025-0012" }, { k: "业务员", v: "陈晓东" }] },
      { action: "退货 · 入库", ts: "2026-11-20 15:44", docType: "其他出库单(退货)", docNo: "QTCK-20261118-02", place: "中山总仓·暂存区", sys: "仓库扫码",
        by: "何俊杰",
        facts: [{ k: "OA 流程", v: "OA-TH-2026-0102" }, { k: "是否到仓", v: "是（11-20）" }, { k: "口径特判", v: "单据域为出库、业务域为退货（Q5）" }, { k: "解绑", v: "已解除门店绑定" }],
        note: "源单类型为「其他出库单(退货)」，翻译层特判为退货。" },
      { action: "报废 · 判定", ts: "2026-12-01 10:30", docType: "报废单", docNo: "BF-20261201-01", place: "中山总仓·暂存区", sys: "OA",
        by: "何俊杰",
        facts: [{ k: "检验判定", v: "不可用（主板腐蚀 + 结构变形）" }, { k: "审批流", v: "待确认是否有审批（Q7）" }, { k: "可回收部件", v: "另行入库记录" }],
        note: "流程终点，不再细分回收拆解。" }
    ]
  }
];

window.DOC_TYPES = ["生产订单", "采购订单", "生产入库", "采购入库", "简单生产入库", "其他入库", "销售出库", "合作出库", "测试出库", "调拨", "其他出库", "销售退货单", "其他出库单(退货)", "报废单", "维修工单", "OA流程"];
window.SRC_SYS = ["SN生成", "自检录入", "仓库扫码", "合作机台SN管理", "运营审批", "世宇商城", "OA"];
