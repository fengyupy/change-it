const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createOrderingServer } = require('../server/app');
const { OrderStore } = require('../server/order-store');
const { dishes } = require('../utils/menu');

function temporaryStorePath() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ordering-api-'));
  return {
    directory,
    filePath: path.join(directory, 'orders.json')
  };
}

async function startApi({
  allowTestFailures = false,
  maxBodyBytes = 102400,
  storePath
} = {}) {
  const store = new OrderStore(storePath);
  const server = createOrderingServer({
    orderStore: store,
    allowTestFailures,
    maxBodyBytes
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  return {
    server,
    store,
    baseUrl: `http://127.0.0.1:${address.port}`
  };
}

async function stopApi(apiContext) {
  await new Promise((resolve) => apiContext.server.close(resolve));
}

async function callApi(baseUrl, pathname, { method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json', ...headers } : headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await response.text();
  let parsedBody = null;
  try {
    parsedBody = JSON.parse(text);
  } catch (error) {
    parsedBody = { raw: text };
  }
  return { status: response.status, headers: response.headers, body: parsedBody };
}

test('API exposes health, menu and dish detail', async () => {
  const storeContext = temporaryStorePath();
  const api = await startApi({ storePath: storeContext.filePath });
  try {
    const health = await callApi(api.baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.data.status, 'ok');
    assert.equal(health.headers.get('access-control-allow-origin'), '*');

    const menu = await callApi(api.baseUrl, '/api/menu');
    assert.equal(menu.status, 200);
    assert.ok(menu.body.data.categories.length > 0);
    assert.equal(menu.body.data.dishes.length, dishes.length);

    const dish = await callApi(api.baseUrl, '/api/dishes/beef-burger');
    assert.equal(dish.status, 200);
    assert.equal(dish.body.data.id, 'beef-burger');
    assert.equal(dish.body.data.price, 3800);

    const missingDish = await callApi(api.baseUrl, '/api/dishes/not-exist');
    assert.equal(missingDish.status, 404);
    assert.equal(missingDish.body.error.code, 'DISH_NOT_FOUND');
  } finally {
    await stopApi(api);
    fs.rmSync(storeContext.directory, { recursive: true, force: true });
  }
});

test('cart quote returns server-side totals and validates parameters', async () => {
  const storeContext = temporaryStorePath();
  const api = await startApi({ storePath: storeContext.filePath });
  try {
    const quote = await callApi(api.baseUrl, '/api/cart/quote', {
      method: 'POST',
      body: {
        items: [
          { id: 'beef-burger', quantity: 2 },
          { id: 'lemon-tea', quantity: 1 }
        ]
      }
    });
    assert.equal(quote.status, 200);
    assert.equal(quote.body.data.count, 3);
    assert.equal(quote.body.data.totalCents, 9400);
    assert.equal(quote.body.data.totalPrice, '94.00');

    const invalidQuantity = await callApi(api.baseUrl, '/api/cart/quote', {
      method: 'POST',
      body: { items: [{ id: 'beef-burger', quantity: 0 }] }
    });
    assert.equal(invalidQuantity.status, 422);
    assert.equal(invalidQuantity.body.error.code, 'INVALID_QUANTITY');

    const unknownDish = await callApi(api.baseUrl, '/api/cart/quote', {
      method: 'POST',
      body: { items: [{ id: 'not-exist', quantity: 1 }] }
    });
    assert.equal(unknownDish.status, 422);
    assert.equal(unknownDish.body.error.code, 'UNKNOWN_DISH');

    const duplicateDish = await callApi(api.baseUrl, '/api/cart/quote', {
      method: 'POST',
      body: { items: [{ id: 'beef-burger', quantity: 1 }, { id: 'beef-burger', quantity: 1 }] }
    });
    assert.equal(duplicateDish.status, 422);
    assert.equal(duplicateDish.body.error.code, 'DUPLICATE_ITEM');
  } finally {
    await stopApi(api);
    fs.rmSync(storeContext.directory, { recursive: true, force: true });
  }
});

test('orders are created, persisted, queryable and idempotent', async () => {
  const storeContext = temporaryStorePath();
  const api = await startApi({ storePath: storeContext.filePath });
  const requestBody = {
    items: [
      { id: 'beef-burger', quantity: 1 },
      { id: 'lemon-tea', quantity: 2 }
    ],
    tableNo: 'A08',
    remark: '少油少盐；不要香菜',
    requestId: 'qa-order-request-0001'
  };

  try {
    const created = await callApi(api.baseUrl, '/api/orders', {
      method: 'POST',
      body: requestBody
    });
    assert.equal(created.status, 200);
    assert.equal(created.body.data.status, 'created');
    assert.equal(created.body.data.idempotentReplay, false);
    assert.equal(created.body.data.count, 3);
    assert.equal(created.body.data.totalCents, 7400);
    assert.deepEqual(created.body.data.remarks, ['少油少盐；不要香菜']);

    const replay = await callApi(api.baseUrl, '/api/orders', {
      method: 'POST',
      body: requestBody
    });
    assert.equal(replay.status, 200);
    assert.equal(replay.body.data.id, created.body.data.id);
    assert.equal(replay.body.data.idempotentReplay, true);

    const queried = await callApi(api.baseUrl, `/api/orders/${created.body.data.id}`);
    assert.equal(queried.status, 200);
    assert.equal(queried.body.data.orderNumber, created.body.data.orderNumber);

    const queriedByNumber = await callApi(api.baseUrl, `/api/orders/${created.body.data.orderNumber}`);
    assert.equal(queriedByNumber.status, 200);
    assert.equal(queriedByNumber.body.data.id, created.body.data.id);

    assert.equal(JSON.parse(fs.readFileSync(storeContext.filePath, 'utf8')).length, 1);

    await stopApi(api);
    const restartedApi = await startApi({ storePath: storeContext.filePath });
    const restartedOrder = await callApi(restartedApi.baseUrl, `/api/orders/${created.body.data.id}`);
    assert.equal(restartedOrder.status, 200);
    assert.equal(restartedOrder.body.data.id, created.body.data.id);
    await stopApi(restartedApi);
  } finally {
    if (api.server.listening) {
      await stopApi(api);
    }
    fs.rmSync(storeContext.directory, { recursive: true, force: true });
  }
});

test('API returns explicit request, not-found and method errors', async () => {
  const storeContext = temporaryStorePath();
  const api = await startApi({ storePath: storeContext.filePath });
  try {
    const malformedJson = await fetch(`${api.baseUrl}/api/cart/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid'
    });
    const malformedBody = await malformedJson.json();
    assert.equal(malformedJson.status, 400);
    assert.equal(malformedBody.error.code, 'INVALID_JSON');

    const invalidTable = await callApi(api.baseUrl, '/api/orders', {
      method: 'POST',
      body: {
        items: [{ id: 'beef-burger', quantity: 1 }],
        tableNo: '',
        requestId: 'qa-order-request-0002'
      }
    });
    assert.equal(invalidTable.status, 422);
    assert.equal(invalidTable.body.error.code, 'INVALID_TABLE');

    const missingOrder = await callApi(api.baseUrl, '/api/orders/not-exist');
    assert.equal(missingOrder.status, 404);
    assert.equal(missingOrder.body.error.code, 'ORDER_NOT_FOUND');

    const methodError = await callApi(api.baseUrl, '/api/orders');
    assert.equal(methodError.status, 405);
    assert.equal(methodError.body.error.code, 'METHOD_NOT_ALLOWED');
  } finally {
    await stopApi(api);
    fs.rmSync(storeContext.directory, { recursive: true, force: true });
  }
});

test('QA test failure switch produces a 500 only when enabled', async () => {
  const enabledStore = temporaryStorePath();
  const enabledApi = await startApi({
    storePath: enabledStore.filePath,
    allowTestFailures: true
  });
  try {
    const serviceError = await callApi(enabledApi.baseUrl, '/api/health', {
      headers: { 'X-Test-Failure': 'quote' }
    });
    assert.equal(serviceError.status, 500);
    assert.equal(serviceError.body.error.code, 'TEST_FAILURE_TRIGGERED');
  } finally {
    await stopApi(enabledApi);
    fs.rmSync(enabledStore.directory, { recursive: true, force: true });
  }

  const disabledStore = temporaryStorePath();
  const disabledApi = await startApi({ storePath: disabledStore.filePath });
  try {
    const disabledError = await callApi(disabledApi.baseUrl, '/api/health', {
      headers: { 'X-Test-Failure': 'quote' }
    });
    assert.equal(disabledError.status, 400);
    assert.equal(disabledError.body.error.code, 'TEST_FAILURES_DISABLED');
  } finally {
    await stopApi(disabledApi);
    fs.rmSync(disabledStore.directory, { recursive: true, force: true });
  }
});

test('API rejects oversized request bodies with an explicit 413 response', async () => {
  const storeContext = temporaryStorePath();
  const api = await startApi({
    storePath: storeContext.filePath,
    maxBodyBytes: 1024
  });

  try {
    const response = await fetch(`${api.baseUrl}/api/cart/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ padding: 'x'.repeat(2048) })
    });
    const body = await response.json();
    assert.equal(response.status, 413);
    assert.equal(body.error.code, 'PAYLOAD_TOO_LARGE');
  } finally {
    await stopApi(api);
    fs.rmSync(storeContext.directory, { recursive: true, force: true });
  }
});
