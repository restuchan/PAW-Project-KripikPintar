// Dijalankan sebelum setiap file test. Tujuannya menjaga agar test AMAN:
// tidak memakai kunci Gemini asli, database asli, atau akun asli dari file .env.
import { beforeEach, vi } from 'vitest';

const fs = require('fs');

// dotenv tidak menimpa variabel yang sudah ada, jadi nilai di bawah mengalahkan isi .env
process.env.NODE_ENV = 'test';
process.env.GEMINI_API_KEY = 'kunci-palsu-untuk-test';
process.env.GEMINI_MODEL = 'model-uji';
process.env.GEMINI_BASE_URL = 'http://127.0.0.1:9'; // jaga-jaga: panggilan yang lolos dari mock tidak akan pernah sampai ke Google
process.env.OWNER_USERNAME = 'pemilik';
process.env.OWNER_PASSWORD = 'rahasia-test';
process.env.SESSION_SECRET = 'rahasia-test';
process.env.DB_NAME = 'database_test_tidak_dipakai';
process.env.DB_PASS = 'tidak-dipakai';
process.env.CHAT_FALLBACK = 'on';
process.env.CAPTION_FALLBACK = 'on';
process.env.CHAT_BATAS_PER_MENIT = '10';

beforeEach(() => {
  // Diam-kan log agar hasil test mudah dibaca, dan jangan menulis ke logs/logger.md
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(fs, 'appendFile').mockImplementation((file, data, cb) => {
    if (typeof cb === 'function') cb(null);
  });
});
