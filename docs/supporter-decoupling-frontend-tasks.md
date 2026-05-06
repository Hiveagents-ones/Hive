# Supporter 解耦 + 双时长袋:前端跟进任务

**日期**:2026-04-27
**后端 commit 范围**:`ec045124..0b7b81e3`(已部署到生产)
**后端 spec**:`backend/docs/superpowers/specs/2026-04-26-supporter-tier-decoupling-design.md`

## 1. 背景

后端完成了订阅模型重构,核心变化:

- **Supporter 不再是 tier**:它是一种正交的"永久身份 flag",可与 `pro` / `max` 任意 tier 叠加。判定靠 `supporter_number != null`。
- **引入双时长袋**:`pro_expires_at` / `max_expires_at` 两个独立时间戳。`max` 优先消费,`max` 延长时 `pro` 同步顺延(因为 `max` 期间 `pro` 不被消耗)。
- **定价对齐**:`pro=¥50/月`、`supporter=¥168 一次性`、`max=¥200/月`(后端 `payments/serializers.py:SUBSCRIPTION_PRICES` 已对齐前端)。
- **积分一次性发放,永不过期**:买 N 月 pro 一次性入账 N×500 credits,功能权限按时长袋到期失效。

前端目前**已经能跑**:`OverviewHistory.tsx:524-533` 的徽章选择逻辑(看 `quotaInfo.supporterNumber` + `quotaInfo.tier`)在新 API 下继续工作,无需任何改动可上线。

本文列出 **5 项后续优化**(按优先级):

---

## 2. 后端 API 已就绪的字段

`GET /api/v1/tenants/quota/` 返回 schema 已扩展,需要更新 `src/api/tenant.ts:QuotaInfo`:

```typescript
export interface QuotaInfo {
  tier: string;                              // effective_tier 派生:'free' | 'pro' | 'max'
  supporterNumber: string | null;            // 已有
  isSupporter: boolean;                      // 新增 ★
  proExpiresAt: string | null;               // 新增 ★ ISO datetime
  maxExpiresAt: string | null;               // 新增 ★ ISO datetime
  subscriptionExpiresAt: string | null;      // 派生:max(pro_expires_at, max_expires_at)
  creditsBalance: number;
  walletBalanceCny: string;
  concurrentTasks: { running: number; limit: number };
  projects: { used: number; limit: number };
  storage: { usedBytes: number; limitBytes: number; fileCount: number };
  fileSizeLimitBytes: number;
  features: TierFeatures;
  monthlyCredits: number;                     // 字段名后端待改名(任务 4)
  supportResponseHours: number;
}
```

`tier` 不再可能取 `'supporter'`(后端 enum 已删)。

---

## 3. 任务清单

### 任务 1 — Pricing 页:已是 supporter 时禁用 supporter 卡片

**优先级**:高(防呆;后端 ValidationError 已兜底,但前端不禁用会让用户重复点击得到错误提示)

**位置**:`src/components/PricingModal/PricingModal.tsx:365-384`(supporter 卡片定义)

**需求**:
- 当 `quotaInfo?.isSupporter === true` 时,supporter 卡片应展示**已购买**状态,且按钮 disabled
- 卡片可保留显示 `专属编号 #042`,提示用户已激活
- 点击不触发 `handleCreateOrder`

**实现要点**:
- 引入 `quotaInfo`(应该已有 hook,如 `useQuota()` 或类似;若无,新建)
- 在 plans 数组的 supporter 项加 `disabled: quotaInfo?.isSupporter === true`,`buttonText` 根据状态变化(`"立即购买"` → `"已购买 #042"`)
- 卡片视觉上加 `opacity` 或 badge 表示"已激活"

**验收**:
- [ ] 已是 supporter 用户进入 Pricing 页,supporter 卡按钮显示 `已购买 #XXX` 且不可点击
- [ ] 非 supporter 用户进入 Pricing 页,supporter 卡按钮正常显示 `立即购买`
- [ ] 点击已购买的 supporter 卡片不触发支付订单创建

