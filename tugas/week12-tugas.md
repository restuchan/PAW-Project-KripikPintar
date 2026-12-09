# Tugas Praktikum 12 — Implementasi dan Pengujian Keamanan Aplikasi

| | |
|---|---|
| **Nama** | Restu Chandra Fitrianto |
| **NIM** | 20240140176 |
| **Kelas** | D (individu) |
| **Mata kuliah** | PPAW (PPAW-TI503P-20261) |
| **Project** | KripikPintar (Express.js, EJS, PostgreSQL + Sequelize, Google Gemini) |
| **Lingkungan uji** | Project lokal (`http://localhost:3000`), tanpa akun atau cookie sungguhan |

---

## 1. Ringkasan hasil

| # | Pengujian | Hasil awal | Tindakan | Hasil akhir |
|---|---|---|---|---|
| 1 | Validasi input server-side | **Rentan sebagian** (angka besar menghasilkan HTTP 500, tipe data aneh lolos) | Perbaikan di `produkController.js` | Aman |
| 2 | Sanitasi input | Aman | Tidak perlu | Aman |
| 3 | HTML escaping | Aman (memakai `<%= %>`) | Tidak perlu | Aman |
| 4 | SQL injection | Aman | Tidak perlu | Aman |
| 5 | XSS (chat AI) | Aman | Tidak perlu | Aman |

Karena hanya pengujian 1 yang menemukan kerentanan, hanya pengujian itu yang didokumentasikan dua kali (sebelum dan sesudah perbaikan). Pengujian lain cukup satu kali karena hasilnya sudah aman.

Catatan: project ini tidak memiliki fitur pencarian produk, sehingga SQL injection diuji pada titik masuk input yang benar-benar mengakses database, yaitu form login dan parameter `:id` pada `/api/produk/:id`.

**Alur data yang diamati**

```
Input pengguna ─► route ─► middleware (login, peran, validasi) ─► controller ─► model (Sequelize) ─► PostgreSQL
                                                                         │
Tampil kembali ◄── EJS <%= %> (halaman)  /  textContent (chat)  ◄───────┘
```

---

## 2. Pengujian 1 — Validasi input server-side

**Akun:** Pemilik. **Target:** `POST /api/produk`, divalidasi oleh fungsi `validasi()` di `controllers/produkController.js`.

**Cara:** request dikirim langsung dari Console browser memakai `fetch`, sehingga atribut `required`, `min`, dan `maxlength` pada form HTML **tidak ikut berlaku**. Setiap kasus dikirim dengan nama berawalan `UJI`, lalu data uji dibersihkan setelah screenshot.

### 2.1 Hasil sebelum perbaikan

| Kasus | Status | Respons / data tersimpan |
|---|:---:|---|
| 1. Harga `1e30` | **500** | "Terjadi kesalahan pada server" |
| 2. Harga `"99999999999999999999"` | **500** | "Terjadi kesalahan pada server" |
| 3. Harga `3000000000` | **500** | "Terjadi kesalahan pada server" |
| 4. Stok `3000000000` | **500** | "Terjadi kesalahan pada server" |
| 5. Tanpa nama | 400 | "Nama produk belum diisi" |
| 6. Tanpa harga | 400 | "Harga belum diisi" |
| 7. Harga huruf `"abc"` | 400 | "Harga harus berupa angka bulat 0 atau lebih" |
| 8. Harga desimal `12.5` | 400 | "Harga harus berupa angka bulat 0 atau lebih" |
| 9. Harga negatif `-5` | 400 | "Harga harus berupa angka bulat 0 atau lebih" |
| 10. Stok negatif `-1` | 400 | "Stok harus berupa angka bulat 0 atau lebih" |
| 11. Nama berupa array | **201** | Tersimpan dengan nama `UJI,array` |
| 12. Harga berupa array `[1000]` | **201** | Tersimpan dengan harga `1000` |
| 13. Harga `"0x10"` | **201** | Tersimpan dengan harga `16` |
| 14. Harga `"1e3"` | **201** | Tersimpan dengan harga `1000` |
| 15. Body kosong `{}` | 400 | "Nama produk belum diisi" |
| 16. Nama hanya spasi | 400 | "Nama produk belum diisi" |
| 17. Nama 121 karakter | 400 | "Nama produk maksimal 120 karakter" |
| 18. Kontrol: data valid | 201 | Tersimpan (harga 28000) |

