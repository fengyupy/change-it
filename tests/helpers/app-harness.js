'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class FakeClassList {
  constructor(initial = []) {
    this.values = new Set(initial);
  }

  toggle(name, force) {
    if (force) this.values.add(name);
    else this.values.delete(name);
    return force;
  }

  contains(name) {
    return this.values.has(name);
  }

  toString() {
    return [...this.values].join(' ');
  }
}

class FakeElement {
  constructor(document, { id = '', classes = [], dataset = {}, tagName = 'div' } = {}) {
    this.ownerDocument = document;
    this.id = id;
    this.tagName = tagName.toUpperCase();
    this.dataset = { ...dataset };
    this.classList = new FakeClassList(classes);
    this.attributes = new Map();
    this.listeners = new Map();
    this.childrenBySelector = new Map();
    this.value = '';
    this.type = tagName === 'input' ? 'text' : undefined;
    this.checked = false;
    this.hidden = false;
    this.disabled = false;
    this.readOnly = false;
    this.textContent = '';
    this.open = false;
    this.returnFocus = null;
    this.bounds = { left: 0, right: 500, top: 0, bottom: 500 };
  }

  get className() {
    return this.classList.toString();
  }

  set className(value) {
    this.classList = new FakeClassList(value.split(/\s+/).filter(Boolean));
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === 'open') this.open = true;
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  removeAttribute(name) {
    this.attributes.delete(name);
    if (name === 'open') this.open = false;
  }

  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) || [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }

  dispatch(type, properties = {}) {
    const event = {
      target: this,
      defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      ...properties,
    };
    if (type === 'click' && this.disabled) return event;
    for (const listener of this.listeners.get(type) || []) listener(event);
    return event;
  }

  focus(options = {}) {
    this.ownerDocument.activeElement = this;
    this.focusOptions = options;
  }

  querySelector(selector) {
    return this.childrenBySelector.get(selector) || null;
  }

  addChild(selector, element) {
    this.childrenBySelector.set(selector, element);
    return element;
  }

  showModal() {
    this.returnFocus = this.ownerDocument.activeElement;
    this.open = true;
  }

  close() {
    this.open = false;
    if (this.returnFocus) this.returnFocus.focus();
  }

  getBoundingClientRect() {
    return this.bounds;
  }
}

class FakeDocument {
  constructor() {
    this.elements = [];
    this.byId = new Map();
    this.activeElement = null;
    this.cookieWrites = [];
    Object.defineProperty(this, 'cookie', {
      get: () => '',
      set: (value) => { this.cookieWrites.push(value); },
    });
  }

  create(options = {}) {
    const element = new FakeElement(this, options);
    this.elements.push(element);
    if (element.id) this.byId.set(element.id, element);
    return element;
  }

  getElementById(id) {
    return this.byId.get(id) || null;
  }

  querySelector(selector) {
    if (selector.startsWith('#')) return this.getElementById(selector.slice(1));
    throw new Error(`Unsupported document selector: ${selector}`);
  }

  querySelectorAll(selector) {
    if (selector === '[data-close]') {
      return this.elements.filter((element) => element.dataset.close);
    }
    if (selector === '.server-option[data-server]') {
      return this.elements.filter((element) => (
        element.classList.contains('server-option') && element.dataset.server
      ));
    }
    throw new Error(`Unsupported document selector list: ${selector}`);
  }
}

class MemoryStorage {
  constructor(initial = {}, failures = []) {
    this.values = new Map(Object.entries(initial));
    this.failures = new Set(failures);
  }

  check(method) {
    if (this.failures.has(method)) throw new Error(`Injected ${method} failure`);
  }

  getItem(key) {
    this.check('getItem');
    return this.values.has(key) ? this.values.get(key) : null;
  }

  setItem(key, value) {
    this.check('setItem');
    this.values.set(key, String(value));
  }

  removeItem(key) {
    this.check('removeItem');
    this.values.delete(key);
  }

  entries() {
    return Object.fromEntries(this.values);
  }
}

class FakeClock {
  constructor() {
    this.now = 0;
    this.nextId = 1;
    this.tasks = new Map();
  }

  setTimeout = (callback, delay = 0) => {
    const id = this.nextId++;
    this.tasks.set(id, { callback, at: this.now + Number(delay) });
    return id;
  };

  clearTimeout = (id) => {
    this.tasks.delete(id);
  };

  advance(milliseconds) {
    const target = this.now + milliseconds;
    while (true) {
      const next = [...this.tasks.entries()]
        .filter(([, task]) => task.at <= target)
        .sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
      if (!next) break;
      const [id, task] = next;
      this.tasks.delete(id);
      this.now = task.at;
      task.callback();
    }
    this.now = target;
  }

