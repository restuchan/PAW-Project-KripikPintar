import { describe, it, expect, vi } from 'vitest';

const bcrypt = require('bcryptjs');
const User = require('../../../models/userModel');
const Produk = require('../../../models/produkModel');
const Caption = require('../../../models/captionModel');

describe('produkModel: operasi data', () => {
  it('ambilSemua mengurutkan berdasarkan id', async () => {
    const spy = vi.spyOn(Produk, 'findAll').mockResolvedValue(['a', 'b']);
    expect(await Produk.ambilSemua()).toEqual(['a', 'b']);
    expect(spy).toHaveBeenCalledWith({ order: [['id', 'ASC']] });
  });

  it('ambilById memakai primary key', async () => {
    const spy = vi.spyOn(Produk, 'findByPk').mockResolvedValue({ id: 3 });
    expect(await Produk.ambilById(3)).toEqual({ id: 3 });
    expect(spy).toHaveBeenCalledWith(3);
  });

  it('tambah membuat baris baru', async () => {
    const spy = vi.spyOn(Produk, 'create').mockResolvedValue({ id: 9 });
    expect(await Produk.tambah({ nama: 'X', harga: 1 })).toEqual({ id: 9 });
    expect(spy).toHaveBeenCalledWith({ nama: 'X', harga: 1 });
  });

  it('ubah: produk ada -> diperbarui; tidak ada -> null', async () => {
    const produk = { update: vi.fn().mockResolvedValue({ id: 1, harga: 5 }) };
    vi.spyOn(Produk, 'findByPk').mockResolvedValueOnce(produk).mockResolvedValueOnce(null);
    expect(await Produk.ubah(1, { harga: 5 })).toEqual({ id: 1, harga: 5 });
    expect(produk.update).toHaveBeenCalledWith({ harga: 5 });
    expect(await Produk.ubah(99, { harga: 5 })).toBeNull();
  });

  it('hapus: produk ada -> dihapus dan dikembalikan; tidak ada -> null', async () => {
    const produk = { destroy: vi.fn().mockResolvedValue() };
    vi.spyOn(Produk, 'findByPk').mockResolvedValueOnce(produk).mockResolvedValueOnce(null);
    expect(await Produk.hapus(1)).toBe(produk);
    expect(produk.destroy).toHaveBeenCalledOnce();
    expect(await Produk.hapus(99)).toBeNull();
  });
});

describe('captionModel: operasi data', () => {
  it('riwayatProduk mengambil caption terbaru lebih dulu dengan batas jumlah', async () => {
    const spy = vi.spyOn(Caption, 'findAll').mockResolvedValue([]);
    await Caption.riwayatProduk(4, 3);
    expect(spy).toHaveBeenCalledWith({ where: { produkId: 4 }, order: [['createdAt', 'DESC']], limit: 3 });
  });

  it('riwayatProduk memakai batas 3 jika tidak ditentukan', async () => {
    const spy = vi.spyOn(Caption, 'findAll').mockResolvedValue([]);
    await Caption.riwayatProduk(4);
    expect(spy.mock.calls[0][0].limit).toBe(3);
  });

  it('simpan membuat baris caption untuk produk', async () => {
    const spy = vi.spyOn(Caption, 'create').mockResolvedValue({ id: 1 });
    await Caption.simpan(4, 'Caption');
    expect(spy).toHaveBeenCalledWith({ produkId: 4, teks: 'Caption' });
  });
});

describe('userModel: akun dan password', () => {
  it('cariByUsername mencari berdasarkan username', async () => {
    const spy = vi.spyOn(User, 'findOne').mockResolvedValue({ id: 1 });
    await User.cariByUsername('pemilik');
    expect(spy).toHaveBeenCalledWith({ where: { username: 'pemilik' } });
  });

  it('buat: password disimpan sebagai hash bcrypt, bukan teks asli', async () => {
    const spy = vi.spyOn(User, 'create').mockResolvedValue({ id: 1 });
    await User.buat({ username: 'budi_01', password: 'rahasia1', role: 'pembeli' });
    const data = spy.mock.calls[0][0];
    expect(data.password).not.toBe('rahasia1');
    expect(await bcrypt.compare('rahasia1', data.password)).toBe(true);
    expect(data).toMatchObject({ username: 'budi_01', role: 'pembeli' });
  });

  it('cocokPassword: benar -> true, salah -> false', async () => {
    const akun = User.build({ username: 'x', role: 'pembeli', password: await bcrypt.hash('rahasia1', 4) });
    expect(await akun.cocokPassword('rahasia1')).toBe(true);
    expect(await akun.cocokPassword('salah')).toBe(false);
  });
});

describe('userModel.pastikanPemilik (hanya satu akun pemilik, sesuai .env)', () => {
  it('belum ada akun -> dibuat dan akun pemilik lain dihapus', async () => {
    const hapus = vi.spyOn(User, 'destroy').mockResolvedValue(1);
    vi.spyOn(User, 'findOne').mockResolvedValue(null);
    const buat = vi.spyOn(User, 'buat').mockResolvedValue({});
    expect(await User.pastikanPemilik('pemilik', 'rahasia-test')).toBe('dibuat');
    expect(hapus.mock.calls[0][0].where.role).toBe('pemilik'); // yang dihapus hanya akun ber-peran pemilik
    expect(buat).toHaveBeenCalledWith({ username: 'pemilik', password: 'rahasia-test', role: 'pemilik' });
  });

  it('akun pemilik sudah ada dan password sama -> tidak diubah', async () => {
    vi.spyOn(User, 'destroy').mockResolvedValue(0);
    const akun = { role: 'pemilik', cocokPassword: async () => true, update: vi.fn() };
    vi.spyOn(User, 'findOne').mockResolvedValue(akun);
    expect(await User.pastikanPemilik('pemilik', 'rahasia-test')).toBe('tetap');
    expect(akun.update).not.toHaveBeenCalled();
  });

  it('password di .env berubah -> diperbarui (hash baru)', async () => {
    vi.spyOn(User, 'destroy').mockResolvedValue(0);
    const akun = { role: 'pemilik', cocokPassword: async () => false, update: vi.fn() };
    vi.spyOn(User, 'findOne').mockResolvedValue(akun);
    expect(await User.pastikanPemilik('pemilik', 'password-baru')).toBe('diperbarui');
    const data = akun.update.mock.calls[0][0];
    expect(data.role).toBe('pemilik');
    expect(await bcrypt.compare('password-baru', data.password)).toBe(true);
  });

  it('username .env sebelumnya terdaftar sebagai pembeli -> dinaikkan menjadi pemilik dengan password baru', async () => {
    vi.spyOn(User, 'destroy').mockResolvedValue(0);
    const akun = { role: 'pembeli', cocokPassword: async () => true, update: vi.fn() };
    vi.spyOn(User, 'findOne').mockResolvedValue(akun);
    expect(await User.pastikanPemilik('pemilik', 'rahasia-test')).toBe('diperbarui');
    expect(akun.update.mock.calls[0][0].role).toBe('pemilik');
  });
});
