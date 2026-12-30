# 食光餐厅点餐小程序

原生微信小程序 + 本地 Node.js 点餐 API，覆盖菜单读取、菜品详情、服务端金额计算、订单创建与订单查询。

## 页面与接口

- 点餐页：`GET /api/menu` 加载分类与菜品，`GET /api/dishes/:id` 加载详情。
- 购物车：本地记录已选 ID 和数量，进入结算时由 `POST /api/cart/quote` 服务端重算金额。
- 订单确认：`POST /api/orders` 创建真实服务订单，`GET /api/orders/:id` 查询并展示结果。
- 订单使用 `requestId` 幂等，重复提交不会生成第二笔订单。
- 登录与支付不在本轮范围；订单状态为 `created`，不包含库存、优惠、配送或退款。

## 本地运行

1. 启动后端：

   ```bash
   npm run server
   ```

2. 打开微信开发者工具，导入仓库根目录。
3. 开发者工具中关闭“不校验合法域名”，或将 `config/api.js` 中的地址替换为已配置 HTTPS 的小程序合法域名。
4. 编译后默认进入 `pages/menu/menu`，完整链路：加载菜单 → 选择菜品 → 去结算 → 服务端报价 → 提交订单 → 查询订单。

生产部署时，将 API 服务部署到 HTTPS 网关后更新 `config/api.js`，并把域名加入微信小程序后台合法域名。`project.config.json` 当前使用测试 AppID，正式运行请替换为自己的 AppID。

## 环境变量

后端配置项见 [`docs/API.md`](docs/API.md#2-环境变量)：`PORT`、`HOST`、`ORDER_STORE_PATH`、`MAX_BODY_BYTES`、`ALLOW_TEST_FAILURES`。仓库不包含任何密钥或凭据。

## 验证

需要 Node.js 18 或更高版本：

```bash
npm run check   # 校验小程序文件、后端 JS 语法、JSON 与图片引用
npm test        # 运行购物车、页面网络调用和 API 集成测试
npm run verify  # 依次执行 check 和 test
```

QA 可按 `docs/API.md` 中的 curl 示例验证成功响应、参数错误、404 和 500 异常。微信开发者工具或真机渲染、触控、胶囊适配仍需 QA 环境补测。

## 目录

```text
assets/images/       本地菜品图片
config/api.js        小程序 API 地址配置
pages/menu/          点餐主页面
pages/order/         订单确认与提交结果
server/              Node.js 点餐 API
utils/cart.js        前端购物车工具
utils/menu.js        菜单数据与服务端共用筛选
utils/request.js     wx.request Promise 封装
docs/API.md          API 契约、环境变量和 curl 示例
tests/               单元、页面与 API 集成测试
```

图片仅用于界面演示，来源见 `assets/ATTRIBUTION.md`。
