const { Order, Produk } = require('../models');
const config = require('../config');
const { bungkus } = require('../utils/http');
const { notifikasiAdmin, escapeHtml } = require('../services/telegram.service');

function buatKodePesanan() {
  const waktu = new Date();
  const tanggal = waktu.toISOString().slice(0, 10).replace(/-/g, '');
  const acak = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `KP-${tanggal}-${acak}`;
}

// POST /api/checkout: mencatat permintaan pesanan sebelum mengarahkan pembeli ke WhatsApp.
exports.checkout = bungkus(async (req, res) => {
  const nama = String(req.body.nama || '').trim();
  const alamat = String(req.body.alamat || '').trim();
  const catatan = String(req.body.catatan || '').trim();
  const items = req.body.items;

  if (!nama || nama.length > 120 || !alamat || alamat.length > 1000) {
    return res.status(400).json({ sukses: false, pesan: 'Nama (maks. 120 karakter) dan alamat (maks. 1000 karakter) wajib diisi.' });
  }
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) {
    return res.status(400).json({ sukses: false, pesan: 'Keranjang tidak valid.' });
  }

  const ringkas = [];
  let total = 0;
  for (const item of items) {
    const id = Number(item && item.id);
    const qty = Number(item && item.qty);
    if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(qty) || qty < 1 || qty > 1000) {
      return res.status(400).json({ sukses: false, pesan: 'Item atau jumlah pesanan tidak valid.' });
    }
    const produk = await Produk.ambilById(id);
    if (!produk) return res.status(400).json({ sukses: false, pesan: `Produk dengan ID ${id} tidak ditemukan.` });
    if (qty > produk.stok) return res.status(400).json({ sukses: false, pesan: `Stok ${produk.nama} tidak mencukupi. Stok tersedia: ${produk.stok}.` });
    ringkas.push({ id: produk.id, nama: produk.nama, harga: produk.harga, qty, subtotal: produk.harga * qty });
    total += produk.harga * qty;
  }

  const pesanan = await Order.create({
    kode: buatKodePesanan(),
    namaPelanggan: nama,
    alamat,
    catatan: catatan || null,
    items: ringkas,
    total,
    userId: req.session.user.id,
  });

  const daftar = ringkas.map((item) => `• ${escapeHtml(item.nama)} × ${item.qty} — Rp${item.subtotal.toLocaleString('id-ID')}`).join('\\n');
  await notifikasiAdmin(
    `🛒 <b>Permintaan pesanan baru</b>\\nKode: <b>${pesanan.kode}</b>\\nPelanggan: ${escapeHtml(nama)}\\n\\n${daftar}\\n\\nTotal: <b>Rp${total.toLocaleString('id-ID')}</b>\\nAlamat: ${escapeHtml(alamat)}\\nStatus: ${escapeHtml(pesanan.status)}`
  );

  const pesanWa = [
    `Halo, saya ingin melanjutkan pesanan ${pesanan.kode} dari KripikPintar:`,
    '',
    ...ringkas.map((item, i) => `${i + 1}. ${item.nama} x${item.qty} = Rp${item.subtotal.toLocaleString('id-ID')}`),
    '',
    `Total: Rp${total.toLocaleString('id-ID')}`,
    `Nama: ${nama}`,
    `Alamat: ${alamat}`,
    catatan ? `Catatan: ${catatan}` : '',
    '',
    'Mohon konfirmasi pesanan, stok, ongkir, dan pembayaran. Terima kasih!',
  ].filter(Boolean).join('\\n');

  res.status(201).json({
    sukses: true,
    pesan: 'Permintaan pesanan berhasil dicatat. Lanjutkan konfirmasi melalui WhatsApp.',
    data: { kode: pesanan.kode, status: pesanan.status },
    whatsappUrl: `https://wa.me/${config.whatsappNomor}?text=${encodeURIComponent(pesanWa)}`,
  });
});

// Data pesanan hanya dibaca oleh bot admin melalui service.
