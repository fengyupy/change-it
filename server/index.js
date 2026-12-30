const { loadConfig } = require('./config');
const { OrderStore } = require('./order-store');
const { createOrderingServer } = require('./app');

const config = loadConfig();
const orderStore = new OrderStore(config.orderStorePath);
const server = createOrderingServer({
  orderStore,
  allowTestFailures: config.allowTestFailures,
  maxBodyBytes: config.maxBodyBytes
});

server.listen(config.port, config.host, () => {
  console.log(`Ordering API listening on http://${config.host}:${config.port}`);
});

function shutdown(signal) {
  console.log(`Ordering API received ${signal}, shutting down.`);
  server.close(() => process.exit(0));
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
