import { describe, it, expect, vi } from 'vitest';

const request = require('supertest');
const app = require('../../app');
const User = require('../../models/userModel');
const Produk = require('../../models/produkModel');
const Caption = require('../../models/captionModel');
const { pemilik, pembeli, loginPemilik, loginPembeli } = require('../fixtures/users');
const { apel, daftarProduk } = require('../fixtures/produk');

async function loginSebagai(user, body) {
  vi.spyOn(User, 'cariByUsername').mockResolvedValue(user);
  const agent = request.agent(app);
  await agent.post('/auth/login').send(body).expect(200);
  return agent;
}

describe('Integration halaman: status dan penanganan error', () => {
  it('GET /api/status -> server hidup', async () => {
    const res = await request(app).get('/api/status');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', aplikasi: 'KripikPintar' });
  });

  it('alamat halaman yang tidak ada -> 404', async () => {
    const res = await request(app).get('/halaman-tidak-ada');
    expect(res.status).toBe(404);
  });

  it('endpoint API yang tidak ada -> 404 berformat JSON', async () => {
    const res = await request(app).get('/api/tidak-ada');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ sukses: false, pesan: 'Endpoint tidak ditemukan' });
  });

  it('file statis (JavaScript frontend) dilayani', async () => {
    const res = await request(app).get('/js/umum.js');
    expect(res.status).toBe(200);
    expect(res.type).toMatch(/javascript/);
  });

  it('error saat merender Beranda -> 500 halaman biasa, bukan crash', async () => {
    vi.spyOn(Produk, 'ambilSemua').mockRejectedValue(new Error('db mati'));
    const agent = await loginSebagai(pembeli, loginPembeli);
    const res = await agent.get('/');
    expect(res.status).toBe(500);
    expect(res.text).toBe('Terjadi kesalahan pada server');
  });
});

describe('Integration halaman: Beranda berbeda untuk tiap peran', () => {
  it('belum login -> dialihkan ke /auth/login', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/auth/login');
  });

  it('pemilik: melihat produk dari database, tombol hapus, tanpa keranjang', async () => {
    vi.spyOn(Produk, 'ambilSemua').mockResolvedValue(daftarProduk);
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Kripik Apel Malang 100 g');
    expect(res.text).toContain('Rp 28.000');
    expect(res.text).toContain('data-hapus');
    expect(res.text).not.toContain('id="tombol-keranjang"');
  });

  it('pembeli: ada keranjang dan tombol tambah, tanpa tombol hapus', async () => {
    vi.spyOn(Produk, 'ambilSemua').mockResolvedValue(daftarProduk);
    const agent = await loginSebagai(pembeli, loginPembeli);
    const res = await agent.get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="tombol-keranjang"');
    expect(res.text).toContain('data-tambah');
    expect(res.text).not.toContain('data-hapus');
  });

  it('produk dengan stok 0 tetap tampil', async () => {
    vi.spyOn(Produk, 'ambilSemua').mockResolvedValue(daftarProduk);
    const agent = await loginSebagai(pembeli, loginPembeli);
    expect((await agent.get('/')).text).toContain('Kripik Melon 100 g');
  });

  it('data produk di halaman tidak dapat disisipi skrip (HTML di-escape)', async () => {
    vi.spyOn(Produk, 'ambilSemua').mockResolvedValue([{ ...apel, nama: '<script>alert(1)</script>', toJSON: () => ({ ...apel.toJSON(), nama: '<script>alert(1)</script>' }) }]);
    const agent = await loginSebagai(pembeli, loginPembeli);
    const res = await agent.get('/');
    expect(res.text).not.toContain('<script>alert(1)</script>');
    expect(res.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});

describe('Integration halaman: form produk dan halaman caption (khusus pemilik)', () => {
  it('pembeli membuka /produk/baru -> dialihkan ke Beranda', async () => {
    const agent = await loginSebagai(pembeli, loginPembeli);
    const res = await agent.get('/produk/baru');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/');
  });

  it('belum login membuka /produk/baru -> ke /auth/login', async () => {
    expect((await request(app).get('/produk/baru')).headers.location).toBe('/auth/login');
  });

  it('pemilik membuka form tambah produk -> 200 dengan form', async () => {
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.get('/produk/baru');
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="form-produk"');
  });

  it('pemilik membuka form ubah -> terisi data produk dari database', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(apel);
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.get('/produk/1/edit');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Kripik Apel Malang 100 g');
  });

  it.each([['/produk/999/edit', null], ['/produk/abc/edit', null], ['/produk/999/caption', null]])(
    'produk tidak ditemukan (%s) -> dialihkan ke Beranda',
    async (url) => {
      vi.spyOn(Produk, 'ambilById').mockResolvedValue(null);
      const agent = await loginSebagai(pemilik, loginPemilik);
      const res = await agent.get(url);
      expect(res.status).toBe(302);
      expect(res.headers.location).toBe('/');
    }
  );

  it('halaman Hasil Caption menampilkan produk dan riwayat caption', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(apel);
    const baris = { id: 1, teks: 'Caption lama tersimpan', createdAt: new Date('2026-11-01T10:00:00Z') };
    vi.spyOn(Caption, 'riwayatProduk').mockResolvedValue([{ ...baris, toJSON: () => baris }]); // meniru objek Sequelize
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.get('/produk/1/caption');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Kripik Apel Malang 100 g');
    expect(res.text).toContain('Caption lama tersimpan');
  });

  it('pembeli membuka halaman caption -> dialihkan ke Beranda', async () => {
    const agent = await loginSebagai(pembeli, loginPembeli);
    expect((await agent.get('/produk/1/caption')).headers.location).toBe('/');
  });
});
