# Web 前端

Web 客户端位于 `src/`，使用 Vue 3、Vue Router、Vite 和 Sass。入口 `src/main.ts` 挂载根组件并注册路由。

## 页面路由

| 路径 | 页面 | 功能 |
| --- | --- | --- |
| `/` | `HomeView` | 展示通联记录，生成和复制中英文通联文本 |
| `/callsign-search` | `CallsignSearch` | 按呼号片段实时搜索 |
| `/callsign/:callsign` | `CallsignDetail` | 展示呼号详情、通联、地址、QSL 和邮箱 |
| `/new-log` | `NewLog` | 填写并提交新通联记录 |
| `/address-list` | `AddressList` | 浏览全部地址 |
| `/new-address?callsign={callsign}` | `NewAddress` | 填写并提交 QSL 邮寄地址，支持预填呼号 |
| `/edit-address?callsign={callsign}` | `EditAddress` | 按呼号载入已有地址编辑，无记录时转为新建 |
| `/address-print?callsigns={callsigns}` | `AddressPrint` | 按 URL 中的呼号列表批量读取地址并打印 |
| `/new-qsl-send` | `NewQSLSend` | 填写并提交 QSL 发件记录 |
| `/new-qsl-receive` | `NewQSLReceive` | 填写并提交 QSL 收件记录 |
| `/confirm-qsl-send?id={id}` | `ConfirmQSLSend` | 按 ID 确认 QSL 发件并更新状态 |
| `/qsl-manager` | `QslManager` | 查看全部 QSL 收发记录并快速确认发件 |
| `/manual-email?callsign={callsign}` 或 `?email={email}` | `ManualEmail` | 手动修正呼号邮箱缓存 |
| `/email-prepare` | `EmailPrepare` | 按 QSL 发件 / QSL 收件 / 通联 ID 之一生成邮件稿 |
| `/send-email` | `SendEmail` | 解析收件人、预览并发送邮件 |
| `/:pathMatch(.*)*` | `PageNotFoundView` | 404 页面 |

页面标题由全局路由守卫设置为“页面名 - Ham Log Manager”。

## 页面行为

Query 字段、公共 URL 服务、页面 query key、hash 锚点与其生命周期由 `src/scripts/url/` 统一管理；完整解析规则和页面锚点表见 [URL 状态与导航](url.md)。表单/筛选的 URL 值通过同一 Router 服务同步；hash focus 与 active 行为可直接书签或从列表操作链接定位。

### 首页

首页读取第一页通联记录。界面可切换呼号显示；呼号显隐状态保存在 URL 中。开启“隐藏U段”后，隐藏频率为 300 MHz（含）至 3000 MHz（不含）的记录及 ID 列，并在当前显示的记录中重新编排展示序号，不修改原始记录。

### 呼号搜索

搜索词保存在 URL 中；输入变化时调用模糊搜索接口。新请求发出前会用 `AbortController` 取消上一请求，避免较旧响应覆盖最新输入；支持浏览器 CSS Highlights 时会高亮匹配文本。

### 呼号详情

详情页并行使用呼号详情和邮箱查询能力。用户可触发邮箱刷新；常规查询优先缓存，刷新流程会要求实时查询并在失败时回退缓存。当实时查询返回 `loginExpired`（QRZ.com 登录失效）时，邮箱区额外显示“登录失效”标签，提示更新 `qrzCookie`。常规加载走 `cache` 模式（不联网、不判定登录失效），刷新走 `fallback` 模式：刷新时若实时判定登录失效，即使回退命中缓存、展示了旧邮箱，也会同时显示“登录失效”标签。

### 新通联

表单默认使用当前 UTC 时间标签。呼号、UTC 时间、输入时区偏移、频率、信号报告、模式和摘要均保存在 URL 中。日期时间输入框按所选时区偏移显示；更改偏移时会换算 UTC 时间标签，可能跨日。当前 UI 只提供 `FM`、`AM`、`CW`，服务端共享 Schema 接受任意非空模式字符串。

### 新增 QSL 收发记录

