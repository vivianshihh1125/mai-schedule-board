/** Lightweight mock cache when admin sync is unavailable. */

const BUSINESS_DAY_ROLLOVER_HOUR = 2

function shanghaiDateString(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}

function shanghaiBusinessDateString(d = new Date()) {
  const shifted = new Date(
    d.getTime() - BUSINESS_DAY_ROLLOVER_HOUR * 60 * 60 * 1000,
  )
  return shanghaiDateString(shifted)
}

function nextDay(dateStr) {
  const anchor = new Date(`${dateStr}T12:00:00+08:00`)
  return shanghaiDateString(new Date(anchor.getTime() + 24 * 60 * 60 * 1000))
}

function iso(date, hm) {
  const [h, m] = hm.split(':').map(Number)
  const pad = (n) => String(n).padStart(2, '0')
  return `${date}T${pad(h)}:${pad(m)}:00+08:00`
}

export function buildMockCache() {
  const today = shanghaiBusinessDateString()
  const tomorrow = nextDay(today)
  const therapists = [
    { id: 'mock-1', name: '演示甲', storeId: 'luoxiu', workName: '1号养生师' },
    { id: 'mock-2', name: '演示乙', storeId: 'luoxiu', workName: '2号养生师' },
    { id: 'mock-3', name: '演示丙', storeId: 'huali', workName: '1号养生师' },
  ]
  const appointments = [
    {
      id: 'mock-a1',
      orderId: 'm1',
      orderSn: 'MOCK1',
      orderProjectSn: 'MOCKP1',
      storeId: 'luoxiu',
      storeName: '罗秀创邑店',
      therapistId: 'mock-1',
      therapistName: '演示甲',
      serviceName: '全身推拿 60分钟',
      scheduledArrivalAt: iso(today, '14:00'),
      scheduledStartAt: iso(today, '14:00'),
      scheduledEndAt: iso(today, '15:00'),
      actualStartAt: iso(today, '14:05'),
      actualEndAt: iso(today, '15:05'),
      customerPhoneMasked: '138****0000',
      channel: '小程序',
      status: 6,
      statusLabel: '待评价',
    },
    {
      id: 'mock-a2',
      orderId: 'm2',
      orderSn: 'MOCK2',
      orderProjectSn: 'MOCKP2',
      storeId: 'luoxiu',
      storeName: '罗秀创邑店',
      therapistId: 'mock-2',
      therapistName: '演示乙',
      serviceName: '采耳',
      scheduledArrivalAt: iso(today, '16:30'),
      scheduledStartAt: iso(today, '16:30'),
      scheduledEndAt: iso(today, '17:00'),
      customerPhoneMasked: '139****1111',
      channel: '点评',
      status: 0,
      statusLabel: '待到店',
    },
    {
      id: 'mock-a3',
      orderId: 'm3',
      orderSn: 'MOCK3',
      orderProjectSn: 'MOCKP3',
      storeId: 'huali',
      storeName: '华理美乐源',
      therapistId: 'mock-3',
      therapistName: '演示丙',
      serviceName: '头疗 45分钟',
      scheduledArrivalAt: iso(tomorrow, '11:00'),
      scheduledStartAt: iso(tomorrow, '11:00'),
      scheduledEndAt: iso(tomorrow, '11:45'),
      channel: '抖音',
      status: 1,
      statusLabel: '待起钟',
    },
  ]
  return {
    syncedAt: new Date().toISOString(),
    source: 'mock',
    rangeStart: today,
    rangeEnd: tomorrow,
    stores: [
      { id: 'luoxiu', adminId: 261, name: '罗秀创邑店' },
      { id: 'huali', adminId: 279, name: '华理美乐源' },
    ],
    therapists,
    appointments,
  }
}
