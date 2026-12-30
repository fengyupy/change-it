const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { addItem } = require('../utils/cart');
const { categories, dishes } = require('../utils/menu');
const { quoteItems } = require('../server/order-service');

function flushApiCalls() {
  return new Promise((resolve) => setImmediate(resolve));
}

function createDefaultApiResponse(options) {
  const url = new URL(options.url);
  if (options.method === 'GET' && url.pathname === '/api/menu') {
    return { categories, dishes };
  }
  if (options.method === 'GET' && url.pathname.startsWith('/api/dishes/')) {
    const dishId = decodeURIComponent(url.pathname.slice('/api/dishes/'.length));
    return dishes.find((dish) => dish.id === dishId);
  }
  if (options.method === 'POST' && url.pathname === '/api/cart/quote') {
    return quoteItems(options.data.items);
  }
  if (options.method === 'POST' && url.pathname === '/api/orders') {
    const quote = quoteItems(options.data.items);
    return {
      id: 'order-1',
      orderNumber: 'SG-ORDER001',
      status: 'created',
      requestId: options.data.requestId,
      tableNo: options.data.tableNo,
      remarks: options.data.remark ? [options.data.remark] : [],
      ...quote,
      idempotentReplay: false
    };
  }
  if (options.method === 'GET' && url.pathname === '/api/orders/order-1') {
    return {
      id: 'order-1',
      orderNumber: 'SG-ORDER001',
      status: 'created',
      remarks: ['少油少盐；汉堡不要酸黄瓜'],
      count: 2,
      totalCents: 5600,
      totalPrice: '56.00'
    };
  }
  return null;
}

function createPage(relativePath, apiHandler = createDefaultApiResponse) {
  let definition;
  const storage = {};
  const calls = {
    navigateTo: [],
    removeStorageSync: [],
    pageScrollTo: [],
    request: [],
    toast: []
  };
  const app = {
    globalData: {
      statusBarHeight: 24,
      navigationBarHeight: 48,
      checkout: null,
      lastOrder: null,
      orderCompleted: false
    }
  };

  global.Page = (pageDefinition) => { definition = pageDefinition; };
  global.getApp = () => app;
  global.getCurrentPages = () => [{ route: 'pages/menu/menu' }, { route: 'pages/order/order' }];
  global.wx = {
    getStorageSync: (key) => storage[key],
    setStorageSync: (key, value) => { storage[key] = value; },
    removeStorageSync: (key) => {
      delete storage[key];
      calls.removeStorageSync.push(key);
    },
    navigateTo: (options) => calls.navigateTo.push(options),
    navigateBack: () => {},
    reLaunch: () => {},
    showToast: (options) => calls.toast.push(options),
    pageScrollTo: (options) => calls.pageScrollTo.push(options),
    request: (options) => {
      calls.request.push(options);
      Promise.resolve().then(() => {
        const response = apiHandler(options);
        if (response && response.__transport === 'fail') {
          options.fail({ errMsg: 'request:fail mock' });
          return;
        }
        if (response && response.__http) {
          options.success(response.__http);
          return;
        }
        if (!response) {
          options.success({
            statusCode: 404,
            data: { ok: false, error: { code: 'NOT_FOUND', message: '接口不存在。' } }
          });
          return;
        }
        options.success({ statusCode: 200, data: { ok: true, data: response } });
      });
    }
  };

  const absolutePath = path.resolve(__dirname, '..', relativePath);
  delete require.cache[absolutePath];
  require(absolutePath);

  const page = {
    ...definition,
    data: JSON.parse(JSON.stringify(definition.data)),
    setData(update) {
      Object.assign(this.data, update);
    }
  };

  return { page, app, storage, calls };
}

test('menu page loads menu through API and supports cart checkout', async () => {
  const { page, app, calls } = createPage('pages/menu/menu.js');
  const burger = dishes.find((dish) => dish.id === 'beef-burger');
  const lemonTea = dishes.find((dish) => dish.id === 'lemon-tea');

  page.onLoad();
  await flushApiCalls();
  assert.equal(page.data.loading, false);
  assert.equal(page.data.loadError, false);
  const menuRequest = calls.request[0];
  assert.equal(menuRequest.url, 'http://127.0.0.1:3000/api/menu');
  assert.equal(menuRequest.method, 'GET');
  assert.equal(menuRequest.data, undefined);
  assert.equal(menuRequest.timeout, 5000);
  assert.deepEqual(menuRequest.header, { 'content-type': 'application/json' });
  assert.equal(page.data.visibleDishes.length, dishes.filter((dish) => dish.recommended).length);

  page.addDish({ currentTarget: { dataset: { id: burger.id } } });
  page.addDish({ currentTarget: { dataset: { id: burger.id } } });
  page.addDish({ currentTarget: { dataset: { id: lemonTea.id } } });
  assert.equal(page.data.cartCount, 3);
  assert.equal(page.data.totalPrice, '94.00');

  await page.openDetail({ currentTarget: { dataset: { id: burger.id } } });
  assert.equal(page.data.selectedDish.id, burger.id);
  assert.ok(calls.request.some((request) => request.url.endsWith('/api/dishes/beef-burger')));

  page.openCart();
  assert.equal(page.data.cartVisible, true);
  page.checkout();
  assert.equal(app.globalData.checkout.items.length, 2);
  assert.deepEqual(calls.navigateTo, [{ url: '/pages/order/order' }]);
});

