# URL 状态与导航

Web 的 URL 状态实现位于 `src/scripts/url/`，统一管理 query、路由导航和 hash 锚点。页面与组件从 `@/scripts/url` 导入公开 API；旧 query 模块已并入该模块。

## URL 服务

每个 Vue Router 实例共享一个 `URLService`。路由初始化时由 `src/router/index.ts` 安装，应用卸载时释放。组件 setup 中可调用 `useURLService()`；持有 Router 实例的代码可调用 `getURLService(router)`。

| 成员 | 行为 |
| --- | --- |
| `url` | 当前预期的完整 URL；写入后消费者立即读到新值 |
| `confirmedURL` | Router 已确认的 URL，只读；hash 指令按此状态同步 |
| `error` | 最近一次 URL 导航/同步错误，只读 |
| `parts` | 响应式 URL 部件：`protocol`、`host`、`hostname`、`port`、`pathname`、`search`、`hash` |
| `searchValues` | 响应式原始 query 映射，值为 `string[]`，保留重复参数 |
| `navigate(url, mode?)` | 使用 Router 导航；`mode` 为 `push` 或 `replace`，默认 `push` |
| `dispose()` | 移除 Router 钩子并恢复原始 `push` / `replace` 方法 |

对 URL 字段或 query 的本地写入会立即更新预期值，并在微任务中合并同一轮写入，以一次 Router `replace` 同步；因此表单输入不会为每个字符新增浏览器历史记录。页面和消费者仍可立即观察本地值。Router 的外部 `push`、`replace` 或导航守卫发起的导航优先；成功后以 Router 确认的地址重建 URL 状态。导航失败时也回到 Router 当前确认地址，并可通过 `error` 观察同步错误。更新一个 query key 时，其他 query key 与 hash 保留。

应用内页面导航应使用 Vue Router 或 `URLService.navigate()`。直接调用浏览器 `history.pushState()` / `replaceState()` 不会经过 Router 钩子，不能作为应用路由导航接口。

## Query 字段

`getURLArgs(config)` 必须在 Vue 组件的 setup 作用域调用。每个调用者基于共享的原始 query 值，按自己的字段配置解析和序列化；同名 key 的调用者共享 URL 数据，但字段类型、默认值和字段级只读约束彼此独立。

| 类型 | 配置 | 解析和序列化 |
| --- | --- | --- |
| `string` | `default`、`readonly` | 重复参数按顺序解析，最后一个值生效；空字符串可读，写空值时移除该 key |
| `boolean` | `default`、`readonly` | 仅接受精确的 `true` 或 `false`；其他值使用默认值（未配置时为 `false`）；写入时序列化为对应小写字符串 |
| `array` | `default`、`readonly` | 每个重复参数再按逗号拆分；去首尾空白、忽略空项并去重；写回为单个逗号分隔值 |
| `number` | `default`、`integer`、`min`、`max`、`readonly` | 使用 `Number()` 转换，并检查有限值、整数选项和范围；无效值忽略，写入无效数字时移除该 key |
| `choice` | `values`、`default`、`readonly` | 只接受 `values` 中的值；无效项忽略，配置的默认值必须也在 `values` 中 |
| `Field` 实例 | 自定义子类 | 实现 `parse()`、`toURL()`；可复用内置 `DateTagField` 和 `DateTimeTagField` |

默认值用于初始化字段，不会自动写入 URL；标量 query 值解析失败时字段保留默认值。`array` 字段若有 query key，则从 URL 值解析（即使值为空或全无效项也得到空数组），而不是使用默认数组。`array` 支持响应式原地修改（例如 `push()`、`splice()`）；写回时统一去空白并去重。空数组序列化为空 query 值，例如 `?ids=`。设置字段为 `readonly: true` 只限制该字段：TypeScript 类型为只读，运行时写入或修改只读数组会抛出 `TypeError`，不会把整个返回对象变为只读。

`DateTagField` 严格接受有效的 `YYYY-MM-DD`，`DateTimeTagField` 严格接受有效的 `YYYY-MM-DD HH:mm`；格式错误或日历上无效的 URL 值会被忽略，不会作为有效字段值返回。它们只处理无时区文本，不自行做时区转换。

### 页面使用的 Query

