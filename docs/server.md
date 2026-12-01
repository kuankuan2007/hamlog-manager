# 服务端

服务端位于 `server/`，使用 TypeScript 和 `@kuankuan/k-server` 提供 HTTP API，使用 `sqlite3` 访问本地 SQLite 数据库。

## 启动与构建

入口是 `server/index.ts`。服务默认监听所有网络接口的 `3000` 端口，可用 `--host` 和 `--port` 覆盖：

```text
pnpm server-start
```

该命令先用 Rolldown 将入口构建为 `server-dist/index.js`，再由 Node.js 启动。仅构建可使用 `pnpm server-build`。

启动时默认先执行一次 WAL 检查点（`PRAGMA wal_checkpoint(TRUNCATE)`），维护动作完成后、监听端口前再执行一次。可选参数：

| 参数 | 作用 |
| --- | --- |
| `--host {地址}` | 指定监听地址（如 `127.0.0.1`）；缺省监听所有网络接口 |
| `--port {端口}` | 指定监听端口，缺省 `3000`；必须是 `0..65535` 的整数，非法值启动失败 |
| `--init` | 全新部署时使用：个人库不存在则在启动前创建版本 7 结构；文件已存在时输出警告并忽略，不会重建 |
| `--migrate-public-data` | 将旧个人库中的地址和邮箱记录复制到公共库，冲突 WARN 并跳过；输出分表迁移计数后退出，旧库数据保留 |
| `--overwrite-public-data` | 仅可与 `--migrate-public-data` 同用；冲突仍输出 WARN，但以旧个人库记录整条覆盖公共库同 owner 记录 |
| `--fix` | 监听端口前修复通联的 QSL 外键，将其指向该呼号最新 QSL 收发记录（不存在时置 `NULL`），并输出修复行数；地址不再使用外键 |
| `--maintain-sequence-numbers` | 监听端口前校验并修复全部通联记录序号 |
| `--no-checkpoint` | 跳过两次 WAL 检查点 |

```text
pnpm server-start -- --host 127.0.0.1 --port 8080
pnpm server-start -- --maintain-sequence-numbers
pnpm server-start -- --init
```

启动错误会写入标准错误，并设置非零退出码。

## 目录与职责

| 目录 | 职责 |
| --- | --- |
| `config/` | 统一本地配置：类型与默认导出装配（`index.ts`）、实际值（`values.ts`，git 忽略）、注释模版（`values.template.ts`） |
| `server/api/` | 路由注册、HTTP 方法检查、请求解析和状态设置 |
| `server/database/` | SQL 查询、事务写入、迁移和维护 |
| `server/auto/` | QRZ.com 外部数据抓取 |
| `server/config/` | 服务端配置转发（`@server/config`）与 `<>` 呼号邮箱映射查询 |
| `server/email/` | SMTP 邮件发送与 EJS 模板渲染 |
| `server/schema/` | 编译共享 Schema 并格式化 Ajv 错误 |
| `schema/` | 前后端共享类型和声明式校验规则 |
| `util/` | 共享时间工具 |

路由按 `/api/select`、`/api/update`、`/api/auto`、`/api/email` 四组挂载。接口明细见 [HTTP API](api.md)。

入口 `server/index.ts` 负责解析启动参数、初始化数据库并监听端口；`server/create.ts` 以模块单例导出 `@kuankuan/k-server` 服务实例（`createServer()`），`server/log.ts` 在导入时注册控制台日志记录器并导出 `createLogger`，二者被入口和各业务模块共享（见下文“日志与错误”）。

## 配置和运行时文件

当前实现没有读取 `.env`、`process.env` 或 `import.meta.env`。以下值是固定约定：

| 项目 | 当前值 |
| --- | --- |
| API 监听 | 默认所有网络接口的 `3000` 端口；可用 `--host` / `--port` 覆盖 |
| 个人数据库 | 相对于进程工作目录的 `data/logbook.db` |
| 公共数据库 | 相对于进程工作目录的 `data/public.db` |
| 统一配置 | `config/`：类型与默认导出装配在 `index.ts`，实际值在 `values.ts`，经 `@config` 别名导入 |
| 邮件头像 | 相对于进程工作目录的 `config/photo.jpg`（JPG，本地文件） |
| 邮件模板 | 相对于进程工作目录的 `server/email/template.ejs` |
| QRZ 页面 | `https://www.qrz.com/db/{callsign}` |

