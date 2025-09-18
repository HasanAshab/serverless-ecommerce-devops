// Product types
const { Product } = require('./product');

// Cart types
const { Cart, CartItem } = require('./cart');

// Order types
const { Order, OrderItem, CustomerInfo, OrderStatus } = require('./order');

module.exports = {
  Product,
  Cart,
  CartItem,
  Order,
  OrderItem,
  CustomerInfo,
  OrderStatus
};