| 页面 | Query key | 说明 |
| --- | --- | --- |
| `/` | `showCallsign` | `true` 或 `false`；默认 `true` |
| `/callsign-search` | `query` | 呼号搜索词，初始 URL 值会直接触发搜索 |
| `/address-list` | `callsigns` | 可变数组，地址选择框写入 |
| `/address-print` | `callsigns` | 只读数组，按呼号加载地址 |
| `/new-log` | `callsign`、`time`、`timezone`、`rxReport`、`txReport`、`frequency`、`mode`、`summary` | 新日志表单状态；时间控件按所选 UTC 偏移换算，`time` 是提交的 UTC 时间标签 |
| `/new-address`、`/edit-address` | `callsign`、`postalCode`、`address`、`recipientName` | 地址表单；编辑页缺少字段时从已加载地址回填并更新 URL |
| `/new-qsl-send` | `callsign`、`sentAt`、`trackingNumber` | 发件表单 |
| `/new-qsl-receive` | `callsign`、`receivedAt` | 收件表单 |
| `/confirm-qsl-send` | `id`、`status`、`confirmedAt` | 确认指定发件记录 |
| `/manual-email` | `callsign`、`email` | 手动更新邮箱；也支持只预填其中一项 |
| `/communication-proof` | `ids`、`recipientOrganization`、`recipientName`、`search` | 记录 ID 数组、证明对象、称呼和呼号搜索词 |
| `/email-prepare` | `qslSendId`、`qslReceiveId`、`communicationLogId` | 三者必须且只能有一个有效正整数；这些字段只读 |
| `/send-email` | `email-content-id` | 当前草稿标识；邮件内容不放在 URL 中。旧版邮件 query 会导入草稿并从 URL 移除 |

### 时间字段

新建通联的 `time` 是无时区 UTC 标签，`timezone` 是日期时间输入框使用的整数 UTC 偏移（范围 `-12..14`）。输入框显示所选偏移下的本地时间；修改时间或偏移时，组件换算并更新 UTC `time`，所以跨日变化是正常的。QSL 日期字段使用 `DateTagField`，只按日期保存。

## Hash 锚点

公开指令为 `vUrlHashFocus` 和 `vUrlHashActive`，模板中可用 `v-url-hash-focus="'id'"` 与 `v-url-hash-active="'id'"`。指令值是目标 ID；值变化会重新注册目标，值为空或组件卸载时会清理。

- `vUrlHashFocus` 将 ID 设到指令元素（若元素不可聚焦，则选第一个可聚焦子元素；没有子元素时使用该元素），hash 匹配时在下一轮任务聚焦。匹配时加上 `.url-hash-focus` 和 `.url-hash-keep` 类。
- `vUrlHashActive` 将 ID 设到元素；hash 匹配时加上 `.url-hash-active` 和 `.url-hash-keep`，并平滑滚动到视口中央。点击页面后会清除当前 active 样式。
- ID 匹配同时支持 URL 编码和解码后的片段；无效百分号编码不会导致异常。
- 同一时刻重复注册相同 ID 时，后注册者接管并输出 `console.warn`；旧目标会撤销自己的行为。KeepAlive 组件停用时释放锚点，重新激活时重新注册。

常用锚点包括：

| 页面 | 锚点 |
| --- | --- |
| `/new-log` | `callsign`、`rx-report`、`tx-report`、`time`、`timezone`、`frequency`、`mode`、`summary` |
| `/new-address` | `callsign`、`postalCode`、`address`、`recipientName` |
| `/edit-address` | `postal-code`、`address`、`recipient-name` |
| `/new-qsl-send` | `callsign`、`sent-at`、`tracking-number` |
| `/new-qsl-receive` | `callsign`、`received-at` |
| `/confirm-qsl-send` | `status`、`confirmed-at` |
| `/manual-email` | `callsign`、`email` |
| `/communication-proof` | `recipient-organization`、`recipient-name`、`log-picker`、`callsign-search`、`record-selection-{id}`、`log-picker-selected` |
| `/email-prepare`、`/send-email` | `source-data`、`source-data-address`、`to`、`cc`、`bcc`、`title`、`content-type`、`content`、`preview` |
| `/qsl-manager` | `qsl-send-records`、`qsl-receive-records`、`unsent-qsl-list` |

呼号详情页的标题锚点为 `basic`、`address`、`qsl`、`qsl-send`、`qsl-receive`、`log`；数据行锚点为 `address-id-{encodedUpdatedBy}`、`qsl-send-id-{id}`、`qsl-receive-id-{id}` 和 `log-id-{id}`。呼号搜索结果标题使用 `search-results-{callsign}`；总结果标题为 `search-results`。地址列表复选框使用 `address-select`（首项）或 `address-select-{callsign}-{updatedBy}`。

## 测试

URL 单元测试脚本位于仓库根目录的 `tests/`，不放在功能模块目录中：

```text
pnpm run test:url-core
pnpm run test:url-args
pnpm run test:url-hash
```