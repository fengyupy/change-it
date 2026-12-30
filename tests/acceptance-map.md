# 单元测试验收映射与 dry-run 留痕

## 范围与判定

- 规范来源：技术设计修订 `TD-WEB-GAME-LOGIN-SCOPE-001`、`acceptance-gates.md`、`qa-synchronization.md`。
- 生产实现基线：`34e071e5d80f46928ed16d9ed9711bb5cc830130`。
- 当前节点只新增测试、测试说明和运行配置，不修改 `index.html`、`styles.css`、`app.js` 或 SVG。
- NFR 调度：当前显式范围仅激活 `nfr-unit-test`；采用 `T2` 核心路径范围，因为规范没有声明单元测试档位，仓库也没有组织 `tiers.yaml`。不声称满足 T0/T1 的覆盖率阈值或变异测试要求。
- 真实登录/找回 API、数据库、真实鉴权、真实会话、邮件/短信和服务端逻辑均为 `OUT_OF_SCOPE`。没有为单元测试创建任何后端环境。
- dry-run 结论：所有 FE 验收条目均可形成可执行断言；其中浏览器视觉、原生键盘和跨浏览器条目由 QA 环境执行，不属于本单元测试节点的可完成范围，不因此判为规格 blocker。

## AC ↔ 用例映射

| 验收 ID | dry-run 可执行性 | 自动化用例 / 证据 | 本节点覆盖边界 |
| --- | --- | --- | --- |
| FE-BASE-01 | 部分：静态可自动执行，SHA 需 Git 核对 | `FE-BASE-01 / FE-UI-01 static entry contract`；Git 分支与远端 SHA 复核 | 不启动应用后端；静态 HTTP 足以由 QA 复验 |
| FE-UI-01 | 部分：结构和资源可自动执行，视觉需浏览器 | `required controls have unique IDs and all local resources exist` | 不声称截图、控制台和完整资源验收已完成 |
| FE-UI-02 | 是，但需真实浏览器布局环境 | QA 执行 320/390/860/861/1440 视口检查 | 本节点不伪造布局结果 |
| FE-VAL-01 | 是 | `FE-VAL-01 / FE-VAL-02` 下空值、合法/非法账号、5/6/20/21 位密码、焦点及 blur 用例 | 覆盖接受与拒绝分支 |
| FE-VAL-02 | 是 | `corrected input clears...`、`password visibility toggles...` | 覆盖错误清除、ARIA 和显隐保值 |
| FE-LOGIN-01 | 是 | `valid submit locks controls, ignores duplicates and finishes at 900ms` | 899/900ms 边界、重复提交和演示结果 |
| FE-LOGIN-02 | 是 | 同上及 `editing an input clears a previous form result` | 覆盖 `disabled`、`readonly`、`aria-busy` 与恢复 |
| FE-SERVER-01 | 部分：选择逻辑可自动执行，Escape 需浏览器 | `FE-SERVER-01 server selection dialog` 4 条用例 | 覆盖选择、维护禁用、焦点还回、fallback 和背景关闭 |
| FE-RESET-01 | 是 | `FE-RESET-01 password recovery demo` 2 条用例 | 覆盖预填、校验、取消、未发送反馈 |
| FE-GUEST-01 | 是 | `guest mode only shows a local informational result` | 覆盖无存储、Cookie、网络或会话副作用 |
| FE-STORE-01 | 是 | `FE-STORE-01 / FE-SEC-01 local storage and privacy` 6 条用例 | 覆盖保存/恢复/删除及 get/set/remove 异常 |
| FE-SEC-01 | 部分：静态与运行时探针可自动执行，真实浏览器证据需 QA | 存储、游客、注入样例测试；`FE-SEC-01 / SCOPE frontend-only boundary` | 不冒充完整浏览器网络/控制台审计 |
| FE-A11Y-01 | 部分：语义和焦点逻辑可自动执行，视觉/媒体需浏览器 | `FE-A11Y-01 static accessibility semantics` 及焦点、ARIA 相关逻辑用例 | 可见焦点、模态焦点约束、Escape 和 reduced-motion 留给 QA |
| SCOPE-API-LOGIN | 是：验证不调用而非要求存在 | 网络探针及 `production script contains no business network...` | 缺少真实 API 不是失败 |
| SCOPE-API-RESET | 是：验证未发送反馈及无请求 | 找回密码测试及静态边界测试 | 未发送邮件/短信是预期 |
| SCOPE-DB | 是：验证无数据库依赖 | 静态入口、存储键及纯前端边界测试 | 不设计数据库门禁 |
| SCOPE-AUTH | 是：验证不创建会话或 Cookie | 登录/游客测试的存储、Cookie、网络断言 | 不创建真实登录态是预期 |
| SCOPE-SERVER | 是：验证静态实现无服务端依赖 | 静态入口契约及无业务网络测试 | 不需要应用服务器 |
| SCOPE-OAUTH | 是：验证无第三方路径 | 本地资源与无业务网络/第三方请求测试 | 不作为补充门槛 |
| SCOPE-LIVE-DATA | 是：验证区服只更新演示文案 | 区服选择与 Toast 用例 | 延迟与状态不解释为真实数据 |
| SCOPE-SERVER-NFR | 不适用；前端反向边界可执行 | 无业务网络、存储与日志探针 | 不执行服务端性能/可靠性门禁 |

## 反例、边界与断言质量

- 拒绝测试：空账号、纯空格、非法邮箱、非法字符、过短/过长 ID、注入样例、空密码、5 位和 21 位密码。
- 接受边界：邮箱、手机号、玩家 ID、两侧空白裁剪、3 位 ID、6 位和 20 位密码。
- 异常测试：`localStorage.getItem/setItem/removeItem` 分别注入失败，主流程不得崩溃。
- 状态反例：899ms 不得提前结束，重复提交不得新增计时任务，维护区服不得改变选择。
- 所有用例断言具体错误文案、状态值、存储内容、计时任务数或焦点元素；没有“只断言不抛错”的通过用例。
- 每个用例创建独立 harness，使用确定性的内存存储和假计时器；不访问真实网络，不依赖执行顺序。

## 覆盖率与未达成项

`npm run test:coverage` 的本轮结果：40 条通过、0 失败、0 跳过；`app.js` 行覆盖率 100%，分支覆盖率 93.98%，函数覆盖率 97.37%。T2 不声明变异测试分数或全量 QA 覆盖率。

以下项目**未由本节点达成**，必须继续由 QA 按最新用例设计执行，不得被上述单元测试 PASS 替代：

1. 各规定视口的截图、视觉布局、短视口和完整内容可达性。
2. Chromium、Firefox、WebKit/Safari 的完整 P0/P1 与兼容回归。
3. 原生 `<dialog>` 的 Escape、焦点陷阱、可见焦点和 `prefers-reduced-motion` 媒体仿真。
4. 真实浏览器中的完整网络、控制台、存储与 Cookie 证据链。
5. P2 风险接受及最终产品验收结论。
