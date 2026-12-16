# 共享数据模型与校验

共享模型位于 `schema/`，供 Web 与服务端共同使用；通信日志模型位于 `schema/communicationLog.ts`，QSL 类型、日期校验和输入 Schema 位于 `schema/qsl.ts`。服务端在 `server/schema/index.ts` 中使用 Ajv 编译并执行校验。数据库列采用 snake_case，API 和 TypeScript 类型采用 camelCase。

## 核心读取模型

### `CommunicationLog`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `number` | 数据库稳定标识 |
| `sequenceNumber` | `number` | 按 `time ASC, id ASC` 维护的全局展示序号 |
| `time` | `string` | 通联时间 |
| `callsign` | `string` | 对方呼号 |
| `frequency` | `number` | 通联频率 |
| `mode` | `string` | 通联模式 |
| `rxReport` | `number` | 接收信号报告 |
| `txReport` | `number` | 发送信号报告 |
| `summary` | `string?` | 可选摘要 |
| `hasAddress` | `boolean` | 是否关联地址记录 |
| `qslReceived` | `boolean` | 是否关联 QSL 收件记录 |
| `qslSent` | `boolean` | 是否关联 QSL 发件记录 |

`hasAddress` 由公共库中是否存在同呼号地址计算；`qslReceived` 与 `qslSent` 由个人库中对应外键是否为 `NULL` 计算，不代表返回关联记录详情。

呼号模糊搜索使用 `CommunicationLogSearchBasic` 摘要模型，包含 `id`、`callsign`、`time` 和 `frequency`；其中 `id` 用于生成详情页 `#log-id-{id}` 锚点。

### `Address`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `callsign` | `string` | 呼号 |
| `postalCode` | `string` | 邮政编码 |
| `address` | `string` | 邮寄地址 |
| `recipientName` | `string?` | 可选收件人 |
| `updatedAt` | `string` | 更新日期 |
| `updatedBy` | `string` | 提供者呼号；界面将当前客户端自己的呼号显示为 `<YOU>` |

### QSL 模型

`QSLSend` 包含 `id: number`、`callsign: string`、`sentAt: string`、`confirmedAt: string | null`、`status: 'received' | 'returned' | 'not_received' | null` 和 `trackingNumber: string | null`。`status` 为 `received` 时表示邮件已收到，为 `returned` 时表示邮件被退回，为 `not_received` 时表示经确认对方未收到但未收到退回的卡；`null` 表示状态尚未确认。

`QSLReceive` 包含 `id: number`、`callsign: string`、`receivedAt: string`。

QSL `id` 是数据库自增主键，并向 API 读取模型公开，用于无歧义地读取和更新单条记录。数据库中的 `note` 当前不向 API 读取模型暴露。

### `CallsignDetail`

详情模型包含：

- `basic.callsign`
- `basic.communicationCount`
- `basic.firstCommunicationAt: string | null`
- `basic.lastCommunicationAt: string | null`
- `communicationLogs: CommunicationLog[]`
- `addresses: Address[]`
- `qslSends: QSLSend[]`
- `qslReceives: QSLReceive[]`

### 通用包装

分页读取使用 `PaginatedResult<T>`：`items`、`page`、`pageSize`、`total`。

HTTP 响应使用 `ServerResponse<T>`：

```json
{
  "ok": true,
  "code": 200,
  "msg": "Done",
  "data": null
}
```

`msg` 和 `data` 可选，`data` 的具体类型由接口决定。读取接口返回查询结果；写入接口成功后返回写入或更新后的完整记录（含数据库分配的 `id`，地址记录除外——地址以呼号加所有者标识，无数字 `id`）。

## 写入模型与约束

所有写入对象都禁止额外字段。服务端在路由层校验一次，数据库写入层还会再次校验。

### `CreateCommunicationLogInput`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `time` | string | 是 | 有效的 `YYYY-MM-DD HH:mm` |
| `callsign` | string | 是 | 长度至少 1 |
| `frequency` | number | 是 | 有限数值由 JSON/Ajv 处理，未设业务范围 |
| `mode` | string | 是 | 长度至少 1 |
| `rxReport` | integer | 是 | `11` 到 `99` |
| `txReport` | integer | 是 | `11` 到 `99` |
| `summary` | string | 否 | 可为空字符串 |

