# 星签前端单元测试映射

## 输入与 dry-run 判定

测试基线为共享产物 `技术设计/标签小程序前端原型` version 1 中的 `design-notes.md`。
上游未提供正式 Spec 的 §3/§5/§7，因此按“浏览器验收”表顺序赋予 AC-01～AC-10，并补充“页面与交互”P3/P6 与反例 N1。
组织实际 `tiers.yaml` 未提供，本轮不虚称覆盖率阈值或 T0/T1 达标；使用 Node 原生覆盖率报告作为可复核证据。

| 条目 | dry-run 可执行性 | 用例 / 处置 |
| --- | --- | --- |
| AC-01 默认统计、分组、品牌资源 | 可由 DOM 具体值与资源路径断言 | `AC-01 renders seed labels...` |
| AC-02 两种视口无横向溢出、遮挡或裁切 | 浏览器可执行；jsdom 无布局引擎，单测不可证明 | **未达成项**：QA 使用 Chromium 在 390×844、1440×1000 复验，不用静态 CSS 断言冒充 |
| AC-03 搜索空状态、清除恢复 | 可执行 | `AC-03 shows...`、`AC-03 empty-state action...` |
| AC-04 分组筛选、分组页与跳转 | 可执行 | `AC-04 filters by group...` |
| AC-05 空名称、重复名称拒绝 | 可执行；补超长反例 | `AC-05 rejects blank...` |
| AC-06 新建购物清单并更新列表 | 可执行；同时断言颜色、分组与统计 | `AC-06 creates a label...` |
| AC-07 编辑产品需求 | 可执行；补自身名称不重复与使用数保留 | `AC-07 edits a label...` |
| AC-08 取消/确认删除 | 可执行；断言使用数和分组数联动 | `AC-08 cancel preserves...` |
| AC-09 焦点循环、Escape、inert | DOM 可执行；只补可见性所需的 `offsetParent` 测试替身 | `AC-09 makes background inert...` |
| AC-10 脚本异常、资源失败、HTTP 错误 | 初始化异常与本地资源存在性可执行；真实 HTTP 状态需浏览器 | `AC-10 references only...`；**残余**：QA 复核网络与控制台 |
| P3 实时预览 | 可执行 | `P3 updates editor preview...` |
| P6 刷新恢复演示数据 | 可通过两个独立 DOM 实例执行 | `P6 a fresh page load...` |
| N1 用户输入 HTML 注入 | 可执行拒绝测试 | `N1 renders user-entered markup...` |

## 独立性与验证

每个用例重新创建 JSDOM，并在结束后关闭窗口和计时器；用例间没有顺序依赖或共享业务状态。

```sh
npm ci
npm test
npm run test:coverage
```

覆盖率仅用于衡量 `app.js` 的 DOM 行为覆盖，不代表视觉、真实浏览器网络或跨浏览器验收。
