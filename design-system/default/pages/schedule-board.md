# Schedule Board — page overrides

Overrides `MASTER.md` for the ops board.

## Locked by product (must not change)
- **Background:** pure white `#FFFFFF` (not sky-tinted `#F0F9FF`)
- **Accent:** blue system only — **no green** (ignore MASTER accent `#16A34A`)
- **Primary:** `#2563EB` / deep `#1D4ED8`
- **Layout:** vertical-lane Gantt — therapist columns, time axis top→bottom; mobile scrolls lanes horizontally
- **Status colors:** 待到店=green, 服务中=blue, 已完成=gray
- **Store:** single-select dropdown
- **Day:** Today / Tomorrow tabs only (no side-by-side)
- **Typography:** Noto Sans SC (Chinese UI) — not Inter/Outfit alone

## Kept from skill recommendation
- Minimalism & Swiss Style (clean, high contrast, functional)
- Subtle motion 150–250ms; respect `prefers-reduced-motion`
- Touch targets ≥44px; sticky filters on mobile
- Density ~7 for ops readability
