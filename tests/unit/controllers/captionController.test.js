import { describe, it, expect, vi } from 'vitest';

const controllerAsli = require('../../../controllers/captionController');
const { client } = require('../../../config/gemini');
const Produk = require('../../../models/produkModel');
const Caption = require('../../../models/captionModel');
const { apel } = require('../../fixtures/produk');
const { balasan, galatApi, captionBagus } = require('../../fixtures/gemini');

const bikinRes = () => ({ status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() });
const bikinReq = (ubah = {}) => ({ params: { id: '1' }, body: {}, ...ubah });
const mockProduk = (nilai = apel) => vi.spyOn(Produk, 'ambilById').mockResolvedValue(nilai);
const mockGemini = () => vi.spyOn(client.models, 'generateContent');

function muatControllerDenganEnv(env) {
  const jalur = require.resolve('../../../controllers/captionController.js');
  const simpan = require.cache[jalur];
  delete require.cache[jalur];
  const lama = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  Object.assign(process.env, env);
  try {
    return require('../../../controllers/captionController');
  } finally {
    Object.assign(process.env, lama);
    if (simpan) require.cache[jalur] = simpan; else delete require.cache[jalur];
  }
}

describe('captionController.generate', () => {
  it('produk tidak ada -> 404', async () => {
    mockProduk(null);
    const res = bikinRes();
    await controllerAsli.generate(bikinReq(), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ sukses: false, pesan: 'Produk tidak ditemukan' });
  });

  it('ID tidak valid -> 404 tanpa query database', async () => {
    const spy = vi.spyOn(Produk, 'ambilById');
    const res = bikinRes();
    await controllerAsli.generate(bikinReq({ params: { id: 'abc' } }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(404);
    expect(spy).not.toHaveBeenCalled();
  });

  it('berhasil: caption dari Gemini dengan sumber "gemini"', async () => {
    mockProduk();
    mockGemini().mockResolvedValue(balasan(captionBagus));
    const res = bikinRes();
    await controllerAsli.generate(bikinReq(), res, vi.fn());
    expect(res.json).toHaveBeenCalledWith({ sukses: true, caption: captionBagus, variasi: expect.any(Number), sumber: 'gemini' });
  });

  it('Gemini gagal -> caption template dengan sumber "template" (alur pemilik tidak terhenti)', async () => {
    mockProduk();
    mockGemini().mockRejectedValue(galatApi(503));
    vi.useFakeTimers();
    const res = bikinRes();
    const janji = controllerAsli.generate(bikinReq(), res, vi.fn());
    await vi.advanceTimersByTimeAsync(1000);
    await janji;
    vi.useRealTimers();
    const hasil = res.json.mock.calls[0][0];
    expect(hasil).toMatchObject({ sukses: true, sumber: 'template' });
    expect(hasil.caption).toContain('Kripik Apel Malang 100 g');
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('Caption Gemini gagal'));
  });

  it('variasi dari klien diteruskan agar "Buat Ulang" tidak mengulang gaya yang sama', async () => {
    mockProduk();
    mockGemini().mockRejectedValue(galatApi(429));
    vi.spyOn(Math, 'random').mockReturnValue(0.3); // memilih variasi 1
    const res = bikinRes();
    await controllerAsli.generate(bikinReq({ body: { variasi: 1 } }), res, vi.fn());
    expect(res.json.mock.calls[0][0]).toMatchObject({ sumber: 'template', variasi: 2 });
  });

  it('CAPTION_FALLBACK=off: kegagalan Gemini ditampilkan sebagai error', async () => {
    const controller = muatControllerDenganEnv({ CAPTION_FALLBACK: 'off' });
    mockProduk();
    mockGemini().mockRejectedValue(galatApi(429));
    const res = bikinRes();
    await controller.generate(bikinReq(), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json.mock.calls[0][0]).toMatchObject({ sukses: false, pesan: expect.stringMatching(/ramai|kuota/i) });
  });

  it('error tak terduga diteruskan ke next', async () => {
    const galat = new Error('db mati');
    vi.spyOn(Produk, 'ambilById').mockRejectedValue(galat);
    const next = vi.fn();
    await controllerAsli.generate(bikinReq(), bikinRes(), next);
    expect(next).toHaveBeenCalledWith(galat);
  });
});

describe('captionController.riwayat', () => {
  it('mengembalikan riwayat caption produk', async () => {
    mockProduk();
    const spy = vi.spyOn(Caption, 'riwayatProduk').mockResolvedValue([{ id: 1, teks: 'a' }, { id: 2, teks: 'b' }]);
    const res = bikinRes();
    await controllerAsli.riwayat(bikinReq(), res, vi.fn());
    expect(spy).toHaveBeenCalledWith(1, 10);
    expect(res.json).toHaveBeenCalledWith({ sukses: true, jumlah: 2, data: [{ id: 1, teks: 'a' }, { id: 2, teks: 'b' }] });
  });

  it('produk tidak ada -> 404', async () => {
    mockProduk(null);
    const res = bikinRes();
    await controllerAsli.riwayat(bikinReq(), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(404);
  });
});

describe('captionController.simpan', () => {
  it('berhasil menyimpan caption (spasi di tepi dipangkas) dan membalas 201', async () => {
    mockProduk();
    const simpan = vi.spyOn(Caption, 'simpan').mockResolvedValue({ id: 5, teks: 'Caption uji' });
    const res = bikinRes();
    await controllerAsli.simpan(bikinReq({ body: { teks: '  Caption uji  ' } }), res, vi.fn());
    expect(simpan).toHaveBeenCalledWith(1, 'Caption uji');
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ sukses: true, pesan: 'Caption berhasil disimpan', data: { id: 5, teks: 'Caption uji' } });
  });

  it.each([
    ['teks kosong', {}, 'Caption tidak boleh kosong'],
    ['teks hanya spasi', { teks: '   ' }, 'Caption tidak boleh kosong'],
    ['lebih dari 2000 karakter', { teks: 'a'.repeat(2001) }, 'Caption maksimal 2000 karakter'],
  ])('menolak %s dengan 400', async (_nama, body, pesan) => {
    mockProduk();
    const simpan = vi.spyOn(Caption, 'simpan');
    const res = bikinRes();
    await controllerAsli.simpan(bikinReq({ body }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ sukses: false, pesan });
    expect(simpan).not.toHaveBeenCalled();
  });

  it('tepat 2000 karakter masih diterima', async () => {
    mockProduk();
    vi.spyOn(Caption, 'simpan').mockResolvedValue({ id: 1 });
    const res = bikinRes();
    await controllerAsli.simpan(bikinReq({ body: { teks: 'a'.repeat(2000) } }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('produk tidak ada -> 404', async () => {
    mockProduk(null);
    const res = bikinRes();
    await controllerAsli.simpan(bikinReq({ body: { teks: 'x' } }), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
