const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM, VirtualConsole } = require("jsdom");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const appSource = fs.readFileSync(path.join(root, "app.js"), "utf8");

function createApp(t) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => errors.push(error));
  const dom = new JSDOM(html, {
    url: "http://localhost/",
    runScripts: "outside-only",
    pretendToBeVisual: true,
    virtualConsole
  });
  const { window } = dom;
  const { document } = window;

  // jsdom has no layout engine. This only exposes the visibility semantics used
  // by the app's focus trap; it is not used to assert dimensions or overflow.
  Object.defineProperty(window.HTMLElement.prototype, "offsetParent", {
    configurable: true,
    get() {
      return this.closest("[hidden]") ? null : this.parentElement;
    }
  });

  window.addEventListener("error", (event) => errors.push(event.error));
  window.eval(`${appSource}\n//# sourceURL=file://${path.join(root, "app.js")}`);
  t.after(() => window.close());

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const click = (selector) => {
    const element = typeof selector === "string" ? $(selector) : selector;
    assert.ok(element, `Expected clickable element: ${selector}`);
    element.click();
  };
  const input = (selector, value) => {
    const element = $(selector);
    element.value = value;
    element.dispatchEvent(new window.Event("input", { bubbles: true }));
  };
  const change = (selector) => {
    $(selector).dispatchEvent(new window.Event("change", { bubbles: true }));
  };
  const submit = () => {
    $("#labelForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  };
  const keydown = (key, options = {}) => {
    document.dispatchEvent(new window.KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
      ...options
    }));
  };
  const nextFrame = () => new Promise((resolve) => window.requestAnimationFrame(resolve));
  const labelNames = () => $$(".label-name").map((element) => element.textContent);

  return { window, document, errors, $, $$, click, input, change, submit, keydown, nextFrame, labelNames };
}

function openEditor(app, id = null) {
  if (id) app.click(`[data-edit-id="${id}"]`);
  else app.click("#addLabelButton");
}

// design-notes.md / 浏览器验收 AC-01：默认统计、分组和品牌资源。
test("AC-01 renders seed labels, aggregate statistics and local brand asset", (t) => {
  const app = createApp(t);
  assert.equal(app.$("#labelTotal").textContent, "8");
  assert.equal(app.$("#groupTotal").textContent, "3");
  assert.equal(app.$("#usageTotal").textContent, "40");
  assert.equal(app.$$("#labelList .label-item").length, 8);
  assert.equal(app.$$("#groupList .group-card").length, 3);
  assert.equal(app.$(".brand img").getAttribute("src"), "assets/void-mark.svg");
  assert.deepEqual(app.labelNames().slice(0, 3), ["产品需求", "灵感收集", "待读文章"]);
  assert.equal(app.$('[data-group="工作"] span').textContent, "3");
  assert.equal(app.$('[data-group="生活"] span').textContent, "3");
  assert.equal(app.$('[data-group="学习"] span').textContent, "2");
  assert.deepEqual(app.errors, []);
});

// design-notes.md / 浏览器验收 AC-03：无结果空状态和清除搜索。
test("AC-03 shows an empty result and clears search without losing labels", (t) => {
  const app = createApp(t);
  app.input("#searchInput", "不存在的标签");

  assert.equal(app.$("#listTitle").textContent, "搜索结果");
  assert.equal(app.$("#resultCount").textContent, "0 个");
  assert.equal(app.$("#labelList").hidden, true);
  assert.equal(app.$("#emptyState").hidden, false);
  assert.equal(app.$("#emptyTitle").textContent, "没有找到相关标签");
  assert.equal(app.$("#clearSearchButton").hidden, false);

  app.click("#clearSearchButton");
  assert.equal(app.$("#searchInput").value, "");
  assert.equal(app.$$("#labelList .label-item").length, 8);
  assert.equal(app.$("#emptyState").hidden, true);
  assert.equal(app.document.activeElement, app.$("#searchInput"));
});

// design-notes.md / 浏览器验收 AC-03：组合筛选也能通过空状态动作完整复位。
test("AC-03 empty-state action resets both query and active group", (t) => {
  const app = createApp(t);
  app.click('[data-group="工作"]');
  app.input("#searchInput", "健身计划");
  assert.equal(app.$("#emptyState").hidden, false);

  app.click("#emptyAction");
  assert.equal(app.$("#searchInput").value, "");
  assert.equal(app.$('[data-group="全部"]').getAttribute("aria-pressed"), "true");
  assert.equal(app.$$("#labelList .label-item").length, 8);
});

