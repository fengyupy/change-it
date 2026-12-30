# 星签 · 标签小程序前端

一个无外部依赖的移动端标签管理页面，使用原生 HTML、CSS 和 JavaScript 实现。

## 功能

- 标签、分组与累计使用次数概览
- 关键词搜索和分组筛选
- 标签新建、编辑、实时样式预览与名称校验
- 删除二次确认、操作 Toast 和空状态
- 弹层焦点循环、Escape 关闭及焦点恢复

数据仅在浏览器内存中模拟，刷新页面后恢复演示数据；当前版本不调用后端接口，也不提供持久化。

## 本地运行

在项目根目录启动任意静态文件服务器，例如：

```bash
python3 -m http.server 4173
```

然后访问 <http://localhost:4173/>。也可以直接使用浏览器打开 `index.html`。

## 文件结构

```text
index.html          页面结构与 SVG 图标
styles.css          页面样式、移动端适配与动效
app.js              演示数据、渲染和交互逻辑
assets/void-mark.svg 品牌标识
```

## 基础检查

```bash
node --check app.js
```
