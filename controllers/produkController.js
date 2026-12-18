// Endpoint CRUD produk. Query database ada di models/produkModel.js
const fs = require('fs');
const path = require('path');
const config = require('../config');
const Produk = require('../models/produkModel');
const { bungkus, idValid } = require('../utils/http');

const { notifikasiAdmin, escapeHtml } =
  require('../services/telegram.service');

// Menghapus file foto lama dari folder uploads (aman jika file tidak ada)
function hapusFile(pathFoto) {
  if (!pathFoto || !pathFoto.startsWith('/uploads/')) return;
  fs.unlink(path.join(config.uploadDir, path.basename(pathFoto)), () => {});
}

// Batas atas harus di bawah batas INTEGER PostgreSQL (2.147.483.647) agar tidak berakhir sebagai error 500
const MAKS_HARGA = 100000000; // Rp 100 juta per kemasan
const MAKS_STOK = 1000000;

// Hanya menerima bilangan bulat biasa: angka (28000) atau teks digit ("28000").
// Menolak notasi aneh yang diam-diam dikonversi JavaScript: "1e3", "0x10", [1000], true, 1e30.
function angkaBulat(nilai) {
  if (typeof nilai === 'number') return Number.isSafeInteger(nilai) && nilai >= 0 ? nilai : NaN;
  if (typeof nilai === 'string' && /^\d{1,15}$/.test(nilai.trim())) return Number(nilai.trim());
  return NaN;
}

const teksOpsional = (v) => {
  if (v === undefined) return undefined;
  const t = String(v).trim();
  return t === '' ? null : t;
};

// wajib = true untuk POST (nama dan harga harus ada), false untuk PUT (hanya field yang dikirim)
function validasi(body, wajib) {
  const data = {};

  if (wajib || body.nama !== undefined) {
    if (body.nama !== undefined && typeof body.nama !== 'string') return { pesan: 'Nama produk harus berupa teks' };
    const nama = String(body.nama || '').trim();
    if (!nama) return { pesan: 'Nama produk belum diisi' };
    if (nama.length > 120) return { pesan: 'Nama produk maksimal 120 karakter' };
    data.nama = nama;
  }
  if (wajib || body.harga !== undefined) {
    if (body.harga === undefined || body.harga === null || String(body.harga).trim() === '') return { pesan: 'Harga belum diisi' };
    const harga = angkaBulat(body.harga);
    if (Number.isNaN(harga)) return { pesan: 'Harga harus berupa angka bulat 0 atau lebih' };
    if (harga > MAKS_HARGA) return { pesan: 'Harga maksimal Rp 100.000.000' };
    data.harga = harga;
  }
  if (body.stok !== undefined || wajib) {
    const kosong = body.stok === null || (typeof body.stok === 'string' && body.stok.trim() === '');
    const stok = kosong ? 0 : angkaBulat(body.stok ?? 0);
    if (Number.isNaN(stok)) return { pesan: 'Stok harus berupa angka bulat 0 atau lebih' };
    if (stok > MAKS_STOK) return { pesan: 'Stok maksimal 1.000.000' };
    data.stok = stok;
  }
  for (const kolom of ['kategori', 'deskripsi', 'keunggulan', 'targetPembeli']) {
    const nilai = teksOpsional(body[kolom]);
    if (nilai !== undefined) data[kolom] = nilai;
  }
  if (data.kategori === null) delete data.kategori; // kategori tidak boleh kosong, pakai bawaan
  return { data };
}

// GET /api/produk
exports.daftar = bungkus(async (req, res) => {
  const data = await Produk.ambilSemua();
  res.json({ sukses: true, jumlah: data.length, data });
});

// GET /api/produk/:id
exports.detail = bungkus(async (req, res) => {
  const id = idValid(req.params.id);
  const produk = id && (await Produk.ambilById(id));
  if (!produk) return res.status(404).json({ sukses: false, pesan: 'Produk tidak ditemukan' });
  res.json({ sukses: true, data: produk });
});

// POST /api/produk
exports.tambah = bungkus(async (req, res) => {
  const { data, pesan } = validasi(req.body, true);

  if (pesan) {
    if (req.file) hapusFile('/uploads/' + req.file.filename);
    return res.status(400).json({ sukses: false, pesan });
  }

  data.userId = req.session.user.id;

  if (req.file) {
    data.foto = '/uploads/' + req.file.filename;
  }

  const baru = await Produk.tambah(data);

  // Kirim notifikasi Telegram setelah produk berhasil disimpan
  await notifikasiAdmin(
    `🆕 <b>PRODUK BARU DITAMBAHKAN</b>\n\n` +
    `Nama Produk: ${escapeHtml(baru.nama)}\n` +
    `Harga: Rp${Number(baru.harga).toLocaleString('id-ID')}\n` +
    `Stok: ${baru.stok}\n` +
    `Status: Berhasil ditambahkan`
  );

  res.status(201).json({
    sukses: true,
    pesan: 'Produk berhasil ditambahkan',
    data: baru
  });
}); // INI PENUTUP YANG TADI KURANG
// PUT /api/produk/:id
exports.ubah = bungkus(async (req, res) => {
  const id = idValid(req.params.id);
  const lama = id && (await Produk.ambilById(id));
  if (!lama) {
    if (req.file) hapusFile('/uploads/' + req.file.filename);
    return res.status(404).json({ sukses: false, pesan: 'Produk tidak ditemukan' });
  }

  const { data, pesan } = validasi(req.body, false);
  if (pesan) {
    if (req.file) hapusFile('/uploads/' + req.file.filename);
    return res.status(400).json({ sukses: false, pesan });
  }
  if (req.file) {
    data.foto = '/uploads/' + req.file.filename;
    hapusFile(lama.foto);
  }

  const baru = await lama.update(data);
  res.json({ sukses: true, pesan: 'Produk berhasil diperbarui', data: baru });
});

// DELETE /api/produk/:id
exports.hapus = bungkus(async (req, res) => {
  const id = idValid(req.params.id);
  const terhapus = id && (await Produk.hapus(id));
  if (!terhapus) return res.status(404).json({ sukses: false, pesan: 'Produk tidak ditemukan' });
  hapusFile(terhapus.foto);
  res.json({ sukses: true, pesan: 'Produk berhasil dihapus' });
});