> 当前信号报告约束是正整数 `11..99`。它与部分旧示例中的 FT8 负数报告不兼容；本文记录现有实现，不推断其业务意图。

### 手动邮箱输入

`ManualEmailInput` 为：

- `callsign: string`，非空
- `email: string`，非空

此输入没有 `provider` 字段，且服务端强制将 `callsign_email_cache.provider` 写为 `manual`。通过该接口写入的记录视为人工修正来源，不能在请求中指定其他来源值。

### 邮件发送输入

`SendEmailInput` 为：

- `to: string[]`，必填，至少包含 1 个非空字符串
- `cc: string[]`，可选；缺省时服务端按空数组处理
- `bcc: string[]`，可选；缺省时服务端按空数组处理
- `subject: string`，必填，非空
- `body: string`，必填，非空
- `contentType: 'text' | 'html'`，可选，默认 `text`

该对象禁止额外字段。服务端会对每个收件地址执行 `trim()`；若出现空字符串地址则请求失败。

### 地址输入

`CreateAddressRequest` 要求 `callsign`、`postalCode`、`address` 为非空字符串；`recipientName` 若存在也必须非空。`updatedAt` 可选，若缺省，路由会填入当前 UTC 日期。

数据库层使用的 `CreateAddressInput` 还要求 `updatedAt` 存在。当前地址 Schema 只要求该字段非空，并未应用严格日期格式校验。

### QSL 输入

| 模型 | 字段 | 日期字段 |
| --- | --- | --- |
| `CreateQSLSendInput` | `callsign`, `sentAt`, 可选 `trackingNumber` | `sentAt` |
| `CreateQSLReceiveInput` | `callsign`, `receivedAt` | `receivedAt` |
| `ConfirmQSLSendInput` | `id`, `confirmedAt`, `status` | `confirmedAt` |

呼号必须为非空字符串，日期字段必须是有效的 `YYYY-MM-DD`。`CreateQSLSendInput.trackingNumber` 为可选字符串；服务端去除首尾空白后写入，缺省或空白值保存为 `null`。
确认发件时，`id` 必须是正整数，`status` 必须为 `received`、`returned` 或 `not_received`。

## 日期校验

项目定义两种 Ajv 自定义格式：

- `hamlog-date`：严格匹配 `YYYY-MM-DD`。
- `hamlog-date-time`：严格匹配 `YYYY-MM-DD HH:mm`，使用 24 小时制。

校验不仅检查正则形式，还检查月份天数和闰年，因此 `2025-02-29` 会失败。时间均为无时区文本；由应用生成的“当前时间”采用 UTC，但用户提交值本身不携带时区。

## 呼号规范化

数据库读写层通过 `toUpperCase()` 将呼号转为大写。批量查询还会去除空项并去重。该规范化不执行 `trim()`；调用方应避免提交带首尾空白的呼号。

## 邮箱查询模型

`Callsign2EmailMode` 可取：`auto`、`cache`、`fallback`、`realtime`。

缓存命中响应包含 `updatedBy`，表示缓存记录提供者；界面将当前客户端自己的呼号显示为 `<YOU>`。

`Callsign2EmailResponse` 包含 `callsign`、`email`、`realtime`、`mode`，并可能包含 `comeFrom`、`lastUpdate` 和 `loginExpired`。`loginExpired?: boolean` 仅在实时抓取判定 QRZ.com 登录会话失效时为 `true`，其余情况省略或为 `false`；`realtime`/`auto` 模式下此时 `email` 为 `null`、`realtime` 为 `true`，而 `fallback` 模式即使退回缓存命中（`email` 为缓存值、`realtime` 为 `false`）也会携带该标记。当前实时抓取写入的来源为 `select:qrz.com`；类型本身允许数据库中存在其他来源字符串。

`Email2CallsignResponse` 包含 `email`、`callsign`，缓存命中时还包含 `updatedBy`，并可能包含 `comeFrom`、`realtime` 和 `lastUpdate`。界面将当前客户端自己的呼号显示为 `<YOU>`。

`<>` 包裹的呼号（如 `<SELF>`）命中 `config/values.ts` 中 `selfInfo.emailAddresses` 配置时，两个方向的响应 `comeFrom` 均为 `config`、`realtime` 均为 `true`，且不含 `lastUpdate`；该配置来源不写入 `callsign_email_cache`。
