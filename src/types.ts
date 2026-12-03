/**
 * Domain types for 麦悠悠 therapist scheduling board.
 *
 * FastAdmin order/project fields (https://wxapp.maimassage.com/back.php/order/project):
 *
 * Order (主订单):
 * - id, order_sn
 * - store_id, store.store_name
 * - make_date + make_time           → 预约到店时间
 * - actual_make_date/time, actual_arrive_time → 实际到店相关
 * - ta_phone / mobile               → 客户手机（后台常已脱敏）
 * - product_name                    → 商品/套餐名
 * - orderproject[]                  → 项目行（甘特条数据源）
 *
 * Project row (orderproject / 项目订单):
 * - id, order_project_sn, project_name
 * - eid, real_name, work_name, eid_number → 养生师
 * - clock_date + start_time         → 预约/排钟开始
 * - clock_end_date + over_time      → 预约/排钟结束
 * - actual_clock_start / actual_clock_end → 实际起钟 / 下钟
 * - order_do_status                 → 项目订单状态（见 OrderDoStatus）
 * - platform / from / channel / *_text → 下单渠道（点评、抖音、小程序等）
 */

export type DayKey = 'today' | 'tomorrow'

/** 项目订单状态 order_do_status */
export type OrderDoStatus =
  | -1 // 待支付
  | 0 // 待到店
  | 1 // 待起钟
  | 2 // 服务中
  | 3 // 已完成
  | 4 // 退款中
  | 5 // 已退款
  | 6 // 待评价
  | 7 // 已评价
  | 8 // 已取消
  | 9 // 已关闭
  | 10 // 投诉待处理
  | 11 // 投诉已处理
  | 12 // 挂单

export const ORDER_DO_STATUS_LABELS: Record<number, string> = {
  [-1]: '待支付',
  0: '待到店',
  1: '待起钟',
  2: '服务中',
  3: '已完成',
  4: '退款中',
  5: '已退款',
  6: '待评价',
  7: '已评价',
  8: '已取消',
  9: '已关闭',
  10: '投诉待处理',
  11: '投诉已处理',
  12: '挂单',
}

export interface Store {
  id: string
  /** Numeric FastAdmin store_id */
  adminId: number
  name: string
  openHour: number
  closeHour: number
}

export interface Therapist {
  id: string
  name: string
  storeId: string
  workName?: string
  eidNumber?: string
}

export interface Appointment {
  id: string
  orderId: string
  orderSn: string
  orderProjectSn: string
  storeId: string
  storeName: string
  therapistId: string
  therapistName: string
  serviceName: string
  /** 预约到店 */
  scheduledArrivalAt?: Date
  /** 预约/排钟窗口 */
  scheduledStartAt: Date
  scheduledEndAt: Date
  /** 实际服务窗口（可能缺一端） */
  actualStartAt?: Date
  actualEndAt?: Date
  customerNickname?: string
  customerPhoneMasked?: string
  /** 下单渠道，如 点评 / 抖音 / 小程序 */
  channel?: string
  status: number
  statusLabel: string
}

export interface ScheduleSnapshot {
  day: DayKey
  dateLabel: string
  date: string
  storeIds: string[]
  therapists: Therapist[]
  appointments: Appointment[]
  loadedAt: Date
  source: 'mock' | 'api' | 'cache'
  openHour: number
  closeHour: number
}

export interface LoadScheduleParams {
  day: DayKey
  storeIds: string[]
  now?: Date
  /** Force refresh from admin when using API adapter */
  refresh?: boolean
}

export interface ScheduleDataAdapter {
  loadSchedule(params: LoadScheduleParams): Promise<ScheduleSnapshot>
}

/** Wire format cached by server sync (JSON-serializable). */
export interface CachedAppointment {
  id: string
  orderId: string
  orderSn: string
  orderProjectSn: string
  storeId: string
  storeName: string
  therapistId: string
  therapistName: string
  serviceName: string
  scheduledArrivalAt?: string
  scheduledStartAt: string
  scheduledEndAt: string
  actualStartAt?: string
  actualEndAt?: string
  customerNickname?: string
  customerPhoneMasked?: string
  channel?: string
  status: number
  statusLabel: string
}

export interface CachedTherapist {
  id: string
  name: string
  storeId: string
  workName?: string
  eidNumber?: string
}

export interface ScheduleCacheFile {
  syncedAt: string
  source: 'api' | 'mock'
  rangeStart: string
  rangeEnd: string
  stores: { id: string; adminId: number; name: string }[]
  therapists: CachedTherapist[]
  appointments: CachedAppointment[]
}
