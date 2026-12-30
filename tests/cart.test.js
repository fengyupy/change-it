const test = require('node:test');
const assert = require('node:assert/strict');

const { addItem, removeItem, getQuantity, getCartSummary } = require('../utils/cart');
const { dishes, getVisibleDishes } = require('../utils/menu');

const burger = dishes.find((dish) => dish.id === 'beef-burger');
const lemonTea = dishes.find((dish) => dish.id === 'lemon-tea');

test('addItem appends a new dish without mutating the original cart', () => {
  const original = [];
  const result = addItem(original, burger);

  assert.notEqual(result, original);
  assert.deepEqual(original, []);
  assert.equal(result.length, 1);
  assert.equal(result[0].quantity, 1);
});

test('addItem increments an existing dish and keeps other entries unchanged', () => {
  const original = addItem(addItem([], burger), lemonTea);
  const result = addItem(original, burger);

  assert.equal(getQuantity(result, burger.id), 2);
  assert.equal(getQuantity(result, lemonTea.id), 1);
  assert.equal(getQuantity(original, burger.id), 1);
});

test('addItem rejects malformed prices instead of creating invalid totals', () => {
  assert.throws(() => addItem([], { ...burger, price: 12.5 }), TypeError);
  assert.throws(() => addItem([], { ...burger, price: -1 }), TypeError);
  assert.throws(() => addItem([], { ...burger, id: null }), TypeError);
});

test('removeItem decrements quantity and removes the final unit', () => {
  const cart = addItem(addItem([], burger), burger);
  const decremented = removeItem(cart, burger.id);
  const removed = removeItem(decremented, burger.id);

  assert.equal(getQuantity(decremented, burger.id), 1);
  assert.deepEqual(removed, []);
  assert.deepEqual(removeItem(removed, 'missing'), []);
});

test('getCartSummary calculates quantities and prices in integer cents', () => {
  const cart = addItem(addItem(addItem([], burger), burger), lemonTea);
  const summary = getCartSummary(cart);

  assert.equal(summary.count, 3);
  assert.equal(summary.totalCents, 9400);
  assert.equal(summary.totalPrice, '94.00');
  assert.deepEqual(getCartSummary([]), { count: 0, totalCents: 0, totalPrice: '0.00' });
});

test('getVisibleDishes returns chef recommendations by default', () => {
  const result = getVisibleDishes('recommended', '');

  assert.ok(result.length > 0);
  assert.ok(result.every((dish) => dish.recommended));
});

test('getVisibleDishes filters by category and by trimmed search keyword', () => {
  const mainDishes = getVisibleDishes('main', '');
  const searchResult = getVisibleDishes('signature', '  柠檬  ');

  assert.ok(mainDishes.every((dish) => dish.category === 'main'));
  assert.deepEqual(searchResult.map((dish) => dish.id), ['lemon-tea']);
  assert.deepEqual(getVisibleDishes('recommended', 'not-a-dish'), []);
});