---

### 任务 2 — Pricing 页:显示 supporter 剩余份数

**优先级**:中(营销 + 防呆,售罄时引导用户)

**位置**:`src/components/PricingModal/PricingModal.tsx:365-384`(supporter 卡片)

**需求**:
- supporter 卡片描述区(目前文案 `限量 100 份 · 永久身份 · 售罄绝版`)增加实时剩余数:`剩 X / 100 份` 或 `已售罄`
- 已售罄时按钮 disabled

**后端 endpoint**:**✅ 已上线**

```
GET /api/v1/tenant/supporter-stats/    (注意是 tenant 单数,不是 tenants)
```

无需鉴权(营销可见)。返回:
```json
{ "total_limit": 100, "current_count": 0, "remaining": 100 }
```

生产 + 测试环境验证可用:
- 生产:`https://mainapi.yisuitec.com/api/v1/tenant/supporter-stats/`
- 测试:`https://testapi.yisuitec.com/api/v1/tenant/supporter-stats/`

**实现要点**:
- `src/api/tenant.ts` 新增 `getSupporterStats()` API 函数,无需 auth header
- PricingModal 在 `useEffect` 中调一次,缓存到 state(售罄状态变化频率低,不需要轮询)
- 卡片描述文案动态拼接:`限量 100 份 · 剩 ${remaining} 份`
- 也可以在打开 modal 时调一次保证数据新鲜

参考接口类型:
```typescript
export interface SupporterStats {
  totalLimit: number;       // 100
  currentCount: number;     // 已售份数
  remaining: number;        // = total_limit - current_count
}

export async function getSupporterStats(): Promise<SupporterStats> {
  const resp = await apiClient.get('/tenant/supporter-stats/', { skipAuth: true });
  return keysToCamelCase(resp.data);
}
```

**验收**:
- [x] 后端 `GET /api/v1/tenant/supporter-stats/` 返回正确 JSON(已部署)
- [ ] Pricing 页 supporter 卡片实时显示剩余份数
- [ ] 剩余 0 份时卡片显示`已售罄`,按钮 disabled

---

### 任务 3 — Overview 页:双时长展示

**优先级**:中(用户感知"我同时有 pro 和 max 两段时长")

**位置**:`src/pages/OverviewHistory/OverviewHistory.tsx:539-547`(目前展示 `subscriptionExpiresAt` 为单值)

**需求**:
- 当用户有 pro 或 max 时长时,显示两个时长袋的状态
- 例:用户买 pro 3 个月 + 后又买 supporter(送 1 月 max)
  - `Max 权益剩余 30 天`(到期 2026-05-27)
  - `Pro 权益剩余 120 天`(到期 2026-08-25,因 max 期间顺延)
- 单时长(只有 pro 或只有 max)时只展示一行
- 都过期或都为 null 时显示 `当前为免费档`

**当前代码**:
```tsx
{quotaInfo?.subscriptionExpiresAt && (
  <div className="time-text">
    有效时间:{new Date(quotaInfo.subscriptionExpiresAt).toLocaleDateString(...)}
  </div>
)}
```

**改造为**:
```tsx
{(quotaInfo?.proExpiresAt || quotaInfo?.maxExpiresAt) ? (
  <>
    {quotaInfo.maxExpiresAt && new Date(quotaInfo.maxExpiresAt) > new Date() && (
      <div className="time-text max-bucket">
        Max 权益:{formatRemaining(quotaInfo.maxExpiresAt)}
      </div>
    )}
    {quotaInfo.proExpiresAt && new Date(quotaInfo.proExpiresAt) > new Date() && (
      <div className="time-text pro-bucket">
        Pro 权益:{formatRemaining(quotaInfo.proExpiresAt)}
      </div>
    )}
  </>
) : (
  <div className="time-text free">当前为免费档</div>
)}
```

