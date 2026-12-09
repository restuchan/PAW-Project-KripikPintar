# Tugas Praktikum 11 — Unit Testing, Integration Testing, dan Code Coverage

| | |
|---|---|
| **Nama** | Restu Chandra Fitrianto |
| **NIM** | 20240140176 |
| **Kelas** | D (individu) |
| **Mata kuliah** | PPAW (PPAW-TI503P-20261) |
| **Project** | KripikPintar, katalog kripik buah khas Malang (Express.js, EJS, PostgreSQL) |
| **Test runner** | Vitest 5.1.2 + Supertest + `@vitest/coverage-v8` |

---

## 1. Ringkasan

Project KripikPintar yang dikembangkan sejak minggu-minggu sebelumnya diberi pengujian otomatis tanpa membuat repository baru. Seluruh test berjalan lewat Vitest dan **tidak menyentuh database, akun, maupun API key Gemini yang asli**.

| Jenis | Jumlah file | Jumlah test | Hasil |
|---|---:|---:|---|
| Unit testing | 15 | 265 | semua lulus |
| Integration testing | 5 | 96 | semua lulus |
| **Total** | **20** | **361** | **semua lulus** |

Hasil code coverage seluruh kode backend:

| Statements | Branches | Functions | Lines |
|---:|---:|---:|---:|
| **95,70%** | **91,20%** | **97,63%** | **96,56%** |

---

## 2. Bagian aplikasi yang diuji

Project memiliki alur yang melibatkan banyak komponen, sehingga cocok diuji pada dua tingkat:

- **Unit**: fungsi atau komponen tunggal (validasi, penjaga prompt AI, format rupiah, controller, model, service Gemini).
- **Integration**: satu alur penuh `route → middleware → controller → service/model → response`, diuji dengan HTTP request nyata ke aplikasi Express memakai Supertest.

Fitur yang menjadi target: login dan registrasi, CRUD produk, caption AI, chatbot AI (Gemini), pembatasan akses berdasarkan peran, dan penanganan error.

---

## 3. Instalasi dan konfigurasi

```bash
npm install --save-dev vitest supertest @vitest/coverage-v8
```

**Script di `package.json`:**

```json
"test": "vitest run",
"test:unit": "vitest run tests/unit",
"test:integration": "vitest run tests/integration",
"test:coverage": "vitest run --coverage",
"test:watch": "vitest"
```

**`vitest.config.js`:**

```js
const { defineConfig } = require('vitest/config');

module.exports = defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup/test-setup.js'],
    include: ['tests/**/*.test.js'],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: './coverage',
      include: ['app.js', 'config/**/*.js', 'controllers/**/*.js', 'middlewares/**/*.js',
                'models/**/*.js', 'routes/**/*.js', 'services/**/*.js', 'utils/**/*.js'],
      exclude: ['tests/**', 'seeders/**', 'public/**', 'views/**', 'logs/**',
                'coverage/**', 'node_modules/**', 'vitest.config.js'],
    },
  },
});
```

Yang dihitung dalam coverage hanya kode backend. File test, seeder, JavaScript browser, template EJS, dan log tidak dihitung karena bukan logika aplikasi yang diuji di sini.

**Membuat aplikasi bisa diuji.** Sebelumnya `app.js` langsung menyambung ke database dan menyalakan server saat di-`require`. Sekarang server hanya menyala jika file dijalankan langsung, dan aplikasi selalu diekspor:

```js
if (require.main === module) {
  mulai();      // npm start: konek database lalu app.listen
}
module.exports = app;   // dipakai Supertest tanpa membuka port
```

---

## 4. Struktur folder testing

```
tests/
├── unit/
│   ├── controllers/   authController, produkController, captionController, chatController
│   ├── models/        models.test.js
│   ├── services/      gemini.service.test.js
│   └── utils/         promptGuard, chatbot, captionGenerator, formatRupiah, http, response,
│                      authMiddleware, rateLimitChat, validateChatInput
├── integration/       auth, products, captions, chat, pages
├── fixtures/          users.js, produk.js, gemini.js
└── setup/             test-setup.js
```

| Folder / file | Fungsi |
|---|---|
| `tests/unit/` | Menguji satu fungsi atau komponen secara terpisah |
| `tests/integration/` | Menguji endpoint dan interaksi antarbagian aplikasi |
| `tests/fixtures/` | Data contoh: akun, produk, serta balasan dan error Gemini tiruan |
| `tests/setup/test-setup.js` | Dijalankan sebelum tiap file test (lihat bagian 5) |

---

## 5. Strategi isolasi (mock dan stub)

Agar test aman, cepat, dan bisa diulang kapan saja:

