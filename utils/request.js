const { API_BASE_URL } = require('../config/api');

function createApiError({ message, code, status, details = [] }) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  error.details = details;
  return error;
}

function request(options, transport = wx.request) {
  const method = (options.method || 'GET').toUpperCase();

  return new Promise((resolve, reject) => {
    if (typeof transport !== 'function') {
      reject(createApiError({
        message: '网络请求组件不可用',
        code: 'TRANSPORT_UNAVAILABLE',
        status: 0
      }));
      return;
    }

    transport({
      url: `${API_BASE_URL}${options.path}`,
      method,
      data: options.data,
      timeout: options.timeout || 5000,
      header: {
        'content-type': 'application/json',
        ...(options.header || {})
      },
      success(response) {
        const body = response.data;
        if (response.statusCode >= 200 && response.statusCode < 300 && body && body.ok) {
          resolve(body.data);
          return;
        }

        const apiError = body && body.error ? body.error : {};
        reject(createApiError({
          message: apiError.message || '服务暂时不可用，请稍后重试',
          code: apiError.code || 'INVALID_RESPONSE',
          status: response.statusCode || 0,
          details: apiError.details || []
        }));
      },
      fail(error) {
        reject(createApiError({
          message: '网络连接失败，请检查服务状态',
          code: 'NETWORK_ERROR',
          status: 0,
          details: error && error.errMsg ? [error.errMsg] : []
        }));
      }
    });
  });
}

module.exports = {
  request
};
