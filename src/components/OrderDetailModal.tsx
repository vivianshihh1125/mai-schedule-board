import { useEffect, useRef } from 'react'
import type { Appointment } from '../types'
import { formatClock } from '../lib/time'
import { toDisplayStatus } from '../lib/status'

interface Props {
  appointment: Appointment
  onClose: () => void
}

export function OrderDetailModal({ appointment: a, onClose }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const display = toDisplayStatus(a.status)
  const statusText = a.statusLabel || display.label

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    dialogRef.current?.focus()
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div
      className="order-modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="order-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-modal-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="order-modal-head">
          <h2 id="order-modal-title">{a.serviceName}</h2>
          <button
            type="button"
            className="order-modal-close"
            aria-label="关闭"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <dl className="order-modal-dl">
          <div>
            <dt>状态</dt>
            <dd>{statusText}</dd>
          </div>
          {a.channel ? (
            <div>
              <dt>渠道</dt>
              <dd>{a.channel}</dd>
            </div>
          ) : null}
          <div>
            <dt>养生师</dt>
            <dd>{a.therapistName}</dd>
          </div>
          <div>
            <dt>门店</dt>
            <dd>{a.storeName}</dd>
          </div>
          <div>
            <dt>预约排钟</dt>
            <dd>
              {formatClock(a.scheduledStartAt)}–{formatClock(a.scheduledEndAt)}
            </dd>
          </div>
          {a.scheduledArrivalAt ? (
            <div>
              <dt>预约到店</dt>
              <dd>{formatClock(a.scheduledArrivalAt)}</dd>
            </div>
          ) : null}
          <div>
            <dt>实际起/下钟</dt>
            <dd>
              {a.actualStartAt
                ? `${formatClock(a.actualStartAt)}${a.actualEndAt ? `–${formatClock(a.actualEndAt)}` : '（未下钟）'}`
                : '尚未起钟'}
            </dd>
          </div>
          {a.customerPhoneMasked ? (
            <div>
              <dt>客户电话</dt>
              <dd>{a.customerPhoneMasked}</dd>
            </div>
          ) : null}
          {a.orderSn ? (
            <div>
              <dt>订单号</dt>
              <dd className="mono">{a.orderSn}</dd>
            </div>
          ) : null}
          {a.orderProjectSn ? (
            <div>
              <dt>项目单号</dt>
              <dd className="mono">{a.orderProjectSn}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </div>
  )
}
