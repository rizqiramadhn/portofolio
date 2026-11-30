# Data Analyst Portfolio — Frontend

Frontend statis satu halaman dengan gaya neumorphism, layout proyek **grid 2 kolom**, toggle Light/Dark, dan Bahasa Indonesia/English. Konten diambil dari Google Sheets melalui Google Apps Script.

## 1. Hubungkan ke Apps Script

1. Buka file `app.js`.
2. Cari baris:
   ```js
   const API_URL = "PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_EXEC_URL_HERE";
   ```
3. Ganti nilainya dengan URL Web App Apps Script yang berakhiran `/exec`, misalnya `https://script.google.com/macros/s/DEPLOYMENT_ID/exec`.
4. Jangan masukkan Spreadsheet ID atau API key ke frontend. Spreadsheet ID tetap disimpan di **Apps Script → Project Settings → Script Properties**.

Frontend memanggil endpoint menggunakan JSONP (`?callback=...`) agar dapat mengambil data lintas domain dari Apps Script.

## 2. Jalankan lokal

Buka `index.html` di browser. Untuk pengujian yang lebih konsisten, jalankan server statis lokal (contoh: ekstensi Live Server di VS Code). Pastikan deployment Apps Script dapat diakses publik.

## 3. Deploy ke GitHub Pages

1. Buat repository GitHub baru.
2. Upload `index.html`, `style.css`, `app.js`, dan `README.md` ke root repository.
3. Buka **Settings → Pages**.
4. Pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu Save.
5. Tunggu URL GitHub Pages aktif.

## 4. Struktur data yang digunakan

Nama sheet mengikuti backend sebelumnya: `Settings`, `Hero`, `About`, `Skills`, `Projects`, `Experience`, `Education`, `Certifications`, `Contact`, `Navigation`, dan `UI_Text`.

Untuk teks bilingual, frontend mencoba kolom berakhiran `_id` atau `_en` (contoh `title_id`, `title_en`, `description_id`, `description_en`). Jika tidak ada, frontend menggunakan kolom dasar. Nama field proyek yang dibaca antara lain `title`, `short_description`, `category`, `year`, `tools`, `image_url`, `project_url`, dan `github_url`.

**Penting:** samakan nama kolom di Google Sheets dengan nama field yang digunakan frontend. Jika nama kolom pada sheet Anda berbeda, sesuaikan fungsi render pada `app.js` atau header sheet-nya.

## 5. Mengganti konten

- Foto profil: `Hero.image_url` atau `Settings.profile_image_url`.
- Nama, role, ringkasan, tombol dan tautan sosial: sheet `Hero`.
- Tentang saya: sheet `About`.
- Skill: sheet `Skills`.
- Kartu proyek: sheet `Projects`. Layout desktop dua kolom dan otomatis satu kolom di layar kecil.
- Pengalaman, pendidikan, sertifikasi, kontak: sheet sesuai namanya.
- Label navigasi dan UI: `Navigation` dan `UI_Text`.
- Gunakan `is_active = TRUE` untuk menampilkan item.

## 6. Catatan

- Theme dan bahasa pilihan pengunjung disimpan di `localStorage`.
- Respons API disimpan sementara di `sessionStorage` selama 5 menit untuk mempercepat kunjungan berikutnya pada tab yang sama.
- Cache server Apps Script tetap dikendalikan oleh `CacheService`.
- Gunakan URL gambar publik yang dapat diakses browser (misalnya URL gambar langsung dari hosting publik). Hindari URL Google Drive berbentuk halaman preview jika gambar tidak tampil sebagai direct image.
- Semua data yang dipublikasikan melalui endpoint publik harus aman untuk dilihat siapa pun. Jangan simpan data privat, token, atau kredensial di sheet yang diekspos.
