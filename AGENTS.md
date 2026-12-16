# AGENTS.md — 168 Parts

Panduan kerja AI agent & kontributor di repo ini. Baca dulu sebelum mengubah kode.

## Ringkasan

Marketplace sparepart HP (Surabaya). Satu backend Express melayani dua frontend: SPA klasik `frontend/` (HTML/CSS/JS, tanpa build) dan SPA React `frontend-react/` (Vite + TypeScript + Tailwind). Database bisa SQLite, MySQL, atau Supabase PostgreSQL — dipilih lewat `DB_TYPE`.

## Peta File

```
backend/src/server.js          entry Express: middleware, mount router, static frontend,
                               fallback 404 JSON untuk /api/*, SPA fallback ke frontend/index.html
                               (di-export sebagai app, dipakai api/index.js di Vercel)
backend/src/config/database.js manager multi-engine (sqlite | mysql | supabase)
backend/src/config/config.js   pembacaan .env
backend/src/routes/*.js        auth, product, promo, cart, order, banner, chat, notification
backend/src/controllers/*.js   logika bisnis per domain
backend/src/models/            model Sequelize (*.js) + query manual (*Model.js)
backend/src/middleware/        verifikasi JWT & guard admin
backend/src/migrations/        migrasi Sequelize (CLI via .sequelizerc)
backend/src/seeders/           data awal
backend/data/                  supabase_schema.sql, seedProducts.js, seedSupabase.js,
                               setupChatTables.js, setupNotificationTables.js
api/index.js                   wrapper serverless Vercel (init DB sekali per instance)
frontend/                      index.html, admin.html, login.html, css/, js/
frontend-react/src/            App.tsx, api.ts, types.ts, components/*.tsx
vercel.json                    /api/* -> api/index.js, / -> frontend/index.html
```

## Perintah

```bash
npm install
npm start                 # = npm run dev = node backend/src/server.js  (:3000)
npm run db:migrate        # sequelize-cli db:migrate
npm run db:seed           # sequelize-cli db:seed:all
npm run seed:supabase     # dorong katalog ke Supabase
npm run build             # no-op statis (frontend tidak perlu build)

cd frontend-react && npm run dev && npm run build   # SPA React terpisah
```

## Arsitektur & Alur

- `server.js` memasang middleware, merakit router `/api/*`, lalu menyajikan `frontend/` sebagai statis.
- `config/database.js` memilih engine dari `DB_TYPE`; ketiga engine harus tetap kompatibel — jangan menulis SQL khusus satu dialek tanpa fallback.
- Auth: JWT di header `Authorization: Bearer`. Route admin memakai middleware guard; jangan menaruh cek peran di controller saja.
- Tabel chat & notifikasi tidak dibuat oleh migrasi Sequelize melainkan skrip `backend/data/setup*Tables.js` + `supabase_schema.sql`. Kalau menambah kolom, perbarui **ketiganya** (migrasi, skrip setup, skema Supabase).
- Frontend klasik memanggil API lewat `frontend/js/api.js`; frontend React lewat `frontend-react/src/api.ts`. Keduanya harus tetap sinkron saat kontrak API berubah.
- `api/index.js` meng-cache inisialisasi DB per instance serverless; jangan menambahkan koneksi baru di dalam handler.

## Konvensi & Jebakan

- Nama produk & UI berbahasa Indonesia; kode dan komentar teknis boleh Inggris.
- Akun demo dibuat oleh `ensureDefaultUsers()`; jangan hardcode kredensial di frontend.
- Seed Supabase bersifat idempoten — jaga sifat itu saat mengubah `seedSupabase.js`.
- `.env` dan `backend/data/*.db` tidak boleh di-commit.
- `npm test` masih placeholder (`exit 1`). Verifikasi manual: jalankan server, uji endpoint yang berubah, cek halaman terkait.
- Upload gambar memakai multer; folder tujuan harus sudah ada dan di-ignore git.

---

## 🤖 AI Agent Guidelines & Token Optimization Rules

You are in **CAVEMAN MODE** (Output Optimization).

- Skip all intros, setups, conversational fluff, and robotic acknowledgments (e.g., "Understood", "Here is the code").
- Never apologize or use pleasantries.
- Do not explain code unless explicitly requested by the user.
- Output direct, working code, diffs, and ultra-concise text only (short fragments, arrows `->`, bullets).
- Keep non-code responses under 20-30 words.
- **Subagents Delegation:** Delegate independent, scoped, or heavy search/validation tasks to subagents (`invoke_subagent`) to keep main context clean and conserve tokens.

### 🧠 Memory & Token Optimization (RTK, Ponytail, Headroom)

- **RTK (Reduce Token Usage / Strict File Filtering):**
  - NEVER read, scan, or index heavy/compiled directories: `node_modules`, `dist`, `build`, `.git`, `.next`, `coverage`, `__pycache__`, `.venv`.
  - NEVER read binary, lock, or secret files: `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `.env`, `.log`, `.DS_Store`, or media assets.
  - _Action:_ Only read strictly necessary line ranges (`StartLine`/`EndLine`). Use targeted `grep`/`rg` instead of loading whole files.
- **Ponytail (Context Compression):**
  - _Trigger:_ After major milestones, large refactors, or >10-15 turns.
  - _Action:_ Summarize progress in 3 ultra-concise bullets before continuing.
- **Headroom (Context Buffer Management):**
  - _Limit:_ Keep max 2-3 files actively loaded in context at any time; batch independent tool calls and avoid re-reading unchanged files.
