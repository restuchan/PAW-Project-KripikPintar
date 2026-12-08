import { describe, it, expect, vi } from 'vitest';

const { buatCaption } = require('../../../utils/captionGenerator');
const { apel, bikinProduk } = require('../../fixtures/produk');

describe('buatCaption (template cadangan)', () => {
  it('menghasilkan teks dan nomor variasi', () => {
    const hasil = buatCaption(apel);
    expect(typeof hasil.teks).toBe('string');
    expect(hasil.teks.length).toBeGreaterThan(40);
    expect(hasil.variasi).toBeGreaterThanOrEqual(0);
    expect(hasil.variasi).toBeLessThanOrEqual(3);
  });

  it('memuat nama, harga berformat rupiah, keunggulan, target, dan tagar', () => {
    const { teks } = buatCaption(apel);
    expect(teks).toContain('Kripik Apel Malang 100 g');
    expect(teks).toContain('Rp 28.000');
    expect(teks).toContain('renyah dan manis alami');
    expect(teks).toContain('ibu rumah tangga');
    expect(teks).toContain('#KripikBuah');
    expect(teks).toContain('#KripikApelMalang'); // berat "100 g" dibuang dari tagar
  });

  it('semua variasi template bisa dihasilkan', () => {
    const dipakai = new Set();
    for (const nilai of [0, 0.3, 0.6, 0.99]) {
      vi.spyOn(Math, 'random').mockReturnValue(nilai);
      dipakai.add(buatCaption(apel).variasi);
    }
    expect(dipakai.size).toBe(4);
  });

  it('"Buat Ulang": menghindari variasi yang sama dengan sebelumnya', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.3); // akan memilih variasi 1
    expect(buatCaption(apel, 1).variasi).toBe(2);
  });

  it('variasi terakhir 3 yang bentrok berputar kembali ke 0', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    expect(buatCaption(apel, 3).variasi).toBe(0);
  });

  it('tanpa keunggulan: memakai deskripsi produk', () => {
    const produk = bikinProduk({ keunggulan: null, deskripsi: 'Renyah dari kebun.' });
    expect(buatCaption(produk).teks).toContain('Renyah dari kebun.');
  });

  it('tanpa keunggulan dan deskripsi: memakai kalimat bawaan', () => {
    const produk = bikinProduk({ keunggulan: null, deskripsi: null });
    expect(buatCaption(produk).teks).toContain('Renyah di setiap gigitan.');
  });

  it('tanpa target pembeli: memakai kalimat umum', () => {
    const produk = bikinProduk({ targetPembeli: null });
    expect(buatCaption(produk).teks).toContain('Cocok jadi teman santai');
  });

  it('tanda baca di akhir keunggulan tidak digandakan', () => {
    const produk = bikinProduk({ keunggulan: 'renyah dan manis!!!' });
    expect(buatCaption(produk).teks).not.toContain('!!!.');
  });

  it('nama tanpa huruf tidak merusak tagar', () => {
    const produk = bikinProduk({ nama: '123 g' });
    expect(buatCaption(produk).teks).toContain('#KripikBuah');
  });
});
