import { describe, it, expect, vi } from 'vitest';

const controller = require('../../../controllers/authController');
const User = require('../../../models/userModel');
const { pemilik, pembeli, bikinUser } = require('../../fixtures/users');

const bikinRes = () => ({
  status: vi.fn().mockReturnThis(),
  json: vi.fn().mockReturnThis(),
  render: vi.fn(),
  redirect: vi.fn(),
  clearCookie: vi.fn(),
});
// json = true meniru permintaan API (Postman/fetch), false meniru form HTML biasa
const bikinReq = ({ body = {}, session = {}, json = false, query = {} } = {}) => ({
  body,
  query,
  session: { regenerate: (cb) => cb(null), destroy: (cb) => cb(), ...session },
  originalUrl: json ? '/api/auth' : '/auth/x',
  is: () => false,
  get: () => '',
});

describe('halaman login dan daftar', () => {
  it('menampilkan form Masuk, lengkap dengan pesan sukses dari query', () => {
    const res = bikinRes();
    controller.halamanLogin(bikinReq({ query: { sukses: 'Pendaftaran berhasil' } }), res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.render).toHaveBeenCalledWith('auth/index', expect.objectContaining({ aktif: 'masuk', sukses: 'Pendaftaran berhasil', error: null }));
  });

  it('menampilkan form Daftar', () => {
    const res = bikinRes();
    controller.halamanDaftar(bikinReq(), res);
    expect(res.render).toHaveBeenCalledWith('auth/index', expect.objectContaining({ aktif: 'daftar' }));
  });

  it('pengguna yang sudah login langsung dialihkan ke Beranda', () => {
    const res1 = bikinRes();
    controller.halamanLogin(bikinReq({ session: { user: { id: 1 } } }), res1);
    expect(res1.redirect).toHaveBeenCalledWith('/');
    const res2 = bikinRes();
    controller.halamanDaftar(bikinReq({ session: { user: { id: 1 } } }), res2);
    expect(res2.redirect).toHaveBeenCalledWith('/');
  });
});

