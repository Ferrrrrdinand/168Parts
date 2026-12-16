const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config/config');
const dbManager = require('./config/database');
const userModel = require('./models/userModel');

<<<<<<< Updated upstream
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const cartRoutes = require('./routes/cartRoutes');
const orderRoutes = require('./routes/orderRoutes');
const promoRoutes = require('./routes/promoRoutes');
const bannerRoutes = require('./routes/bannerRoutes');
const chatRoutes = require('./routes/chatRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
=======
// BUGFIX: routes => controllers => models => config/sequelize.js.
// Dulu route di-require SEBELUM dbManager.init(), jadi engine Sequelize selalu
// diambil dari env DB_TYPE dan tidak pernah ikut engine hasil negosiasi runtime.
// Route sekarang dimuat lazy setelah database siap (lihat bootstrap() di bawah).
let authRoutes, productRoutes, cartRoutes, orderRoutes, promoRoutes, bannerRoutes;

function loadRoutes() {
  authRoutes = require('./routes/authRoutes');
  productRoutes = require('./routes/productRoutes');
  cartRoutes = require('./routes/cartRoutes');
  orderRoutes = require('./routes/orderRoutes');
  promoRoutes = require('./routes/promoRoutes');
  bannerRoutes = require('./routes/bannerRoutes');
}
>>>>>>> Stashed changes

const app = express();

// Middleware dasar
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Request logger sederhana
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.originalUrl.startsWith('/api')) {
      console.log(`[API] ${req.method} ${req.originalUrl} - ${res.statusCode} (${duration}ms)`);
    }
  });
  next();
});

<<<<<<< Updated upstream
// API Routes - Dukung baik prefix /api maupun langsung (untuk kompatibilitas Vercel Serverless Function & Standalone)
app.use(['/api/auth', '/auth'], authRoutes);
app.use(['/api/products', '/products'], productRoutes);
app.use(['/api/cart', '/cart'], cartRoutes);
app.use(['/api/orders', '/orders'], orderRoutes);
app.use(['/api/promos', '/promos'], promoRoutes);
app.use(['/api/banners', '/banners'], bannerRoutes);
app.use(['/api/chats', '/chats'], chatRoutes);
app.use(['/api/notifications', '/notifications'], notificationRoutes);
=======
// API Routes (dimounting setelah database selesai dinegosiasi)
>>>>>>> Stashed changes

// Health check endpoint dengan pengujian koneksi database Supabase nyata
app.get(['/api/health', '/health', '/api/health/db', '/health/db'], async (req, res) => {
  const startTime = Date.now();
  let dbStatus = 'disconnected';
  let dbMessage = 'Database belum terhubung';
  let dbName = 'postgres';
  let latencyMs = 0;
  let errorDetail = null;

  try {
    const dbRes = await dbManager.query('SELECT NOW() as now, current_database() as db_name');
    latencyMs = Date.now() - startTime;
    if (dbRes && dbRes.length > 0) {
      dbStatus = 'connected';
      dbName = dbRes[0].db_name || (dbManager.dbType === 'mysql' ? (process.env.DB_NAME || 'mysql') : 'postgres');
      dbMessage = `${dbManager.dbType === 'mysql' ? 'MySQL' : 'Supabase PostgreSQL Cloud'} (${dbName}) terhubung`;
    }
  } catch (err) {
    latencyMs = Date.now() - startTime;
    dbStatus = 'disconnected';
    dbMessage = err.message || 'Gagal koneksi database';
    errorDetail = dbManager.lastError || { message: err.message, code: err.code };
  }

  const isHealthy = dbStatus === 'connected';

  return res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'ok' : 'degraded',
    database: {
      status: dbStatus,
      type: dbManager.dbType,
      connected: isHealthy,
      databaseName: dbName,
      message: dbMessage,
      latencyMs,
      error: errorDetail
    },
    timestamp: new Date().toISOString(),
    service: '168 Part System by Fernova'
  });
});

