import { describe, it, expect, vi } from 'vitest';

const fs = require('fs');
const controller = require('../../../controllers/produkController');
const Produk = require('../../../models/produkModel');
const { bikinProduk, daftarProduk, produkBaru } = require('../../fixtures/produk');

const bikinRes = () => ({ status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() });
const bikinReq = (ubah = {}) => ({ params: {}, body: {}, session: { user: { id: 1 } }, ...ubah });
const mockUnlink = () => vi.spyOn(fs, 'unlink').mockImplementation((jalur, cb) => cb && cb());

describe('produkController.daftar', () => {
  it('mengembalikan seluruh produk beserta jumlahnya', async () => {
    vi.spyOn(Produk, 'ambilSemua').mockResolvedValue(daftarProduk);
    const res = bikinRes();
    await controller.daftar(bikinReq(), res, vi.fn());
    expect(res.json).toHaveBeenCalledWith({ sukses: true, jumlah: 3, data: daftarProduk });
  });

  it('error dari model diteruskan ke next (bukan crash)', async () => {
    const galat = new Error('database mati');
    vi.spyOn(Produk, 'ambilSemua').mockRejectedValue(galat);
    const next = vi.fn();
    await controller.daftar(bikinReq(), bikinRes(), next);
    expect(next).toHaveBeenCalledWith(galat);
  });
});

describe('produkController.detail', () => {
  it('ID bukan angka -> 404 tanpa menyentuh database', async () => {
    const spy = vi.spyOn(Produk, 'ambilById');
    const res = bikinRes();
    await controller.detail(bikinReq({ params: { id: 'abc' } }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(404);
    expect(spy).not.toHaveBeenCalled();
  });

  it('produk tidak ada -> 404', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(null);
    const res = bikinRes();
    await controller.detail(bikinReq({ params: { id: '99' } }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ sukses: false, pesan: 'Produk tidak ditemukan' });
  });

  it('produk ada -> dikembalikan', async () => {
    const produk = bikinProduk();
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(produk);
    const res = bikinRes();
    await controller.detail(bikinReq({ params: { id: '1' } }), res, vi.fn());
    expect(res.json).toHaveBeenCalledWith({ sukses: true, data: produk });
  });
});

describe('produkController.tambah', () => {
  it('berhasil: menyimpan dengan userId pemilik dan membalas 201', async () => {
    const baru = bikinProduk({ id: 10 });
    const spy = vi.spyOn(Produk, 'tambah').mockResolvedValue(baru);
    const res = bikinRes();
    await controller.tambah(bikinReq({ body: produkBaru }), res, vi.fn());
    expect(spy).toHaveBeenCalledWith({ ...produkBaru, userId: 1 });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ sukses: true, pesan: 'Produk berhasil ditambahkan', data: baru });
  });

  it('merapikan input: spasi dipangkas, angka dari teks, kolom kosong jadi null, stok bawaan 0', async () => {
    const spy = vi.spyOn(Produk, 'tambah').mockResolvedValue(bikinProduk());
    await controller.tambah(bikinReq({ body: { nama: '  Kripik Uji  ', harga: '15000', stok: '', deskripsi: '   ', kategori: '' } }), bikinRes(), vi.fn());
    const data = spy.mock.calls[0][0];
    expect(data).toMatchObject({ nama: 'Kripik Uji', harga: 15000, stok: 0, deskripsi: null, userId: 1 });
    expect(data).not.toHaveProperty('kategori'); // kategori kosong memakai nilai bawaan database
  });

  it.each([
    ['nama kosong', { nama: '', harga: 1000 }, 'Nama produk belum diisi'],
    ['nama hanya spasi', { nama: '   ', harga: 1000 }, 'Nama produk belum diisi'],
    ['nama terlalu panjang', { nama: 'x'.repeat(121), harga: 1000 }, 'Nama produk maksimal 120 karakter'],
    ['harga tidak dikirim', { nama: 'A' }, 'Harga belum diisi'],
    ['harga kosong', { nama: 'A', harga: '  ' }, 'Harga belum diisi'],
    ['harga negatif', { nama: 'A', harga: -5 }, 'Harga harus berupa angka bulat 0 atau lebih'],
    ['harga desimal', { nama: 'A', harga: '12.5' }, 'Harga harus berupa angka bulat 0 atau lebih'],
    ['harga huruf', { nama: 'A', harga: 'abc' }, 'Harga harus berupa angka bulat 0 atau lebih'],
    ['stok negatif', { nama: 'A', harga: 100, stok: -1 }, 'Stok harus berupa angka bulat 0 atau lebih'],
    ['stok desimal', { nama: 'A', harga: 100, stok: '1.5' }, 'Stok harus berupa angka bulat 0 atau lebih'],
  ])('menolak %s dengan 400', async (_nama, body, pesan) => {
    const spy = vi.spyOn(Produk, 'tambah');
    const res = bikinRes();
    await controller.tambah(bikinReq({ body }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ sukses: false, pesan });
    expect(spy).not.toHaveBeenCalled();
  });

  it('dengan foto: path foto disimpan sebagai /uploads/<nama-file>', async () => {
    const spy = vi.spyOn(Produk, 'tambah').mockResolvedValue(bikinProduk());
    await controller.tambah(bikinReq({ body: produkBaru, file: { filename: 'abc.jpg' } }), bikinRes(), vi.fn());
    expect(spy.mock.calls[0][0].foto).toBe('/uploads/abc.jpg');
  });

  it('validasi gagal: foto yang sudah terunggah ikut dihapus dari disk', async () => {
    const unlink = mockUnlink();
    await controller.tambah(bikinReq({ body: { nama: '', harga: 1 }, file: { filename: 'abc.jpg' } }), bikinRes(), vi.fn());
    expect(unlink).toHaveBeenCalledOnce();
    expect(unlink.mock.calls[0][0]).toMatch(/abc\.jpg$/);
  });
});

