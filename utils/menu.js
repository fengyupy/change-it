const categories = [
  { id: 'recommended', name: '店长推荐', icon: '荐' },
  { id: 'signature', name: '人气招牌', icon: '火' },
  { id: 'main', name: '能量主食', icon: '食' },
  { id: 'snack', name: '轻食小食', icon: '轻' },
  { id: 'dessert', name: '甜点时刻', icon: '甜' },
  { id: 'drinks', name: '咖啡饮品', icon: '饮' }
];

const dishes = [
  {
    id: 'beef-burger',
    category: 'signature',
    name: '厚汁安格斯牛肉堡',
    description: '鲜嫩牛肉饼 · 车达芝士 · 酸黄瓜',
    detail: '现煎安格斯牛肉饼搭配融化车达芝士，加入爽口酸黄瓜与秘制的烟熏酱汁，外层面包松软微脆。',
    price: 3800,
    originalPrice: 4200,
    priceText: '38',
    originalPriceText: '42',
    monthlySales: 326,
    tag: '招牌必点',
    image: '/assets/images/burger.jpg',
    recommended: true
  },
  {
    id: 'mushroom-pizza',
    category: 'signature',
    name: '黑松露菌菇披萨',
    description: '三种菌菇 · 马苏里拉 · 黑松露酱',
    detail: '薄脆饼底铺满三种时令菌菇与马苏里拉芝士，出炉后点缀黑松露酱，菌香浓郁，口感丰富。',
    price: 5200,
    priceText: '52',
    monthlySales: 218,
    tag: '主厨推荐',
    image: '/assets/images/pizza.jpg',
    recommended: true
  },
  {
    id: 'teriyaki-rice',
    category: 'main',
    name: '照烧鸡腿能量碗',
    description: '去骨鸡腿 · 溏心蛋 · 时令蔬菜',
    detail: '鲜嫩去骨鸡腿慢煎至焦香，搭配溏心蛋、时令蔬菜和香软米饭，照烧汁咸甜适口。',
    price: 3600,
    priceText: '36',
    monthlySales: 402,
    tag: '销量 No.1',
    image: '/assets/images/rice.jpg',
    recommended: true
  },
  {
    id: 'tomato-pasta',
    category: 'main',
    name: '奶油菌菇意面',
    description: '时令菌菇 · 奶油 · 帕玛森芝士',
    detail: '时令菌菇煎至焦香，与轻盈奶油酱一起裹住意面，最后撒上帕玛森芝士，奶香与菌香交融。',
    price: 4200,
    priceText: '42',
    monthlySales: 168,
    image: '/assets/images/pasta.jpg',
    recommended: false
  },
  {
    id: 'steak',
    category: 'main',
    name: '香草慢烤牛肋排',
    description: '谷饲牛肋排 · 烤时蔬 · 黑椒汁',
    detail: '精选谷饲牛肋排，以香草腌制后慢烤至浓香软嫩，搭配烤时蔬和经典黑椒汁，适合慢慢享用。',
    price: 8800,
    priceText: '88',
    monthlySales: 96,
    tag: '限时供应',
    image: '/assets/images/steak.jpg',
    recommended: true
  },
  {
    id: 'shrimp-salad',
    category: 'snack',
    name: '牛油果时蔬沙拉',
    description: '牛油果 · 鹰嘴豆 · 混合生菜',
    detail: '绵密牛油果搭配鹰嘴豆和多种新鲜蔬菜，配以清爽油醋汁，轻盈也有满足感。',
    price: 3200,
    priceText: '32',
    monthlySales: 145,
    tag: '清爽低负担',
    image: '/assets/images/salad.jpg',
    recommended: false
  },
  {
    id: 'truffle-fries',
    category: 'snack',
    name: '黑松露帕玛森薯条',
    description: '粗切薯条 · 帕玛森 · 黑松露蛋黄酱',
    detail: '粗切薯条炸至外酥里糯，撒上帕玛森芝士碎，搭配黑松露蛋黄酱，适合与朋友分享。',
    price: 2600,
    priceText: '26',
    monthlySales: 236,
    image: '/assets/images/fries.jpg',
    recommended: false
  },
  {
    id: 'tiramisu',
    category: 'dessert',
    name: '焦糖巧克力蛋糕',
    description: '巧克力蛋糕 · 香草冰淇淋 · 焦糖酱',
    detail: '浓郁巧克力蛋糕搭配冰凉香草冰淇淋，淋上细腻焦糖酱，一勺尝到冷热交融的甜蜜。',
    price: 2800,
    priceText: '28',
    monthlySales: 189,
    tag: '今日甜点',
    image: '/assets/images/dessert.jpg',
    recommended: true
  },
  {
    id: 'latte',
    category: 'drinks',
    name: '燕麦拿铁',
    description: '浓缩咖啡 · 燕麦奶 · 坚果香',
    detail: '新鲜萃取浓缩咖啡与丝滑燕麦奶融合，带有自然谷物和坚果香。可选热饮或冰饮。',
    price: 2400,
    priceText: '24',
    monthlySales: 280,
    image: '/assets/images/coffee.jpg',
    recommended: false
  },
  {
    id: 'lemon-tea',
    category: 'drinks',
    name: '手打香水柠檬茶',
    description: '香水柠檬 · 茉莉绿茶 · 清爽解腻',
    detail: '香水柠檬现切手打，融入清冽茉莉绿茶，果香鲜明，清爽解腻。默认正常冰、七分糖。',
    price: 1800,
    priceText: '18',
    monthlySales: 356,
    tag: '清爽搭档',
    image: '/assets/images/lemonade.jpg',
    recommended: true
  }
];

function getVisibleDishes(activeCategory, keyword, sourceDishes = dishes) {
  const normalizedKeyword = keyword.trim().toLowerCase();

  if (normalizedKeyword) {
    return sourceDishes.filter((dish) => (
      `${dish.name} ${dish.description}`.toLowerCase().includes(normalizedKeyword)
    ));
  }

  if (activeCategory === 'recommended') {
    return sourceDishes.filter((dish) => dish.recommended);
  }

  return sourceDishes.filter((dish) => dish.category === activeCategory);
}

module.exports = {
  categories,
  dishes,
  getVisibleDishes
};