`NewQSLSend` 和 `NewQSLReceive` 分别提交 QSL 发件与收件记录，日期默认使用当前 UTC 日期。呼号、日期及发件快递单号均保存在 URL 中；发件快递单号可选，空白值不会提交。两种表单在提交前使用共享 Schema 进行浏览器端校验。

`ConfirmQSLSend` 通过 `?id={id}` 加载唯一一条 QSL 发件记录，可将状态设为“已收到”“已退回”或“未收到”。状态与确认日期保存在 URL 中；没有 URL 值时，状态优先采用记录现有状态，否则默认为“已收到”；确认日期优先采用记录现有日期，否则默认为当前 UTC 日期。

`QslManager` 加载全部 QSL 发件与收件记录并显示公开 ID，每条发件记录提供按 ID 确认或更新的快捷链接。“未发送 QSL”列表包括有地址且尚未关联发件记录的最新通联（每个呼号一条），并补入最新发件状态为“已退回”或“未收到”的呼号通联。该页通过呼号列表链接打开 `AddressPrint`。

### 地址打印

`AddressPrint` 不自行筛选通联或 QSL 状态，只读取 `?callsigns=呼号1,呼号2` 并按列表批量查询地址。呼号列表可由 `AddressList` 的勾选项或 `QslManager` 的待寄列表提供；没有呼号时显示暂无地址。打印内容包含收件地址和配置中的本人寄件信息。

### 地址管理

`AddressList` 分页聚合加载全部地址并按表格展示，待打印呼号勾选保存在 URL 中。`NewAddress` 将呼号、邮编、地址和收件人信息保存在 URL 中，提交前使用共享 Schema 做浏览器端校验。`EditAddress` 按呼号载入现有地址回填表单，编辑字段保存在 URL 中；该呼号无地址记录时自动切换为新建模式。两者提交均走地址 upsert 接口。

### 手动更新邮箱

`ManualEmail` 的呼号和邮箱字段保存在 URL 中，提交后调用手动更新接口写入邮箱缓存（来源固定为 `manual`）。呼号详情页和收件人列表的“手动更新”链接均指向此页。

### 准备邮件

`EmailPrepare` 按且仅按一个有效查询参数生成邮件稿，参数缺失、多于一个或对应记录不存在时报错：

- `?qslSendId={id}`：QSL 寄出邮件，标题“您的QSL卡片已寄出”，正文含寄出日期和可选快递单号；
- `?qslReceiveId={id}`：QSL 收妥邮件，标题“您的QSL卡片已收妥”，正文含收妥日期和最近一次寄出日期；
- `?communicationLogId={id}`：QSO 确认邮件，按通联 ID 读取记录，标题“来自{本人呼号}的QSO确认”，正文含时间、频率、模式和信号报告，并按该呼号最新 QSL 收发状态生成收发段落：
  - 发件段落：有最新发件时，已退回或未收到则询问收件信息是否有误及是否重新寄送，待确认则询问是否收到，已收到则注明确认签收日期；无发件记录时改为展示拟寄送地址，或请对方在回信中提供地址；
  - 收件段落：有最新收件时以“您的QSL卡片已于某日收妥”替代本人 QSL 收件地址。

页面同时展示原始数据表、收件人、标题和只读正文，并提供携带草稿 ID 的发送页链接。打开链接时，来源页面通过同源标签页消息交接邮件稿，因此来源页面须保持打开直到发送页加载完成。

### 发送邮件

`EmailPrepare` 生成的发送链接只包含 `email-content-id`，草稿经同源 `BroadcastChannel` 从来源标签交接到发送标签；发送页加载后在该标签自己的 `sessionStorage` 保存草稿。来源页需要保持打开，直到发送页完成加载；已加载的发送页可在同一标签刷新恢复草稿，但关闭该标签后草稿不持久保存。旧格式 URL 可导入，并在加载时移除邮件参数。每次载入草稿时，抄送会合并 `<CC_SELF>`、配置的默认抄送和草稿抄送并去重；用户移除默认项仅对当前草稿有效，重新载入时会再次加入。