`formatRemaining(iso)` 工具函数:`剩 N 天(到期 YYYY-MM-DD)`。

**视觉提示**(可选):
- Max 用更尊贵的视觉(深色 + 金边)
- Pro 用次级视觉
- 如果两个时长**都激活**,优先把 max 显示在上方(因为正在被消费)

**验收**:
- [ ] 同时有 pro + max 的用户(staging 可造一个),两条时长都显示
- [ ] 只有 max 的用户(如 6 个测试账号),只显示 max 一行
- [ ] 时长全部过期的用户显示`当前为免费档`
- [ ] 文案对到期日精确到日期,对剩余天数取整

**依赖**:任务 0(QuotaInfo 接口扩充 `proExpiresAt` / `maxExpiresAt`)

---

### 任务 4 — `monthlyCredits` 字段改名 `creditsPerMonth`(后端已就绪,前端跟进)

**优先级**:低(纯命名清晰化,语义已变)

**背景**:后端 `tier_config.monthly_credits` 字段语义已从"按月发放的积分"变成"按购买月数发放的积分单价"(买 N 个月 pro 一次性发 N × 500),后端**已 rename 内部字段为 `credits_per_month`**,API 双写过渡。

**当前后端 quota response 形态**:
```json
{
  ...
  "credits_per_month": 500,    // ★ 新字段(权威)
  "monthly_credits": 500,      // DEPRECATED 别名,与 credits_per_month 同值
  ...
}
```

**前端工作**:
1. `src/api/tenant.ts` `QuotaInfo` 加新字段 `creditsPerMonth: number`,旧字段 `monthlyCredits` 加 `@deprecated` JSDoc:
   ```typescript
   export interface QuotaInfo {
     ...
     creditsPerMonth: number;
     /** @deprecated 后端将在前端迁移完成后移除,使用 creditsPerMonth */
     monthlyCredits: number;
     ...
   }
   ```
2. 全仓库引用 `monthlyCredits` 改为 `creditsPerMonth`
3. 完成后通知后端 → 后端单独发 PR 移除 `monthly_credits` 字段(API breaking change,但仅在前端确认 100% 不再用旧字段后)

**当前用法 grep**(目前只 1 处):
```bash
cd frontend && grep -rn "monthlyCredits" src/
# src/api/tenant.ts:34:  monthlyCredits: number;
```

UI 上没有展示 `monthlyCredits` 的视图,只有 TS interface 声明。改动范围极小。

**验收**:
- [x] 后端 quota response 同时返回 `credits_per_month` + `monthly_credits`(已部署)
- [ ] 前端 TS interface 加 `creditsPerMonth` 字段
- [ ] 旧字段 `monthlyCredits` 标 `@deprecated`
- [ ] UI 文案如新增"每月赠送 X 积分",措辞改为"按订阅月数赠送 X 积分/月"或类似准确表达(避免误导用户以为是定时发放)
- [ ] 通知后端可删 `monthly_credits` 旧字段(任选时机)

---

### 任务 5 — 过期通知机制(后端为主,前端配合)

**优先级**:低(目前后端 `check_subscription_expiry` task 是 noop,只 log 不通知)

**背景**:用户的 pro / max 时长到期后,后端 `effective_tier` 自动派生为 `free`,但用户没有任何前端提示("我突然不能用 pro 功能了"会困惑)。

**完整方案**(需要后端 + 前端协作):

#### 后端工作(主导)
- `tenants/tasks.py:check_subscription_expiry` 从 noop 转为发送通知
- 新增通知 model(如 `SubscriptionExpiryNotice`)或复用既有 `Notification` model
- 通知触发场景:
  - 到期前 3 天(`send_expiry_reminders` 已扫描出来,只是没通知)
  - 到期当天
- 选定通知渠道:站内信 / 邮件 / SMS(任选一二)

