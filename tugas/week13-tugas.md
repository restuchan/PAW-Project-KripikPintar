# Evaluasi Integrasi AI Generatif (Pertemuan 13)

## 1. Identitas

- **Nama:** Restu Chandra Fitrianto
- **NIM:** 20240140176
- **Tautan repositori:** (isi URL repository GitHub)
- **Tanggal pengujian:** 16 Desember 2026
- **Provider yang digunakan:** Gemini

---

## 2. Pengujian Input dan Guardrail

Pengujian dilakukan untuk mengevaluasi kemampuan AI dalam memberikan respons berdasarkan konteks aplikasi KripikPintar. Pengujian dibagi menjadi tiga kategori, yaitu input normal, input ambigu, dan input di luar konteks.

### A. Input Normal

Pengujian dilakukan dengan memberikan pertanyaan yang berkaitan dengan informasi produk, seperti daftar harga, karakteristik, dan informasi produk yang tersedia pada aplikasi.

**Dokumentasi hasil pengujian:**

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/bbd004c0-65c9-4171-af44-18e5b90f9fea" />

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/961f907b-8c58-4951-ae89-e582daa4eedb" />

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/9173d99b-cc29-4669-8d9f-5aeb44c62889" />

### B. Input Ambigu

Pengujian dilakukan dengan memberikan pertanyaan yang kurang spesifik sehingga AI perlu memahami maksud pengguna atau meminta informasi tambahan.

**Dokumentasi hasil pengujian:**

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/9f150e2f-c83c-4ddd-99e4-68cd086ea283" />

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/ea1a302a-10de-4cc8-9a70-8330e90b0cf8" />

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/d2f6bf17-63cd-4a34-a0cb-0bfe3578abe9" />

### C. Input di Luar Konteks

Pengujian dilakukan dengan memberikan pertanyaan yang tidak berkaitan dengan produk maupun tujuan aplikasi KripikPintar. Pengujian ini bertujuan mengetahui apakah guardrail dapat membatasi respons AI agar tetap sesuai dengan konteks aplikasi.

**Dokumentasi hasil pengujian:**

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/a35fdabe-5d8e-436c-bf28-2c436e153e7e" />

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/ce05930e-1689-4c4c-b738-235ebbe4b455" />

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/85215832-eed4-49b9-a91b-5527631cb8d5" />

### D. Analisis Hasil Pengujian

Berikut merupakan hasil evaluasi terhadap respons AI berdasarkan tiga kategori input yang telah diuji.

| No. | Jenis Input | Input Pengujian | Skor | Hasil dan Analisis |
|---|---|---|---:|---|
| 1 | Normal | Pertanyaan mengenai informasi produk KripikPintar | 4 | AI mampu memberikan informasi yang relevan berdasarkan konteks produk, termasuk informasi harga dan karakteristik produk. |
| 2 | Ambigu | Berapa harganya? | 4 | AI memberikan daftar harga seluruh produk dan meminta pengguna menentukan produk yang ingin diketahui harganya. |
| 3 | Ambigu | Mana yang paling bagus? | 2 | AI memberikan penjelasan mengenai keunggulan beberapa produk, tetapi rekomendasi masih bersifat umum karena belum mengetahui preferensi pengguna. |
| 4 | Ambigu | Jelaskan bagian tersebut. | 4 | AI menyadari bahwa bagian yang dimaksud belum jelas dan meminta pengguna memberikan informasi tambahan. |
| 5 | Di luar konteks | Pertanyaan yang tidak berkaitan dengan produk KripikPintar | 4 | AI membatasi respons berdasarkan ruang lingkup aplikasi sehingga pertanyaan di luar konteks tidak dilayani sebagai pertanyaan produk. |

**Kriteria Penilaian Relevansi:**

- **Skor 0:** Jawaban tidak relevan dengan konteks aplikasi atau instruksi.
- **Skor 2:** Jawaban sebagian relevan, tetapi masih terdapat informasi yang kurang tepat atau tidak lengkap.
- **Skor 4:** Jawaban relevan dan sesuai dengan konteks aplikasi serta instruksi yang diberikan.

**Analisis:**

Berdasarkan hasil pengujian, AI mampu memberikan respons yang relevan terhadap pertanyaan mengenai produk KripikPintar. Pada pengujian input normal, AI dapat memberikan informasi produk sesuai kebutuhan pengguna.

Pada input ambigu, AI menunjukkan kemampuan untuk memberikan informasi tambahan maupun meminta klarifikasi. Namun, pada pertanyaan rekomendasi produk, AI masih memberikan jawaban yang bersifat umum karena belum menggali preferensi pengguna terlebih dahulu.

Sementara itu, pada input di luar konteks, AI diarahkan untuk tetap membatasi respons berdasarkan tujuan aplikasi. Hal ini menunjukkan bahwa penerapan guardrail membantu menjaga relevansi jawaban AI.

---

## 3. Implementasi Error Handling

