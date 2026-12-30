const { getCartSummary } = require('../../utils/cart');

Page({
  data: {
    statusBarHeight: 20,
    navigationBarHeight: 44,
    items: [],
    count: 0,
    totalPrice: '0.00',
    remark: '',
    quickRemarks: [
      { label: '少油少盐', selected: false },
      { label: '不要香菜', selected: false },
      { label: '尽快上餐', selected: false }
    ],
    submitted: false,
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
      totalPrice: summary.totalPrice
    });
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

  submitOrder() {
    if (!this.data.items.length || this.data.submitted) {
      return;
    }

    const quickRemarks = this.data.quickRemarks
      .filter((item) => item.selected)
      .map((item) => item.label);
    const orderNumber = `SG${Date.now().toString().slice(-8)}`;

    // This is a front-end demo: persist only the locally assembled order snapshot.
    getApp().globalData.lastOrder = {
      orderNumber,
      items: this.data.items,
      remarks: quickRemarks.concat(this.data.remark.trim() ? [this.data.remark.trim()] : [])
    };
    getApp().globalData.checkout = null;
    getApp().globalData.orderCompleted = true;

    try {
      wx.removeStorageSync('shiguang-cart');
    } catch (error) {
      console.warn('Unable to clear the submitted local cart.', error);
    }

    this.setData({ submitted: true, orderNumber });
    wx.pageScrollTo({ scrollTop: 0, duration: 0 });
  },

  returnToMenu() {
    wx.reLaunch({ url: '/pages/menu/menu' });
  }
});
