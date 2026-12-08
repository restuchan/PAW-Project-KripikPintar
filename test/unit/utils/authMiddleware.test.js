import { describe, it, expect, vi } from 'vitest';

const { pasangUser, wajibLogin, wajibPemilik } = require('../../../middlewares/authMiddleware');

const bikinReq = (session = {}, url = '/halaman') => ({ session, originalUrl: url, is: () => false, get: () => '' });
const bikinRes = () => ({ locals: {}, status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis(), redirect: vi.fn() });

describe('pasangUser', () => {
  it('menaruh user dari sesi ke res.locals agar dipakai view', () => {
    const res = bikinRes();
    const next = vi.fn();
    pasangUser(bikinReq({ user: { id: 1, username: 'pemilik', role: 'pemilik' } }), res, next);
    expect(res.locals.user).toEqual({ id: 1, username: 'pemilik', role: 'pemilik' });
    expect(next).toHaveBeenCalledOnce();
  });

  it('user menjadi null jika belum login', () => {
    const res = bikinRes();
    pasangUser(bikinReq(), res, vi.fn());
    expect(res.locals.user).toBeNull();
  });
});

describe('wajibLogin', () => {
  it('meneruskan request jika sudah login', () => {
    const next = vi.fn();
    wajibLogin(bikinReq({ user: { id: 2 } }), bikinRes(), next);
    expect(next).toHaveBeenCalledOnce();
  });

  it('API tanpa login -> 401 JSON', () => {
    const res = bikinRes();
    const next = vi.fn();
    wajibLogin(bikinReq({}, '/api/produk'), res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ sukses: false, pesan: 'Silakan login terlebih dahulu' });
    expect(next).not.toHaveBeenCalled();
  });

  it('halaman tanpa login -> dialihkan ke /auth/login', () => {
    const res = bikinRes();
    wajibLogin(bikinReq({}, '/'), res, vi.fn());
    expect(res.redirect).toHaveBeenCalledWith('/auth/login');
  });
});

describe('wajibPemilik', () => {
  it('pemilik boleh lewat', () => {
    const next = vi.fn();
    wajibPemilik(bikinReq({ user: { role: 'pemilik' } }), bikinRes(), next);
    expect(next).toHaveBeenCalledOnce();
  });

  it('belum login (API) -> 401', () => {
    const res = bikinRes();
    wajibPemilik(bikinReq({}, '/api/produk'), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('belum login (halaman) -> ke /auth/login', () => {
    const res = bikinRes();
    wajibPemilik(bikinReq({}, '/produk/baru'), res, vi.fn());
    expect(res.redirect).toHaveBeenCalledWith('/auth/login');
  });

  it('pembeli (API) -> 403 dengan pesan khusus pemilik', () => {
    const res = bikinRes();
    const next = vi.fn();
    wajibPemilik(bikinReq({ user: { role: 'pembeli' } }, '/api/produk'), res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ sukses: false, pesan: 'Fitur ini hanya untuk pemilik usaha' });
    expect(next).not.toHaveBeenCalled();
  });

  it('pembeli (halaman) -> dikembalikan ke Beranda', () => {
    const res = bikinRes();
    wajibPemilik(bikinReq({ user: { role: 'pembeli' } }, '/produk/baru'), res, vi.fn());
    expect(res.redirect).toHaveBeenCalledWith('/');
  });
});
