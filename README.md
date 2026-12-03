# 麦悠悠 · 养生师排钟看板

今日 / 明日 **纵向**排钟板（按养生师堆叠），单店下拉切换：**罗秀创邑店** / **华理美乐源**。

视觉：白底 + 蓝色系统（见 `design-system/default/`；产品锁定无绿色）。

## 运行

```bash
cd schedule-board
cp .env.example .env.local   # 填入后台账号（仅服务端使用）
npm install
npm run sync                 # 从 FastAdmin 拉今日+明日并缓存
npm run dev                  # http://127.0.0.1:5173
```

- `刷新` → `POST /api/refresh`（服务端登录后台，密码不进前端包）
- 无凭证 / API 失败时回退 mock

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