test('menu page handles API failure with a retryable error state', async () => {
  const { page, calls } = createPage('pages/menu/menu.js', () => ({
    __http: {
      statusCode: 500,
      data: { ok: false, error: { code: 'INTERNAL_ERROR', message: '服务暂时不可用，请稍后重试。' } }
    }
  }));

  page.onLoad();
  await flushApiCalls();
  assert.equal(page.data.loading, false);
  assert.equal(page.data.loadError, true);
  assert.deepEqual(page.data.visibleDishes, []);
  assert.equal(calls.toast[0].title, '菜单加载失败，请重试');
});

test('menu page searches globally and closes an emptied cart', async () => {
  const { page } = createPage('pages/menu/menu.js');
  const burger = dishes.find((dish) => dish.id === 'beef-burger');

  page.onLoad();
  await flushApiCalls();
  page.handleSearch({ detail: { value: '柠檬' } });
  assert.deepEqual(page.data.visibleDishes.map((dish) => dish.id), ['lemon-tea']);
  page.selectCategory({ currentTarget: { dataset: { id: 'main' } } });
  assert.equal(page.data.searchKeyword, '');
  assert.ok(page.data.visibleDishes.every((dish) => dish.category === 'main'));
  page.clearSearch();

  page.addDish({ currentTarget: { dataset: { id: burger.id } } });
  page.openCart();
  page.decreaseDish({ currentTarget: { dataset: { id: burger.id } } });
  assert.equal(page.data.cartCount, 0);
  assert.equal(page.data.cartVisible, false);
});

test('order page quotes from API, creates and queries a real order', async () => {
  const { page, app, calls } = createPage('pages/order/order.js');
  const burger = dishes.find((dish) => dish.id === 'beef-burger');
  const lemonTea = dishes.find((dish) => dish.id === 'lemon-tea');
  const items = addItem(addItem([], burger), lemonTea);
  app.globalData.checkout = { items, count: 999, totalPrice: '0.01' };

  page.onLoad();
  await flushApiCalls();
  assert.equal(page.data.loadingQuote, false);
  assert.equal(page.data.count, 2);
  assert.equal(page.data.totalPrice, '56.00');
  assert.ok(calls.request.some((request) => request.url.endsWith('/api/cart/quote')));

  page.toggleQuickRemark({ currentTarget: { dataset: { index: 0 } } });
  page.handleRemarkInput({ detail: { value: '汉堡不要酸黄瓜' } });
  await page.submitOrder();

  assert.equal(page.data.submitted, true);
  assert.equal(page.data.submitting, false);
  assert.equal(page.data.orderNumber, 'SG-ORDER001');
  assert.equal(app.globalData.orderCompleted, true);
  assert.equal(app.globalData.checkout, null);
  assert.equal(app.globalData.lastOrder.id, 'order-1');
  assert.deepEqual(app.globalData.lastOrder.remarks, ['少油少盐；汉堡不要酸黄瓜']);
  assert.deepEqual(calls.removeStorageSync, ['shiguang-cart']);
  assert.ok(calls.request.some((request) => request.url.endsWith('/api/orders/order-1')));
  assert.deepEqual(calls.pageScrollTo, [{ scrollTop: 0, duration: 0 }]);
});

test('order page keeps a stable request id when submit must be retried', async () => {
  let createAttempts = 0;
  const { page, calls } = createPage('pages/order/order.js', (options) => {
    if (options.method === 'POST' && options.url.endsWith('/api/orders')) {
      createAttempts += 1;
      if (createAttempts === 1) {
        return {
          __http: {
            statusCode: 500,
            data: {
              ok: false,
              error: { code: 'INTERNAL_ERROR', message: '订单创建失败' }
            }
          }
        };
      }
    }
    return createDefaultApiResponse(options);
  });
  const burger = dishes.find((dish) => dish.id === 'beef-burger');
  appCheckout(page, burger);

  page.onLoad();
  await flushApiCalls();

  await page.submitOrder();
  await flushApiCalls();
  assert.equal(page.data.submitted, false);
  assert.equal(page.data.submitError, '订单创建失败');

  await page.submitOrder();

  assert.equal(page.data.submitted, true);
  const createRequests = calls.request.filter((request) => request.url.endsWith('/api/orders'));
  assert.equal(createRequests.length, 2);
  assert.equal(createRequests[0].data.requestId, createRequests[1].data.requestId);
  assert.equal(calls.removeStorageSync.length, 1);
});

test('order page blocks submission until the server quote succeeds', async () => {
  const { page, calls } = createPage('pages/order/order.js', (options) => {
    if (options.method === 'POST' && options.url.endsWith('/api/cart/quote')) {
      return {
        __http: {
          statusCode: 500,
          data: {
            ok: false,
            error: { code: 'INTERNAL_ERROR', message: '金额计算失败' }
          }
        }
      };
    }
    return createDefaultApiResponse(options);
  });
  const burger = dishes.find((dish) => dish.id === 'beef-burger');
  appCheckout(page, burger);

  page.onLoad();
  await flushApiCalls();
  assert.equal(page.data.quoteError, '金额计算失败');

  await page.submitOrder();
  assert.equal(page.data.submitted, false);
  assert.equal(calls.request.some((request) => request.url.endsWith('/api/orders')), false);
  assert.equal(calls.removeStorageSync.length, 0);
});

function appCheckout(page, burger) {
  getApp().globalData.checkout = {
    items: [{ ...burger, quantity: 1 }],
    count: 1,
    totalPrice: burger.priceText
  };
}