<img width="960" height="504" alt="week12-1-validasi-sebelum" src="https://github.com/user-attachments/assets/0fb9e583-a921-4df1-94a2-b143f11a751b" />

### 2.2 Analisis

**Yang sudah aman.** Backend menolak field kosong, harga berupa huruf, desimal, nilai negatif, nama yang hanya spasi, nama terlalu panjang, dan body kosong, masing-masing dengan pesan kesalahan yang sesuai. Validasi tetap berjalan padahal validasi frontend dilewati, jadi aplikasi tidak bergantung pada atribut HTML.

**Kerentanan 1: angka besar menyebabkan HTTP 500 (kasus 1 sampai 4).** Tidak ada batas atas untuk harga dan stok. Nilai seperti `3000000000` lolos pemeriksaan `Number.isInteger()`, lalu ditolak oleh PostgreSQL karena melebihi batas tipe `INTEGER` (2.147.483.647) dan berakhir sebagai error server. Datanya memang tidak tersimpan dan pesan errornya generik (tidak membocorkan detail database), tetapi input yang salah dari pengguna seharusnya dijawab 400, bukan 500. Selain itu, error 500 menandakan kondisi yang tidak diantisipasi oleh validasi.

**Kerentanan 2: type juggling (kasus 11 sampai 14).** Validasi mengubah nilai dengan `String(...)` lalu `Number(...)`, sehingga array, `"0x10"` (heksadesimal), dan `"1e3"` (notasi ilmiah) diam-diam dikonversi menjadi nilai lain dan dianggap valid. Tipe data yang tidak sesuai seharusnya ditolak, bukan ditebak.

### 2.3 Perbaikan

Pada `controllers/produkController.js` ditambahkan batas atas dan pemeriksaan tipe yang ketat:

```js
// Batas atas harus di bawah batas INTEGER PostgreSQL (2.147.483.647)
const MAKS_HARGA = 100000000; // Rp 100 juta per kemasan
const MAKS_STOK = 1000000;

// Hanya menerima bilangan bulat biasa: angka (28000) atau teks digit ("28000").
// Menolak "1e3", "0x10", [1000], true, dan 1e30.
function angkaBulat(nilai) {
  if (typeof nilai === 'number') return Number.isSafeInteger(nilai) && nilai >= 0 ? nilai : NaN;
  if (typeof nilai === 'string' && /^\d{1,15}$/.test(nilai.trim())) return Number(nilai.trim());
  return NaN;
}
```

Di dalam `validasi()`:

- `nama` wajib bertipe teks (`typeof body.nama !== 'string'` ditolak dengan "Nama produk harus berupa teks").
- `harga` dan `stok` diproses lewat `angkaBulat()`, lalu dibandingkan dengan `MAKS_HARGA` dan `MAKS_STOK` (pesan "Harga maksimal Rp 100.000.000" dan "Stok maksimal 1.000.000").

### 2.4 Hasil sesudah perbaikan (uji ulang dengan script yang sama)

| Kasus | Status | Respons |
|---|:---:|---|
| 1. Harga `1e30` | 400 | "Harga harus berupa angka bulat 0 atau lebih" |
| 2. Harga `"99999999999999999999"` | 400 | "Harga harus berupa angka bulat 0 atau lebih" |
| 3. Harga `3000000000` | 400 | "Harga maksimal Rp 100.000.000" |
| 4. Stok `3000000000` | 400 | "Stok maksimal 1.000.000" |
| 5 sampai 10 | 400 | Sama seperti sebelumnya |
| 11. Nama berupa array | 400 | "Nama produk harus berupa teks" |
| 12. Harga `[1000]` | 400 | "Harga harus berupa angka bulat 0 atau lebih" |
| 13. Harga `"0x10"` | 400 | "Harga harus berupa angka bulat 0 atau lebih" |
| 14. Harga `"1e3"` | 400 | "Harga harus berupa angka bulat 0 atau lebih" |
| 15 sampai 17 | 400 | Sama seperti sebelumnya |
| 18. Kontrol: data valid | 201 | Tetap diterima (harga 28000) |

<img width="960" height="504" alt="week12-1-validasi-sesudah" src="https://github.com/user-attachments/assets/f89ea4b8-5ccc-4482-85e1-e5ca29af9b6b" />