因此服务应从项目根目录启动。配置分为两部分：`config/index.ts` 声明类型并装配默认导出；`config/values.ts` 保存实际值——本人信息（`selfInfo`）、QRZ Cookie（`qrzCookie`）和 SMTP 配置（`email`）：

```ts
interface AppConfig {
  databasePath: string;
  publicDatabasePath: string;
  selfInfo: SelfInfoConfig;
  qrzCookie: string;
  email: SmtpConfig;
}
```

`config/values.ts` 属于本地敏感运行数据，已通过 `.gitignore` 单独排除，不应写入文档、日志或版本控制；带注释的模版 `config/values.template.ts` 纳入版本控制，新环境应复制为 `values.ts` 后填写。服务端通过转发模块 `server/config/index.ts`（`@server/config`）读取全部配置；前端通过 `src/config/index.ts`（`@/config`）只转发 `selfInfo`，SMTP 密码与 QRZ Cookie 不会进入生产构建产物。邮件模板头像 `config/photo.jpg` 也是本地运行文件，不随仓库分发。注意：Vite 开发服务器按源码模块提供文件，开发期间能访问开发服务器的网络同样能获取 `config/values.ts` 全文。

`selfInfo.emailAddresses` 是可选的键到邮箱映射（如 `SELF: '...'`）。`<>` 包裹的呼号（如 `<SELF>`）优先按该映射解析，反向查询命中映射中的邮箱时返回 `<>` 包裹的键名，来源标记为 `config`；没有该字段时退回缓存表。

SMTP 配置必须显式填写 `host` 和 `port` 字段，程序不会自行推断主机名或端口。

邮件预览和发送渲染时会读取 `config/photo.jpg`，并以内嵌 `data:image/jpeg;base64,...` 写入邮件 HTML；若文件缺失或不可读，相关接口会失败。

## 数据库初始化与迁移

数据库模块不再在导入时打开连接。服务端先初始化公共库，再初始化个人库并将公共库附加为 `public` schema，之后执行检查点、维护和监听。公共库保存 `addresses`、`callsign_email_cache`；个人库新建时只包含通联和 QSL 表。旧个人库中的地址和邮箱表保留作迁移源，正常启动不会删除这些旧数据。

1. `PRAGMA foreign_keys = ON`；
2. 开始即时事务并执行可重复迁移；
3. 如有需要，为 `qsl_sends` 增加 `confirmed_at`、`status` 和 `tracking_number`；
4. 如有需要，重建外键仍指向 `qsl_sends_legacy` 的旧 `communication_logs` 表，使 QSL 外键改指 `qsl_sends`；
5. 如有需要，为通联表增加并回填 `sequence_number`；
6. 创建序号唯一索引和时间/ID 索引；
7. 设置个人库 `PRAGMA user_version = 7`；
8. 提交事务；
9. 确保呼号、时间、频率组合索引存在。

迁移只补充个人库当前版本所需结构，不能从空数据库创建所有个人表。全新部署应使用 `--init` 创建个人库，公共库在启动时自动创建。旧个人库数据通过 `--migrate-public-data` 显式复制；默认冲突 WARN 并跳过，搭配 `--overwrite-public-data` 才覆盖。迁移命令执行后退出，执行前检查点两个数据库，不删除旧数据。实际结构见 [数据库](database.md)。

## 读取行为

- 通联列表按 `time DESC, id DESC` 排序并分页。
- 地址筛选通过附加公共库按呼号匹配；QSL 筛选按个人库外键是否存在。
- 呼号去重使用窗口函数，在筛选结果中保留各呼号最新记录。
- 呼号详情并行读取通联、地址、QSL 发件和收件数据。
- 地址批量查询按呼号升序；QSL 记录按对应日期和 `id` 倒序。
- SQL 值均通过参数绑定传入；批量 `IN` 的占位符数量由规范化后的呼号数量生成。

## 写入行为与事务

### 通联记录

写入使用 `BEGIN IMMEDIATE`。服务会：

1. 规范化呼号；
2. 查找该呼号优先地址、QSL 发件和 QSL 收件记录；
3. 按时间确定新记录的 `sequence_number`；
4. 必要时以两阶段偏移方式后移已有序号，避免违反唯一索引；
5. 插入通联及两个可选 QSL 外键；
6. 提交事务。

同一时间的新记录排在已有同时间记录之后。