- **`tests/setup/test-setup.js`** menimpa variabel lingkungan dengan nilai palsu (`GEMINI_API_KEY`, `DB_NAME`, `OWNER_PASSWORD`, dan lainnya), sehingga isi `.env` asli tidak pernah dipakai. `GEMINI_BASE_URL` diarahkan ke alamat yang tidak aktif sebagai pengaman terakhir kalau ada panggilan yang lolos dari mock.
- **Database** tidak dipakai. Method model (`findAll`, `findByPk`, `create`, `cariByUsername`, dan seterusnya) diganti dengan `vi.spyOn(...).mockResolvedValue(...)`.
- **Gemini** disimulasikan dengan fixture di `tests/fixtures/gemini.js` (balasan normal, balasan kosong, diblokir filter keamanan, dan error API 429, 503, 400).
- **Password** tidak di-hash sungguhan; `cocokPassword` di-stub pada fixture akun.
- **Log** `console` dibisukan dan `fs.appendFile` di-mock supaya `logs/logger.md` tidak tertulis saat test.
- `clearMocks` dan `restoreMocks` aktif, sehingga tidak ada mock yang bocor antar-test.

---

## 6. Unit testing

Menjalankan:

```bash
npm run test:unit
```

**Hasil: 15 file, 265 test, semua lulus.**

| File test | Yang diuji | Test |
|---|---|---:|
| `services/gemini.service.test.js` | Penyusunan system instruction dari data produk, pemanggilan Gemini, pemetaan error (429, 503, timeout, key salah), percobaan ulang untuk 503, jawaban cadangan, caption Gemini | 47 |
| `utils/promptGuard.test.js` | Deteksi prompt injection dan permintaan di luar topik, pembersihan input, pemeriksaan balasan (kebocoran instruksi, kode, markdown) | 46 |
| `controllers/produkController.test.js` | Validasi produk (nama, harga, stok), tambah, ubah, hapus, penghapusan file foto | 28 |
| `controllers/authController.test.js` | Validasi registrasi dan login, peran dipaksa `pembeli`, regenerasi sesi, logout | 27 |
| `controllers/captionController.test.js` | Generate caption, cadangan template, simpan, riwayat | 15 |
| `models/models.test.js` | Operasi data `Produk`, `User`, `Caption` | 15 |
| `utils/chatbot.test.js` | Chatbot berbasis aturan (harga, stok, rasa, ongkir, cara pesan) | 15 |
| `utils/http.test.js` | `wantsJson`, `bungkus`, `idValid` | 15 |
| `utils/validateChatInput.test.js` | Pesan kosong, bukan teks, terlalu panjang, hasil guardrail | 14 |
| `controllers/chatController.test.js` | Penjaga lapis 1, Gemini lapis 2, riwayat sesi, jawaban cadangan | 10 |
| `utils/authMiddleware.test.js` | `wajibLogin`, `wajibPemilik` untuk JSON dan halaman | 10 |
| `utils/captionGenerator.test.js` | Template caption, hashtag, variasi berbeda saat "Buat Ulang" | 10 |
| `utils/rateLimitChat.test.js` | Batas 10 pesan per menit per pengguna | 6 |
| `utils/formatRupiah.test.js` | Format `28000` menjadi `Rp 28.000` | 4 |
| `utils/response.test.js` | Format response JSON seragam | 3 |

Contoh kondisi yang diuji, baik normal maupun gagal: ID bukan angka tidak menyentuh database, harga negatif ditolak, error dari model diteruskan ke `next()` (bukan crash), dan Gemini yang kehabisan kuota beralih ke jawaban cadangan.

### Screenshot 1 — Unit Testing

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/0b21781c-7d6e-4c44-829f-e86b0d47dfe6" />
---

## 7. Integration testing

Menjalankan:

```bash
npm run test:integration
```

**Hasil: 5 file, 96 test, semua lulus.** Setiap test mengirim HTTP request ke aplikasi Express yang sebenarnya (Supertest), melewati route, middleware, controller, dan service. Hanya lapisan paling bawah (database dan Gemini) yang ditiru.

| File test | Alur yang diuji | Test |
|---|---|---:|
| `products.test.js` | CRUD produk: Read terbuka, hak akses, Create, Update, Delete | 23 |
| `chat.test.js` | Request chat → login → rate limit → validasi → guardrail → controller → service Gemini → response; riwayat sesi; kegagalan Gemini | 20 |
| `auth.test.js` | Login (request → validasi → cari user → verifikasi password → response), registrasi khusus pembeli, halaman dan sesi | 20 |
| `pages.test.js` | Status API, 404 dan error 500, beranda berbeda untuk pemilik dan pembeli, form produk, halaman caption | 19 |
| `captions.test.js` | Hak akses, generate caption (Gemini dengan cadangan template), simpan, riwayat | 14 |

