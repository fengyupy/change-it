const test = require('node:test');
const assert = require('node:assert/strict');

const { request } = require('../utils/request');

test('request resolves successful API data', async () => {
  let captured;
  const data = await request({ path: '/api/health' }, (options) => {
    captured = options;
    options.success({
      statusCode: 200,
      data: { ok: true, data: { status: 'ok' } }
    });
  });

  assert.equal(captured.url, 'http://127.0.0.1:3000/api/health');
  assert.equal(captured.method, 'GET');
  assert.deepEqual(data, { status: 'ok' });
});

test('request rejects API errors with code and status', async () => {
  await assert.rejects(
    request({ method: 'POST', path: '/api/cart/quote', data: {} }, (options) => {
      options.success({
        statusCode: 422,
        data: {
          ok: false,
          error: { code: 'INVALID_ITEMS', message: '请至少选择一份菜品。', details: [] }
        }
      });
    }),
    (error) => error.code === 'INVALID_ITEMS' && error.status === 422
  );
});

test('request rejects transport failures as network errors', async () => {
  await assert.rejects(
    request({ path: '/api/menu' }, (options) => {
      options.fail({ errMsg: 'request:fail timeout' });
    }),
    (error) => error.code === 'NETWORK_ERROR' && error.status === 0
  );
});
