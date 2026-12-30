App({
  globalData: {
    statusBarHeight: 20,
    navigationBarHeight: 44,
    checkout: null,
    lastOrder: null,
    orderCompleted: false
  },

  onLaunch() {
    try {
      const windowInfo = wx.getWindowInfo();
      const menuButton = wx.getMenuButtonBoundingClientRect();
      const navigationBarHeight = menuButton.top + menuButton.height + (menuButton.top - windowInfo.statusBarHeight);

      this.globalData.statusBarHeight = windowInfo.statusBarHeight;
      this.globalData.navigationBarHeight = navigationBarHeight;
    } catch (error) {
      // Older base libraries use the safe defaults defined above.
      console.warn('Unable to read capsule metrics, using default navigation size.', error);
    }
  }
});
