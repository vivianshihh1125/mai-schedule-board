import { ORDER_DO_STATUS_LABELS } from '../types'

/** Raw statuses hidden from the board entirely. */
export const HIDDEN_STATUSES = new Set([-1, 4, 5, 9]) // 待支付 / 退款中 / 已退款 / 已关闭

/** Merge into a single display bucket「已完成」. */
export const COMPLETED_BUCKET = new Set([3, 6, 7]) // 已完成 / 待评价 / 已评价

export type DisplayStatusKey =
  | 'waiting_arrive' // 待到店
  | 'waiting_start' // 待起钟
  | 'in_service' // 服务中
  | 'completed' // 已完成 (merged)
  | 'cancelled' // 已取消
  | 'hanging' // 挂单
  | 'complaint_open' // 投诉待处理
  | 'complaint_done' // 投诉已处理
  | 'other'

export interface DisplayStatus {
  key: DisplayStatusKey
  label: string
  /** Keep raw code for debugging/tooltips when not merged */
  rawStatus: number
}

/** Blue-family / neutral palette — no green. */
export const DISPLAY_STATUS_COLORS: Record<
  DisplayStatusKey,
  { bg: string; fg: string; border: string }
> = {
  waiting_arrive: { bg: '#DBEAFE', fg: '#1E3A8A', border: '#93C5FD' },
  waiting_start: { bg: '#E0F2FE', fg: '#0C4A6E', border: '#7DD3FC' },
  in_service: { bg: '#2563EB', fg: '#FFFFFF', border: '#1D4ED8' },
  completed: { bg: '#F1F5F9', fg: '#334155', border: '#CBD5E1' },
  cancelled: { bg: '#E2E8F0', fg: '#64748B', border: '#94A3B8' },
  hanging: { bg: '#EEF2FF', fg: '#3730A3', border: '#A5B4FC' },
  complaint_open: { bg: '#FEE2E2', fg: '#991B1B', border: '#FCA5A5' },
  complaint_done: { bg: '#FFEDD5', fg: '#9A3412', border: '#FDBA74' },
  other: { bg: '#F8FAFC', fg: '#475569', border: '#CBD5E1' },
}

export function toDisplayStatus(rawStatus: number): DisplayStatus {
  if (COMPLETED_BUCKET.has(rawStatus)) {
    return { key: 'completed', label: '已完成', rawStatus }
  }
  switch (rawStatus) {
    case 0:
      return { key: 'waiting_arrive', label: '待到店', rawStatus }
    case 1:
      return { key: 'waiting_start', label: '待起钟', rawStatus }
    case 2:
      return { key: 'in_service', label: '服务中', rawStatus }
    case 8:
      return { key: 'cancelled', label: '已取消', rawStatus }
    case 12:
      return { key: 'hanging', label: '挂单', rawStatus }
    case 10:
      return { key: 'complaint_open', label: '投诉待处理', rawStatus }
    case 11:
      return { key: 'complaint_done', label: '投诉已处理', rawStatus }
    default:
      return {
        key: 'other',
        label: ORDER_DO_STATUS_LABELS[rawStatus] ?? `状态${rawStatus}`,
        rawStatus,
      }
  }
}

export function isVisibleStatus(rawStatus: number): boolean {
  return !HIDDEN_STATUSES.has(rawStatus)
}

export function statusStyle(rawStatus: number) {
  return DISPLAY_STATUS_COLORS[toDisplayStatus(rawStatus).key]
}

export function statusLabel(rawStatus: number): string {
  return toDisplayStatus(rawStatus).label
}

/** Legend order for visible display statuses. */
export const LEGEND_DISPLAY: DisplayStatusKey[] = [
  'waiting_arrive',
  'waiting_start',
  'in_service',
  'completed',
  'cancelled',
  'hanging',
  'complaint_open',
  'complaint_done',
]

export const DISPLAY_STATUS_LABELS: Record<DisplayStatusKey, string> = {
  waiting_arrive: '待到店',
  waiting_start: '待起钟',
  in_service: '服务中',
  completed: '已完成',
  cancelled: '已取消',
  hanging: '挂单',
  complaint_open: '投诉待处理',
  complaint_done: '投诉已处理',
  other: '其他',
}
