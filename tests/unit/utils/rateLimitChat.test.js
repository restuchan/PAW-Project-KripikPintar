import { describe, it, expect, vi, afterEach } from 'vitest';

const rateLimitChat = require('../../../middlewares/rateLimitChat');

const bikinRes = () => ({ status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis(), set: vi.fn() });
const kirim = (userId, ip = '::1') => {
  const req = { session: userId ? { user: { id: userId } } : {}, ip };
  const res = bikinRes();
  const next = vi.fn();
  rateLimitChat(req, res, next);
  return { res, next };
};

afterEach(() => vi.useRealTimers());

describe('rateLimitChat (maksimal 10 pesan per menit)', () => {
  it('10 pesan pertama diteruskan', () => {
    for (let i = 0; i < 10; i += 1) expect(kirim(101).next).toHaveBeenCalledOnce();
  });

  it('pesan ke-11 ditolak dengan 429 dan header Retry-After', () => {
    for (let i = 0; i < 10; i += 1) kirim(102);
    const { res, next } = kirim(102);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json.mock.calls[0][0]).toMatchObject({ success: false, message: expect.stringMatching(/Terlalu banyak pesan/) });
    expect(res.set).toHaveBeenCalledWith('Retry-After', expect.any(String));
  });

  it('batas dihitung per pengguna: pengguna lain tidak terpengaruh', () => {
    for (let i = 0; i < 10; i += 1) kirim(103);
    expect(kirim(103).next).not.toHaveBeenCalled();
    expect(kirim(104).next).toHaveBeenCalledOnce();
  });

  it('tanpa sesi login, batas dihitung per alamat IP', () => {
    for (let i = 0; i < 10; i += 1) kirim(null, '10.0.0.5');
    expect(kirim(null, '10.0.0.5').next).not.toHaveBeenCalled();
    expect(kirim(null, '10.0.0.6').next).toHaveBeenCalledOnce();
  });

  it('setelah lewat 1 menit, pengguna boleh mengirim lagi', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-26T10:00:00Z'));
    for (let i = 0; i < 10; i += 1) kirim(105);
    expect(kirim(105).next).not.toHaveBeenCalled();

    vi.setSystemTime(new Date('2026-11-26T10:01:01Z'));
    expect(kirim(105).next).toHaveBeenCalledOnce();
  });
});

describe('rateLimitChat: pembersihan berkala', () => {
  it('catatan lama dibuang otomatis setiap menit dan pengguna tetap bisa mengirim', () => {
    const jalur = require.resolve('../../../middlewares/rateLimitChat.js');
    const simpan = require.cache[jalur];
    delete require.cache[jalur];
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-26T12:00:00Z'));
    try {
      const segar = require('../../../middlewares/rateLimitChat');
      const kirimSegar = (id) => { const next = vi.fn(); segar({ session: { user: { id } }, ip: 'x' }, bikinRes(), next); return next; };

      for (let i = 0; i < 10; i += 1) kirimSegar(201);
      kirimSegar(202); // satu catatan baru yang tetap aktif saat pembersihan
      vi.advanceTimersByTime(61 * 1000); // pembersihan berkala berjalan: catatan pengguna 201 sudah kedaluwarsa
      expect(kirimSegar(201)).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
      if (simpan) require.cache[jalur] = simpan; else delete require.cache[jalur];
    }
  });
});
