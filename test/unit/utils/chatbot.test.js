import { describe, it, expect } from 'vitest';

const { jawab } = require('../../../utils/chatbot');
const { daftarProduk } = require('../../fixtures/produk');

describe('chatbot berbasis aturan (jawaban cadangan)', () => {
  describe('jawaban teks tetap', () => {
    it('ongkos kirim -> arahkan ke penjual', () => {
      const hasil = jawab('ongkir ke Surabaya berapa?', daftarProduk);
      expect(hasil.jawaban).toMatch(/Ongkos kirim/);
      expect(hasil.aksiWa).toBe(true);
    });

    it('pembayaran -> dibahas di WhatsApp', () => {
      const hasil = jawab('bisa bayar pakai qris?', daftarProduk);
      expect(hasil.jawaban).toMatch(/Pembayaran tidak dilakukan di website/);
      expect(hasil.aksiWa).toBe(true);
    });

    it('minta kontak penjual -> tombol WhatsApp', () => {
      const hasil = jawab('Hubungi penjual', daftarProduk);
      expect(hasil.aksiWa).toBe(true);
    });

    it('cara memesan -> langkah-langkah, tanpa tombol WhatsApp', () => {
      const hasil = jawab('Cara memesan', daftarProduk);
      expect(hasil.jawaban).toMatch(/Cara memesan:/);
      expect(hasil.jawaban).toMatch(/Keranjang/);
      expect(hasil.aksiWa).toBe(false);
    });
  });

  describe('jawaban dari data produk', () => {
    it('harga produk tertentu', () => {
      const hasil = jawab('Berapa harga kripik apel?', daftarProduk);
      expect(hasil.jawaban).toContain('Kripik Apel Malang 100 g: Rp 28.000');
      expect(hasil.jawaban).toMatch(/belum termasuk ongkir/);
      expect(hasil.jawaban).not.toContain('Melon');
    });

    it('daftar harga semua produk jika tidak menyebut produk', () => {
      const hasil = jawab('Daftar harga', daftarProduk);
      expect(hasil.jawaban).toMatch(/Daftar harga/);
      expect(hasil.jawaban).toContain('Melon');
      expect(hasil.jawaban).toContain('Jambu');
    });

    it('stok tersedia dan stok habis dibedakan', () => {
      expect(jawab('stok kripik apel', daftarProduk).jawaban).toContain('tersedia 40 kemasan');
      expect(jawab('stok kripik melon', daftarProduk).jawaban).toContain('stok habis');
    });

    it('rasa: menampilkan deskripsi produk', () => {
      const hasil = jawab('Rasa kripik apel gimana?', daftarProduk);
      expect(hasil.jawaban).toContain('Irisan apel Malang');
    });

    it('rasa tanpa menyebut produk -> minta memperjelas dan menyebut daftar produk', () => {
      const hasil = jawab('Bagaimana rasa kripiknya?', daftarProduk);
      expect(hasil.jawaban).toMatch(/produk yang mana/);
      expect(hasil.jawaban).toContain('Kripik Jambu Biji 100 g');
    });

    it('hanya menyebut nama produk -> ringkasan harga dan stok', () => {
      const hasil = jawab('kripik jambu', daftarProduk);
      expect(hasil.jawaban).toContain('Rp 24.000');
      expect(hasil.jawaban).toContain('stok 12');
    });

    it('dua produk disebut sekaligus -> keduanya dijawab', () => {
      const hasil = jawab('harga apel dan jambu', daftarProduk);
      expect(hasil.jawaban).toContain('Apel');
      expect(hasil.jawaban).toContain('Jambu');
    });
  });

  describe('sapaan dan di luar kemampuan', () => {
    it('terima kasih', () => {
      expect(jawab('terima kasih ya', daftarProduk).jawaban).toMatch(/Sama-sama/);
    });

    it('salam pembuka', () => {
      expect(jawab('halo', daftarProduk).jawaban).toMatch(/Halo!/);
    });

    it('pertanyaan di luar topik -> menolak dan menawarkan WhatsApp', () => {
      const hasil = jawab('kapan buka cabang di Bali?', daftarProduk);
      expect(hasil.jawaban).toMatch(/belum bisa menjawab/);
      expect(hasil.aksiWa).toBe(true);
    });

    it('tetap aman jika daftar produk kosong', () => {
      const hasil = jawab('Daftar harga', []);
      expect(hasil.jawaban).toMatch(/Daftar harga/);
    });
  });
});
