import { describe, it, expect, vi, afterEach } from 'vitest';

const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../../app');
const config = require('../../config');
const User = require('../../models/userModel');
const Produk = require('../../models/produkModel');
const { pemilik, pembeli, loginPemilik, loginPembeli } = require('../fixtures/users');
const { bikinProduk, daftarProduk, produkBaru } = require('../fixtures/produk');

async function loginSebagai(user, body) {
  vi.spyOn(User, 'cariByUsername').mockResolvedValue(user);
  const agent = request.agent(app);
  await agent.post('/auth/login').send(body).expect(200);
  return agent;
}

// foto yang sungguh tertulis ke disk oleh test unggah dibersihkan agar folder uploads tetap bersih
const fotoTerunggah = [];
afterEach(() => {
  while (fotoTerunggah.length) fs.rmSync(path.join(config.uploadDir, path.basename(fotoTerunggah.pop())), { force: true });
});

describe('Integration CRUD produk: Read (terbuka untuk semua)', () => {
  it('GET /api/produk -> daftar produk beserta jumlahnya', async () => {
    vi.spyOn(Produk, 'ambilSemua').mockResolvedValue(daftarProduk);
    const res = await request(app).get('/api/produk');
    expect(res.status).toBe(200);
    expect(res.body.sukses).toBe(true);
    expect(res.body.jumlah).toBe(3);
    expect(res.body.data[0].nama).toBe('Kripik Apel Malang 100 g');
  });

  it('GET /api/produk/:id -> detail satu produk', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(daftarProduk[0]);
    const res = await request(app).get('/api/produk/1');
    expect(res.status).toBe(200);
    expect(res.body.data.harga).toBe(28000);
  });

  it('GET /api/produk/:id yang tidak ada -> 404', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(null);
    const res = await request(app).get('/api/produk/999');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ sukses: false, pesan: 'Produk tidak ditemukan' });
  });

  it('GET /api/produk/abc (ID bukan angka) -> 404', async () => {
    const res = await request(app).get('/api/produk/abc');
    expect(res.status).toBe(404);
  });

  it('error database -> 500 JSON, bukan crash', async () => {
    vi.spyOn(Produk, 'ambilSemua').mockRejectedValue(new Error('koneksi putus'));
    const res = await request(app).get('/api/produk');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  });
});

describe('Integration CRUD produk: hak akses', () => {
  it.each([
    ['POST', '/api/produk'],
    ['PUT', '/api/produk/1'],
    ['DELETE', '/api/produk/1'],
  ])('%s %s tanpa login -> 401', async (metode, url) => {
    const res = await request(app)[metode.toLowerCase()](url).send(produkBaru);
    expect(res.status).toBe(401);
    expect(res.body.sukses).toBe(false);
  });

  it.each([
    ['POST', '/api/produk'],
    ['PUT', '/api/produk/1'],
    ['DELETE', '/api/produk/1'],
  ])('%s %s sebagai pembeli -> 403 dan database tidak disentuh', async (metode, url) => {
    const tambah = vi.spyOn(Produk, 'tambah');
    const hapus = vi.spyOn(Produk, 'hapus');
    const agent = await loginSebagai(pembeli, loginPembeli);
    const res = await agent[metode.toLowerCase()](url).send(produkBaru);
    expect(res.status).toBe(403);
    expect(tambah).not.toHaveBeenCalled();
    expect(hapus).not.toHaveBeenCalled();
  });
});

describe('Integration CRUD produk: Create', () => {
  it('pemilik menambah produk -> 201, userId diambil dari sesi (bukan dari klien)', async () => {
    const tambah = vi.spyOn(Produk, 'tambah').mockResolvedValue(bikinProduk({ id: 10 }));
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk').send({ ...produkBaru, userId: 999 });
    expect(res.status).toBe(201);
    expect(res.body.pesan).toBe('Produk berhasil ditambahkan');
    expect(tambah.mock.calls[0][0]).toMatchObject({ nama: 'Kripik Uji 100 g', harga: 15000, stok: 5, userId: 1 });
  });

  it('mendukung form multipart tanpa foto', async () => {
    vi.spyOn(Produk, 'tambah').mockResolvedValue(bikinProduk({ id: 11 }));
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk').field('nama', 'Kripik Form').field('harga', '12000').field('stok', '3');
    expect(res.status).toBe(201);
  });

  it('nama kosong -> 400 dan tidak disimpan', async () => {
    const tambah = vi.spyOn(Produk, 'tambah');
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk').send({ ...produkBaru, nama: '' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ sukses: false, pesan: 'Nama produk belum diisi' });
    expect(tambah).not.toHaveBeenCalled();
  });

  it('harga tidak valid -> 400', async () => {
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk').send({ ...produkBaru, harga: 'murah' });
    expect(res.status).toBe(400);
    expect(res.body.pesan).toContain('Harga harus berupa angka');
  });

  it('unggah foto valid (PNG) -> tersimpan ke /uploads dan path-nya masuk ke produk', async () => {
    const tambah = vi.spyOn(Produk, 'tambah').mockResolvedValue(bikinProduk({ id: 12 }));
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk').field('nama', 'Kripik Foto').field('harga', '12000').attach('foto', Buffer.from('png-palsu'), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    const foto = tambah.mock.calls[0][0].foto;
    expect(foto).toMatch(/^\/uploads\/\d+-\d+\.png$/);
    fotoTerunggah.push(foto);
    expect(fs.existsSync(path.join(config.uploadDir, path.basename(foto)))).toBe(true);
  });

  it('file bukan gambar ditolak 400', async () => {
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk').field('nama', 'X').field('harga', '1').attach('foto', Buffer.from('teks'), { filename: 'catatan.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
    expect(res.body.pesan).toMatch(/JPG, PNG, WEBP, atau GIF/);
  });

  it('foto lebih dari 2 MB ditolak 400', async () => {
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk').field('nama', 'X').field('harga', '1').attach('foto', Buffer.alloc(2 * 1024 * 1024 + 10), { filename: 'besar.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.pesan).toBe('Ukuran foto maksimal 2 MB');
  });
});

describe('Integration CRUD produk: Update', () => {
  it('pemilik mengubah harga dan stok -> 200 dengan data terbaru', async () => {
    const lama = bikinProduk();
    const update = vi.spyOn(lama, 'update');
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(lama);
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.put('/api/produk/1').send({ harga: 17500, stok: 8 });
    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalledWith({ harga: 17500, stok: 8 });
    expect(res.body.data).toMatchObject({ harga: 17500, stok: 8, nama: 'Kripik Apel Malang 100 g' });
  });

  it('produk tidak ada -> 404', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(null);
    const agent = await loginSebagai(pemilik, loginPemilik);
    expect((await agent.put('/api/produk/999').send({ harga: 1 })).status).toBe(404);
  });

  it('data tidak valid -> 400', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(bikinProduk());
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.put('/api/produk/1').send({ stok: -3 });
    expect(res.status).toBe(400);
  });
});

describe('Integration CRUD produk: Delete', () => {
  it('pemilik menghapus produk -> 200', async () => {
    const hapus = vi.spyOn(Produk, 'hapus').mockResolvedValue(bikinProduk());
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.delete('/api/produk/1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sukses: true, pesan: 'Produk berhasil dihapus' });
    expect(hapus).toHaveBeenCalledWith(1);
  });

  it('produk tidak ada -> 404', async () => {
    vi.spyOn(Produk, 'hapus').mockResolvedValue(null);
    const agent = await loginSebagai(pemilik, loginPemilik);
    expect((await agent.delete('/api/produk/999')).status).toBe(404);
  });
});
