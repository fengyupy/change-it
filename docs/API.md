# 点餐后端 API 契约

## 1. 运行与部署

后端使用 Node.js 内置 `http` 模块实现，无需安装第三方依赖。要求 Node.js 18 及以上。

```bash
# 默认监听 127.0.0.1:3000，订单写入 ./.data/orders.json
npm run server

# 自定义环境变量
PORT=3000 HOST=127.0.0.1 ORDER_STORE_PATH=./.data/orders.json npm run server

# QA 需要验证 500 服务异常时临时开启测试异常开关；生产环境必须保持 false
ALLOW_TEST_FAILURES=true npm run server
```

小程序端 API 地址当前配置在 `config/api.js`，默认为 `http://127.0.0.1:3000`。微信开发者工具需关闭“不校验合法域名”，或在本机服务上配置 HTTPS 域名并将该域名加入小程序后台合法域名。仓库不包含任何凭据；生产部署请将 API 部署到受控内网或 HTTPS 网关后，再更新小程序 API 地址。

## 2. 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | HTTP 监听端口，必须为 1–65535。 |
| `HOST` | `127.0.0.1` | HTTP 监听地址；容器或反向代理部署时可改为 `0.0.0.0`。 |
| `ORDER_STORE_PATH` | `./.data/orders.json` | 订单 JSON 文件路径；生产环境应挂载到持久卷。 |
| `MAX_BODY_BYTES` | `102400` | 请求体大小限制，范围 1KB–10MB。 |
| `ALLOW_TEST_FAILURES` | `false` | 是否允许 QA 使用 `X-Test-Failure` 触发异常响应。生产必须为 `false`。 |

## 3. 通用响应

成功响应：

```json
{
  "ok": true,
  "data": {}
}
```

失败响应：

```json
{
  "ok": false,
  "error": {
    "code": "INVALID_ITEMS",
    "message": "请至少选择一份菜品。",
    "details": []
  }
}
```

常见错误：

| HTTP | code | 场景 |
| --- | --- | --- |
| 400 | `INVALID_JSON` | 请求体不是合法 JSON 对象。 |
| 400 | `TEST_FAILURES_DISABLED` | 未开启 `ALLOW_TEST_FAILURES` 时发送 `X-Test-Failure`。 |
| 404 | `NOT_FOUND` | 访问不存在的 API。 |
| 404 | `DISH_NOT_FOUND` | 菜品 ID 不存在。 |
| 404 | `ORDER_NOT_FOUND` | 订单 ID 或订单号不存在。 |
| 405 | `METHOD_NOT_ALLOWED` | 已知接口使用了不支持的方法。 |
| 413 | `PAYLOAD_TOO_LARGE` | 请求体超过 `MAX_BODY_BYTES`。 |
| 422 | `INVALID_ITEMS` | 未选择菜品、超过 50 种或条目格式错误。 |
| 422 | `INVALID_QUANTITY` | 数量不是 1–99 的整数。 |
| 422 | `DUPLICATE_ITEM` | 同一菜品 ID 重复提交。 |
| 422 | `UNKNOWN_DISH` | 菜品不存在或已下架。 |
| 422 | `INVALID_TABLE` | 桌号为空或超过 20 字符。 |
| 422 | `INVALID_REMARK` | 备注超过 100 字符。 |
| 422 | `INVALID_REQUEST_ID` | requestId 不在 8–128 字符范围内。 |
| 500 | `TEST_FAILURE_TRIGGERED` | QA 显式触发服务异常。 |
| 500 | `INTERNAL_ERROR` | 未预期服务错误。 |

## 4. 接口清单

### 4.1 健康检查

```http
GET /api/health
```

```bash
curl -i http://127.0.0.1:3000/api/health
```

返回：

```json
{
  "ok": true,
  "data": {
    "status": "ok",
    "service": "ordering-api"
  }
}
```

### 4.2 菜单读取

```http
GET /api/menu
```

```bash
curl http://127.0.0.1:3000/api/menu
```

返回 `data.categories` 与 `data.dishes`。金额字段 `price` 为整数分，`priceText` 为展示用元字符串。

### 4.3 菜品详情

```http
GET /api/dishes/:id
```

```bash
curl http://127.0.0.1:3000/api/dishes/beef-burger
```

### 4.4 购物车金额报价

```http
POST /api/cart/quote
Content-Type: application/json
```

```bash
curl -X POST http://127.0.0.1:3000/api/cart/quote \
  -H 'Content-Type: application/json' \
  -d '{"items":[{"id":"beef-burger","quantity":2},{"id":"lemon-tea","quantity":1}]}'
```

成功返回：

```json
{
  "ok": true,
  "data": {
    "items": [
      {
        "id": "beef-burger",
        "quantity": 2,
        "price": 3800,
        "priceText": "38",
        "lineTotalCents": 7600,
        "lineTotal": "76.00"
      }
    ],
    "count": 3,
    "totalCents": 9400,
    "totalPrice": "94.00"
  }
}
```

参数错误示例：

```bash
curl -i -X POST http://127.0.0.1:3000/api/cart/quote \
  -H 'Content-Type: application/json' \
  -d '{"items":[{"id":"beef-burger","quantity":0}]}'
```

返回 HTTP 422，`code=INVALID_QUANTITY`。

### 4.5 创建订单

```http
POST /api/orders
Content-Type: application/json
```

```bash
curl -X POST http://127.0.0.1:3000/api/orders \
  -H 'Content-Type: application/json' \
  -d '{
    "items":[{"id":"beef-burger","quantity":1},{"id":"lemon-tea","quantity":2}],
    "tableNo":"A08",
    "remark":"少油少盐",
    "requestId":"qa-demo-request-0001"
  }'
```

返回订单 `id`、`orderNumber`、`status: "created"`、服务端重算后的菜品、`count`、`totalCents` 和 `totalPrice`。重复提交相同 `requestId` 会返回同一订单，并带有 `idempotentReplay: true`，不会创建第二笔订单。

### 4.6 查询订单

```http
GET /api/orders/:idOrOrderNumber
```

```bash
curl http://127.0.0.1:3000/api/orders/SG-00000000
```

### 4.7 QA 服务异常验证

先以 `ALLOW_TEST_FAILURES=true` 启动服务，再执行：

```bash
curl -i http://127.0.0.1:3000/api/health \
  -H 'X-Test-Failure: quote'
```

返回 HTTP 500，`code=TEST_FAILURE_TRIGGERED`。可用值为 `quote`、`create-order`、`query-order`。生产环境该开关必须为 `false`，此时发送该头会返回 HTTP 400。

## 5. 本轮业务边界

- 已实现：菜单读取、菜品详情、服务端金额报价、订单创建、订单查询。
- 未实现且明确范围外：登录、会员、支付、退款、库存扣减、配送地址、优惠券、订单状态流转后台。
- 订单文件存储用于开发/QA 验证；生产替换为数据库、鉴权、备份和高可用部署前，不得直接暴露公网。
