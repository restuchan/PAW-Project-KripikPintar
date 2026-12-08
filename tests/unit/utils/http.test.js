import { describe, it, expect, vi } from 'vitest';

const { wantsJson, bungkus, idValid } = require('../../../utils/http');

const bikinReq = (ubah = {}) => ({ originalUrl: '/halaman', is: () => false, get: () => '', ...ubah });

describe('wantsJson', () => {
  it('true untuk alamat yang diawali /api', () => {
    expect(wantsJson(bikinReq({ originalUrl: '/api/produk' }))).toBe(true);
  });

  it('true jika Content-Type adalah JSON', () => {
    expect(wantsJson(bikinReq({ is: (tipe) => tipe === 'application/json' }))).toBe(true);
  });

  it('true jika header Accept meminta JSON', () => {
    expect(wantsJson(bikinReq({ get: () => 'application/json, text/plain' }))).toBe(true);
  });

  it('false untuk permintaan halaman biasa', () => {
    expect(wantsJson(bikinReq({ get: () => 'text/html' }))).toBe(false);
  });
});

describe('bungkus', () => {
  it('menjalankan handler dan tidak memanggil next saat berhasil', async () => {
    const handler = vi.fn().mockResolvedValue('selesai');
    const next = vi.fn();
    await bungkus(handler)('req', 'res', next);
    expect(handler).toHaveBeenCalledWith('req', 'res', next);
    expect(next).not.toHaveBeenCalled();
  });

  it('meneruskan error handler async ke next', async () => {
    const galat = new Error('gagal');
    const next = vi.fn();
    await bungkus(async () => { throw galat; })('req', 'res', next);
    expect(next).toHaveBeenCalledWith(galat);
  });

  it('error sinkron tidak dibungkus: dilempar langsung (Express menangkapnya sendiri)', () => {
    const next = vi.fn();
    expect(() => bungkus(() => { throw new Error('gagal sinkron'); })('req', 'res', next)).toThrow('gagal sinkron');
    expect(next).not.toHaveBeenCalled();
  });
});

describe('idValid', () => {
  it('menerima bilangan bulat positif (angka maupun teks)', () => {
    expect(idValid(5)).toBe(5);
    expect(idValid('12')).toBe(12);
  });

  it.each([['0', 0], ['negatif', -3], ['desimal', 2.5], ['huruf', 'abc'], ['kosong', ''], ['undefined', undefined], ['null', null]])(
    'menolak nilai %s dan mengembalikan null',
    (_nama, nilai) => {
      expect(idValid(nilai)).toBeNull();
    }
  );
});
