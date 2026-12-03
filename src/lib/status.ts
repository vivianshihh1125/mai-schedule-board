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
  rawStatus: number
}

/**
 * Status colors (product override):
 * 待到店 = green, 服务中 = blue, 已完成 = gray
 */
export const DISPLAY_STATUS_COLORS: Record<
  DisplayStatusKey,
  { bg: string; fg: string; border: string }
> = {
  waiting_arrive: { bg: '#16A34A', fg: '#FFFFFF', border: '#15803D' }, // 待到店 green
  waiting_start: { bg: '#86EFAC', fg: '#14532D', border: '#4ADE80' }, // 待起钟 light green
  in_service: { bg: '#2563EB', fg: '#FFFFFF', border: '#1D4ED8' }, // 服务中 blue
  completed: { bg: '#E2E8F0', fg: '#475569', border: '#94A3B8' }, // 已完成 gray
  cancelled: { bg: '#F1F5F9', fg: '#64748B', border: '#CBD5E1' },
  hanging: { bg: '#C4B5FD', fg: '#4C1D95', border: '#8B5CF6' },
  complaint_open: { bg: '#F87171', fg: '#FFFFFF', border: '#DC2626' },
  complaint_done: { bg: '#FDBA74', fg: '#7C2D12', border: '#F97316' },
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