// design-notes.md / 浏览器验收 AC-04：分组筛选、分组页和分组跳转。
test("AC-04 filters by group and opens a group from the group tab", (t) => {
  const app = createApp(t);
  app.click('[data-group="工作"]');
  assert.equal(app.$$("#labelList .label-item").length, 3);
  assert.ok(app.$$(".label-meta").every((element) => element.textContent.startsWith("工作 ·")));

  app.click('[data-tab="groups"]');
  assert.equal(app.$("#labelsView").hidden, true);
  assert.equal(app.$("#groupsView").hidden, false);
  assert.equal(app.$('[data-tab="groups"]').getAttribute("aria-current"), "page");
  assert.match(app.$('[data-open-group="学习"]').textContent, /2 个标签/);

  app.click('[data-open-group="学习"]');
  assert.equal(app.$("#labelsView").hidden, false);
  assert.equal(app.$("#groupsView").hidden, true);
  assert.equal(app.$('[data-group="学习"]').getAttribute("aria-pressed"), "true");
  assert.deepEqual(app.labelNames(), ["待读文章", "每周复盘"]);
});

// design-notes.md / 浏览器验收 AC-05 + 反例：空名称、重复名称、超长名称均拒绝保存。
test("AC-05 rejects blank, duplicate and overlong names without mutating data", (t) => {
  const app = createApp(t);
  openEditor(app);

  app.input("#labelName", "   ");
  app.submit();
  assert.equal(app.$("#nameError").textContent, "请输入标签名称。");
  assert.equal(app.$("#labelName").getAttribute("aria-invalid"), "true");
  assert.equal(app.$("#sheetBackdrop").hidden, false);
  assert.equal(app.$$("#labelList .label-item").length, 8);

  app.input("#labelName", " 产品需求 ");
  app.submit();
  assert.equal(app.$("#nameError").textContent, "这个标签已存在，请换一个名称。");
  assert.equal(app.$$("#labelList .label-item").length, 8);

  app.input("#labelName", "一二三四五六七八九十甲乙丙");
  app.submit();
  assert.equal(app.$("#nameError").textContent, "标签名称不能超过 12 个字符。");
  assert.equal(app.$$("#labelList .label-item").length, 8);
});

// design-notes.md / 页面与交互 P3：名称和颜色实时预览。
test("P3 updates editor preview and character counter before saving", (t) => {
  const app = createApp(t);
  openEditor(app);
  app.input("#labelName", " 购物清单 ");
  app.$('input[name="labelColor"][value="#fb923c"]').checked = true;
  app.change('input[name="labelColor"][value="#fb923c"]');

  assert.equal(app.$("#previewName").textContent, "购物清单");
  assert.equal(app.$("#nameCounter").textContent, "6/12");
  assert.equal(app.$("#previewTag").style.getPropertyValue("--tag-color"), "#fb923c");
});

// design-notes.md / 浏览器验收 AC-06：新建标签并更新列表、分组和统计。
test("AC-06 creates a label with selected group and color", (t) => {
  const app = createApp(t);
  openEditor(app);
  app.input("#labelName", "购物清单");
  app.$('input[name="labelGroup"][value="生活"]').checked = true;
  app.$('input[name="labelColor"][value="#fb923c"]').checked = true;
  app.change('input[name="labelGroup"][value="生活"]');
  app.submit();

  assert.equal(app.$("#sheetBackdrop").hidden, true);
  assert.equal(app.$("#labelTotal").textContent, "9");
  assert.equal(app.$("#usageTotal").textContent, "40");
  assert.equal(app.$('[data-group="生活"] span').textContent, "4");
  assert.equal(app.labelNames()[0], "购物清单");
  assert.match(app.$("#labelList .label-item").textContent, /生活 · 刚刚创建/);
  assert.match(app.$("#labelList .label-item").textContent, /0 次使用/);
  assert.equal(app.$("#labelList .label-item").style.getPropertyValue("--tag-color"), "#fb923c");
  assert.equal(app.$("#toastMessage").textContent, "标签“购物清单”已创建");
  assert.equal(app.$("#toast").hidden, false);
  assert.equal(app.document.activeElement, app.$("#addLabelButton"));
});

// design-notes.md / 浏览器验收 AC-07：编辑保留使用次数并恢复可操作焦点。
test("AC-07 edits a label without resetting usage or rejecting its own name", (t) => {
  const app = createApp(t);
  openEditor(app, "tag-1");
  assert.equal(app.$("#sheetTitle").textContent, "编辑标签");
  assert.equal(app.$("#labelName").value, "产品需求");
  assert.equal(app.$("#deleteLabelButton").hidden, false);

  // Saving an unchanged name must not treat the edited row as a duplicate.
  app.submit();
  assert.equal(app.$("#sheetBackdrop").hidden, true);
  assert.equal(app.$("#labelTotal").textContent, "8");

  openEditor(app, "tag-1");
  app.input("#labelName", "产品需求池");
  app.submit();
  assert.equal(app.labelNames()[0], "产品需求池");
  assert.match(app.$("#labelList .label-item").textContent, /12 次使用/);
  assert.match(app.$("#labelList .label-item").textContent, /刚刚更新/);
  assert.equal(app.$("#usageTotal").textContent, "40");
  assert.equal(app.document.activeElement, app.$("#addLabelButton"));
});

