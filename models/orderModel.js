const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Order = sequelize.define('Order', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  kode: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  namaPelanggan: { type: DataTypes.STRING(120), allowNull: false, field: 'nama_pelanggan' },
  alamat: { type: DataTypes.TEXT, allowNull: false },
  catatan: { type: DataTypes.TEXT, allowNull: true },
  items: { type: DataTypes.JSONB, allowNull: false },
  total: { type: DataTypes.INTEGER, allowNull: false },
  status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'Menunggu konfirmasi' },
  userId: { type: DataTypes.INTEGER, allowNull: true, field: 'user_id' },
}, { tableName: 'orders', timestamps: true, underscored: true });

module.exports = Order;