收件人、抄送、密送均使用 `InputEmailList`：含 `@` 的值按邮箱处理并反查呼号，其余值按呼号使用缓存邮箱（“刷新”触发 `fallback` 查询，即实时查询失败时回退缓存）。未解析的呼号会红色加粗并阻止发送；语法为邮箱的地址即使邮箱反查不到呼号，仍作为可发送地址。各列表按解析出的邮箱去重。发送前检查标题、正文非空，呼号查询不在进行中，且 To 至少有一个解析邮箱。预览调用邮件预览接口并在 iframe 中渲染 HTML。

## 前端 API 层

| 模块 | 职责 |
| --- | --- |
| `src/api/util.ts` | 解析统一响应、处理 HTTP 和业务错误、发送 JSON |
| `src/api/select.ts` | 通联列表、搜索、详情、地址、QSL 和邮箱反查等读取接口 |
| `src/api/update.ts` | 新增通联、地址、QSL 收发记录及手动邮箱更新，并在发送前执行客户端校验 |
| `src/api/auto.ts` | 呼号邮箱查询 |
| `src/api/email.ts` | 邮件预览与发送请求 |
| `src/api/schema/` | 浏览器侧 Ajv 校验器 |

`getData()` 会先检查 HTTP `response.ok`，再检查 JSON 响应体的 `ok`。`sendData()` 使用 POST、`Content-Type: application/json` 和 JSON 字符串请求体。

接口路径使用同源相对 URL。开发时 Vite 把 `/api` 代理到 `http://localhost:3000`；生产部署需要由同源服务或反向代理提供该路径。

## 组件

`src/components/input/` 包含业务输入组件：

- `KInputFreq`：频率输入；
- `KInputList`：通用字符串列表输入（Enter 添加、Backspace 回删）；
- `KInputMode`：模式选择；
- `KInputRs`：信号报告输入；
- `KInputTime`：日期时间输入；
- `KInputTimezone`：时区输入；
- `InputEmailList`：邮件收件人列表输入，自动按邮箱/呼号解析并展示缓存来源与状态。

`src/components/dataDisplay/` 包含数据展示组件：`AddressTable`、`CallsignBasicTable`、`CommunicationLogTable`、`CommunicationLogBasicTable`、`QslSendTable`、`QslReceiveTable` 表格，以及 `QslActionBar`（按呼号新增 QSL 收发的快捷链接）和 `DataActionBar`（通用操作链接条）。

`EmailLink` 封装指向准备邮件或发送邮件页的链接（由 `src/scripts/sendEmail.ts` 构建 URL）；`KIcon` 封装项目图标。Fontello 资源和生成配置位于 `src/assets/fontello/`。

## 样式和构建

全局样式入口为 `src/styles/main.scss`，主题变量在 `src/styles/theme.scss`。Vite 会向每个 Sass 文件注入主题、动效以及 Sass 数学和颜色模块。

Vite 插件还包括：

- Vue SFC 支持；
- Vue DevTools；
- 自动导入 Vue/Vue Router API，并生成类型声明；
- Vite Inspect；
- 构建体积可视化；
- 项目自定义构建信息插件。

本人信息经 `src/config/index.ts` 从统一配置 `config/index.ts` 转发（仅 `selfInfo` 字段），替代了旧的 `visual:selfInfo` 虚拟模块插件；SMTP 密码与 QRZ Cookie 不进入前端生产构建产物。

## 开发注意事项

- 前端和服务端共享类型，但浏览器不能替代服务端校验。
- `server-dist/` 不是 Web 静态资源目录；Web 与服务端目前是两套独立构建。
- 当前代码未读取前端环境变量，API 基础路径固定为同源 `/api`。
- 前端允许的模式集合比服务端 Schema 更窄，修改业务模式时应同步检查 UI 类型、输入组件和服务端规则。
- 日期时间字符串不携带时区；页面当前时间工具按 UTC 生成，应在产品需求改变时统一调整前后端说明和转换逻辑。
