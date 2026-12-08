import { describe, it, expect, vi } from 'vitest';

const request = require('supertest');
const app = require('../../app');
const { client } = require('../../config/gemini');
const User = require('../../models/userModel');
const Produk = require('../../models/produkModel');
const Caption = require('../../models/captionModel');
const { pemilik, pembeli, loginPemilik, loginPembeli } = require('../fixtures/users');
const { apel } = require('../fixtures/produk');
const { balasan, galatApi, captionBagus } = require('../fixtures/gemini');

async function loginSebagai(user, body) {
  vi.spyOn(User, 'cariByUsername').mockResolvedValue(user);
  const agent = request.agent(app);
  await agent.post('/auth/login').send(body).expect(200);
  return agent;
}
const mockGemini = () => vi.spyOn(client.models, 'generateContent');

describe('Integration caption: hak akses', () => {
  it.each([
    ['POST', '/api/produk/1/caption/generate'],
    ['GET', '/api/produk/1/caption'],
    ['POST', '/api/produk/1/caption'],
  ])('%s %s tanpa login -> 401', async (metode, url) => {
    expect((await request(app)[metode.toLowerCase()](url).send({})).status).toBe(401);
  });

  it('pembeli tidak boleh membuat caption -> 403', async () => {
    const gemini = mockGemini();
    const agent = await loginSebagai(pembeli, loginPembeli);
    const res = await agent.post('/api/produk/1/caption/generate').send({});
    expect(res.status).toBe(403);
    expect(gemini).not.toHaveBeenCalled();
  });
});

describe('Integration caption: membuat caption (Gemini, dengan template sebagai cadangan)', () => {
  it('Gemini berhasil -> caption dengan sumber "gemini"', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(apel);
    const gemini = mockGemini().mockResolvedValue(balasan(captionBagus));
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk/1/caption/generate').send({});
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ sukses: true, caption: captionBagus, sumber: 'gemini' });
    expect(gemini.mock.calls[0][0].contents[0].parts[0].text).toContain('Kripik Apel Malang 100 g');
  });

  it('Gemini kehabisan kuota -> caption template (pemilik tetap bisa bekerja)', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(apel);
    mockGemini().mockRejectedValue(galatApi(429));
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk/1/caption/generate').send({});
    expect(res.status).toBe(200);
    expect(res.body.sumber).toBe('template');
    expect(res.body.caption).toContain('Rp 28.000');
  });

  it('Gemini memberi caption tak layak (berisi kode) -> beralih ke template', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(apel);
    mockGemini().mockResolvedValue(balasan('Ini caption: ```js alert(1)``` untuk produk kripik apel kamu ya'));
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk/1/caption/generate').send({});
    expect(res.body.sumber).toBe('template');
  });

  it('"Buat Ulang": nomor variasi dari klien diteruskan', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(apel);
    mockGemini().mockRejectedValue(galatApi(429));
    vi.spyOn(Math, 'random').mockReturnValue(0.3);
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk/1/caption/generate').send({ variasi: 1 });
    expect(res.body.variasi).toBe(2);
  });

  it('produk tidak ada -> 404 dan Gemini tidak dipanggil', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(null);
    const gemini = mockGemini();
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk/999/caption/generate').send({});
    expect(res.status).toBe(404);
    expect(gemini).not.toHaveBeenCalled();
  });
});

describe('Integration caption: menyimpan dan riwayat', () => {
  it('simpan caption -> 201 dan tersimpan untuk produk yang benar', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(apel);
    const simpan = vi.spyOn(Caption, 'simpan').mockResolvedValue({ id: 7, produkId: 1, teks: 'Caption uji' });
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk/1/caption').send({ teks: 'Caption uji' });
    expect(res.status).toBe(201);
    expect(res.body.pesan).toBe('Caption berhasil disimpan');
    expect(simpan).toHaveBeenCalledWith(1, 'Caption uji');
  });

  it.each([
    ['teks kosong', { teks: '' }],
    ['teks lebih dari 2000 karakter', { teks: 'a'.repeat(2001) }],
  ])('menolak %s dengan 400', async (_nama, body) => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(apel);
    const simpan = vi.spyOn(Caption, 'simpan');
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.post('/api/produk/1/caption').send(body);
    expect(res.status).toBe(400);
    expect(simpan).not.toHaveBeenCalled();
  });

  it('riwayat caption produk -> daftar dari database', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(apel);
    vi.spyOn(Caption, 'riwayatProduk').mockResolvedValue([{ id: 2, teks: 'terbaru' }, { id: 1, teks: 'lama' }]);
    const agent = await loginSebagai(pemilik, loginPemilik);
    const res = await agent.get('/api/produk/1/caption');
    expect(res.status).toBe(200);
    expect(res.body.jumlah).toBe(2);
    expect(res.body.data[0].teks).toBe('terbaru');
  });

  it('alur lengkap pemilik: buat caption lalu simpan', async () => {
    vi.spyOn(Produk, 'ambilById').mockResolvedValue(apel);
    mockGemini().mockResolvedValue(balasan(captionBagus));
    const simpan = vi.spyOn(Caption, 'simpan').mockResolvedValue({ id: 8 });
    const agent = await loginSebagai(pemilik, loginPemilik);

    const dibuat = await agent.post('/api/produk/1/caption/generate').send({});
    const disimpan = await agent.post('/api/produk/1/caption').send({ teks: dibuat.body.caption });
    expect(disimpan.status).toBe(201);
    expect(simpan).toHaveBeenCalledWith(1, captionBagus);
  });
});
