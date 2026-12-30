const { categories, dishes, getVisibleDishes } = require('../../utils/menu');
const { addItem, removeItem, getQuantity, getCartSummary } = require('../../utils/cart');

const CART_STORAGE_KEY = 'shiguang-cart';

Page({
  data: {
    statusBarHeight: 20,
    navigationBarHeight: 44,
    categories,
    activeCategory: 'recommended',
    sectionTitle: '店长推荐',
    searchKeyword: '',
    visibleDishes: [],
    listScrollTop: 0,
    cart: [],
    cartCount: 0,
    totalPrice: '0.00',
    cartVisible: false,
    detailVisible: false,
    selectedDish: null
  },

  onLoad() {
    const app = getApp();
    const cart = this.restoreCart();

    this.setData({
      statusBarHeight: app.globalData.statusBarHeight,
      navigationBarHeight: app.globalData.navigationBarHeight
    });
    this.refreshView(cart);
  },

  onShow() {
    const app = getApp();
    if (app.globalData.orderCompleted) {
      app.globalData.orderCompleted = false;
      this.refreshView([], { cartVisible: false, detailVisible: false });
    }
  },

  restoreCart() {
    try {
      const storedCart = wx.getStorageSync(CART_STORAGE_KEY);
      if (!Array.isArray(storedCart)) {
        return [];
      }

      return storedCart.reduce((cart, storedItem) => {
        if (!storedItem || typeof storedItem !== 'object') {
          return cart;
        }
        const dish = dishes.find((item) => item.id === storedItem.id);
        const quantity = Number(storedItem.quantity);
        if (dish && Number.isInteger(quantity) && quantity > 0) {
          cart.push({ ...dish, quantity });
        }
        return cart;
      }, []);
    } catch (error) {
      console.warn('Unable to restore the local cart.', error);
      return [];
    }
  },

  refreshView(cart, extraData = {}) {
    const activeCategory = extraData.activeCategory || this.data.activeCategory;
    const searchKeyword = extraData.searchKeyword !== undefined
      ? extraData.searchKeyword
      : this.data.searchKeyword;
    const visibleDishes = getVisibleDishes(activeCategory, searchKeyword).map((dish) => ({
      ...dish,
      quantity: getQuantity(cart, dish.id)
    }));
    const summary = getCartSummary(cart);
    const selectedDish = this.data.selectedDish
      ? { ...this.data.selectedDish, quantity: getQuantity(cart, this.data.selectedDish.id) }
      : null;

    this.setData({
      ...extraData,
      cart,
      cartCount: summary.count,
      totalPrice: summary.totalPrice,
      cartVisible: summary.count > 0 && (extraData.cartVisible !== undefined
        ? extraData.cartVisible
        : this.data.cartVisible),
      visibleDishes,
      selectedDish
    });

    try {
      wx.setStorageSync(CART_STORAGE_KEY, cart.map((item) => ({ id: item.id, quantity: item.quantity })));
    } catch (error) {
      console.warn('Unable to persist the local cart.', error);
    }
  },

  selectCategory(event) {
    const activeCategory = event.currentTarget.dataset.id;
    const category = categories.find((item) => item.id === activeCategory);
    if (!category || activeCategory === this.data.activeCategory) {
      return;
    }

    this.refreshView(this.data.cart, {
      activeCategory,
      searchKeyword: '',
      sectionTitle: category.name,
      listScrollTop: 0
    });
  },

  handleSearch(event) {
    const searchKeyword = event.detail.value;
    this.refreshView(this.data.cart, {
      searchKeyword,
      sectionTitle: searchKeyword.trim() ? '搜索结果' : this.getActiveCategoryName()
    });
  },

  clearSearch() {
    this.refreshView(this.data.cart, {
      searchKeyword: '',
      sectionTitle: this.getActiveCategoryName()
    });
  },

  getActiveCategoryName() {
    const category = categories.find((item) => item.id === this.data.activeCategory);
    return category ? category.name : '';
  },

  addDish(event) {
    const dish = dishes.find((item) => item.id === event.currentTarget.dataset.id);
    if (!dish) {
      return;
    }
    this.refreshView(addItem(this.data.cart, dish));
  },

  decreaseDish(event) {
    this.refreshView(removeItem(this.data.cart, event.currentTarget.dataset.id));
  },

  openDetail(event) {
    const dish = dishes.find((item) => item.id === event.currentTarget.dataset.id);
    if (!dish) {
      return;
    }

    this.setData({
      detailVisible: true,
      selectedDish: { ...dish, quantity: getQuantity(this.data.cart, dish.id) }
    });
  },

  closeDetail() {
    this.setData({ detailVisible: false });
  },

  openCart() {
    if (this.data.cartCount > 0) {
      this.setData({ cartVisible: true });
    }
  },

  closeCart() {
    this.setData({ cartVisible: false });
  },

  clearCart() {
    this.refreshView([], { cartVisible: false });
  },

  checkout() {
    if (!this.data.cartCount) {
      wx.showToast({ title: '请先选择喜欢的菜品', icon: 'none' });
      return;
    }

    getApp().globalData.checkout = {
      items: this.data.cart,
      count: this.data.cartCount,
      totalPrice: this.data.totalPrice
    };
    this.setData({ cartVisible: false, detailVisible: false });
    wx.navigateTo({ url: '/pages/order/order' });
  },

  preventClose() {},

  preventMove() {},

  onShareAppMessage() {
    return {
      title: '食光餐厅｜好好吃饭，从这里开始',
      path: '/pages/menu/menu'
    };
  }
});