// design-notes.md / 浏览器验收 AC-08：取消删除保留，确认删除同步统计。
test("AC-08 cancel preserves a label and confirm removes it with aggregate updates", (t) => {
  const app = createApp(t);
  openEditor(app, "tag-1");
  app.click("#deleteLabelButton");
  assert.equal(app.$("#confirmBackdrop").hidden, false);
  assert.equal(app.$("#editorSheet").inert, true);
  assert.match(app.$("#confirmDescription").textContent, /产品需求/);

  app.click("#cancelDeleteButton");
  assert.equal(app.$("#confirmBackdrop").hidden, true);
  assert.equal(app.$("#editorSheet").inert, false);
  assert.equal(app.$("#labelTotal").textContent, "8");

  app.click("#deleteLabelButton");
  app.click("#confirmDeleteButton");
  assert.equal(app.$("#confirmBackdrop").hidden, true);
  assert.equal(app.$("#sheetBackdrop").hidden, true);
  assert.equal(app.$("#labelTotal").textContent, "7");
  assert.equal(app.$("#usageTotal").textContent, "28");
  assert.equal(app.$('[data-group="工作"] span').textContent, "2");
  assert.ok(!app.labelNames().includes("产品需求"));
  assert.equal(app.$("#toastMessage").textContent, "标签“产品需求”已删除");
});

// design-notes.md / 浏览器验收 AC-09：背景 inert、Escape 和焦点循环/恢复。
test("AC-09 makes background inert, traps focus and restores focus on Escape", async (t) => {
  const app = createApp(t);
  app.$("#addLabelButton").focus();
  openEditor(app);
  await app.nextFrame();

  assert.equal(app.document.activeElement, app.$("#labelName"));
  assert.ok(app.$$("[data-app-background]").every((element) => element.inert === true));

  app.$("#saveLabelButton").focus();
  app.keydown("Tab");
  assert.equal(app.document.activeElement, app.$("#closeEditorButton"));
  app.keydown("Tab", { shiftKey: true });
  assert.equal(app.document.activeElement, app.$("#saveLabelButton"));

  app.keydown("Escape");
  assert.equal(app.$("#sheetBackdrop").hidden, true);
  assert.ok(app.$$("[data-app-background]").every((element) => element.inert === false));
  assert.equal(app.document.activeElement, app.$("#addLabelButton"));

  const editButton = app.$('[data-edit-id="tag-1"]');
  editButton.focus();
  openEditor(app, "tag-1");
  await app.nextFrame();
  app.$("#deleteLabelButton").focus();
  app.click("#deleteLabelButton");
  app.$("#confirmDeleteButton").focus();
  app.keydown("Tab");
  assert.equal(app.document.activeElement, app.$("#cancelDeleteButton"));
  app.keydown("Escape");
  assert.equal(app.$("#confirmBackdrop").hidden, true);
  assert.equal(app.document.activeElement, app.$("#deleteLabelButton"));
  app.keydown("Escape");
  assert.equal(app.document.activeElement, editButton);
});

// design-notes.md / 模拟边界 + AC-10：所有运行时资源均为包内本地文件。
test("AC-10 references only existing local runtime assets and initializes without script errors", (t) => {
  const app = createApp(t);
  const references = [...app.document.querySelectorAll("link[href], img[src], script[src]")]
    .map((element) => element.getAttribute("href") || element.getAttribute("src"));

  assert.ok(references.length >= 3);
  for (const reference of references) {
    assert.ok(!/^(?:https?:)?\/\//.test(reference), `Unexpected external runtime asset: ${reference}`);
    assert.ok(fs.existsSync(path.join(root, reference)), `Missing runtime asset: ${reference}`);
  }
  assert.deepEqual(app.errors, []);
});

// 反例：用户输入必须作为文本渲染，不能注入标签列表 DOM。
test("N1 renders user-entered markup as text instead of executable DOM", (t) => {
  const app = createApp(t);
  openEditor(app);
  app.input("#labelName", "<b>x</b>");
  app.submit();

  assert.equal(app.labelNames()[0], "<b>x</b>");
  assert.equal(app.$("#labelList .label-name b"), null);
  assert.equal(app.$("#labelTotal").textContent, "9");
});

// design-notes.md / 模拟边界：刷新恢复演示数据，不宣称持久化。
test("P6 a fresh page load restores the eight seed labels", (t) => {
  const first = createApp(t);
  openEditor(first);
  first.input("#labelName", "临时标签");
  first.submit();
  assert.equal(first.$("#labelTotal").textContent, "9");

  const second = createApp(t);
  assert.equal(second.$("#labelTotal").textContent, "8");
  assert.ok(!second.labelNames().includes("临时标签"));
});
