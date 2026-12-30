(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const loginForm = $('#login-form');
  const loginButton = $('#login-button');
  const accountInput = $('#account');
  const passwordInput = $('#password');
  const rememberInput = $('#remember');
  const passwordToggle = $('#password-toggle');
  const formStatus = $('#form-status');
  const serverDialog = $('#server-dialog');
  const forgotDialog = $('#forgot-dialog');
  const recoveryInput = $('#recovery-account');
  const toast = $('#toast');
  const toastMessage = $('#toast-message');
  let isLoading = false;
  let toastTimer;

  function isValidAccount(value) {
    const account = value.trim();
    if (!account) return false;
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phone = /^\+?[0-9\s-]{7,20}$/;
    const playerId = /^[A-Za-z0-9_-]{3,24}$/;
    return email.test(account) || phone.test(account) || playerId.test(account);
  }

  function setFieldError(input, errorId, message) {
    const error = document.getElementById(errorId);
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    error.textContent = message;
    error.hidden = !message;
    return !message;
  }

  function validateAccount(input = accountInput, errorId = 'account-error') {
    const value = input.value.trim();
    if (!value) return setFieldError(input, errorId, '请输入游戏账号。');
    if (!isValidAccount(value)) {
      return setFieldError(input, errorId, '请输入有效邮箱、手机号或 3–24 位玩家 ID。');
    }
    return setFieldError(input, errorId, '');
  }

  function validatePassword() {
    const length = passwordInput.value.length;
    if (!length) return setFieldError(passwordInput, 'password-error', '请输入登录密码。');
    if (length < 6 || length > 20) {
      return setFieldError(passwordInput, 'password-error', '密码长度需为 6–20 位。');
    }
    return setFieldError(passwordInput, 'password-error', '');
  }

  function clearFormStatus() {
    formStatus.hidden = true;
    formStatus.textContent = '';
    formStatus.className = 'form-status';
  }

  function showFormStatus(type, message) {
    formStatus.className = `form-status is-${type}`;
    formStatus.textContent = message;
    formStatus.hidden = false;
  }

  function showToast(message) {
    window.clearTimeout(toastTimer);
    toastMessage.textContent = message;
    toast.hidden = false;
    toastTimer = window.setTimeout(() => { toast.hidden = true; }, 6000);
  }

  function setLoading(loading) {
    isLoading = loading;
    loginButton.disabled = loading;
    loginButton.classList.toggle('is-loading', loading);
    loginButton.setAttribute('aria-busy', String(loading));
    $('.button-label', loginButton).textContent = loading ? '正在校验…' : '进入星海';
    $('.button-arrow', loginButton).hidden = loading;
    $('.spinner', loginButton).hidden = !loading;
    accountInput.readOnly = loading;
    passwordInput.readOnly = loading;
    $('#server-trigger').disabled = loading;
    $('#guest-button').disabled = loading;
  }

  function openDialog(dialog) {
    clearFormStatus();
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function closeDialog(dialog) {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  function restoreRememberedAccount() {
    try {
      const remembered = window.localStorage.getItem('echoes-demo-account');
      if (remembered) {
        accountInput.value = remembered;
        rememberInput.checked = true;
      }
    } catch (_) {
      // Storage can be unavailable in private or restricted browser contexts.
    }
  }

  function updateRememberedAccount() {
    try {
      if (rememberInput.checked) {
        window.localStorage.setItem('echoes-demo-account', accountInput.value.trim());
      } else {
        window.localStorage.removeItem('echoes-demo-account');
      }
    } catch (_) {
      showToast('当前浏览器限制了本地存储；本次演示仍可继续。');
    }
  }

  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (isLoading) return;
    clearFormStatus();

    const accountValid = validateAccount();
    const passwordValid = validatePassword();
    if (!accountValid || !passwordValid) {
      (accountValid ? passwordInput : accountInput).focus();
      return;
    }

    updateRememberedAccount();
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      showFormStatus('success', '前端校验通过。这是交互演示，未连接游戏服务器，也未创建登录会话。');
    }, 900);
  });

  accountInput.addEventListener('input', () => {
    if (accountInput.getAttribute('aria-invalid') === 'true') validateAccount();
    clearFormStatus();
  });
  passwordInput.addEventListener('input', () => {
    if (passwordInput.getAttribute('aria-invalid') === 'true') validatePassword();
    clearFormStatus();
  });
  accountInput.addEventListener('blur', () => {
    if (accountInput.value) validateAccount();
  });
  passwordInput.addEventListener('blur', () => {
    if (passwordInput.value) validatePassword();
  });

  passwordToggle.addEventListener('click', () => {
    const show = passwordInput.type === 'password';
    passwordInput.type = show ? 'text' : 'password';
    passwordToggle.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
    passwordToggle.setAttribute('title', show ? '隐藏密码' : '显示密码');
    passwordToggle.setAttribute('aria-pressed', String(show));
    $('.eye-open', passwordToggle).hidden = show;
    $('.eye-closed', passwordToggle).hidden = !show;
    passwordInput.focus({ preventScroll: true });
  });

  $('#server-trigger').addEventListener('click', () => openDialog(serverDialog));
  $('#forgot-button').addEventListener('click', () => {
    recoveryInput.value = accountInput.value;
    setFieldError(recoveryInput, 'recovery-error', '');
    openDialog(forgotDialog);
    window.setTimeout(() => recoveryInput.focus(), 0);
  });

  $$('[data-close]').forEach((button) => {
    button.addEventListener('click', () => closeDialog(document.getElementById(button.dataset.close)));
  });

  $$('.server-option[data-server]').forEach((option) => {
    option.addEventListener('click', () => {
      $$('.server-option[data-server]').forEach((item) => {
        const selected = item === option;
        item.classList.toggle('is-selected', selected);
        item.setAttribute('aria-pressed', String(selected));
      });
      $('#selected-server').textContent = option.dataset.server;
      $('#selected-latency').textContent = option.dataset.latency;
      closeDialog(serverDialog);
      showToast(`已切换至${option.dataset.server}（仅界面演示）。`);
    });
  });

  $('#forgot-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!validateAccount(recoveryInput, 'recovery-error')) {
      recoveryInput.focus();
      return;
    }
    closeDialog(forgotDialog);
    showToast('找回流程演示完成：未发送任何邮件或短信。');
  });

  recoveryInput.addEventListener('input', () => {
    if (recoveryInput.getAttribute('aria-invalid') === 'true') {
      validateAccount(recoveryInput, 'recovery-error');
    }
  });

  $('#guest-button').addEventListener('click', () => {
    if (isLoading) return;
    showFormStatus('info', '游客模式预览：未创建账号或游戏会话，所有内容仅保留在当前页面。');
  });

  rememberInput.addEventListener('change', () => {
    if (!rememberInput.checked) {
      try { window.localStorage.removeItem('echoes-demo-account'); } catch (_) { /* no-op */ }
    }
  });

  $('#toast-close').addEventListener('click', () => {
    window.clearTimeout(toastTimer);
    toast.hidden = true;
  });

  [serverDialog, forgotDialog].forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      const outside = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
      if (outside) closeDialog(dialog);
    });
  });

  restoreRememberedAccount();
})();
