import { describe, it, expect, vi } from 'vitest';

const request = require('supertest');
const app = require('../../app');
const User = require('../../models/userModel');
const Produk = require('../../models/produkModel');
const { pemilik, pembeli, bikinUser, loginPemilik, loginPembeli, daftarBaru } = require('../fixtures/users');
const { daftarProduk } = require('../fixtures/produk');

describe('Integration: alur login  (request -> validasi -> cari user -> verifikasi password -> response)', () => {
  it('login pemilik berhasil: 200, data pengguna, dan cookie sesi dibuat', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(pemilik);
    const res = await request(app).post('/auth/login').send(loginPemilik);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sukses: true, pesan: 'Login berhasil', data: { id: 1, username: 'pemilik', role: 'pemilik' } });
    expect(res.headers['set-cookie'].join(';')).toContain('connect.sid');
  });

  it('login pembeli berhasil', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(pembeli);
    const res = await request(app).post('/auth/login').send(loginPembeli);
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('pembeli');
  });

  it('mencari user berdasarkan username yang dikirim (sudah dipangkas)', async () => {
    const cari = vi.spyOn(User, 'cariByUsername').mockResolvedValue(pemilik);
    await request(app).post('/auth/login').send({ ...loginPemilik, username: '  pemilik  ' });
    expect(cari).toHaveBeenCalledWith('pemilik');
  });

  it('password salah -> 401 dan tidak ada cookie sesi', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(bikinUser({ cocokPassword: async () => false }));
    const res = await request(app).post('/auth/login').send(loginPemilik);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ sukses: false, pesan: 'Username atau password salah' });
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('username tidak ditemukan -> 401 dengan pesan yang sama (tidak membocorkan akun)', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(null);
    const res = await request(app).post('/auth/login').send(loginPemilik);
    expect(res.status).toBe(401);
    expect(res.body.pesan).toBe('Username atau password salah');
  });

  it('peran tidak sesuai akun -> 403', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(pembeli);
    const res = await request(app).post('/auth/login').send({ ...loginPembeli, role: 'pemilik' });
    expect(res.status).toBe(403);
    expect(res.body.pesan).toContain('terdaftar sebagai Pembeli');
  });

  it.each([
    ['body kosong', {}],
    ['tanpa password', { username: 'pemilik', role: 'pemilik' }],
    ['peran tidak dikenal', { username: 'pemilik', password: 'x', role: 'admin' }],
  ])('input tidak valid (%s) -> 400 dan database tidak diquery', async (_nama, body) => {
    const cari = vi.spyOn(User, 'cariByUsername');
    const res = await request(app).post('/auth/login').send(body);
    expect(res.status).toBe(400);
    expect(cari).not.toHaveBeenCalled();
  });

  it('form HTML berhasil -> 302 ke Beranda', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(pemilik);
    const res = await request(app).post('/auth/login').type('form').send(loginPemilik);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/');
  });

  it('form HTML gagal -> halaman login ditampilkan ulang beserta pesan error', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(null);
    const res = await request(app).post('/auth/login').type('form').send(loginPemilik);
    expect(res.status).toBe(401);
    expect(res.type).toBe('text/html');
    expect(res.text).toContain('Username atau password salah');
  });
});

describe('Integration: pendaftaran (khusus pembeli)', () => {
  it('berhasil: 201 dan akun dibuat dengan peran pembeli', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(null);
    const buat = vi.spyOn(User, 'buat').mockResolvedValue(pembeli);
    const res = await request(app).post('/auth/register').send(daftarBaru);
    expect(res.status).toBe(201);
    expect(buat).toHaveBeenCalledWith({ ...daftarBaru, role: 'pembeli' });
  });

  it('peran pemilik yang dikirim penyerang diabaikan server', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(null);
    const buat = vi.spyOn(User, 'buat').mockResolvedValue(pembeli);
    await request(app).post('/auth/register').send({ ...daftarBaru, role: 'pemilik' });
    expect(buat.mock.calls[0][0].role).toBe('pembeli');
  });

  it('username sudah dipakai -> 409', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(pembeli);
    const buat = vi.spyOn(User, 'buat');
    const res = await request(app).post('/auth/register').send(daftarBaru);
    expect(res.status).toBe(409);
    expect(buat).not.toHaveBeenCalled();
  });

  it.each([
    ['username terlalu pendek', { username: 'ab', password: 'rahasia1' }],
    ['password terlalu pendek', { username: 'budi_01', password: '123' }],
  ])('%s -> 400', async (_nama, body) => {
    const res = await request(app).post('/auth/register').send(body);
    expect(res.status).toBe(400);
  });

  it('form HTML berhasil -> 302 ke halaman login membawa pesan sukses', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(null);
    vi.spyOn(User, 'buat').mockResolvedValue(pembeli);
    const res = await request(app).post('/auth/register').type('form').send(daftarBaru);
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/^\/auth\/login\?sukses=/);
  });
});

describe('Integration: halaman login/daftar dan sesi', () => {
  it('GET /auth/login dan /auth/register menampilkan halaman HTML', async () => {
    const login = await request(app).get('/auth/login');
    const daftar = await request(app).get('/auth/register');
    expect(login.status).toBe(200);
    expect(daftar.status).toBe(200);
    expect(login.type).toBe('text/html');
  });

  it('alur penuh: belum login ditolak -> login -> halaman terbuka -> logout -> ditolak lagi', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(pembeli);
    vi.spyOn(Produk, 'ambilSemua').mockResolvedValue(daftarProduk);
    const agent = request.agent(app);

    expect((await agent.get('/')).headers.location).toBe('/auth/login'); // 1. belum login
    await agent.post('/auth/login').send(loginPembeli).expect(200); //      2. login
    expect((await agent.get('/')).status).toBe(200); //                     3. halaman terbuka
    const keluar = await agent.post('/auth/logout').set('Accept', 'application/json');
    expect(keluar.body).toEqual({ sukses: true, pesan: 'Logout berhasil' }); // 4. logout
    expect((await agent.get('/')).headers.location).toBe('/auth/login'); //  5. sesi sudah hilang
  });

  it('pengguna yang sudah login membuka /auth/login -> dialihkan ke Beranda', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(pemilik);
    const agent = request.agent(app);
    await agent.post('/auth/login').send(loginPemilik);
    const res = await agent.get('/auth/login');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/');
  });
});