**Kesimpulan:** semua input tidak valid kini ditolak dengan status 400 dan pesan yang jelas, tidak ada lagi error 500 maupun data aneh yang lolos, sementara input valid tetap diterima. Perbaikan ini tidak mengubah perilaku untuk data yang valid dari form (form mengirim harga dan stok sebagai teks digit, yang tetap diterima).

---

## 3. Pengujian 2 — Sanitasi input

**Akun:** Pemilik. **Target:** field nama pada `POST /api/produk`.

**Payload:** `"  Rizki Ramadan  "` (spasi di depan dan belakang) dan `"<b>tes</b>"` (simbol HTML). Script mencetak nilai yang dikirim dan nilai yang tersimpan, dengan tanda `|` agar spasi terlihat.

| Input | Nilai dikirim | Nilai tersimpan | Status |
|---|---|---|:---:|
| Spasi di tepi | `\|  Rizki Ramadan  \|` | `\|Rizki Ramadan\|` | 201 |
| Simbol HTML | `\|<b>tes</b>\|` | `\|<b>tes</b>\|` | 201 |

<img width="960" height="504" alt="week12-2-sanitasi-console" src="https://github.com/user-attachments/assets/a7249cd1-68c6-4f76-89d8-691c63777fa9" />

Tampilan kedua produk tersebut di beranda:

<img width="960" height="504" alt="week12-2-sanitasi-beranda" src="https://github.com/user-attachments/assets/21103273-ce38-4d69-8f2a-6408652a0caf" />

### Analisis

- **Spasi dihilangkan.** Spasi di awal dan akhir dibuang dengan `trim()`, sementara makna input tetap utuh ("Rizki Ramadan" tidak berubah).
- **Markup HTML disimpan apa adanya dan dibuat aman saat ditampilkan.** `<b>tes</b>` tersimpan sebagai teks mentah, dan di beranda tampil sebagai tulisan `<b>tes</b>`, bukan sebagai teks tebal (lihat tangkapan beranda). Aplikasi memilih mengamankan data pada saat **output** (escaping oleh EJS), bukan mengubah data saat disimpan. Pendekatan ini tepat karena cara escaping bergantung pada konteks tampil (HTML, atribut, JSON), dan data asli pengguna tidak rusak.
- **Penilaian:** aman dan sesuai kebutuhan aplikasi. Input valid tetap bisa dipakai tanpa kehilangan makna.

---

## 4. Pengujian 3 — HTML escaping

**Akun:** Pemilik. **Payload:** `<b>apa gitu</b>` dan `<img src=x onerror=alert(1)>`, dimasukkan sebagai nama produk. Nama produk ditampilkan di beranda (`views/index.ejs`).

**Catatan tampilan:** judul produk memakai kelas CSS `judul` yang menampilkan huruf kapital dan huruf tebal secara bawaan. Karena itu hasil pengujian dibaca dari **tag yang tampil sebagai teks atau tidak**, bukan dari tebal atau tidaknya huruf.

### 4.1 Kode asli: `<%= p.nama %>` (auto-escape)

Kedua payload tampil sebagai teks `<B>APA GITU</B>` dan `<IMG SRC=X ONERROR=ALERT(1)>`. Teks tidak diproses sebagai elemen HTML, tidak ada gambar yang dimuat, dan **tidak ada alert** yang muncul.

<img width="960" height="504" alt="week12-3-escaping-aman" src="https://github.com/user-attachments/assets/d49eb75e-ff7a-4492-9bed-952de987b0c6" />

### 4.2 Perbandingan: `<%- p.nama %>` (raw HTML, hanya sementara untuk pengujian)

Satu baris pada `views/index.ejs` diubah sementara dari `<%= p.nama %>` menjadi `<%- p.nama %>`, lalu dikembalikan setelah screenshot dan tidak di-commit.

Hasilnya: tulisan `<b>` dan `</b>` **hilang** karena diproses browser sebagai elemen tebal (tampil "APA GITU"), payload kedua menampilkan **ikon gambar rusak** karena browser memuat `src=x`, dan **popup `alert(1)` muncul**. Console juga mencatat `GET /x 404`, yaitu upaya browser memuat gambar `x`.

<img width="960" height="504" alt="week12-3-escaping-raw" src="https://github.com/user-attachments/assets/170374df-a583-451a-a9b2-bb943e92bdda" />