describe('authController.daftar (hanya akun pembeli)', () => {
  it('berhasil (JSON): akun dibuat dengan peran pembeli dan balasan 201', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(null);
    const buat = vi.spyOn(User, 'buat').mockResolvedValue(pembeli);
    const res = bikinRes();
    await controller.daftar(bikinReq({ body: { username: ' budi_01 ', password: 'rahasia1' }, json: true }), res, vi.fn());
    expect(buat).toHaveBeenCalledWith({ username: 'budi_01', password: 'rahasia1', role: 'pembeli' });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ sukses: true, pesan: 'Pendaftaran berhasil, silakan login' });
  });

  it('berhasil (form): dialihkan ke halaman login membawa pesan sukses', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(null);
    vi.spyOn(User, 'buat').mockResolvedValue(pembeli);
    const res = bikinRes();
    await controller.daftar(bikinReq({ body: { username: 'budi_01', password: 'rahasia1' } }), res, vi.fn());
    expect(res.redirect).toHaveBeenCalledWith(expect.stringContaining('/auth/login?sukses='));
  });

  it('peran pemilik yang dikirim klien DIABAIKAN: tetap menjadi pembeli', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(null);
    const buat = vi.spyOn(User, 'buat').mockResolvedValue(pembeli);
    await controller.daftar(bikinReq({ body: { username: 'nakal_01', password: 'rahasia1', role: 'pemilik' }, json: true }), bikinRes(), vi.fn());
    expect(buat.mock.calls[0][0].role).toBe('pembeli');
  });

  it.each([
    ['tanpa username', { password: 'rahasia1' }, 400, 'Username dan password wajib diisi'],
    ['tanpa password', { username: 'budi_01' }, 400, 'Username dan password wajib diisi'],
    ['username terlalu pendek', { username: 'ab', password: 'rahasia1' }, 400, 'Username 3-20 karakter'],
    ['username mengandung spasi', { username: 'budi satu', password: 'rahasia1' }, 400, 'Username 3-20 karakter'],
    ['username terlalu panjang', { username: 'a'.repeat(21), password: 'rahasia1' }, 400, 'Username 3-20 karakter'],
    ['password terlalu pendek', { username: 'budi_01', password: '12345' }, 400, 'Password minimal 6 karakter'],
    ['password lebih dari 72 karakter', { username: 'budi_01', password: 'x'.repeat(73) }, 400, 'Password minimal 6 karakter'],
  ])('menolak %s (JSON)', async (_nama, body, status, pesan) => {
    const buat = vi.spyOn(User, 'buat');
    const res = bikinRes();
    await controller.daftar(bikinReq({ body, json: true }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json.mock.calls[0][0]).toMatchObject({ sukses: false, pesan: expect.stringContaining(pesan) });
    expect(buat).not.toHaveBeenCalled();
  });

  it('username sudah dipakai -> 409', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(pembeli);
    const res = bikinRes();
    await controller.daftar(bikinReq({ body: { username: 'pembeli', password: 'rahasia1' }, json: true }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(409);
  });

  it('form HTML yang gagal menampilkan ulang halaman dengan pesan dan username lama', async () => {
    const res = bikinRes();
    await controller.daftar(bikinReq({ body: { username: 'ab', password: 'rahasia1' } }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.render).toHaveBeenCalledWith('auth/index', expect.objectContaining({ aktif: 'daftar', old: { username: 'ab' }, error: expect.stringContaining('Username 3-20') }));
  });
});

describe('authController.masuk', () => {
  const body = { username: 'pemilik', password: 'rahasia-test', role: 'pemilik' };

  it('berhasil (JSON): membuat sesi dan mengembalikan data pengguna', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(pemilik);
    const req = bikinReq({ body, json: true });
    const res = bikinRes();
    await controller.masuk(req, res, vi.fn());
    expect(req.session.user).toEqual({ id: 1, username: 'pemilik', role: 'pemilik' });
    expect(res.json).toHaveBeenCalledWith({ sukses: true, pesan: 'Login berhasil', data: { id: 1, username: 'pemilik', role: 'pemilik' } });
  });

  it('berhasil (form): dialihkan ke Beranda', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(pemilik);
    const res = bikinRes();
    await controller.masuk(bikinReq({ body }), res, vi.fn());
    expect(res.redirect).toHaveBeenCalledWith('/');
  });

  it.each([
    ['username kosong', { ...body, username: '' }, 400, 'wajib diisi'],
    ['password kosong', { ...body, password: '' }, 400, 'wajib diisi'],
    ['peran kosong', { ...body, role: '' }, 400, 'wajib diisi'],
    ['peran tidak dikenal', { ...body, role: 'admin' }, 400, 'Peran tidak valid'],
  ])('menolak %s', async (_nama, input, status, pesan) => {
    const cari = vi.spyOn(User, 'cariByUsername');
    const res = bikinRes();
    await controller.masuk(bikinReq({ body: input, json: true }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json.mock.calls[0][0].pesan).toContain(pesan);
    expect(cari).not.toHaveBeenCalled();
  });

  it('username tidak ditemukan -> 401 dengan pesan yang sama seperti password salah', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(null);
    const res = bikinRes();
    await controller.masuk(bikinReq({ body, json: true }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ sukses: false, pesan: 'Username atau password salah' });
  });

  it('password salah -> 401 dan sesi tidak dibuat', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(bikinUser({ cocokPassword: async () => false }));
    const req = bikinReq({ body, json: true });
    const res = bikinRes();
    await controller.masuk(req, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(401);
    expect(req.session.user).toBeUndefined();
  });

  it('peran yang dipilih tidak sesuai akun -> 403 menyebut peran asli akun', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(pembeli);
    const res = bikinRes();
    await controller.masuk(bikinReq({ body: { ...body, username: 'pembeli', role: 'pemilik' }, json: true }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json.mock.calls[0][0].pesan).toBe('Akun ini terdaftar sebagai Pembeli. Pilih peran yang sesuai.');
  });

  it('gagal membuat sesi -> 500', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(pemilik);
    const req = bikinReq({ body, json: true, session: { regenerate: (cb) => cb(new Error('store mati')) } });
    const res = bikinRes();
    await controller.masuk(req, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(500);
  });

  it('form HTML yang gagal menampilkan ulang halaman login dengan data lama', async () => {
    vi.spyOn(User, 'cariByUsername').mockResolvedValue(null);
    const res = bikinRes();
    await controller.masuk(bikinReq({ body }), res, vi.fn());
    expect(res.render).toHaveBeenCalledWith('auth/index', expect.objectContaining({ aktif: 'masuk', old: { username: 'pemilik', role: 'pemilik' } }));
  });
});

describe('authController.keluar', () => {
  it('menghapus sesi dan cookie, lalu JSON atau redirect sesuai jenis permintaan', () => {
    const resJson = bikinRes();
    controller.keluar(bikinReq({ json: true }), resJson);
    expect(resJson.clearCookie).toHaveBeenCalledWith('connect.sid');
    expect(resJson.json).toHaveBeenCalledWith({ sukses: true, pesan: 'Logout berhasil' });

    const resForm = bikinRes();
    controller.keluar(bikinReq(), resForm);
    expect(resForm.redirect).toHaveBeenCalledWith('/auth/login');
  });
});