describe('produkController.ubah', () => {
  it('ID tidak valid atau produk tidak ada -> 404', async () => {
    const res1 = bikinRes();
    await controller.ubah(bikinReq({ params: { id: 'x' } }), res1, vi.fn());
    expect(res1.status).toHaveBeenCalledWith(404);

    vi.spyOn(Produk, 'ambilById').mockResolvedValue(null);
    const res2 = bikinRes();
    await controller.ubah(bikinReq({ params: { id: '9' } }), res2, vi.fn());
    expect(res2.status).toHaveBeenCalledWith(404);
  });

  it('produk tidak ada: foto baru yang terunggah dihapus', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(null);
    const unlink = mockUnlink();
    await controller.ubah(bikinReq({ params: { id: '9' }, file: { filename: 'baru.jpg' } }), bikinRes(), vi.fn());
    expect(unlink.mock.calls[0][0]).toMatch(/baru\.jpg$/);
  });

  it('hanya memperbarui field yang dikirim', async () => {
    const lama = bikinProduk();
    const update = vi.spyOn(lama, 'update');
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(lama);
    const res = bikinRes();
    await controller.ubah(bikinReq({ params: { id: '1' }, body: { harga: 17500, stok: 8 } }), res, vi.fn());
    expect(update).toHaveBeenCalledWith({ harga: 17500, stok: 8 });
    expect(res.json.mock.calls[0][0]).toMatchObject({ sukses: true, pesan: 'Produk berhasil diperbarui' });
    expect(res.json.mock.calls[0][0].data.harga).toBe(17500);
  });

  it('validasi gagal -> 400 dan update tidak dipanggil', async () => {
    const lama = bikinProduk();
    const update = vi.spyOn(lama, 'update');
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(lama);
    const res = bikinRes();
    await controller.ubah(bikinReq({ params: { id: '1' }, body: { harga: -1 } }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(400);
    expect(update).not.toHaveBeenCalled();
  });

  it('foto baru: foto lama dihapus dari disk', async () => {
    const lama = bikinProduk({ foto: '/uploads/lama.jpg' });
    const update = vi.spyOn(lama, 'update');
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(lama);
    const unlink = mockUnlink();
    await controller.ubah(bikinReq({ params: { id: '1' }, body: {}, file: { filename: 'baru.jpg' } }), bikinRes(), vi.fn());
    expect(update).toHaveBeenCalledWith({ foto: '/uploads/baru.jpg' });
    expect(unlink.mock.calls[0][0]).toMatch(/lama\.jpg$/);
  });

  it('foto lama yang bukan di /uploads tidak disentuh', async () => {
    const lama = bikinProduk({ foto: 'https://contoh.com/foto.jpg' });
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(lama);
    const unlink = mockUnlink();
    await controller.ubah(bikinReq({ params: { id: '1' }, body: {}, file: { filename: 'baru.jpg' } }), bikinRes(), vi.fn());
    expect(unlink).not.toHaveBeenCalled();
  });
});

describe('produkController.hapus', () => {
  it('ID tidak valid atau produk tidak ada -> 404', async () => {
    const res1 = bikinRes();
    await controller.hapus(bikinReq({ params: { id: '-1' } }), res1, vi.fn());
    expect(res1.status).toHaveBeenCalledWith(404);

    vi.spyOn(Produk, 'hapus').mockResolvedValue(null);
    const res2 = bikinRes();
    await controller.hapus(bikinReq({ params: { id: '9' } }), res2, vi.fn());
    expect(res2.status).toHaveBeenCalledWith(404);
  });

  it('berhasil menghapus dan ikut membersihkan foto di disk', async () => {
    vi.spyOn(Produk, 'hapus').mockResolvedValue(bikinProduk({ foto: '/uploads/apel.jpg' }));
    const unlink = mockUnlink();
    const res = bikinRes();
    await controller.hapus(bikinReq({ params: { id: '1' } }), res, vi.fn());
    expect(res.json).toHaveBeenCalledWith({ sukses: true, pesan: 'Produk berhasil dihapus' });
    expect(unlink.mock.calls[0][0]).toMatch(/apel\.jpg$/);
  });

  it('produk tanpa foto: tidak ada file yang dihapus', async () => {
    vi.spyOn(Produk, 'hapus').mockResolvedValue(bikinProduk({ foto: null }));
    const unlink = mockUnlink();
    await controller.hapus(bikinReq({ params: { id: '1' } }), bikinRes(), vi.fn());
    expect(unlink).not.toHaveBeenCalled();
  });
});
