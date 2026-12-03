# 麦悠悠 · 养生师排钟看板

今日 / 明日 **纵向**排钟板（按养生师堆叠），单店下拉切换：**罗秀创邑店** / **华理美乐源**。

视觉：白底 + 蓝色系统（见 `design-system/default/`；产品锁定无绿色）。

## 运行

```bash
cd schedule-board
cp .env.example .env.local   # 填入 BOARD_ACCESS_PASSWORD / MAI_ADMIN_*（仅服务端）
npm install
npm run sync                 # 从 FastAdmin 拉今日+明日并缓存
npm run dev                  # http://127.0.0.1:5173
# 生产 / publish-app：
npm run build && npm start   # Next.js serves UI + /api/*   # Node 托管 dist + /api/*
```

### 环境变量（全部服务端）
| 变量 | 用途 |
|------|------|
| `BOARD_ACCESS_PASSWORD` | 分享门禁（必填）；未设置则拒绝排钟/刷新 |
| `BOARD_SESSION_SECRET` | 可选，会话 HMAC |
| `MAI_ADMIN_USER` / `MAI_ADMIN_PASSWORD` | 后台同步（仅 `/api/refresh`） |

- 门禁：`POST /api/auth/login` 校验密码 → HttpOnly cookie；前端不含明文密码
- `刷新` → 已登录会话下 `POST /api/refresh`（托管服务器用 admin env，非 Cursor agent token）
- 无 admin 凭证时回退缓存 / mock

## 状态展示

- 隐藏：待支付、退款中、已退款、已关闭
- 合并：已完成 + 待评价 + 已评价 → **已完成**
- 其余运营状态分色（蓝系 / 中性）

## 数据适配

前端：`loadSchedule(day, storeIds)`（`src/data/adapter.ts`）。

| 用途 | 后台字段 |
|------|----------|
| 门店 | `store_id`（261 / 279） |
| 养生师 | `orderproject.eid` / `real_name` / `work_name` |
| 项目 | `orderproject.project_name` |
| 预约到店 | `make_date` + `make_time` |
| 预约排钟 | `clock_date`+`start_time` → `over_time` |
| 实际服务 | `actual_clock_start` / `actual_clock_end` |
| 状态 | `order_do_status` |
| 客户 | `ta_phone`（脱敏） |

## 安全

- 凭证仅 `.env.local`（gitignore）→ `server/adminClient.mjs`