#### 前端工作(配合)
- 如果选站内信:`src/api/notifications.ts` 已有(看 `useNotifications.ts` hook)
  - 新通知类型 `subscription_expiry_warning` / `subscription_expired`
  - Header notification icon 弹出红点 + 点击展示 toast 或站内消息
- 如果选 banner:Overview 页 / 主操作页加横幅"你的 Pro 权益将在 X 天后到期,续费"
- 关联 Pricing 页:点击通知/banner 跳到 Pricing 页且高亮当前正在到期的档位

**验收**:
- [ ] 后端 task 触发通知,通知 record 在 DB 中
- [ ] 前端能拉到通知并展示
- [ ] 点击通知能跳转到续费入口
- [ ] 通知去重:同一档位同一周期不重复发送

**依赖**:本任务跨后端 + 前端,建议**单独立项**。前端先实现"展示通知 + 跳转"基础设施,后端推 notification 后即可联动。

---

## 4. 联调注意事项

### API 兼容性
- 后端 quota API **保持向后兼容**:旧字段 `tier` / `subscription_expires_at` / `supporter_number` 都还在,新字段 `is_supporter` / `pro_expires_at` / `max_expires_at` 是**新增**而非替换
- 前端**理论上零改动可上线**,本文档的任务都是体验优化

### Tier 取值变化
- `tier` 不再返回 `'supporter'`(后端 enum 已删)
- 仍可能是 `'free'` / `'pro'` / `'max'`
- 现有 `OverviewHistory.tsx:524-533` 中对 `quotaInfo.tier === "supporter"` 的判断**仍然安全**(永远 false),但建议清理掉死代码

### 测试账号
后端有 6 个内部测试账号永久 max(`max_expires_at = 9999-12-31`):
- `15312909181`(e2e 测试账号)
- `13390592386`、`18721750957`、`18893215779`、`13966037203`、`15715791177`

前端测试时**用上述任意账号登录**即可看到 `effective_tier='max'` + `subscriptionExpiresAt='9999-12-31...'` 的状态(这是预期,UI 应优雅处理这种"远期"日期,例如不显示"剩 X 天"而显示"永久"或不显示倒计时)。

### 边界 case
- 用户买 pro 3 月时,后端发 1500 credits 一次性入账 — 前端 `creditsBalance` 立即变化,需要在支付成功后刷新 quota
- 买 supporter 时,会同时:`+1680 credits` + `max_expires_at += 30d` + 分配 `supporter_number` — 前端在支付成功页**全部展示**这三项福利
- 已是 supporter 用户重购被后端 400 拦截,错误信息为 `You're already a supporter (#042). This tier cannot be repurchased.` — 前端展示给用户即可(本不应触发,但兜底)

---

## 5. 工作量估计

| 任务 | 估计工时 | 依赖 | 后端就绪 |
|---|---|---|---|
| 0(QuotaInfo TS 扩充) | 30 min | 无(立刻可做) | ✅ |
| 1(supporter 禁用) | 1-2 h | 任务 0 | ✅ |
| 2(剩余份数) | 2-3 h(含联调) | 任务 0 | ✅ `/tenant/supporter-stats/` 已上线 |
| 3(双时长展示) | 2-3 h | 任务 0 | ✅ |
| 4(monthlyCredits 改名) | 30 min(纯 rename) | 无 | ✅ API 双写过渡已就绪 |
| 5(过期通知) | 4-8 h(取决于是否新建通知组件) | 后端通知机制 | ⏳ 后端待 brainstorm 通道(站内信/邮件/SMS) |

**建议优先级**:
1. 先做任务 0(扩 TS interface)+ 任务 1(supporter 禁用),~ 半天
2. 再做任务 2(剩余份数)+ 任务 3(双时长展示),~ 半天到 1 天
3. 任务 4 顺手做(rename,不到 1 小时)
4. 任务 5 等后端通知机制 brainstorm 完毕

**任务 1-4 全部可立即开工**,后端依赖已全部就绪并部署到生产 + 测试环境。
