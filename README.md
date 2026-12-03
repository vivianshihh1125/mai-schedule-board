# 麦悠悠 · 养生师排钟看板

今日 / 明日甘特排钟板，门店：**罗秀创邑店**、**华理美乐源**。

## 运行

```bash
cd schedule-board
cp .env.example .env.local   # 填入后台账号（仅服务端使用）
npm install
npm run sync                 # 从 FastAdmin 拉今日+明日并缓存
npm run dev                  # http://127.0.0.1:5173
```

- `刷新` → `POST /api/refresh`（服务端带 cookie 登录后台，密码不进前端包）
- 无凭证 / API 失败时自动回退演示 mock 数据

## 数据适配

前端：`loadSchedule(day, storeIds)`（见 `src/data/adapter.ts`）。

服务端同步字段（`order/project` → 甘特条）：

| 用途 | 后台字段 |
|------|----------|
| 门店 | `store_id`（261 罗秀创邑 / 279 华理美乐源） |
| 养生师 | `orderproject.eid` / `real_name` / `work_name` |
| 项目 | `orderproject.project_name` |
| 预约到店 | `make_date` + `make_time` |
| 预约排钟 | `clock_date`+`start_time` → `clock_end_date`+`over_time` |
| 实际服务 | `actual_clock_start` / `actual_clock_end` |
| 状态 | `order_do_status`（待到店/待起钟/服务中/已完成/待评价…） |
| 客户 | `ta_phone`（脱敏） |

## 安全

- 凭证只放 `.env.local`（已 gitignore），由 `server/adminClient.mjs` 读取
- 分享给店员的发布版只读缓存 / 同步 API，不嵌入后台密码
