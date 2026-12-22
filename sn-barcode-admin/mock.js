// mock.js —— 原型数据（唯一数据源）。接入真实后端后，本文件与 api.js 可整体删除。

const STEPS = ['生成 SN', '打印', '质检绑定', '出库绑定', '运营中', '退货入库', '退货质检', '报废'];

// 流转状态：SN 当前所处环节
const FLOW_STATUS = {
  generated: { label: '已生成', tone: 'gray' },
  printed:   { label: '已打印', tone: 'gray' },
  qc_bound:  { label: '已质检', tone: 'blue' },
  operating: { label: '运营中', tone: 'green' },
  returned:  { label: '已退货入库', tone: 'amber' },
  qc_done:   { label: '质检完成', tone: 'blue' },
  scrapped:  { label: '已报废', tone: 'red' },
};

// 机台状态：合作 / 销售 / 测试
const MACHINE_STATUS = { coop: '合作', sale: '销售', test: '测试' };

const STEP_FLOW = { 1: 'generated', 2: 'printed', 3: 'qc_bound', 4: 'operating', 5: 'operating', 6: 'returned', 7: 'qc_done', 8: 'scrapped' };

// 单条流转记录
function rec(step, time, operator, source, fields, sub) {
  return { step, title: STEPS[step - 1], sub: sub || '', time, operator, source, fields };
}

const gen = (time, o) => rec(1, time, '系统', 'ERP 订单同步', [
  ['单据类型', o.type], ['订单号', o.orderNo], ['机台编码', o.code], ['机台名称', o.name],
]);
const print = (time, operator, count) => rec(2, time, operator, '条码打印页', [
  ['是否已打印', '是'], ['打印次数', String(count)],
]);
const qc = (time, operator, board, dongle, no) => rec(3, time, operator, '质检绑定扫码', [
  ['主板序列号', board], ['智联宝序列号', dongle], ['送检单号', no],
]);
const out = (time, ms, o, board, dongle) => Object.assign(rec(4, time, '系统', '出库单同步', [
  ['出库单号', o.no], ['机台状态', MACHINE_STATUS[ms]], ['主板序列号', board], ['智联宝序列号', dongle],
  ['客户', o.customer], ['门店', o.store], ['业务员', o.salesman], ['OA 合同编号', o.contract],
  ['推送', '世宇后台、游易宝'],
]), { msKey: ms });
const swap = (time, operator, part, oldNo, newNo) => rec(5, time, operator, '售后工单', [
  ['更换配件', part], ['旧序列号', oldNo], ['新序列号', newNo],
], '售后换件');
const change = (time, from, to, no, salesman) => rec(5, time, '系统', '销售变更单', [
  ['原状态', MACHINE_STATUS[from]], ['新状态', MACHINE_STATUS[to]], ['对应单号', no], ['业务员', salesman],
], '机台状态变更');
const back = (time, no, situation) => rec(6, time, '系统', '退货单同步', [
  ['退货单号', no], ['退货情况', situation],
]);
const recheck = (time, operator, result, extra) => rec(7, time, operator, '退货质检', [
  ['质检结果', result], ...(extra || []),
]);
const scrap = (time, no) => rec(8, time, '系统', '报废单', [['报废单号', no]]);

function sn(code, name, records, current) {
  return { sn: 'SN' + code, code, name, records, current: current || {} };
}

