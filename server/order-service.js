const crypto = require('node:crypto');
const { dishes } = require('../utils/menu');

const MAX_ITEMS = 50;
const MAX_QUANTITY_PER_ITEM = 99;
const MAX_REMARK_LENGTH = 100;

class ApiError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function formatCents(cents) {
  return (cents / 100).toFixed(2);
}

function quoteItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new ApiError(422, 'INVALID_ITEMS', '请至少选择一份菜品。');
  }
  if (rawItems.length > MAX_ITEMS) {
    throw new ApiError(422, 'INVALID_ITEMS', `单次最多选择 ${MAX_ITEMS} 种菜品。`);
  }

  const seenIds = new Set();
  const quotedItems = rawItems.map((rawItem) => {
    if (!isPlainObject(rawItem) || typeof rawItem.id !== 'string' || !rawItem.id.trim()) {
      throw new ApiError(422, 'INVALID_ITEMS', '菜品条目格式不正确。');
    }
    if (seenIds.has(rawItem.id)) {
      throw new ApiError(422, 'DUPLICATE_ITEM', '同一菜品不能重复提交，请先合并数量。', [rawItem.id]);
    }

    const quantity = Number(rawItem.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY_PER_ITEM) {
      throw new ApiError(422, 'INVALID_QUANTITY', `菜品数量必须为 1 到 ${MAX_QUANTITY_PER_ITEM} 之间的整数。`, [rawItem.id]);
    }

    const dish = dishes.find((item) => item.id === rawItem.id);
    if (!dish) {
      throw new ApiError(422, 'UNKNOWN_DISH', '部分菜品不存在或已下架。', [rawItem.id]);
    }

    seenIds.add(rawItem.id);
    const lineTotalCents = dish.price * quantity;
    return {
      ...dish,
      quantity,
      lineTotalCents,
      lineTotal: formatCents(lineTotalCents)
    };
  });

  const summary = quotedItems.reduce((result, item) => ({
    count: result.count + item.quantity,
    totalCents: result.totalCents + item.lineTotalCents
  }), { count: 0, totalCents: 0 });

  return {
    items: quotedItems,
    count: summary.count,
    totalCents: summary.totalCents,
    totalPrice: formatCents(summary.totalCents)
  };
}

function validateOrderRequest(body) {
  if (!isPlainObject(body)) {
    throw new ApiError(400, 'INVALID_REQUEST', '请求体必须是 JSON 对象。');
  }

  const quoted = quoteItems(body.items);

  const tableNo = typeof body.tableNo === 'string' ? body.tableNo.trim() : '';
  if (!tableNo || tableNo.length > 20) {
    throw new ApiError(422, 'INVALID_TABLE', '桌号不能为空且不能超过 20 个字符。');
  }

  const remark = body.remark === undefined || body.remark === null ? '' : body.remark;
  if (typeof remark !== 'string' || remark.length > MAX_REMARK_LENGTH) {
    throw new ApiError(422, 'INVALID_REMARK', `备注不能超过 ${MAX_REMARK_LENGTH} 个字符。`);
  }

  const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
  if (requestId.length < 8 || requestId.length > 128) {
    throw new ApiError(422, 'INVALID_REQUEST_ID', 'requestId 必须为 8 到 128 个字符。');
  }

  return { ...quoted, tableNo, remark: remark.trim(), requestId };
}

function createOrder(body, store) {
  const validated = validateOrderRequest(body);
  const existingOrder = store.findByRequestId(validated.requestId);
  if (existingOrder) {
    return { ...existingOrder, idempotentReplay: true };
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const order = {
    id,
    orderNumber: `SG-${id.slice(0, 8).toUpperCase()}`,
    status: 'created',
    requestId: validated.requestId,
    tableNo: validated.tableNo,
    remarks: validated.remark ? [validated.remark] : [],
    items: validated.items,
    count: validated.count,
    totalCents: validated.totalCents,
    totalPrice: validated.totalPrice,
    createdAt
  };

  store.create(order);
  return { ...order, idempotentReplay: false };
}

function getOrder(idOrNumber, store) {
  const order = store.findByIdOrNumber(idOrNumber);
  if (!order) {
    throw new ApiError(404, 'ORDER_NOT_FOUND', '订单不存在。');
  }
  return order;
}

module.exports = {
  ApiError,
  createOrder,
  formatCents,
  getOrder,
  quoteItems,
  validateOrderRequest
};