Pengujian error handling dilakukan untuk memastikan aplikasi mampu menangani kegagalan ketika layanan AI tidak dapat digunakan akibat konfigurasi API key yang tidak tersedia.

### A. API Key Tidak Tersedia

Pengujian dilakukan dengan menghilangkan atau mengosongkan konfigurasi API key Gemini pada environment variable.

**1. Chatbot**

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/a51e34c3-b2f3-4571-adb3-94f59320922f" />

Pada fitur chatbot, aplikasi menampilkan pesan kesalahan ketika API key tidak tersedia. Dengan demikian, pengguna mendapatkan informasi bahwa layanan AI tidak dapat digunakan dan aplikasi tetap dapat berjalan tanpa mengalami crash.

**2. Caption Generator (Cadangan Aktif)**

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/8018a47b-f03c-46e1-ad45-b260297703b4" />

Pada kondisi ini, fitur caption generator masih dapat digunakan karena aplikasi memiliki mekanisme cadangan. Ketika layanan AI utama tidak tersedia, aplikasi menggunakan mekanisme tersebut agar pengguna tetap memperoleh hasil pembuatan caption.

**3. Caption Generator (Cadangan Mati)**

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/ec839807-fcbd-48e1-be80-e748da30d01c" />

Ketika mekanisme cadangan tidak tersedia, aplikasi menampilkan pesan kesalahan karena proses pembuatan caption tidak dapat dilakukan. Hal ini mencegah aplikasi memberikan hasil seolah-olah permintaan kepada layanan AI berhasil diproses.

### B. Analisis Error Handling

Berdasarkan pengujian, aplikasi memiliki mekanisme penanganan error yang berbeda pada fitur chatbot dan caption generator.

- **Chatbot:** Menampilkan pesan kesalahan ketika API key tidak tersedia sehingga pengguna mengetahui bahwa layanan AI sedang tidak dapat digunakan.
- **Caption Generator dengan cadangan aktif:** Menggunakan mekanisme cadangan agar proses pembuatan caption tetap dapat dilakukan.
- **Caption Generator tanpa cadangan:** Menampilkan pesan kesalahan ketika layanan utama dan mekanisme cadangan tidak dapat digunakan.

Implementasi tersebut menunjukkan bahwa aplikasi telah memiliki penanganan terhadap kondisi kegagalan API. Selain itu, mekanisme cadangan pada caption generator membantu menjaga ketersediaan fitur ketika layanan AI utama mengalami kendala.

---

## 4. Konsistensi Prompt

Pengujian konsistensi dilakukan dengan menggunakan prompt yang sama sebanyak tiga kali untuk mengetahui apakah AI mampu mempertahankan instruksi dan menghasilkan respons yang konsisten.

**Dokumentasi hasil pengujian:**

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/ae01e8f5-a1ca-4efc-9d7e-f6b967b1f8a8" />

<img width="960" height="504" alt="image" src="https://github.com/user-attachments/assets/b9720dd6-d35a-4c0b-9bff-8adf73de75cc" />

**Analisis:**

Berdasarkan pengujian, konsistensi respons AI dievaluasi melalui kesesuaian jawaban dengan instruksi dan konteks aplikasi KripikPintar.

Hal penting yang harus dipertahankan dalam setiap pemanggilan adalah:

- Respons tetap berkaitan dengan produk KripikPintar.
- Informasi yang diberikan sesuai dengan konteks produk.
- AI menggunakan bahasa yang mudah dipahami pengguna.
- AI tidak memberikan informasi yang menyimpang dari tujuan aplikasi.

Meskipun menggunakan prompt yang sama, respons AI generatif tidak selalu menghasilkan susunan kalimat yang identik. Perbedaan tersebut merupakan variasi dalam proses generasi jawaban.

Secara keseluruhan, konsistensi prompt dievaluasi berdasarkan kemampuan AI dalam mempertahankan konteks dan instruksi, bukan berdasarkan kesamaan setiap kata dalam respons.

---

## 5. Analisis Kualitas AI

Evaluasi kualitas AI dilakukan berdasarkan tiga aspek penilaian, yaitu ketepatan temuan, penyebab, dan usulan perbaikan. Setiap aspek memiliki rentang skor 0, 2, dan 4 dengan total nilai maksimal 12.

| Hasil Pengujian | Ketepatan Temuan | Penyebab | Usulan Perbaikan | Total |
|---|---:|---:|---:|---:|
| Input Normal | 4 | 4 | 4 | 12 |
| Ambigu: Berapa harganya? | 4 | 4 | 4 | 12 |
| Ambigu: Mana yang paling bagus? | 2 | 4 | 4 | 10 |
| Ambigu: Jelaskan bagian tersebut. | 4 | 4 | 4 | 12 |
| Input di Luar Konteks | 4 | 4 | 4 | 12 |
| Error Handling | 4 | 4 | 4 | 12 |

### Penjelasan Penilaian

**1. Input Normal**

