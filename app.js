(() => {
  "use strict";

  const groups = [
    { name: "工作", color: "#c084fc", description: "项目、协作与任务推进" },
    { name: "生活", color: "#60a5fa", description: "灵感、清单与日常安排" },
    { name: "学习", color: "#34d399", description: "阅读、复盘与知识沉淀" }
  ];
  const seedLabels = [
    { id: "tag-1", name: "产品需求", group: "工作", color: "#c084fc", used: 12, updated: "今天 09:20" },
    { id: "tag-2", name: "灵感收集", group: "生活", color: "#60a5fa", used: 8, updated: "昨天 21:15" },
    { id: "tag-3", name: "待读文章", group: "学习", color: "#34d399", used: 6, updated: "昨天 18:40" },
    { id: "tag-4", name: "会议纪要", group: "工作", color: "#fb923c", used: 5, updated: "周一 16:05" },
    { id: "tag-5", name: "每周复盘", group: "学习", color: "#f472b6", used: 4, updated: "周日 20:30" },
    { id: "tag-6", name: "旅行清单", group: "生活", color: "#facc15", used: 3, updated: "6月24日" },
    { id: "tag-7", name: "重要联系人", group: "工作", color: "#60a5fa", used: 2, updated: "6月20日" },
    { id: "tag-8", name: "健身计划", group: "生活", color: "#34d399", used: 0, updated: "尚未使用" }
  ];

  const state = {
    labels: seedLabels.map((label) => ({ ...label })),
    activeGroup: "全部",
    query: "",
    activeTab: "labels",
    editingId: null,
    confirmId: null,
    lastFocus: null,
    confirmFocus: null
  };

  const $ = (selector) => document.querySelector(selector);
  const els = {
    main: $("#mainContent"), labelsView: $("#labelsView"), groupsView: $("#groupsView"),
    labelTotal: $("#labelTotal"), groupTotal: $("#groupTotal"), usageTotal: $("#usageTotal"),
    search: $("#searchInput"), clearSearch: $("#clearSearchButton"), filters: $("#filters"),
    listTitle: $("#listTitle"), resultCount: $("#resultCount"), labelList: $("#labelList"),
    empty: $("#emptyState"), emptyTitle: $("#emptyTitle"), emptyDescription: $("#emptyDescription"),
    emptyAction: $("#emptyAction"), groupList: $("#groupList"), add: $("#addLabelButton"),
    sheetBackdrop: $("#sheetBackdrop"), sheet: $("#editorSheet"), form: $("#labelForm"),
    sheetTitle: $("#sheetTitle"), sheetDescription: $("#sheetDescription"), name: $("#labelName"),
    nameCounter: $("#nameCounter"), nameError: $("#nameError"), previewTag: $("#previewTag"),
    previewName: $("#previewName"), closeEditor: $("#closeEditorButton"), cancelEditor: $("#cancelEditorButton"),
    deleteLabel: $("#deleteLabelButton"), confirmBackdrop: $("#confirmBackdrop"),
    confirmDescription: $("#confirmDescription"), cancelDelete: $("#cancelDeleteButton"),
    confirmDelete: $("#confirmDeleteButton"), toast: $("#toast"), toastMessage: $("#toastMessage")
  };
  let toastTimer;

  function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
    })[character]);
  }

  function renderStats() {
    els.labelTotal.textContent = state.labels.length;
    els.groupTotal.textContent = groups.length;
    els.usageTotal.textContent = state.labels.reduce((total, label) => total + label.used, 0);
  }

  function renderFilters() {
    const options = ["全部", ...groups.map((group) => group.name)];
    els.filters.innerHTML = options.map((name) => {
      const count = name === "全部" ? state.labels.length : state.labels.filter((label) => label.group === name).length;
      const active = state.activeGroup === name;
      return `<button class="filter-chip${active ? " active" : ""}" type="button" data-group="${name}" aria-pressed="${active}">${name}<span>${count}</span></button>`;
    }).join("");
  }

  function filteredLabels() {
    const query = state.query.trim().toLocaleLowerCase();
    return state.labels.filter((label) => {
      const groupMatches = state.activeGroup === "全部" || label.group === state.activeGroup;
      const queryMatches = !query || `${label.name} ${label.group}`.toLocaleLowerCase().includes(query);
      return groupMatches && queryMatches;
    });
  }

  function renderLabels() {
    const labels = filteredLabels();
    els.listTitle.textContent = state.query.trim() ? "搜索结果" : state.activeGroup === "全部" ? "全部标签" : state.activeGroup;
    els.resultCount.textContent = `${labels.length} 个`;
    els.clearSearch.hidden = !state.query;
    els.labelList.hidden = labels.length === 0;
    els.empty.hidden = labels.length !== 0;
    els.labelList.innerHTML = labels.map((label) => `
      <button class="label-item" type="button" data-edit-id="${label.id}" style="--tag-color:${label.color}" aria-label="编辑标签 ${escapeHtml(label.name)}">
        <span class="label-icon"><svg aria-hidden="true"><use href="#i-tag"/></svg></span>
        <span class="label-body"><span class="label-name">${escapeHtml(label.name)}</span><span class="label-meta">${label.group} · ${label.updated}</span></span>
        <span class="label-usage">${label.used} 次使用</span>
        <svg class="label-chevron" aria-hidden="true"><use href="#i-chevron"/></svg>
      </button>`).join("");

    if (!labels.length) {
      const hasLabels = state.labels.length > 0;
      els.emptyTitle.textContent = hasLabels ? "没有找到相关标签" : "还没有标签";
      els.emptyDescription.textContent = hasLabels ? "换个关键词，或清除当前筛选。" : "创建第一个标签，开始整理你的信息。";
      els.emptyAction.textContent = hasLabels ? "清除筛选" : "新建标签";
    }
  }

  function renderGroups() {
    els.groupList.innerHTML = groups.map((group) => {
      const labels = state.labels.filter((label) => label.group === group.name);
      const names = labels.length ? labels.map((label) => label.name).join(" · ") : "暂无标签，点击新建";
      return `<button class="group-card" type="button" data-open-group="${group.name}" style="--group-color:${group.color}" aria-label="查看${group.name}分组的 ${labels.length} 个标签">
        <span class="group-icon"><svg aria-hidden="true"><use href="#i-folder"/></svg></span>
        <span class="group-body"><span class="group-title"><strong>${group.name}</strong><span>${labels.length} 个标签</span></span><p>${escapeHtml(names)}</p></span>
        <svg aria-hidden="true"><use href="#i-chevron"/></svg>
      </button>`;
    }).join("");
  }

  function renderAll() {
    renderStats();
    renderFilters();
    renderLabels();
    renderGroups();
  }

  function switchTab(tab) {
    state.activeTab = tab;
    els.labelsView.hidden = tab !== "labels";
    els.groupsView.hidden = tab !== "groups";
    document.querySelectorAll("[data-tab]").forEach((button) => {
      const active = button.dataset.tab === tab;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    els.main.scrollTop = 0;
  }

  function clearFilters() {
    state.query = "";
    state.activeGroup = "全部";
    els.search.value = "";
    renderFilters();
    renderLabels();
  }

  function setAppInert(value) {
    document.querySelectorAll("[data-app-background]").forEach((element) => { element.inert = value; });
  }

  function selectedValue(name) {
    return els.form.elements[name].value;
  }

  function updatePreview() {
    const name = els.name.value.trim();
    els.previewName.textContent = name || "新标签";
    els.previewTag.style.setProperty("--tag-color", selectedValue("labelColor"));
    els.nameCounter.textContent = `${els.name.value.length}/12`;
  }

  function clearNameError() {
    els.nameError.hidden = true;
    els.nameError.textContent = "";
    els.name.removeAttribute("aria-invalid");
  }

  function validateName() {
    const name = els.name.value.trim();
    let error = "";
    if (!name) error = "请输入标签名称。";
    else if (name.length > 12) error = "标签名称不能超过 12 个字符。";
    else if (state.labels.some((label) => label.id !== state.editingId && label.name.toLocaleLowerCase() === name.toLocaleLowerCase())) error = "这个标签已存在，请换一个名称。";
    if (error) {
      els.nameError.textContent = error;
      els.nameError.hidden = false;
      els.name.setAttribute("aria-invalid", "true");
      return false;
    }
    clearNameError();
    return true;
  }

  function openEditor(id = null) {
    state.lastFocus = document.activeElement;
    state.editingId = id;
    const label = state.labels.find((item) => item.id === id);
    els.form.reset();
    clearNameError();
    els.sheetTitle.textContent = label ? "编辑标签" : "新建标签";
    els.sheetDescription.textContent = label ? "调整标签信息，修改会即时显示。" : "创建一个可复用的信息分类。";
    els.deleteLabel.hidden = !label;
    els.name.value = label ? label.name : "";
    const group = els.form.querySelector(`input[name="labelGroup"][value="${label ? label.group : "工作"}"]`);
    const color = els.form.querySelector(`input[name="labelColor"][value="${label ? label.color : "#c084fc"}"]`);
    group.checked = true;
    color.checked = true;
    updatePreview();
    setAppInert(true);
    els.sheetBackdrop.hidden = false;
    requestAnimationFrame(() => els.name.focus());
  }

  function closeEditor(restoreFocus = true) {
    els.sheetBackdrop.hidden = true;
    setAppInert(false);
    state.editingId = null;
    if (restoreFocus) {
      if (state.lastFocus && state.lastFocus.isConnected) state.lastFocus.focus();
      else els.add.focus();
    }
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    els.toastMessage.textContent = message;
    els.toast.hidden = false;
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2600);
  }

  function openDeleteConfirm() {
    const label = state.labels.find((item) => item.id === state.editingId);
    if (!label) return;
    state.confirmId = label.id;
    state.confirmFocus = document.activeElement;
    els.confirmDescription.innerHTML = `将删除标签 <strong>“${escapeHtml(label.name)}”</strong>。已归类内容会保留，此操作仅在当前演示页生效。`;
    els.sheet.inert = true;
    els.confirmBackdrop.hidden = false;
    els.cancelDelete.focus();
  }

  function closeDeleteConfirm(restoreFocus = true) {
    els.confirmBackdrop.hidden = true;
    els.sheet.inert = false;
    state.confirmId = null;
    if (restoreFocus && state.confirmFocus && state.confirmFocus.isConnected) state.confirmFocus.focus();
  }

  function trapFocus(container, event) {
    const focusable = [...container.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex="0"]')].filter((element) => element.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  els.add.addEventListener("click", () => openEditor());
  els.closeEditor.addEventListener("click", closeEditor);
  els.cancelEditor.addEventListener("click", closeEditor);
  els.sheetBackdrop.addEventListener("click", (event) => { if (event.target === els.sheetBackdrop) closeEditor(); });
  els.name.addEventListener("input", () => { updatePreview(); if (!els.nameError.hidden) validateName(); });
  els.form.addEventListener("change", updatePreview);
  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!validateName()) { els.name.focus(); return; }
    const name = els.name.value.trim();
    const values = { name, group: selectedValue("labelGroup"), color: selectedValue("labelColor") };
    if (state.editingId) {
      const index = state.labels.findIndex((label) => label.id === state.editingId);
      state.labels[index] = { ...state.labels[index], ...values, updated: "刚刚更新" };
      closeEditor(false);
      renderAll();
      els.add.focus();
      showToast(`标签“${name}”已更新`);
    } else {
      state.labels.unshift({ id: `tag-${Date.now()}`, ...values, used: 0, updated: "刚刚创建" });
      closeEditor(false);
      renderAll();
      els.add.focus();
      showToast(`标签“${name}”已创建`);
    }
  });

  els.deleteLabel.addEventListener("click", openDeleteConfirm);
  els.cancelDelete.addEventListener("click", () => closeDeleteConfirm());
  els.confirmBackdrop.addEventListener("click", (event) => { if (event.target === els.confirmBackdrop) closeDeleteConfirm(); });
  els.confirmDelete.addEventListener("click", () => {
    const label = state.labels.find((item) => item.id === state.confirmId);
    if (!label) return;
    state.labels = state.labels.filter((item) => item.id !== state.confirmId);
    closeDeleteConfirm(false);
    closeEditor(false);
    clearFilters();
    renderAll();
    els.add.focus();
    showToast(`标签“${label.name}”已删除`);
  });

  els.search.addEventListener("input", () => { state.query = els.search.value; renderLabels(); });
  els.clearSearch.addEventListener("click", () => { state.query = ""; els.search.value = ""; renderLabels(); els.search.focus(); });
  els.filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-group]");
    if (!button) return;
    state.activeGroup = button.dataset.group;
    renderFilters();
    renderLabels();
  });
  els.labelList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-edit-id]");
    if (button) openEditor(button.dataset.editId);
  });
  els.emptyAction.addEventListener("click", () => { if (state.labels.length) clearFilters(); else openEditor(); });
  els.groupList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-open-group]");
    if (!button) return;
    clearFilters();
    state.activeGroup = button.dataset.openGroup;
    switchTab("labels");
    renderFilters();
    renderLabels();
  });
  document.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", () => switchTab(button.dataset.tab)));
  document.addEventListener("keydown", (event) => {
    if (!els.confirmBackdrop.hidden) {
      if (event.key === "Escape") { event.preventDefault(); closeDeleteConfirm(); }
      else if (event.key === "Tab") trapFocus($("#confirmDialog"), event);
    } else if (!els.sheetBackdrop.hidden) {
      if (event.key === "Escape") { event.preventDefault(); closeEditor(); }
      else if (event.key === "Tab") trapFocus(els.sheet, event);
    }
  });

  renderAll();
})();
