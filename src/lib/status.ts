import { ORDER_DO_STATUS_LABELS } from '../types'

/** Distinct status colors — calm wellness palette, high contrast between states. */
export const STATUS_COLORS: Record<number, { bg: string; fg: string; border: string }> = {
  [-1]: { bg: '#C5CBD3', fg: '#2A2E2B', border: '#9AA3AE' }, // 待支付 — stone
  0: { bg: '#A8C5D4', fg: '#1B3340', border: '#6F98AB' }, // 待到店 — soft blue
  1: { bg: '#D4C48A', fg: '#3A3214', border: '#B49A4E' }, // 待起钟 — tea gold
  2: { bg: '#5F8F6B', fg: '#F4F7F2', border: '#3F6B4A' }, // 服务中 — deep sage
  3: { bg: '#7FAE8C', fg: '#16301E', border: '#5A8A68' }, // 已完成 — mid green
  4: { bg: '#D4A28A', fg: '#3A2214', border: '#B47858' }, // 退款中 — clay
  5: { bg: '#C98989', fg: '#3A1616', border: '#A65F5F' }, // 已退款 — muted rose
  6: { bg: '#8BAF9A', fg: '#1A2E22', border: '#628F74' }, // 待评价 — soft jade
  7: { bg: '#6E9B82', fg: '#F4F7F2', border: '#4D7A60' }, // 已评价 — forest
  8: { bg: '#B0B0A8', fg: '#2A2A26', border: '#8A8A82' }, // 已取消 — ash
  9: { bg: '#9A9A94', fg: '#22221E', border: '#6E6E68' }, // 已关闭 — darker ash
  10: { bg: '#C97B6B', fg: '#F8F1EE', border: '#A35545' }, // 投诉待处理 — terracotta soft
  11: { bg: '#A88B7A', fg: '#F7F2EF', border: '#846453' }, // 投诉已处理 — taupe
  12: { bg: '#8A9EAF', fg: '#F2F5F7', border: '#5F768A' }, // 挂单 — slate
}

export function statusStyle(status: number) {
  return (
    STATUS_COLORS[status] ?? {
      bg: '#B8C0B4',
      fg: '#1F2A22',
      border: '#7E8A78',
    }
  )
}

export function statusLabel(status: number): string {
  return ORDER_DO_STATUS_LABELS[status] ?? `状态${status}`
}

/** Statuses commonly visible on a live board legend (ordered). */
export const LEGEND_STATUSES = [-1, 0, 1, 2, 3, 6, 7, 4, 5, 8, 12, 10, 11, 9]
