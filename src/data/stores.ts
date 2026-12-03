import type { Store, Therapist } from '../types'

/** Target stores for the board (FastAdmin store_id). */
export const STORES: Store[] = [
  {
    id: 'luoxiu',
    adminId: 261,
    name: '罗秀创邑店',
    openHour: 10.5,
    closeHour: 24,
  },
  {
    id: 'huali',
    adminId: 279,
    name: '华理美乐源',
    openHour: 10.5,
    closeHour: 24,
  },
]

/** Default Gantt window — 10:30 → 24:00 (midnight). */
export const GANTT_OPEN_MINUTES = 10 * 60 + 30
export const GANTT_CLOSE_MINUTES = 24 * 60

export const STORE_BY_ADMIN_ID = new Map(STORES.map((s) => [s.adminId, s]))
export const STORE_BY_ID = new Map(STORES.map((s) => [s.id, s]))

export function getStore(id: string): Store | undefined {
  return STORE_BY_ID.get(id)
}

export function storeIdsToAdminIds(storeIds: string[]): number[] {
  return storeIds
    .map((id) => STORE_BY_ID.get(id)?.adminId)
    .filter((n): n is number => typeof n === 'number')
}

export function adminIdToStoreId(adminId: number): string | undefined {
  return STORE_BY_ADMIN_ID.get(adminId)?.id
}

/** Fallback therapists used by mock adapter only. */
export const MOCK_THERAPISTS: Therapist[] = [
  { id: 'lx-01', name: '孙自珍', storeId: 'luoxiu', workName: '8号女养生师' },
  { id: 'lx-02', name: '朱松勤', storeId: 'luoxiu', workName: '9号女养生师' },
  { id: 'lx-03', name: '吕翠平', storeId: 'luoxiu', workName: '5号女养生师' },
  { id: 'hl-01', name: '刘孙霞', storeId: 'huali', workName: '10号女养生师' },
  { id: 'hl-02', name: '丁春红', storeId: 'huali', workName: '8号女养生师' },
  { id: 'hl-03', name: '杨建红', storeId: 'huali', workName: '2号女养生师' },
]