// Melayani Frontend Utama (Original Design dengan Tema Soft Red 168 Parts)
// Serta menyediakan akses ke React Vite App di /react
const fs = require('fs');
const reactDistPath = path.resolve(__dirname, '../../frontend-react/dist');
const legacyFrontendPath = path.resolve(__dirname, '../../frontend');

// Melayani Frontend Toko Shopee 168 Parts sebagai frontend default
app.use(express.static(legacyFrontendPath));

if (fs.existsSync(reactDistPath)) {
  app.use('/react', express.static(reactDistPath));
}

// Fallback router untuk SPA & Static HTML
app.use((req, res, next) => {
  const url = req.originalUrl || req.url || '';
  if (url.startsWith('/api') || url.startsWith('/auth') || url.startsWith('/products') || url.startsWith('/cart') || url.startsWith('/orders') || url.startsWith('/promos') || url.startsWith('/banners') || url.startsWith('/chats') || url.startsWith('/notifications')) {
    return res.status(404).json({
      success: false,
      message: `Endpoint API ${req.method} ${url} tidak ditemukan.`
    });
  }
  if (url.startsWith('/react') && fs.existsSync(reactDistPath)) {
    return res.sendFile(path.join(reactDistPath, 'index.html'));
  }
  res.sendFile(path.join(legacyFrontendPath, 'index.html'));
});

// Start Server & Database (Hanya saat standalone server: node backend/src/server.js)
const PORT = config.port;
if (require.main === module) {
  app.listen(PORT, async () => {
    console.log('====================================================');
    console.log(`🚀 168 Parts Backend Server berjalan di port ${PORT}`);
    console.log(`🌐 Website Frontend: http://localhost:${PORT}`);
    console.log(`🔐 Halaman Login:    http://localhost:${PORT}/login.html`);
    console.log(`📡 API Base URL:     http://localhost:${PORT}/api`);
    console.log('====================================================');
    await dbManager.init();
    await userModel.ensureDefaultUsers();
  });
}

<<<<<<< Updated upstream
module.exports = app;
=======
// Start Server & Database
const PORT = config.port;

function mountApiRoutes() {
  loadRoutes();
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/promos', promoRoutes);
  app.use('/api/banners', bannerRoutes);
}

// Bootstrap: negosiasikan DB dulu, mount route, baru buka port.
// Urutan ini penting supaya tidak ada jendela request masuk saat API belum terpasang.
async function bootstrap() {
  await dbManager.init();
  mountApiRoutes();

  const server = app.listen(PORT, () => {
    console.log('====================================================');
    console.log(`🚀 Pasarin Backend Server berjalan di port ${PORT}`);
    console.log(`🌐 Website Frontend: http://localhost:${PORT}`);
    console.log(`🔐 Halaman Login:    http://localhost:${PORT}/login.html`);
    console.log(`📡 API Base URL:     http://localhost:${PORT}/api`);
    console.log(`🗄️  Engine database : ${dbManager.dbType}`);
    console.log('====================================================');
  });

  // BUGFIX: tanpa handler ini, tabrakan port (EADDRINUSE) membuat proses mati diam-diam
  // padahal log sudah mencetak "Server berjalan". Sekarang pesan error jelas + cara ubah port.
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`❌ Port ${PORT} sudah dipakai proses lain (EADDRINUSE).`);
      console.error(`   Ganti port lewat .env, contoh:  PORT=3100 npm run dev`);
    } else {
      console.error('❌ Gagal menjalankan server:', err.message);
    }
    process.exit(1);
  });

  // Matikan dengan rapi (SIGINT/SIGTERM) agar koneksi database ikut ditutup
  const shutdown = (signal) => {
    console.log(`\n🛑 Menerima ${signal}, menutup server...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('❌ Gagal bootstrapping server:', err && err.stack ? err.stack : err);
  process.exit(1);
});
>>>>>>> Stashed changes
