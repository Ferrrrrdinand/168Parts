# 168 Parts — Marketplace & Katalog Resmi Sparepart HP Surabaya

Platform e-commerce sparepart HP dengan arsitektur modular: REST API Node.js + Express, tiga opsi database (**Supabase Cloud PostgreSQL**, **SQLite lokal**, **MySQL**), autentikasi JWT, keranjang belanja, promo/voucher, pesanan, chat pembeli–admin, notifikasi, dan sistem konsinyasi.

---

## Tumpukan Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Backend | Node.js + Express, Sequelize (migrasi + seeder), JWT, multer |
| Database | Supabase (PostgreSQL), SQLite (`sqlite3`), MySQL (`mysql2`) — dipilih via `DB_TYPE` |
| Frontend klasik | HTML + CSS + JavaScript modular di `frontend/` (tanpa build step) |
| Frontend React | React + TypeScript + Vite + Tailwind di `frontend-react/` |
| Deploy | Vercel (serverless `api/index.js` + static `frontend/`) |

---

## Menghubungkan ke Supabase (Cloud Database)

### 1. Buat project di Supabase
Masuk ke [Supabase Dashboard](https://supabase.com/dashboard) → **New project** → tunggu hingga database siap.

### 2. Jalankan skema
Buka **SQL Editor**, salin seluruh isi [`backend/data/supabase_schema.sql`](./backend/data/supabase_schema.sql), lalu **Run**. Skrip ini membuat tabel `products`, `promos`, `users`, `orders`, `carts`, `banners`, plus tabel chat/notifikasi/konsinyasi beserta indeks dan data awal.

### 3. Isi `.env`
```env
DB_TYPE=supabase
SUPABASE_URL=https://[PROJECT-ID].supabase.co
SUPABASE_KEY=[ANON-OR-SERVICE-KEY]
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT-ID].supabase.co:5432/postgres
```

### 4. Seed data
```bash
npm run seed:supabase
```

---

## Mode Database Lain

**SQLite (default, tanpa setup)** — data disimpan di `backend/data/pasarin_local.db`:
```env
DB_TYPE=sqlite
SQLITE_FILE=./backend/data/pasarin_local.db
```

**MySQL (XAMPP / Laragon)**:
```env
DB_TYPE=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=pasarin_db
```

Setelah `.env` diubah, jalankan migrasi + seeder Sequelize:
```bash
npm run db:migrate
npm run db:seed
```

---

## Menjalankan Aplikasi

```bash
npm install
npm start          # server Express di :3000
```

| Halaman | URL |
| --- | --- |
| Marketplace | http://localhost:3000 |
| Admin & Seller Centre | http://localhost:3000/admin.html |
| Login / Register | http://localhost:3000/login.html |
| REST API | http://localhost:3000/api |

Frontend React (opsional, pengembangan terpisah):
```bash
cd frontend-react
npm install
npm run dev        # Vite dev server
npm run build      # hasil ke frontend-react/dist
```

---

## Akun Demo

Tombol **Coba Cepat** di halaman login mengisi otomatis:

| Peran | Email | Password |
| --- | --- | --- |
| Pembeli | `demo@pasarin.com` | `demo123` |
| Admin | `admin@pasarin.com` | `admin123` |

---

## Fitur

**Katalog & belanja**
- Pencarian, filter kategori/harga/rating, detail produk, banner hero & flash sale.
- Keranjang realtime, alamat pengiriman dengan pemilih lokasi Google Maps (`gmaps-picker.js`).
- Checkout, kode promo/voucher dengan validasi kuota & diskon.
- Multi-bahasa ringan (`i18n.js`) dan animasi UI (`animations.js`).

**Akun & admin (Seller Centre)**
- Registrasi/login JWT, profil pengguna, riwayat pesanan.
- CRUD produk, promo, banner; pembaruan status pengiriman pesanan.

**Kolaborasi & operasional**
- **Chat**: percakapan pembeli–admin (`chatController` + `chatbot.js`), tabel chat diinisialisasi oleh `backend/data/setupChatTables.js`.
- **Notifikasi**: notifikasi dalam aplikasi (`notificationController`, `setupNotificationTables.js`).
- **Konsinyasi**: alur penitipan barang penjual (`frontend/js/consignment.js`).
- **Sensor & responsif**: penyesuaian UI perangkat (`sensor.js`, `responsive-sensor.css`).

---

## REST API Utama

| Method | Endpoint | Keterangan |
| --- | --- | --- |
| GET | `/api/health` | Status server |
| POST | `/api/auth/register` | Registrasi pengguna |
| POST | `/api/auth/login` | Login, menerbitkan JWT |
| GET | `/api/auth/me` | Profil dari token |
| GET | `/api/products` | Daftar produk (filter kategori, harga, rating, search) |
| GET | `/api/products/:id` | Detail produk |
| POST/PUT/DELETE | `/api/products/:id?` | CRUD produk (admin) |
| GET | `/api/promos` | Promo aktif |
| POST | `/api/promos/validate` | Validasi kode promo |
| GET/POST | `/api/cart` | Baca / tambah item keranjang |
| POST | `/api/orders/checkout` | Proses checkout |
| GET/POST | `/api/banners` | Banner promosi |
| GET/POST | `/api/chat/*` | Percakapan pembeli–admin |
| GET | `/api/notifications` | Notifikasi pengguna |

Semua endpoint selain `health`, `auth`, dan katalog publik memerlukan header `Authorization: Bearer <token>`.

---

## Deploy ke Vercel

`vercel.json` memetakan `/api/*` ke `api/index.js` (membungkus `backend/src/server.js`) dan menyajikan `frontend/` sebagai situs statis. `api/index.js` menginisialisasi koneksi database sekali per instance serverless dan membuat akun default secara non-blocking.

Variabel lingkungan wajib di Vercel: `DB_TYPE=supabase`, `SUPABASE_URL`, `SUPABASE_KEY`, `DATABASE_URL`, `JWT_SECRET`.

---

## Struktur Direktori

```text
168Parts/
├── package.json              # Dependensi & script root
├── .env.example              # Template variabel lingkungan
├── vercel.json               # Rewrite API + static frontend
├── api/index.js              # Entry serverless Vercel
├── backend/
│   ├── data/                 # Skema, seeder, setup tabel chat/notifikasi
│   └── src/
│       ├── config/           # database.js (multi-engine), config.js
│       ├── controllers/      # auth, product, promo, cart, order, banner, chat, notification
│       ├── middleware/       # Autentikasi & otorisasi
│       ├── migrations/       # Migrasi Sequelize
│       ├── models/           # Sequelize + model query
│       ├── routes/           # Router per domain
│       ├── seeders/
│       ├── utils/
│       └── server.js         # Entry point Express
├── frontend/                 # SPA klasik (index.html, admin.html, login.html, css/, js/)
└── frontend-react/           # SPA React + TypeScript + Vite + Tailwind
```

---

## Catatan

- Jangan commit `.env`, `backend/data/*.db`, atau kredensial Supabase.
- `npm test` masih placeholder; verifikasi perubahan lewat `npm start` dan uji endpoint.
- Skrip `frontend-react` dijalankan terpisah dari frontend klasik; keduanya memakai API yang sama.
