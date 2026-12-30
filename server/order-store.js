const fs = require('node:fs');
const path = require('node:path');

class OrderStore {
  constructor(filePath) {
    this.filePath = path.resolve(filePath);
    this.orders = new Map();
    this.requestIndex = new Map();
    this.load();
  }

  load() {
    if (!fs.existsSync(this.filePath)) {
      return;
    }

    const raw = fs.readFileSync(this.filePath, 'utf8');
    const records = JSON.parse(raw);
    if (!Array.isArray(records)) {
      throw new Error('Order store must contain a JSON array.');
    }

    records.forEach((record) => {
      if (!record || typeof record !== 'object' || typeof record.id !== 'string' || typeof record.requestId !== 'string') {
        throw new Error('Order store contains an invalid record.');
      }
      this.orders.set(record.id, record);
      this.requestIndex.set(record.requestId, record.id);
    });
  }

  save() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(temporaryPath, JSON.stringify([...this.orders.values()], null, 2));
    fs.renameSync(temporaryPath, this.filePath);
  }

  findByRequestId(requestId) {
    const orderId = this.requestIndex.get(requestId);
    return orderId ? this.orders.get(orderId) : undefined;
  }

  create(record) {
    this.orders.set(record.id, record);
    this.requestIndex.set(record.requestId, record.id);
    this.save();
    return record;
  }

  findByIdOrNumber(idOrNumber) {
    if (this.orders.has(idOrNumber)) {
      return this.orders.get(idOrNumber);
    }
    return [...this.orders.values()].find((order) => order.orderNumber === idOrNumber);
  }
}

module.exports = {
  OrderStore
};
