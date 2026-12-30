const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { addItem } = require('../utils/cart');
const { dishes } = require('../utils/menu');

function createPage(relativePath) {
  let definition;
  const storage = {};
  const calls = { navigateTo: [], removeStorageSync: [], pageScrollTo: [] };
  const app = {
    globalData: {
      statusBarHeight: 24,
      navigationBarHeight: 48,
      checkout: null,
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
    showToast: () => {},
    pageScrollTo: (options) => calls.pageScrollTo.push(options)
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

test('menu page supports browsing, cart updates and checkout', () => {
  const { page, app, calls } = createPage('pages/menu/menu.js');
  const burger = dishes.find((dish) => dish.id === 'beef-burger');
  const lemonTea = dishes.find((dish) => dish.id === 'lemon-tea');

  page.onLoad();
  assert.equal(page.data.visibleDishes.length, dishes.filter((dish) => dish.recommended).length);

  page.addDish({ currentTarget: { dataset: { id: burger.id } } });
  page.addDish({ currentTarget: { dataset: { id: burger.id } } });
  page.addDish({ currentTarget: { dataset: { id: lemonTea.id } } });
  assert.equal(page.data.cartCount, 3);
  assert.equal(page.data.totalPrice, '94.00');

  page.openCart();
  assert.equal(page.data.cartVisible, true);
  page.checkout();
  assert.equal(app.globalData.checkout.items.length, 2);
  assert.deepEqual(calls.navigateTo, [{ url: '/pages/order/order' }]);
});

test('menu page searches globally and closes an emptied cart', () => {
  const { page } = createPage('pages/menu/menu.js');
  const burger = dishes.find((dish) => dish.id === 'beef-burger');

  page.onLoad();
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

test('order page recalculates totals and clears the cart after submission', () => {
  const { page, app, calls } = createPage('pages/order/order.js');
  const burger = dishes.find((dish) => dish.id === 'beef-burger');
  const lemonTea = dishes.find((dish) => dish.id === 'lemon-tea');
  const items = addItem(addItem([], burger), lemonTea);
  app.globalData.checkout = { items, count: 999, totalPrice: '0.01' };

  page.onLoad();
  assert.equal(page.data.count, 2);
  assert.equal(page.data.totalPrice, '56.00');
  page.toggleQuickRemark({ currentTarget: { dataset: { index: 0 } } });
  page.handleRemarkInput({ detail: { value: '汉堡不要酸黄瓜' } });
  page.submitOrder();

  assert.equal(page.data.submitted, true);
  assert.equal(app.globalData.orderCompleted, true);
  assert.equal(app.globalData.checkout, null);
  assert.deepEqual(app.globalData.lastOrder.remarks, ['少油少盐', '汉堡不要酸黄瓜']);
  assert.deepEqual(calls.removeStorageSync, ['shiguang-cart']);
});