  pendingCount() {
    return this.tasks.size;
  }
}

function createApp({ initialStorage = {}, storageFailures = [] } = {}) {
  const document = new FakeDocument();
  const clock = new FakeClock();
  const storage = new MemoryStorage(initialStorage, storageFailures);
  const networkCalls = [];
  const logs = [];
  const ids = [
    'login-form', 'login-button', 'account', 'password', 'remember',
    'password-toggle', 'form-status', 'server-dialog', 'forgot-dialog',
    'recovery-account', 'toast', 'toast-message', 'toast-close',
    'server-trigger', 'guest-button', 'forgot-button', 'selected-server',
    'selected-latency', 'account-error', 'password-error', 'recovery-error',
    'forgot-form',
  ];
  for (const id of ids) document.create({ id, tagName: id === 'login-form' || id === 'forgot-form' ? 'form' : 'div' });

  const account = document.getElementById('account');
  const password = document.getElementById('password');
  const recovery = document.getElementById('recovery-account');
  account.tagName = password.tagName = recovery.tagName = 'INPUT';
  password.type = 'password';

  const loginButton = document.getElementById('login-button');
  const buttonLabel = document.create({ classes: ['button-label'] });
  const buttonArrow = document.create({ classes: ['button-arrow'] });
  const spinner = document.create({ classes: ['spinner'] });
  buttonLabel.textContent = '进入星海';
  spinner.hidden = true;
  loginButton.addChild('.button-label', buttonLabel);
  loginButton.addChild('.button-arrow', buttonArrow);
  loginButton.addChild('.spinner', spinner);

  const passwordToggle = document.getElementById('password-toggle');
  const eyeOpen = document.create({ classes: ['eye-open'] });
  const eyeClosed = document.create({ classes: ['eye-closed'] });
  eyeClosed.hidden = true;
  passwordToggle.addChild('.eye-open', eyeOpen);
  passwordToggle.addChild('.eye-closed', eyeClosed);

  const serverOptions = [
    ['星港 01 · 亚洲', '28 ms'],
    ['星港 02 · 欧洲', '68 ms'],
    ['远帆 03 · 北美', '112 ms'],
  ].map(([server, latency], index) => {
    const option = document.create({ classes: ['server-option'], dataset: { server, latency } });
    option.setAttribute('aria-pressed', String(index === 0));
    if (index === 0) option.classList.toggle('is-selected', true);
    return option;
  });
  const maintenance = document.create({ classes: ['server-option'] });
  maintenance.disabled = true;
  document.getElementById('selected-server').textContent = serverOptions[0].dataset.server;
  document.getElementById('selected-latency').textContent = serverOptions[0].dataset.latency;

  const closeButtons = ['server-dialog', 'server-dialog', 'forgot-dialog', 'forgot-dialog']
    .map((close) => document.create({ dataset: { close } }));

  for (const id of ['account-error', 'password-error', 'recovery-error', 'form-status', 'toast']) {
    document.getElementById(id).hidden = true;
  }

  const window = {
    localStorage: storage,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    fetch: (...args) => {
      networkCalls.push({ type: 'fetch', args });
      return Promise.resolve({});
    },
    XMLHttpRequest: class {
      constructor() { networkCalls.push({ type: 'XMLHttpRequest' }); }
    },
    WebSocket: class {
      constructor() { networkCalls.push({ type: 'WebSocket' }); }
    },
    xssProbe: 0,
  };
  const consoleSpy = {
    log: (...args) => logs.push(args.join(' ')),
    warn: (...args) => logs.push(args.join(' ')),
    error: (...args) => logs.push(args.join(' ')),
  };
  const context = vm.createContext({ window, document, console: consoleSpy });
  const filename = path.resolve(__dirname, '../../app.js');
  const source = fs.readFileSync(filename, 'utf8');
  new vm.Script(source, { filename }).runInContext(context);

  return {
    window,
    document,
    storage,
    clock,
    networkCalls,
    cookieWrites: document.cookieWrites,
    logs,
    serverOptions,
    maintenance,
    closeButtons,
    buttonLabel,
    buttonArrow,
    spinner,
    eyeOpen,
    eyeClosed,
    byId: (id) => document.getElementById(id),
    setCredentials(accountValue, passwordValue) {
      account.value = accountValue;
      password.value = passwordValue;
    },
    submitLogin() {
      return document.getElementById('login-form').dispatch('submit');
    },
    submitValidLogin(accountValue = 'explorer@example.com', passwordValue = 'void123') {
      account.value = accountValue;
      password.value = passwordValue;
      return document.getElementById('login-form').dispatch('submit');
    },
  };
}

module.exports = { createApp };
