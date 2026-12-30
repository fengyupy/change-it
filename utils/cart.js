function findIndex(cart, dishId) {
  return cart.findIndex((item) => item.id === dishId);
}

function addItem(cart, dish) {
  if (!dish || typeof dish.id !== 'string' || !Number.isInteger(dish.price) || dish.price < 0) {
    throw new TypeError('A dish with an id and a non-negative integer cent price is required.');
  }

  const index = findIndex(cart, dish.id);
  if (index === -1) {
    return cart.concat({ ...dish, quantity: 1 });
  }

  return cart.map((item, itemIndex) => (
    itemIndex === index ? { ...item, quantity: item.quantity + 1 } : item
  ));
}

function removeItem(cart, dishId) {
  const index = findIndex(cart, dishId);
  if (index === -1) {
    return cart.slice();
  }

  if (cart[index].quantity > 1) {
    return cart.map((item, itemIndex) => (
      itemIndex === index ? { ...item, quantity: item.quantity - 1 } : item
    ));
  }

  return cart.filter((item) => item.id !== dishId);
}

function getQuantity(cart, dishId) {
  const item = cart.find((entry) => entry.id === dishId);
  return item ? item.quantity : 0;
}

function getCartSummary(cart) {
  const summary = cart.reduce((result, item) => ({
    count: result.count + item.quantity,
    totalCents: result.totalCents + item.price * item.quantity
  }), { count: 0, totalCents: 0 });

  return {
    ...summary,
    totalPrice: (summary.totalCents / 100).toFixed(2)
  };
}

module.exports = {
  addItem,
  removeItem,
  getQuantity,
  getCartSummary
};
