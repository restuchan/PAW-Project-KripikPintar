const sequelize = require('../config/database');
const User = require('./userModel');
const Produk = require('./produkModel');
const Caption = require('./captionModel');
const Order = require('./orderModel');

// Relasi antar tabel
User.hasMany(Produk, { foreignKey: 'userId', onDelete: 'SET NULL' });
Produk.belongsTo(User, { foreignKey: 'userId' });
Produk.hasMany(Caption, { foreignKey: 'produkId', onDelete: 'CASCADE' });
Caption.belongsTo(Produk, { foreignKey: 'produkId' });
User.hasMany(Order, { foreignKey: 'userId', onDelete: 'SET NULL' });
Order.belongsTo(User, { foreignKey: 'userId' });

module.exports = { sequelize, User, Produk, Caption, Order };
