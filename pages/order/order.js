const { getCartSummary } = require('../../utils/cart');
const { request } = require('../../utils/request');

Page({
  data: {
    statusBarHeight: 20,
    navigationBarHeight: 44,
    items: [],
    count: 0,
    totalPrice: '0.00',
    loadingQuote: false,
    quoteError: '',
    remark: '',
    quickRemarks: [
      { label: '少油少盐', selected: false },
      { label: '不要香菜', selected: false },
      { label: '尽快上餐', selected: false }
    ],
    submitted: false,
    submitting: false,
    submitError: '',
    order: null,
    orderNumber: ''
  },

  onLoad() {
    const app = getApp();
    const checkout = app.globalData.checkout;
    const items = checkout && Array.isArray(checkout.items)
      ? checkout.items.map((item) => ({
        ...item,
        lineTotal: ((item.price * item.quantity) / 100).toFixed(2)
      }))
      : [];
    const summary = getCartSummary(items);

    this.setData({
      statusBarHeight: app.globalData.statusBarHeight,
      navigationBarHeight: app.globalData.navigationBarHeight,
      items,
      count: summary.count,
      totalPrice: summary.totalPrice,
      loadingQuote: items.length > 0
    });

    if (items.length > 0) {
      this.loadQuote();
    }
  },

  async loadQuote() {
    if (!this.data.items.length) {
      return;
    }

    this.setData({ loadingQuote: true, quoteError: '' });
    try {
      const quote = await request({
        method: 'POST',
        path: '/api/cart/quote',
        data: {
          items: this.data.items.map((item) => ({ id: item.id, quantity: item.quantity }))
        }
      });

      this.setData({
        items: quote.items,
        count: quote.count,
        totalPrice: quote.totalPrice,
        loadingQuote: false
      });
    } catch (error) {
      console.warn('Unable to quote cart from API.', error);
      this.setData({ loadingQuote: false, quoteError: error.message || '金额计算失败，请重试' });
      wx.showToast({ title: '金额计算失败，请重试', icon: 'none' });
    }
  },

  retryQuote() {
    this.loadQuote();
  },

  goBack() {
    if (getCurrentPages().length > 1) {
      wx.navigateBack();
    } else {
      wx.reLaunch({ url: '/pages/menu/menu' });
    }
  },

  handleRemarkInput(event) {
    this.setData({ remark: event.detail.value });
  },

  toggleQuickRemark(event) {
    const index = event.currentTarget.dataset.index;
    const quickRemarks = this.data.quickRemarks.map((item, itemIndex) => (
      itemIndex === index ? { ...item, selected: !item.selected } : item
    ));
    this.setData({ quickRemarks });
  },

  async submitOrder() {
    if (
      !this.data.items.length
      || this.data.submitted
      || this.data.submitting
      || this.data.loadingQuote
      || this.data.quoteError
    ) {
      return;
    }

    this.setData({ submitting: true, submitError: '' });
    try {
      if (!this.orderRequestId) {
        this.orderRequestId = `mp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      }

      const quickRemarkText = this.data.quickRemarks
        .filter((item) => item.selected)
        .map((item) => item.label)
        .join('；');
      const customRemark = this.data.remark.trim();
      const remark = [quickRemarkText, customRemark].filter(Boolean).join('；');

      if (!this.createdOrderId) {
        const createdOrder = await request({
          method: 'POST',
          path: '/api/orders',
          data: {
            items: this.data.items.map((item) => ({ id: item.id, quantity: item.quantity })),
            tableNo: 'A08',
            remark,
            requestId: this.orderRequestId
          }
        });
        this.createdOrderId = createdOrder.id;
      }

      const order = await request({ path: `/api/orders/${encodeURIComponent(this.createdOrderId)}` });
      const app = getApp();
      app.globalData.lastOrder = order;
      app.globalData.checkout = null;
      app.globalData.orderCompleted = true;

      try {
        wx.removeStorageSync('shiguang-cart');
      } catch (error) {
        console.warn('Unable to clear the submitted local cart.', error);
      }

      this.setData({
        submitted: true,
        submitting: false,
        order,
        orderNumber: order.orderNumber
      });
      wx.pageScrollTo({ scrollTop: 0, duration: 0 });
    } catch (error) {
      console.warn('Unable to submit or query order from API.', error);
      this.setData({ submitting: false, submitError: error.message || '订单提交失败，请重试' });
      wx.showToast({ title: '订单提交失败，请重试', icon: 'none' });
    }
  },

  returnToMenu() {
    wx.reLaunch({ url: '/pages/menu/menu' });
  }
});