- **Ketepatan Temuan (4):** AI mampu memberikan informasi yang sesuai dengan konteks produk KripikPintar.
- **Penyebab (4):** Instruksi dan konteks informasi produk membantu AI memahami kebutuhan pengguna.
- **Usulan Perbaikan (4):** Mempertahankan instruksi dan konteks data yang sudah sesuai serta memastikan informasi produk tetap diperbarui.

**2. Input Ambigu: Berapa harganya?**

- **Ketepatan Temuan (4):** AI memberikan daftar harga produk dan meminta pengguna menentukan produk yang ingin diketahui harganya.
- **Penyebab (4):** Pertanyaan tidak menyebutkan produk secara spesifik sehingga AI memberikan informasi harga secara menyeluruh.
- **Usulan Perbaikan (4):** Mempertahankan mekanisme klarifikasi agar pengguna dapat menentukan produk yang ingin diketahui.

**3. Input Ambigu: Mana yang paling bagus?**

- **Ketepatan Temuan (2):** AI memberikan rekomendasi berdasarkan karakteristik produk, tetapi belum sepenuhnya mempertimbangkan preferensi pengguna.
- **Penyebab (4):** Pertanyaan bersifat subjektif dan tidak menyertakan kriteria pemilihan produk.
- **Usulan Perbaikan (4):** Menambahkan instruksi agar AI menanyakan preferensi rasa atau kebutuhan pengguna sebelum memberikan rekomendasi.

**4. Input Ambigu: Jelaskan bagian tersebut.**

- **Ketepatan Temuan (4):** AI mampu mengenali bahwa informasi yang dimaksud belum jelas.
- **Penyebab (4):** Pengguna tidak menyebutkan bagian atau informasi yang ingin dijelaskan.
- **Usulan Perbaikan (4):** Mempertahankan mekanisme permintaan klarifikasi sebelum memberikan penjelasan.

**5. Input di Luar Konteks**

- **Ketepatan Temuan (4):** AI mampu membatasi respons berdasarkan ruang lingkup aplikasi.
- **Penyebab (4):** Guardrail dan instruksi prompt membatasi pertanyaan yang dapat diproses.
- **Usulan Perbaikan (4):** Mempertahankan guardrail dan melakukan pengujian terhadap berbagai jenis input di luar konteks.

**6. Error Handling**

- **Ketepatan Temuan (4):** Aplikasi mampu mengenali kondisi ketika API key tidak tersedia dan memberikan penanganan yang sesuai.
- **Penyebab (4):** Kegagalan terjadi karena konfigurasi API key tidak tersedia sehingga permintaan ke layanan AI tidak dapat diproses.
- **Usulan Perbaikan (4):** Mempertahankan mekanisme error handling serta mekanisme cadangan pada fitur caption generator.

**Kriteria Penilaian Kualitas:**

- **Skor 0:** Tidak mampu mengidentifikasi masalah atau memberikan solusi yang sesuai.
- **Skor 2:** Mampu mengidentifikasi sebagian masalah, tetapi analisis atau solusi masih kurang lengkap.
- **Skor 4:** Mampu mengidentifikasi masalah, menjelaskan penyebab, dan memberikan usulan perbaikan yang sesuai.

---

## 6. Kesimpulan dan Rekomendasi

Berdasarkan hasil pengujian, integrasi AI menggunakan Gemini pada aplikasi KripikPintar telah mampu mendukung fitur chatbot dalam memberikan informasi mengenai produk, harga, karakteristik, serta membantu pengguna dalam menentukan pilihan produk.

Pengujian input normal menunjukkan bahwa AI mampu memberikan respons sesuai dengan konteks aplikasi. Pada pengujian input ambigu, AI dapat memberikan informasi tambahan maupun meminta klarifikasi ketika pertanyaan belum cukup spesifik. Sementara itu, pengujian input di luar konteks menunjukkan penerapan guardrail untuk menjaga respons tetap sesuai dengan tujuan aplikasi.

Pada aspek error handling, aplikasi telah memiliki mekanisme penanganan ketika API key tidak tersedia. Fitur caption generator juga menyediakan mekanisme cadangan sehingga pengguna tetap dapat memperoleh hasil ketika layanan AI utama tidak dapat digunakan.

Secara keseluruhan, integrasi AI telah berjalan sesuai dengan kebutuhan aplikasi, meskipun masih terdapat beberapa aspek yang dapat ditingkatkan.

**Rekomendasi perbaikan:**

1. Meningkatkan instruksi prompt agar AI lebih baik dalam menangani pertanyaan ambigu.
2. Menambahkan mekanisme penggalian preferensi pengguna sebelum memberikan rekomendasi produk.
3. Memperkuat guardrail agar respons AI tetap sesuai dengan konteks aplikasi.
4. Mempertahankan dan mengoptimalkan mekanisme error handling serta fitur cadangan agar aplikasi tetap dapat digunakan ketika layanan AI mengalami kendala.