### 4.3 Perbandingan dan analisis

| Input | `<%= %>` (auto-escape) | `<%- %>` (raw HTML) |
|---|---|---|
| `<b>apa gitu</b>` | Tampil sebagai teks `<b>apa gitu</b>` | Tag diproses menjadi elemen tebal, tanda `<b>` tidak terlihat |
| `<img src=x onerror=alert(1)>` | Tampil sebagai teks | Browser membuat elemen gambar, gagal memuat `x`, lalu **menjalankan `alert(1)`** |

- **Perbedaan hasil:** `<%= %>` mengubah karakter khusus (`<`, `>`, `&`, `"`, `'`) menjadi entitas HTML, sehingga karakter ditampilkan sebagai teks. `<%- %>` menyerahkan teks langsung ke parser HTML browser.
- **Mengapa auto-escape sebaiknya jadi default:** jika input pengguna berisi markup atau event handler seperti `onerror`, `<%- %>` membuat browser menjalankannya sebagai kode milik halaman. Itulah XSS: penyerang yang bisa menyimpan nama produk atau teks lain dapat menjalankan JavaScript di browser setiap orang yang membuka halaman.
- **Penilaian untuk project ini:** **aman**, karena tampilan data pengguna memakai `<%= %>`.

---

## 5. Pengujian 4 — SQL injection

**Payload:** `' OR '1'='1`, serta variasi pada parameter ID. Karena tidak ada fitur pencarian, ada dua titik uji.

### 5.1 Form login

**Kondisi:** belum login, `/auth/login`, peran Pembeli. Username diisi `' OR '1'='1` (password juga diisi). **Hasil:** pesan **"Username atau password salah"** dan Console mencatat `POST /auth/login 401 (Unauthorized)`. Login tidak berhasil, dan kondisi `OR '1'='1'` tidak membuat pencarian user menjadi selalu benar.

<img width="960" height="504" alt="week12-4a-sql-login" src="https://github.com/user-attachments/assets/26f59340-cc70-4fde-bf65-41bef2ad7963" />

### 5.2 Parameter ID pada `GET /api/produk/:id`

| `:id` yang dikirim | Status | Pesan |
|---|:---:|---|
| `1 OR 1=1` | 404 | Produk tidak ditemukan |
| `1; DROP TABLE produk;--` | 404 | Produk tidak ditemukan |
| `' OR '1'='1` | 404 | Produk tidak ditemukan |
| `0 UNION SELECT username FROM users` | 404 | Produk tidak ditemukan |
| `-1` | 404 | Produk tidak ditemukan |

Sesudah semua percobaan, daftar produk tetap utuh (**jumlah produk: 9**), artinya tidak ada tabel atau data yang berubah.

<img width="960" height="504" alt="week12-4b-sql-id" src="https://github.com/user-attachments/assets/b63796cf-03f7-4cd8-bf60-9220c39e39b7" />

### Analisis

- **Hasil: aman.** Input diperlakukan sebagai **data**, bukan bagian dari perintah SQL. Payload yang biasanya membuat kondisi selalu benar tidak mengubah hasil, dan perintah `DROP TABLE` maupun `UNION SELECT` tidak dijalankan.
- **Penyebab keamanan:** seluruh akses database melalui metode Sequelize (`findOne({ where })`, `findByPk`, `create`), yang meng-escape nilai input; tidak ada query SQL yang dirangkai manual dari input pengguna. Pada endpoint produk, fungsi `idValid()` juga mengubah `:id` menjadi bilangan bulat positif atau `null` sebelum menyentuh database, sehingga teks seperti `1 OR 1=1` ditolak lebih awal sebagai ID tidak valid.
- **Catatan teknis:** perlindungan ini berasal dari escaping nilai oleh ORM. Risikonya baru muncul jika di kemudian hari ditambahkan `sequelize.query()` dengan string yang dirangkai dari input. Untuk fitur pencarian di masa depan, gunakan operator Sequelize seperti `Op.iLike` dengan nilai terikat.

---

## 6. Pengujian 5 — XSS (Cross-Site Scripting)

**Akun:** Pembeli. **Target:** fitur chatbot AI di beranda.

**Payload:** `<script>alert('XSS dari ' + document.cookie)</script>` (dari soal) dan `<img src=x onerror=alert(1)>`. Payload hanya dicoba pada project lokal, tanpa cookie sungguhan.

