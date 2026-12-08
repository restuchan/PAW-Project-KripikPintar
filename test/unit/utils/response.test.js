import { describe, it, expect, vi } from 'vitest';

const sendResponse = require('../../../utils/response');

const bikinRes = () => ({ status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() });

describe('sendResponse', () => {
  it('memakai nilai bawaan: kode 200, success true, data null', () => {
    const res = bikinRes();
    sendResponse(res, {});
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ code: 200, success: true, message: '', data: null });
  });

  it('mengirim kode, pesan, dan data sesuai input', () => {
    const res = bikinRes();
    sendResponse(res, { code: 201, message: 'Dibuat', data: { id: 1 } });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ code: 201, success: true, message: 'Dibuat', data: { id: 1 } });
  });

  it('format kegagalan: success false', () => {
    const res = bikinRes();
    sendResponse(res, { code: 400, success: false, message: 'Pesan tidak boleh kosong' });
    expect(res.json).toHaveBeenCalledWith({ code: 400, success: false, message: 'Pesan tidak boleh kosong', data: null });
  });
});
