# KripikPintar

Katalog dan toko pesan-lewat-WhatsApp untuk usaha **kripik buah khas Malang**, dilengkapi asisten AI untuk pembeli dan pembuat caption promosi untuk pemilik usaha. Dibangun dengan Express.js (pola MVC), EJS, PostgreSQL, dan Google Gemini.

> Project berkelanjutan mata kuliah PPAW, dikembangkan bertahap dari Week 7 sampai Week 12.
> Repository: <https://github.com/restuchan/PAW-Project-KripikPintar>

---

## Daftar isi

- [Fitur](#fitur)
- [Teknologi](#teknologi)
- [Struktur project](#struktur-project)
- [Database](#database)
- [Daftar endpoint](#daftar-endpoint)
- [Cara kerja fitur AI](#cara-kerja-fitur-ai)
- [Instalasi dan menjalankan](#instalasi-dan-menjalankan)
- [Variabel lingkungan](#variabel-lingkungan)
- [Pengujian](#pengujian)
- [Keamanan](#keamanan)
- [Batasan yang diketahui](#batasan-yang-diketahui)
- [Dokumentasi tugas](#dokumentasi-tugas)
- [Pembuat](#pembuat)

---

## Fitur

Aplikasi punya dua peran. Semua halaman butuh login, dan tampilan beranda berbeda untuk tiap peran.

### Pembeli

- Melihat katalog produk dari database (harga berformat rupiah, penanda stok menipis dan stok habis).
- **Keranjang belanja** yang tersimpan di browser (`localStorage`), bukan di database.
- **Checkout via WhatsApp**: ringkasan pesanan, nama, dan alamat dirangkai menjadi pesan WhatsApp ke penjual. Pembayaran dan ongkir disepakati langsung dengan penjual, bukan lewat website.
- **Chatbot AI** (ditenagai Gemini) untuk bertanya soal harga, stok, rasa, dan cara memesan.
- Mendaftar sendiri lewat halaman registrasi (akun yang dibuat selalu berperan pembeli).

### Pemilik usaha

- **CRUD produk**: tambah, ubah, hapus, dengan unggah foto (JPG, PNG, WEBP, GIF, maksimal 2 MB).
- **Generator caption AI** per produk untuk Instagram, Facebook, atau WhatsApp Story: buat, buat ulang dengan gaya berbeda, edit, salin, dan simpan ke riwayat.
- Hanya ada **satu akun pemilik**. Akun ini dibuat dan disinkronkan otomatis dari file `.env` setiap server menyala.

### Fitur pendukung

- **Logging request** ke terminal dan ke file Markdown `logs/logger.md`.
- **Rate limit** chat: 10 pesan per menit per pengguna, untuk melindungi kuota Gemini.
- **Cadangan otomatis**: jika Gemini sibuk atau kuotanya habis, chatbot memakai jawaban berbasis aturan dari data produk, dan caption memakai template.

---

## Teknologi

| Lapisan | Yang dipakai |
|---|---|
| Runtime dan server | Node.js, Express 4 |
| Tampilan | EJS (server-side rendering), Tailwind CSS via CDN, JavaScript biasa di browser |
| Database | PostgreSQL dengan Sequelize 6 (`pg`, `pg-hstore`) |
| Autentikasi | `express-session` (sesi di server), `bcryptjs` untuk hash password |
| Unggah file | `multer` |
| AI | `@google/genai` (Google Gemini) |
| Konfigurasi | `dotenv` |
| Pengujian | Vitest 5, Supertest, `@vitest/coverage-v8` |

---

## Struktur project

Mengikuti pola MVC: route menerima request, middleware memeriksa, controller mengatur alur, model mengurus data, service membungkus layanan eksternal.

```
.
├── app.js                  Titik masuk: middleware, route, penanganan error, menyalakan server
├── config/
│   ├── index.js            Pengaturan umum (port, sesi, akun pemilik, nomor WhatsApp)
│   ├── database.js         Koneksi Sequelize ke PostgreSQL
│   └── gemini.js           Klien Gemini (API key hanya dibaca di server)
├── routes/
│   ├── index.js            Menggabungkan /auth, /api, dan halaman web
│   ├── auth.js             Login, registrasi, logout
│   ├── web.js              Halaman (beranda, form produk, halaman caption)
│   ├── api.js              API produk dan caption
│   └── chat.js             API chat AI
├── controllers/            authController, homeController, produkController,
│                           captionController, chatController, apiController
├── middlewares/
│   ├── authMiddleware.js   wajibLogin, wajibPemilik, pasangUser
│   ├── validateChatInput.js  Validasi dan guardrail pesan chat
│   ├── rateLimitChat.js    Batas pesan chat
│   ├── uploadMiddleware.js Unggah foto (multer)
│   └── logger.js           Pencatat request
├── models/                 userModel, produkModel, captionModel, index (relasi)
├── services/
│   └── gemini.service.js   Semua komunikasi dengan Gemini
├── utils/
│   ├── promptGuard.js      Penjaga input dan output AI
│   ├── chatbot.js          Chatbot cadangan berbasis aturan
│   ├── captionGenerator.js Template caption cadangan
│   ├── formatRupiah.js, http.js, response.js, waktu.js
├── views/                  Template EJS (index, auth, produk/form, produk/caption, partials)
├── public/
│   ├── js/                 JavaScript browser (chatbot, keranjang, caption, form, auth, umum)
│   └── uploads/            Foto produk yang diunggah (tidak masuk Git)
├── seeders/seed.js         Data awal: 9 produk dan 1 akun pembeli contoh
├── logs/                   logger.md (dibuat otomatis, tidak masuk Git)
├── tests/                  Unit test, integration test, fixtures, setup (lihat bagian Pengujian)
├── tugas/                  Dokumentasi tugas Week 11 dan Week 12
└── vitest.config.js        Konfigurasi Vitest dan coverage
```

---

## Database

PostgreSQL, tabel dibuat otomatis oleh `sequelize.sync()` saat server pertama kali menyala.

```
users 1 ──< produk 1 ──< caption
```

**`users`**

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | integer, PK | |
| `username` | string(20), unik | |
| `password` | string | Hash bcrypt, bukan teks asli |
| `role` | string(20) | `pemilik` atau `pembeli` (default `pembeli`) |

**`produk`**

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | integer, PK | |
| `nama` | string(120) | Wajib |
| `kategori` | string(60) | Default `Kripik buah` |
| `deskripsi` | text | Opsional |
| `harga` | integer | Wajib, ≥ 0 |
| `stok` | integer | Default 0, ≥ 0 |
| `foto` | string | Path file, contoh `/uploads/123.jpg` |
| `keunggulan` | text | Opsional, dipakai caption dan chatbot |
| `target_pembeli` | string(150) | Opsional |
| `user_id` | integer, FK | Pemilik yang membuat produk (`SET NULL` jika akun dihapus) |

**`caption`**

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | integer, PK | |
| `produk_id` | integer, FK | `CASCADE`: caption ikut terhapus bersama produknya |
| `teks` | text | Isi caption |

Semua tabel juga memiliki `created_at` dan `updated_at`.

---

## Daftar endpoint

### Halaman web

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/` | Login | Beranda (tampilan pemilik atau pembeli) |
| GET | `/produk/baru` | Pemilik | Form tambah produk |
| GET | `/produk/:id/edit` | Pemilik | Form ubah produk |
| GET | `/produk/:id/caption` | Pemilik | Halaman hasil caption AI |

### Autentikasi

| Method | Path | Keterangan |
|---|---|---|
| GET | `/auth/login`, `/auth/register` | Halaman masuk dan daftar |
| POST | `/auth/register` | Daftar akun pembeli |
| POST | `/auth/login` | Masuk (butuh `username`, `password`, `role`) |
| POST | `/auth/logout` | Keluar |

### API

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/status` | Terbuka | Status aplikasi dan uptime |
| GET | `/api/produk` | Terbuka | Daftar produk |
| GET | `/api/produk/:id` | Terbuka | Detail produk |
| POST | `/api/produk` | Pemilik | Tambah produk (form-data, foto opsional di field `foto`) |
| PUT | `/api/produk/:id` | Pemilik | Ubah produk (hanya field yang dikirim) |
| DELETE | `/api/produk/:id` | Pemilik | Hapus produk beserta fotonya |
| POST | `/api/produk/:id/caption/generate` | Pemilik | Buat caption (belum disimpan) |
| GET | `/api/produk/:id/caption` | Pemilik | Riwayat caption (maksimal 10) |
| POST | `/api/produk/:id/caption` | Pemilik | Simpan caption (maksimal 2000 karakter) |
| POST | `/api/chat` | Login | Kirim pesan ke chatbot `{ "message": "..." }` |
| POST | `/api/chat/reset` | Login | Mulai percakapan baru |

Endpoint `/api/*` selalu membalas JSON. Respons chat memakai format `{ code, success, message, data }`, sedangkan respons produk dan autentikasi memakai `{ sukses, pesan, data }`.

---

## Cara kerja fitur AI

### Chatbot untuk pembeli

```
Pesan pembeli
   │
   ▼
Wajib login ──► Rate limit (10/menit) ──► Validasi input (teks, tidak kosong, ≤ 300 karakter, dibersihkan)
   │
   ▼
Lapis 1 — guardrail backend: pesan prompt injection atau di luar topik
          dijawab langsung, TIDAK dikirim ke Gemini
   │
   ▼
Lapis 2 — Gemini dengan system instruction (peran, data produk terbaru dari
          database, aturan wajib) + riwayat 3 tanya-jawab terakhir dari sesi server
   │
   ▼
Pemeriksaan balasan: dibuang jika membocorkan instruksi sistem atau berisi kode/markup;
markdown dibersihkan; maksimal 1200 karakter
   │
   ▼
Jika Gemini sibuk (503, dicoba ulang sekali), kuota habis (429), atau timeout:
chatbot cadangan berbasis aturan menjawab dari data produk
```

Pemeriksaan di backend sengaja tidak hanya mengandalkan system prompt. Riwayat percakapan disimpan di sesi server sehingga tidak bisa dipalsukan dari klien.

### Caption untuk pemilik

Gemini menulis satu caption dari data produk (nama, harga, keunggulan, target pembeli) dengan salah satu dari empat gaya. Tombol "Buat Ulang" selalu memilih gaya berbeda. Jika Gemini gagal atau lewat batas waktu (8 detik), controller memakai salah satu dari empat template lokal supaya pemilik tidak terhenti.

---

## Instalasi dan menjalankan

### Prasyarat

- Node.js 22.12 atau lebih baru (disyaratkan oleh Vitest 5 dan `@google/genai`)
- PostgreSQL yang sedang berjalan
- (Opsional) API key Google Gemini. Tanpa key, caption otomatis memakai template, sedangkan chatbot menampilkan pesan bahwa AI belum dikonfigurasi

### Langkah

```bash
# 1. Clone dan masuk ke folder
git clone https://github.com/restuchan/PAW-Project-KripikPintar.git
cd PAW-Project-KripikPintar

# 2. Pasang dependensi
npm install

# 3. Buat database kosong di PostgreSQL (contoh lewat psql atau pgAdmin)
#    nama default: kripikpintar

# 4. Buat file .env (lihat tabel di bawah) lalu isi nilainya

# 5. Jalankan
npm start        # produksi biasa
npm run dev      # mode watch, restart otomatis saat file berubah
```

Pada start pertama aplikasi akan membuat tabel, membuat akun pemilik dari `.env`, dan mengisi data awal (9 produk contoh dan akun pembeli contoh). Buka <http://localhost:3000>.

Data awal bisa diisi ulang secara manual dengan `npm run seed` (produk hanya ditambahkan jika tabel masih kosong).

### Akun

| Peran | Username | Password |
|---|---|---|
| Pemilik | nilai `OWNER_USERNAME` di `.env` | nilai `OWNER_PASSWORD` di `.env` |
| Pembeli contoh | `pembeli` | `pembeli123` |

Akun pembeli contoh dari seeder hanya untuk pengembangan lokal. Hapus atau ganti passwordnya jika aplikasi dipasang di tempat lain.

---

## Variabel lingkungan

Buat file `.env` di root project. File ini tidak masuk Git.

```env
PORT=3000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=kripikpintar
DB_USER=postgres
DB_PASS=isi_password_postgres

SESSION_SECRET=isi_string_acak_yang_panjang
WA_NOMOR=6281234567890

OWNER_USERNAME=isi_username_pemilik
OWNER_PASSWORD=isi_password_pemilik

GEMINI_API_KEY=isi_api_key_gemini
```

| Variabel | Wajib | Keterangan |
|---|:---:|---|
| `OWNER_USERNAME`, `OWNER_PASSWORD` | ✔ | Akun pemilik. Server menolak menyala jika kosong |
| `DB_PASS` | ✔ | Password PostgreSQL |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` | | Bawaan: `localhost`, `5432`, `kripikpintar`, `postgres` |
| `PORT` | | Bawaan `3000` |
| `SESSION_SECRET` | disarankan | Kunci penanda sesi. Selalu isi dengan nilai acak sendiri |
| `WA_NOMOR` | | Nomor WhatsApp penjual, format internasional tanpa `+` |
| `GEMINI_API_KEY` | | Tanpa ini chatbot menolak permintaan (503) dan caption memakai template |
| `GEMINI_MODEL` | | Bawaan `gemini-3.5-flash-lite` |
| `GEMINI_TIMEOUT_MS` | | Batas waktu satu permintaan chat, bawaan `20000` |
| `CAPTION_TIMEOUT_MS` | | Batas waktu caption sebelum beralih ke template, bawaan `8000` |
| `CHAT_FALLBACK`, `CAPTION_FALLBACK` | | `off` untuk mematikan jawaban cadangan (bawaan `on`) |
| `CHAT_BATAS_PER_MENIT` | | Batas pesan chat per menit, bawaan `10` |

API key hanya dibaca di server dan tidak pernah dikirim ke browser.

---

## Pengujian

Memakai Vitest dan Supertest. Test tidak membutuhkan PostgreSQL, API key Gemini, maupun file `.env`: database dan Gemini ditiru (mock), dan variabel lingkungan ditimpa dengan nilai palsu.

```bash
npm test                 # semua test
npm run test:unit        # unit test
npm run test:integration # integration test (HTTP request ke aplikasi)
npm run test:coverage    # semua test + laporan coverage
```

| | Jumlah |
|---|---:|
| Unit test | 265 test di 15 file |
| Integration test | 96 test di 5 file |
| **Total** | **361 test, semua lulus** |

| Statements | Branches | Functions | Lines |
|---:|---:|---:|---:|
| 95,70% | 91,20% | 97,63% | 96,56% |

Laporan HTML coverage dibuat di `coverage/lcov-report/index.html`. Detail strategi, daftar test, dan analisis coverage ada di [`tugas/week11-tugas.md`](tugas/week11-tugas.md).

---

## Keamanan

Lapisan perlindungan yang ada pada kode:

- **Password** disimpan sebagai hash bcrypt; pesan gagal login sama untuk "username salah" dan "password salah".
- **Sesi**: cookie `httpOnly`, sesi dibuat ulang saat login (`regenerate`) untuk mencegah session fixation, masa berlaku 1 hari.
- **Hak akses** diperiksa di server (`wajibLogin`, `wajibPemilik`), bukan hanya disembunyikan di tampilan. Peran akun baru dipaksa `pembeli` di server.
- **Validasi input di server**: registrasi, login, produk (nama, harga, stok), caption, dan pesan chat. Teks di-`trim()` sebelum disimpan.
- **Query database** lewat Sequelize (nilai di-escape oleh ORM, tidak ada query yang dirangkai manual dari input).
- **Output**: template EJS memakai `<%= %>` (otomatis di-escape) untuk data pengguna, dan JavaScript browser menampilkan teks dengan `textContent`, bukan `innerHTML`. Data JSON yang disisipkan ke halaman di-escape karakter `<`-nya.
- **Unggah file**: hanya gambar (JPG, PNG, WEBP, GIF), maksimal 2 MB, nama file dibuat acak.
- **Keamanan AI**: guardrail input dan output, kode jebakan (canary) untuk mendeteksi kebocoran system prompt, data produk diringkas sebelum masuk prompt, serta rate limit.
- API key dan akun pemilik hanya ada di `.env` yang masuk `.gitignore`.

Hasil pengujian keamanan (validasi server-side, sanitasi, HTML escaping, SQL injection, XSS) didokumentasikan di [`tugas/week12-tugas.md`](tugas/week12-tugas.md).

---

## Batasan yang diketahui

- Sesi disimpan di memori server (`MemoryStore` bawaan `express-session`): sesi hilang saat server restart dan tidak cocok untuk banyak instance atau produksi besar.
- Pembatas chat juga di memori, sehingga hitungannya terpisah per proses.
- Keranjang hanya ada di browser pembeli dan tidak tersinkron antar perangkat.
- Tidak ada pembayaran online; pesanan diselesaikan lewat WhatsApp.
- Tailwind dan font dimuat dari CDN, sehingga tampilan penuh membutuhkan internet.

---

## Dokumentasi tugas

| Minggu | Topik | Berkas |
|---|---|---|
| Week 11 | Unit testing, integration testing, code coverage | [`tugas/week11-tugas.md`](tugas/week11-tugas.md) |
| Week 12 | Pengujian keamanan: validasi, sanitasi, HTML escaping, SQL injection, XSS | [`tugas/week12-tugas.md`](tugas/week12-tugas.md) |

Format commit yang dipakai: `WeekN(jenis): deskripsi`, misalnya `Week11(test): add integration testing`.

---

## Pembuat

**Restu Chandra Fitrianto**, NIM 20240140176, Kelas D, Universitas Muhammadiyah Yogyakarta.