// current：当前绑定与客户信息（退货入库后客户、门店为空）
const DB = {
  operator: { name: '张敏', role: '仓库管理员' },
  snList: [
    sn('2026110201', '星球抓娃娃机 K3', [
      gen('2026-11-02 09:12', { type: '生产订单', orderNo: 'MO20261102001', code: 'K3-0001', name: '星球抓娃娃机 K3' }),
    ]),
    sn('2026110202', '星球抓娃娃机 K3', [
      gen('2026-11-02 09:12', { type: '生产订单', orderNo: 'MO20261102001', code: 'K3-0002', name: '星球抓娃娃机 K3' }),
      print('2026-11-02 10:05', '王芳', 1),
    ]),
    sn('2026110203', '节奏大师舞蹈机 M2', [
      gen('2026-11-03 14:20', { type: '采购订单', orderNo: 'PO20261103007', code: 'M2-0001', name: '节奏大师舞蹈机 M2' }),
      print('2026-11-03 15:02', '王芳', 1),
      qc('2026-11-04 10:41', '陈杰', 'MB-26A011301', 'ZL-26B031102', 'SJ20261104003'),
    ], { board: 'MB-26A011301', dongle: 'ZL-26B031102' }),

    sn('2026110204', '雷霆赛车 R5', [
      gen('2026-11-04 08:55', { type: '生产订单', orderNo: 'MO20261104002', code: 'R5-0001', name: '雷霆赛车 R5' }),
      print('2026-11-04 09:30', '王芳', 1),
      qc('2026-11-05 11:18', '陈杰', 'MB-26A020410', 'ZL-26B041205', 'SJ20261105008'),
      out('2026-11-06 16:40', 'coop', { no: 'CK20261106012', customer: '广州悦动娱乐有限公司', store: '正佳广场店', salesman: '周婷', contract: 'OA-HT-2026-1106' }, 'MB-26A020410', 'ZL-26B041205'),
      change('2026-11-28 10:12', 'coop', 'sale', 'BG20261128002', '周婷'),
    ], { board: 'MB-26A020410', dongle: 'ZL-26B041205', customer: '广州悦动娱乐有限公司', store: '正佳广场店', salesman: '周婷', contract: 'OA-HT-2026-1106', outboundNo: 'CK20261106012' }),

    sn('2026110205', '雷霆赛车 R5', [
      gen('2026-11-05 09:02', { type: '生产订单', orderNo: 'MO20261105001', code: 'R5-0002', name: '雷霆赛车 R5' }),
      print('2026-11-05 09:47', '王芳', 1),
      qc('2026-11-05 14:26', '陈杰', 'MB-26A020509', 'ZL-26B051101', 'SJ20261105011'),
      out('2026-11-09 15:03', 'sale', { no: 'CK20261109007', customer: '深圳星空电玩科技有限公司', store: '海岸城店', salesman: '吴强', contract: 'OA-HT-2026-1109' }, 'MB-26A020509', 'ZL-26B051101'),
      swap('2026-12-03 13:35', '吴强', '主板', 'MB-26A020509', 'MB-26A012003'),
    ], { board: 'MB-26A012003', dongle: 'ZL-26B051101', customer: '深圳星空电玩科技有限公司', store: '海岸城店', salesman: '吴强', contract: 'OA-HT-2026-1109', outboundNo: 'CK20261109007' }),

    sn('2026110206', '欢乐弹珠机 P1', [
      gen('2026-11-06 10:15', { type: '生产订单', orderNo: 'MO20261106003', code: 'P1-0001', name: '欢乐弹珠机 P1' }),
      print('2026-11-06 11:00', '王芳', 1),
      qc('2026-11-07 09:38', '陈杰', 'MB-26A030706', 'ZL-26B061107', 'SJ20261107002'),
      out('2026-11-12 14:20', 'test', { no: 'CK20261112018', customer: '上海试玩中心', store: '上海试玩体验店', salesman: '孙丽', contract: 'OA-HT-2026-1112' }, 'MB-26A030706', 'ZL-26B061107'),
      back('2026-12-10 09:50', 'TH20261210003', '测试退货'),
    ]),

    sn('2026110207', '欢乐弹珠机 P1', [
      gen('2026-11-07 08:40', { type: '采购订单', orderNo: 'PO20261107015', code: 'P1-0002', name: '欢乐弹珠机 P1' }),
      print('2026-11-07 09:25', '王芳', 1),
      qc('2026-11-08 10:12', '陈杰', 'MB-26A030808', 'ZL-26B071108', 'SJ20261108006'),
      out('2026-11-13 17:05', 'sale', { no: 'CK20261113021', customer: '成都天府欢乐世界', store: '环球中心店', salesman: '赵磊', contract: 'OA-HT-2026-1113' }, 'MB-26A030808', 'ZL-26B071108'),
      back('2026-11-30 11:30', 'TH20261130001', '客户退货'),
      recheck('2026-12-02 15:48', '陈杰', '合格'),
    ], { board: 'MB-26A030808', dongle: 'ZL-26B071108' }),

    sn('2026110208', '炫音击鼓机 D2', [
      gen('2026-11-08 09:10', { type: '生产订单', orderNo: 'MO20261108004', code: 'D2-0001', name: '炫音击鼓机 D2' }),
      print('2026-11-08 10:02', '王芳', 1),
      qc('2026-11-09 13:45', '陈杰', 'MB-26A040901', 'ZL-26B081109', 'SJ20261109004'),
      out('2026-11-14 16:30', 'sale', { no: 'CK20261114009', customer: '武汉江城电玩城', store: '楚河汉街店', salesman: '周婷', contract: 'OA-HT-2026-1114' }, 'MB-26A040901', 'ZL-26B081109'),
      back('2026-11-29 10:20', 'TH20261129004', '客户退货'),
      recheck('2026-12-01 14:05', '陈杰', '合格', [['更换主板', 'MB-26A012001']]),
      out('2026-12-08 09:40', 'sale', { no: 'CK20261208003', customer: '南京金陵欢乐港', store: '江北弘阳店', salesman: '赵磊', contract: 'OA-HT-2026-1208' }, 'MB-26A012001', 'ZL-26B081109'),
    ], { board: 'MB-26A012001', dongle: 'ZL-26B081109', customer: '南京金陵欢乐港', store: '江北弘阳店', salesman: '赵磊', contract: 'OA-HT-2026-1208', outboundNo: 'CK20261208003' }),

    sn('2026110209', '炫音击鼓机 D2', [
      gen('2026-11-09 08:30', { type: '生产订单', orderNo: 'MO20261109001', code: 'D2-0002', name: '炫音击鼓机 D2' }),
      print('2026-11-09 09:12', '王芳', 1),
      qc('2026-11-10 10:08', '陈杰', 'MB-26A041010', 'ZL-26B091110', 'SJ20261110001'),
      out('2026-11-18 15:55', 'coop', { no: 'CK20261118011', customer: '重庆山城动漫有限公司', store: '观音桥店', salesman: '吴强', contract: 'OA-HT-2026-1118' }, 'MB-26A041010', 'ZL-26B091110'),
      back('2026-12-05 09:15', 'TH20261205002', '合作退货'),
      recheck('2026-12-06 11:00', '陈杰', '不合格'),
      scrap('2026-12-15 16:20', 'BF20261215001'),
    ], { board: 'MB-26A041010', dongle: 'ZL-26B091110' }),

    sn('2026110210', '迷你夹糖机 C6', [
      gen('2026-11-10 13:25', { type: '其他入库', orderNo: 'QT20261110012', code: 'C6-0001', name: '迷你夹糖机 C6' }),
      print('2026-11-11 09:05', '王芳', 1),
      qc('2026-11-11 10:36', '陈杰', 'MB-26A051110', 'ZL-26B101110', 'SJ20261111003'),
      out('2026-11-20 14:50', 'coop', { no: 'CK20261120014', customer: '北京欢乐汇娱乐有限公司', store: '朝阳大悦城店', salesman: '赵磊', contract: 'OA-HT-2026-1120' }, 'MB-26A051110', 'ZL-26B101110'),
    ], { board: 'MB-26A051110', dongle: 'ZL-26B101110', customer: '北京欢乐汇娱乐有限公司', store: '朝阳大悦城店', salesman: '赵磊', contract: 'OA-HT-2026-1120', outboundNo: 'CK20261120014' }),

    sn('2026110211', '迷你夹糖机 C6', [
      gen('2026-11-11 08:50', { type: '简单生产入库', orderNo: 'JD20261111005', code: 'C6-0002', name: '迷你夹糖机 C6' }),
      print('2026-11-11 09:40', '王芳', 1),
      print('2026-11-11 09:42', '王芳', 2),
      qc('2026-11-12 11:22', '陈杰', 'MB-26A051211', 'ZL-26B111211', 'SJ20261112007'),
    ], { board: 'MB-26A051211', dongle: 'ZL-26B111211' }),

    sn('2026120101', '星球抓娃娃机 K3', [
      gen('2026-12-01 09:00', { type: '生产订单', orderNo: 'MO20261201003', code: 'K3-0003', name: '星球抓娃娃机 K3' }),
      print('2026-12-01 09:48', '王芳', 1),
      qc('2026-12-02 10:15', '陈杰', 'MB-26A061201', 'ZL-26B121201', 'SJ20261202001'),
      out('2026-12-05 15:10', 'test', { no: 'CK20261205006', customer: '杭州测试实验室', store: '测试间', salesman: '孙丽', contract: 'OA-HT-2026-1205' }, 'MB-26A061201', 'ZL-26B121201'),
      swap('2026-12-18 10:30', '孙丽', '智联宝', 'ZL-26B121201', 'ZL-26B121810'),
    ], { board: 'MB-26A061201', dongle: 'ZL-26B121810', customer: '杭州测试实验室', store: '测试间', salesman: '孙丽', contract: 'OA-HT-2026-1205', outboundNo: 'CK20261205006' }),
  ],
};

// 根据"最后一条流转记录"推导流转状态
function getFlow(item) {
  const last = item.records[item.records.length - 1];
  return STEP_FLOW[last.step];
}

// 机台状态：取最近一次出库绑定的值；退货入库、报废后为空
function getMachineStatus(item) {
  let ms = '';
  for (const r of item.records) {
    if (r.step === 4) ms = r.msKey;
    if (r.step === 6 || r.step === 8) ms = '';
  }
  return ms;
}
