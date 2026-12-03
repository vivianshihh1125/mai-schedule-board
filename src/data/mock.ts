import type { Appointment, Therapist } from '../types'
import { MOCK_THERAPISTS } from './stores'
import { shanghaiDateTime, resolveDayDate, maskPhone } from '../lib/time'
import { statusLabel } from '../lib/status'

function apt(
  partial: Omit<Appointment, 'statusLabel'> & { statusLabel?: string },
): Appointment {
  return {
    ...partial,
    statusLabel: partial.statusLabel ?? statusLabel(partial.status),
    customerPhoneMasked: maskPhone(partial.customerPhoneMasked),
  }
}

/** Realistic mock covering both stores / both days when API is unavailable. */
export function buildMockAppointments(
  dateToday: string,
  dateTomorrow: string,
): Appointment[] {
  const t = (id: string) => MOCK_THERAPISTS.find((x) => x.id === id)!

  return [
    apt({
      id: 'm1',
      orderId: 'm-o1',
      orderSn: 'MOCK20261203001',
      orderProjectSn: 'MF001',
      storeId: 'huali',
      storeName: '华理美乐源',
      therapistId: t('hl-01').id,
      therapistName: t('hl-01').name,
      serviceName: '全身推拿 60分钟',
      scheduledArrivalAt: shanghaiDateTime(dateToday, '16:20'),
      scheduledStartAt: shanghaiDateTime(dateToday, '16:20'),
      scheduledEndAt: shanghaiDateTime(dateToday, '17:20'),
      actualStartAt: shanghaiDateTime(dateToday, '16:14'),
      customerPhoneMasked: '152****6521',
      status: 2,
    }),
    apt({
      id: 'm2',
      orderId: 'm-o2',
      orderSn: 'MOCK20261203002',
      orderProjectSn: 'MF002',
      storeId: 'huali',
      storeName: '华理美乐源',
      therapistId: t('hl-02').id,
      therapistName: t('hl-02').name,
      serviceName: '采耳+头疗',
      scheduledArrivalAt: shanghaiDateTime(dateToday, '15:30'),
      scheduledStartAt: shanghaiDateTime(dateToday, '15:30'),
      scheduledEndAt: shanghaiDateTime(dateToday, '16:30'),
      actualStartAt: shanghaiDateTime(dateToday, '15:34'),
      actualEndAt: shanghaiDateTime(dateToday, '16:34'),
      customerPhoneMasked: '138****1203',
      status: 6,
    }),
    apt({
      id: 'm3',
      orderId: 'm-o3',
      orderSn: 'MOCK20261203003',
      orderProjectSn: 'MF003',
      storeId: 'luoxiu',
      storeName: '罗秀创邑店',
      therapistId: t('lx-01').id,
      therapistName: t('lx-01').name,
      serviceName: '采耳',
      scheduledArrivalAt: shanghaiDateTime(dateToday, '14:50'),
      scheduledStartAt: shanghaiDateTime(dateToday, '14:50'),
      scheduledEndAt: shanghaiDateTime(dateToday, '15:20'),
      actualStartAt: shanghaiDateTime(dateToday, '14:41'),
      actualEndAt: shanghaiDateTime(dateToday, '15:11'),
      customerPhoneMasked: '186****3344',
      status: 6,
    }),
    apt({
      id: 'm4',
      orderId: 'm-o4',
      orderSn: 'MOCK20261203004',
      orderProjectSn: 'MF004',
      storeId: 'huali',
      storeName: '华理美乐源',
      therapistId: t('hl-03').id,
      therapistName: t('hl-03').name,
      serviceName: '全身经络SPA 90分钟',
      scheduledArrivalAt: shanghaiDateTime(dateToday, '19:10'),
      scheduledStartAt: shanghaiDateTime(dateToday, '19:10'),
      scheduledEndAt: shanghaiDateTime(dateToday, '20:40'),
      customerPhoneMasked: '139****7788',
      status: 0,
    }),
    apt({
      id: 'm5',
      orderId: 'm-o5',
      orderSn: 'MOCK20261203005',
      orderProjectSn: 'MF005',
      storeId: 'luoxiu',
      storeName: '罗秀创邑店',
      therapistId: t('lx-03').id,
      therapistName: t('lx-03').name,
      serviceName: '全身推拿 60分钟',
      scheduledArrivalAt: shanghaiDateTime(dateToday, '11:40'),
      scheduledStartAt: shanghaiDateTime(dateToday, '11:40'),
      scheduledEndAt: shanghaiDateTime(dateToday, '12:40'),
      actualStartAt: shanghaiDateTime(dateToday, '11:35'),
      actualEndAt: shanghaiDateTime(dateToday, '12:35'),
      customerPhoneMasked: '150****9911',
      status: 7,
    }),
    apt({
      id: 'm6',
      orderId: 'm-o6',
      orderSn: 'MOCK20261203006',
      orderProjectSn: 'MF006',
      storeId: 'luoxiu',
      storeName: '罗秀创邑店',
      therapistId: t('lx-02').id,
      therapistName: t('lx-02').name,
      serviceName: '拔罐/刮痧（2选1）',
      scheduledArrivalAt: shanghaiDateTime(dateToday, '12:50'),
      scheduledStartAt: shanghaiDateTime(dateToday, '12:50'),
      scheduledEndAt: shanghaiDateTime(dateToday, '13:10'),
      actualStartAt: shanghaiDateTime(dateToday, '12:50'),
      actualEndAt: shanghaiDateTime(dateToday, '13:10'),
      status: 6,
    }),
    apt({
      id: 'm7',
      orderId: 'm-o7',
      orderSn: 'MOCK20261204001',
      orderProjectSn: 'MF007',
      storeId: 'huali',
      storeName: '华理美乐源',
      therapistId: t('hl-01').id,
      therapistName: t('hl-01').name,
      serviceName: '全身推拿 60分钟',
      scheduledArrivalAt: shanghaiDateTime(dateTomorrow, '11:00'),
      scheduledStartAt: shanghaiDateTime(dateTomorrow, '11:00'),
      scheduledEndAt: shanghaiDateTime(dateTomorrow, '12:00'),
      customerPhoneMasked: '137****5566',
      status: 0,
    }),
    apt({
      id: 'm8',
      orderId: 'm-o8',
      orderSn: 'MOCK20261204002',
      orderProjectSn: 'MF008',
      storeId: 'luoxiu',
      storeName: '罗秀创邑店',
      therapistId: t('lx-01').id,
      therapistName: t('lx-01').name,
      serviceName: '头疗 45分钟',
      // 明日预约到店，但今日已提前起钟 → 应出现在今日甘特
      scheduledArrivalAt: shanghaiDateTime(dateTomorrow, '14:30'),
      scheduledStartAt: shanghaiDateTime(dateTomorrow, '14:30'),
      scheduledEndAt: shanghaiDateTime(dateTomorrow, '15:15'),
      actualStartAt: shanghaiDateTime(dateToday, '21:10'),
      customerNickname: '阿姐',
      customerPhoneMasked: '158****2200',
      status: 2,
    }),
    apt({
      id: 'm9',
      orderId: 'm-o9',
      orderSn: 'MOCK20261204003',
      orderProjectSn: 'MF009',
      storeId: 'huali',
      storeName: '华理美乐源',
      therapistId: t('hl-02').id,
      therapistName: t('hl-02').name,
      serviceName: '采耳',
      scheduledArrivalAt: shanghaiDateTime(dateTomorrow, '16:00'),
      scheduledStartAt: shanghaiDateTime(dateTomorrow, '16:00'),
      scheduledEndAt: shanghaiDateTime(dateTomorrow, '16:30'),
      status: 8,
    }),
  ]
}

export function mockTherapistsForStores(storeIds: string[]): Therapist[] {
  return MOCK_THERAPISTS.filter((t) => storeIds.includes(t.storeId))
}

export function mockDayDates(now = new Date()) {
  const today = resolveDayDate('today', now)
  const tomorrow = resolveDayDate('tomorrow', now)
  return { today, tomorrow }
}
