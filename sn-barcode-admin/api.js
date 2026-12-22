// api.js —— 接口桩。函数签名、延迟、返回结构按真实接口设计，接入后端时只替换函数体。
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// GET /api/barcode/list?sn=&flowStatus=&machineStatus=&page=&pageSize=
// 响应：{ code, data: { list: Sn[], total } }
async function fetchSnList({ sn = '', flowStatus = '', machineStatus = '', page = 1, pageSize = 8 } = {}) {
  await delay(400);
  // TODO: replace with fetch('/api/barcode/list?' + new URLSearchParams({...}))
  const list = DB.snList.filter((item) => {
    const flow = getFlow(item);
    const ms = getMachineStatus(item);
    if (sn && !(item.sn + item.name + item.code).toLowerCase().includes(sn.trim().toLowerCase())) return false;
    if (flowStatus && flow !== flowStatus) return false;
    if (machineStatus && ms !== machineStatus) return false;
    return true;
  });
  const start = (page - 1) * pageSize;
  return {
    code: 0,
    data: { total: list.length, list: list.slice(start, start + pageSize).map((item) => ({
      sn: item.sn, code: item.code, name: item.name,
      flowStatus: getFlow(item), machineStatus: getMachineStatus(item),
      customer: item.current.customer || '', store: item.current.store || '',
      updatedAt: item.records[item.records.length - 1].time,
    })) },
  };
}

// GET /api/barcode/detail?sn=
// 响应：{ code, data: Sn }
async function fetchSnDetail(sn) {
  await delay(200);
  // TODO: replace with fetch('/api/barcode/detail?sn=' + sn)
  const data = DB.snList.find((item) => item.sn === sn) || null;
  return { code: data ? 0 : 1, data };
}
