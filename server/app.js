const http = require('node:http');
const { categories, dishes } = require('../utils/menu');
const { ApiError, createOrder, getOrder, quoteItems } = require('./order-service');

function setCommonHeaders(response) {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Test-Failure');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
}

function sendJson(response, status, payload) {
  response.statusCode = status;
  response.end(JSON.stringify(payload));
}

function sendSuccess(response, data) {
  sendJson(response, 200, { ok: true, data });
}

function sendFailure(response, error) {
  sendJson(response, error.status, {
    ok: false,
    error: {
      code: error.code,
      message: error.message,
      details: error.details || []
    }
  });
}

function readJsonBody(request, maxBodyBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let receivedBytes = 0;

    request.on('data', (chunk) => {
      receivedBytes += chunk.length;
      if (receivedBytes > maxBodyBytes) {
        request.removeAllListeners('data');
        request.resume();
        reject(new ApiError(413, 'PAYLOAD_TOO_LARGE', '请求体过大。'));
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    request.on('error', () => reject(new ApiError(400, 'INVALID_JSON', '请求读取失败。')));
  });
}

async function parseJsonBody(request, maxBodyBytes) {
  const raw = await readJsonBody(request, maxBodyBytes);
  try {
    const body = JSON.parse(raw);
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      throw new Error('Body must be a JSON object.');
    }
    return body;
  } catch (error) {
    throw new ApiError(400, 'INVALID_JSON', '请求体必须是合法 JSON 对象。');
  }
}

function assertTestFailureAllowed(request, allowTestFailures) {
  const requestedFailure = request.headers['x-test-failure'];
  if (!requestedFailure) {
    return;
  }
  if (!allowTestFailures) {
    throw new ApiError(400, 'TEST_FAILURES_DISABLED', '测试异常开关未开启。');
  }
  if (!['quote', 'create-order', 'query-order'].includes(requestedFailure)) {
    throw new ApiError(400, 'INVALID_TEST_FAILURE', '测试异常类型不正确。');
  }
  throw new ApiError(500, 'TEST_FAILURE_TRIGGERED', '服务处理失败，请稍后重试。');
}

function createOrderingServer({ orderStore, allowTestFailures = false, maxBodyBytes = 102400 }) {
  return http.createServer(async (request, response) => {
    setCommonHeaders(response);

    if (request.method === 'OPTIONS') {
      response.statusCode = 204;
      response.end();
      return;
    }

    try {
      const url = new URL(request.url, 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      assertTestFailureAllowed(request, allowTestFailures);

      if (request.method === 'GET' && pathname === '/api/health') {
        sendSuccess(response, { status: 'ok', service: 'ordering-api' });
        return;
      }

      if (request.method === 'GET' && pathname === '/api/menu') {
        sendSuccess(response, { categories, dishes });
        return;
      }

      if (request.method === 'GET' && pathname.startsWith('/api/dishes/')) {
        const dishId = pathname.slice('/api/dishes/'.length);
        const dish = dishes.find((item) => item.id === dishId);
        if (!dish) {
          throw new ApiError(404, 'DISH_NOT_FOUND', '菜品不存在。');
        }
        sendSuccess(response, dish);
        return;
      }

      if (request.method === 'POST' && pathname === '/api/cart/quote') {
        const body = await parseJsonBody(request, maxBodyBytes);
        sendSuccess(response, quoteItems(body.items));
        return;
      }

      if (request.method === 'POST' && pathname === '/api/orders') {
        const body = await parseJsonBody(request, maxBodyBytes);
        sendSuccess(response, createOrder(body, orderStore));
        return;
      }

      if (request.method === 'GET' && pathname.startsWith('/api/orders/')) {
        const orderIdOrNumber = pathname.slice('/api/orders/'.length);
        sendSuccess(response, getOrder(orderIdOrNumber, orderStore));
        return;
      }

      if (['/api/health', '/api/menu', '/api/cart/quote', '/api/orders'].includes(pathname)
        || pathname.startsWith('/api/dishes/')
        || pathname.startsWith('/api/orders/')) {
        throw new ApiError(405, 'METHOD_NOT_ALLOWED', '请求方法不支持。');
      }

      throw new ApiError(404, 'NOT_FOUND', '接口不存在。');
    } catch (error) {
      if (error instanceof ApiError) {
        sendFailure(response, error);
        return;
      }
      console.error('Unhandled ordering API error:', error);
      sendFailure(response, new ApiError(500, 'INTERNAL_ERROR', '服务暂时不可用，请稍后重试。'));
    }
  });
}

module.exports = {
  createOrderingServer
};