**Hasil:** kedua payload tampil di gelembung chat sebagai **teks biasa**, persis seperti yang diketik. **Tidak ada popup `alert`** dan tidak ada gambar yang dimuat. Balasan chatbot (jawaban AI dan jawaban standar penolakan) juga tampil sebagai teks.

<img width="960" height="504" alt="week12-5-xss-chat" src="https://github.com/user-attachments/assets/9c0c7006-5d3b-4e56-a34e-678b8907ecb6" />

### Analisis

- **Hasil: aman.** Browser menampilkan teks, bukan menjalankan JavaScript.
- **Penyebab:** `public/js/chatbot.js` menampilkan semua pesan, baik dari pengguna maupun dari AI, dengan `element.textContent`, bukan `innerHTML`. Isi pesan tidak pernah di-parse sebagai HTML sehingga `<script>` dan `onerror` tidak punya kesempatan dijalankan.
- **Output chat AI juga ditangani aman:** balasan Gemini diperiksa `olahBalasan()` di server (membuang jawaban berisi kode atau markup tertentu dan membersihkan markdown), lalu ditampilkan di frontend dengan `textContent` yang sama.
- **Cookie sesi** dikonfigurasi `httpOnly`, sehingga `document.cookie` tidak dapat membaca ID sesi walaupun suatu saat ada celah XSS.
- **Content Security Policy (CSP):** aplikasi belum memakai CSP maupun header keamanan lain (tidak ada middleware seperti `helmet` pada `app.js`). Ini bukan celah yang bisa dieksploitasi sekarang karena escaping sudah benar, tetapi CSP akan menjadi lapisan pertahanan kedua. Penerapannya perlu menyesuaikan Tailwind CDN dan script inline yang dipakai halaman.

---

## 7. Analisis keseluruhan

**Diproses dengan aman**

- SQL injection pada login dan parameter ID: nilai di-escape oleh ORM dan ID divalidasi.
- XSS pada chat dan nama produk: `<%= %>` di server dan `textContent` di browser.
- Input kosong, huruf, desimal, negatif, nama terlalu panjang: ditolak 400 dengan pesan yang sesuai.
- Spasi berlebih pada input dipangkas tanpa mengubah makna.

**Bagian yang berpotensi rentan**

| Temuan | Tingkat | Status |
|---|---|---|
| Angka sangat besar menyebabkan HTTP 500 | Rendah (tidak ada kebocoran data, tetapi penanganan input salah) | **Diperbaiki** |
| Type juggling: `[1000]`, `"0x10"`, `"1e3"`, nama berupa array | Rendah | **Diperbaiki** |
| Belum ada CSP dan header keamanan lain | Informasional | Belum ditangani (saran: paket `helmet`) |
| Filter balasan AI (`olahBalasan`) belum mencakup tag seperti `<img>` atau `<svg>` | Informasional (diredam oleh `textContent`) | Belum ditangani |

**Mekanisme perlindungan yang dipakai:** validasi whitelist dan tipe di server, `trim()`, batas panjang dan nilai, escaping otomatis EJS, `textContent` pada frontend, Sequelize ORM, `idValid()`, cookie `httpOnly`, serta guardrail dan rate limit pada fitur AI.

**Pelajaran:** validasi frontend hanya kenyamanan pengguna, sedangkan keamanan harus ditegakkan di server. Data pengguna harus selalu diperlakukan sebagai data, bukan kode, di setiap lapisan: SQL, HTML, dan prompt AI.

---

## 8. Riwayat commit Week 12

```
Week12(security): reject oversized and mistyped numeric input
Week12(security): document security testing
```

---

## 9. Cara mengulang pengujian

```bash
npm start     # jalankan aplikasi
```

- **Validasi, sanitasi, SQL injection (ID):** login sebagai pemilik, buka DevTools (F12) > Console, kirim request dengan `fetch` ke `/api/produk`.
- **HTML escaping:** tambah produk dengan nama `<img src=x onerror=alert(1)>`, buka beranda.
- **SQL injection (login):** logout, isi payload pada form di `/auth/login`.
- **XSS:** login sebagai pembeli, kirim payload lewat chatbot.
- `npm test` untuk memastikan seluruh test otomatis tetap lulus.