### 地址

地址按 `(callsign, 当前配置呼号)` 在公共库执行 upsert。查询优先返回本人提供的地址，否则返回最近更新的一条；新增地址不修改个人库通联表。

### QSL 记录

新发件或收件会各自新增历史记录，并关联相同呼号中尚未关联对应 QSL 的通联。新发件的 `status` 和 `confirmed_at` 默认为 `NULL`；可选 `trackingNumber` 会去除首尾空白后保存，缺省或空白值为 `NULL`。确认发件按 ID 精确更新单条记录的确认日期和状态，ID 不存在时返回业务码 `10002`。

## 序号维护

`sequence_number` 是持久化展示序号，事实排序仍是 `time ASC, id ASC`。常规启动不会扫描全表。显式维护时，服务先统计不一致行，再在一个即时事务中使用临时偏移重建序号，避免唯一值交换冲突。

## QRZ.com 邮箱查询

外部查询使用 `config/values.ts` 中的 `qrzCookie` 请求 QRZ 呼号页面并解析邮箱。抓取函数 `server/auto/callsign2email.ts` 的 `callsign2email()` 返回可辨识联合 `Callsign2EmailResult`：成功为 `{ ok: true, email }`，失败为 `{ ok: false, reason }`，`reason` 取 `EmailError` 枚举——`LoginExpired` 表示页面提示需要登录查看邮箱（判定 Cookie 会话失效），`NoEmailFound` 表示页面未给出可解析邮箱或解码出空邮箱。API 层据此提供缓存策略：

- 命中缓存时可不访问外部站点；
- 实时查询成功（`ok: true`）后写入 `callsign_email_cache`；
- 同呼号、同来源的最新邮箱相同时仅刷新时间；
- 实时失败时，`fallback` 模式可退回缓存；
- 实时失败且判定为 `LoginExpired` 时，响应携带 `loginExpired: true` 供前端提示更新 `qrzCookie`：`realtime`/`auto` 模式下 `email` 为 `null`，`fallback` 模式即使退回缓存命中（`email` 为缓存值、`realtime` 为 `false`）也会保留该标记，避免登录失效被旧缓存掩盖；
- `<>` 包裹的呼号永不触发外部查询，按 `config/values.ts` 中 `selfInfo.emailAddresses` 配置或缓存表解析。

登录失效判定依赖 QRZ 页面中“Email … `https://www.qrz.com/login` … required to view”的提示文本（正则匹配，不区分大小写、跨行）。外部站点可用性、登录 Cookie 和页面结构都会影响查询与判定结果；页面改版或返回非登录类错误页时，登录失效可能被误判为普通的“未找到邮箱”。此外抓取未检查 HTTP 状态码，403/429/5xx 等错误页只要不含上述提示文本，也会归类为 `NoEmailFound` 而非错误。

## 日志与错误

服务实例由 `server/create.ts` 以模块单例导出；`server/log.ts` 在导入时向 `server.logApplication` 注册控制台记录器（`ConsoleRecorder`，起始级别 Info）并导出 `createLogger(name)`，`server/index.ts` 与各业务模块统一经此创建命名日志器。当前命名日志器包括启动流程的 `launch`，以及外部查询的 `auto`（其子日志器 `auto/email` 记录 QRZ 邮箱抓取过程）。由于记录器在模块导入时注册，任何引入 `@server/log` 的模块都会触发该副作用；当前单一入口下只注册一次。

需要注意：`auto/email` 的 Debug 日志只记录呼号与抓取阶段，不输出解析到的邮箱地址（避免个人数据进入日志）。QRZ 登录会话失效以 Error 级别记录（`Qrz.com login session expired`），会话失效期间每次实时抓取都会重复记录。

业务输入错误通过统一状态对象返回；未被路由处理的数据库、JSON 解析或外部查询异常由框架错误处理流程接管。调用方不应假设所有失败都使用 HTTP 非 2xx；还必须检查响应体的 `ok`。

数据库相关启动步骤（`--init` 创建、迁移、检查点、维护动作）失败时，服务端在退出前输出 fatal 级错误（含堆栈）和 warn 级提示：若失败原因是数据库文件损坏或表结构不正确，可在备份 `data/logbook.db` 及伴随的 `-wal`/`-shm` 文件后将其删除，再附带 `--init` 重新启动以重建正确的表结构（见 [数据库](database.md) 的“初始化与重建”）。
