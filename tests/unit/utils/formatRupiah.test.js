import { describe, it, expect } from 'vitest';

const formatRupiah = require('../../../utils/formatRupiah');

describe('formatRupiah', () => {
  it('memberi pemisah ribuan titik dan awalan Rp', () => {
    expect(formatRupiah(28000)).toBe('Rp 28.000');
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000');
  });

  it('menangani angka kecil dan nol', () => {
    expect(formatRupiah(0)).toBe('Rp 0');
    expect(formatRupiah(500)).toBe('Rp 500');
  });

  it('menerima angka dalam bentuk teks', () => {
    expect(formatRupiah('15000')).toBe('Rp 15.000');
  });

  it('nilai bukan angka menjadi NaN, bukan error', () => {
    expect(formatRupiah('abc')).toBe('Rp NaN');
  });
});
