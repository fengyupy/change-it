const path = require('node:path');

function readBoolean(value, fallback) {
  if (value === undefined || value === '') {
    return fallback;
  }
  if (value === 'true' || value === '1') {
    return true;
  }
  if (value === 'false' || value === '0') {
    return false;
  }
  throw new Error('ALLOW_TEST_FAILURES must be a boolean-like value.');
}

function loadConfig(environment = process.env) {
  const port = Number(environment.PORT || 3000);
  const maxBodyBytes = Number(environment.MAX_BODY_BYTES || 102400);
  const host = environment.HOST || '127.0.0.1';
  const orderStorePath = environment.ORDER_STORE_PATH || './.data/orders.json';
  const allowTestFailures = readBoolean(environment.ALLOW_TEST_FAILURES, false);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }
  if (!Number.isInteger(maxBodyBytes) || maxBodyBytes < 1024 || maxBodyBytes > 10485760) {
    throw new Error('MAX_BODY_BYTES must be an integer between 1024 and 10485760.');
  }
  if (!host.trim()) {
    throw new Error('HOST must not be empty.');
  }

  return {
    host,
    port,
    orderStorePath: path.resolve(orderStorePath),
    maxBodyBytes,
    allowTestFailures
  };
}

module.exports = {
  loadConfig
};