Contoh skenario berhasil dan gagal yang tercakup: login benar membuat cookie sesi, password salah memberi 401 tanpa cookie, username tidak ditemukan memberi pesan yang sama (tidak membocorkan akun), pembeli yang mencoba `POST /api/produk` memberi 403, pengguna tanpa login memberi 401, dan pesan chat yang mencoba prompt injection ditolak sebelum sampai ke Gemini.

### Screenshot 2 — Integration Testing

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/bca89f35-2f7f-46bb-b6ea-86a1cabea247" />


---

## 8. Code coverage

Menjalankan:

```bash
npm run test:coverage
```

Laporan HTML tersedia di `coverage/lcov-report/index.html` (folder `coverage/` masuk `.gitignore`).

### Ringkasan

| Statements | Branches | Functions | Lines |
|---:|---:|---:|---:|
| 95,70% | 91,20% | 97,63% | 96,56% |

### Per folder

| Folder | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| `controllers/` | 99,20% | 97,87% | 100% | 100% |
| `middlewares/` | 96,80% | 90,00% | 100% | 98,80% |
| `models/` | 100% | 100% | 100% | 100% |
| `routes/` | 100% | 100% | 100% | 100% |
| `services/` | 99,11% | 97,59% | 100% | 100% |
| `utils/` | 100% | 94,79% | 100% | 100% |
| `config/` | 100% | 62,50% | 100% | 100% |
| `app.js` | 52,63% | 22,72% | 40,00% | 57,69% |

### Analisis bagian yang belum tercakup

| File | Baris | Penyebab dan penilaian |
|---|---|---|
| `app.js` | 54–89, 96 | Fungsi `mulai()` dan `jelaskanError()`: menyambung ke PostgreSQL, `sync()`, membuat akun pemilik, lalu `app.listen`. Hanya jalan saat `npm start`. Menguji ini butuh database sungguhan, sehingga sengaja tidak dimasukkan ke unit atau integration test. Semua `app.use` (middleware, route, 404, penangan error) tetap teruji lewat Supertest. |
| `config/*.js` | cabang | Nilai bawaan `process.env.X \|\| 'default'` hanya satu sisi yang terpakai, karena test selalu mengisi env palsu. Tidak berisiko. |
| `middlewares/logger.js` | 11 | Pembuatan file log saat file belum ada. Test sengaja tidak menulis ke disk. |
| `middlewares/rateLimitChat.js` | 6–13 | `setInterval` pembersih catatan lama; aturan batas 10 pesan per menit sudah teruji penuh. |
| `utils/chatbot.js` | cabang 48, 61, 67 | Beberapa kombinasi kata kunci jarang pada chatbot cadangan. |

Bagian yang penting secara bisnis (autentikasi, hak akses, CRUD, guardrail AI, service Gemini, model) mencapai 100% pada Lines dan Functions. Tidak ada bagian penting yang tertinggal tanpa pengujian, sehingga tidak perlu test tambahan.

### Screenshot 3 — Code Coverage

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/7f9d2f59-9c13-4685-88fa-07a1843e1fa7" />
<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/d62237a9-cda1-494b-9034-f0ea136b83e0" />

---

## 9. Kendala dan solusi

| Kendala | Penyebab | Solusi |
|---|---|---|
| `No test files found, exiting with code 1` dan coverage 0% di semua file | Folder bernama `test`, sementara konfigurasi Vitest mencari `tests/**/*.test.js` | Folder di-rename menjadi `tests` agar sesuai struktur tugas dan konfigurasi |
| `git mv test tests` gagal di Windows | Folder sedang terkunci (file di dalamnya masih terbuka di editor) | Menutup tab file, lalu rename lewat Explorer VS Code |
| Test bisa memakai API key dan akun asli dari `.env` | `dotenv` memuat `.env` saat modul di-import | `test-setup.js` menimpa semua variabel env dengan nilai palsu sebelum test berjalan |
| `app.js` langsung konek database saat di-import | Server dinyalakan tanpa syarat | Dibungkus `if (require.main === module)` dan aplikasi diekspor |
| Middleware rate limit ganda | File duplikat tidak terpakai | Dihapus (commit `chore`) |

---

## 10. Riwayat commit Week 11

```
52ddb5f Week11(test): configure vitest and make app testable
99fe67e Week11(test): implement unit testing
aff705d Week11(test): add integration testing
824e67d Week11(chore): remove unused duplicate rate limit middleware
1d19535 Week11(fix): update name package or folder from test to tests
```

---

## 11. Cara menjalankan ulang

```bash
npm install
npm run test:unit          # unit testing
npm run test:integration   # integration testing
npm run test:coverage      # coverage seluruh test
```

Tidak perlu menyalakan PostgreSQL, mengisi API key Gemini, atau membuat file `.env` untuk menjalankan test.
