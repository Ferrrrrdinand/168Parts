require('dotenv').config();

<<<<<<< Updated upstream
const pgConfig = {
  dialect: 'postgres',
  use_env_variable: 'DATABASE_URL',
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false
    }
  },
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000
  },
  logging: false
};

module.exports = {
  development: pgConfig,
  test: pgConfig,
  production: pgConfig
=======
const sqliteStoragePath = path.resolve(__dirname, '../../../backend/data/pasarin_local.db');

/**
 * Normalisasi dialect agar konsisten dengan DB_TYPE di .env
 * Catatan bug lama: DB_TYPE=supabase dulu TIDAK tertangani sehingga
 * sequelize diam-diam memakai sqlite (migration tidak pernah jalan ke Postgres).
 *
 * BUGFIX divergensi engine: config/database.js menegosiasi engine saat runtime
 * (Supabase gagal -> fallback SQLite), tapi config/sequelize.js hanya melihat env.
 * Akibatnya saat mode cloud gagal, seluruh write Sequelize (User/Order/Banner/Promo)
 * tetap mencoba host mati dan gagal diam-diam. Sekarang kita ikuti engine efektif.
 */
function effectiveType() {
  try {
    const dbManager = require('./database');
    if (dbManager && dbManager.isConnected && dbManager.dbType) {
      return String(dbManager.dbType).toLowerCase();
    }
  } catch (e) {
    /* database.js belum ter-init — pakai env apa adanya */
  }
  return (process.env.DB_TYPE || 'sqlite').toLowerCase();
}

function resolveDialect() {
  const type = effectiveType();
  if (type === 'mysql' || type === 'mariadb') return 'mysql';
  if (type === 'supabase' || type === 'postgres' || type === 'postgresql' || type === 'pg') return 'postgres';
  return 'sqlite';
}

/**
 * Konfigurasi basis: jika DB_TYPE=supabase/postgres dan DATABASE_URL tersedia,
 * pakai connection string Postgres (Supabase). Kalau tidak, fallback ke sqlite lokal.
 */
function buildEnvConfig() {
  const dialect = resolveDialect();
  const databaseUrl = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || '';

  // Hanya pakai Postgres kalau:
  //  a) runtime sudah menegosiasi engine dan pgPool-nya hidup (aplikasi server), ATAU
  //  b) belum ada negosiasi runtime sama sekali (jalur CLI sequelize-cli: db:migrate/db:seed),
  //     sehingga kredensial cloud dari .env tetap dihormati.
  let runtimeNegotiated = false;
  let poolAlive = false;
  try {
    const dbManager = require('./database');
    runtimeNegotiated = Boolean(dbManager && dbManager.isConnected);
    poolAlive = Boolean(dbManager && dbManager.pgPool);
  } catch (e) { /* ignore */ }

  const usePostgres = dialect === 'postgres' && (!runtimeNegotiated || poolAlive);

  if (usePostgres && databaseUrl && !databaseUrl.includes('[YOUR-PASSWORD]')) {
    const useSsl = /supabase\.co/i.test(databaseUrl);
    return {
      dialect: 'postgres',
      use_env_variable: 'DATABASE_URL',
      dialectOptions: useSsl ? { ssl: { rejectUnauthorized: false } } : {},
      logging: false
    };
  }

  if (dialect === 'mysql') {
    return {
      dialect: 'mysql',
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 3306,
      username: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'pasarin_db',
      logging: false
    };
  }

  return {
    dialect: 'sqlite',
    storage: process.env.SQLITE_FILE ? path.resolve(process.cwd(), process.env.SQLITE_FILE) : sqliteStoragePath,
    logging: false
  };
}

const envConfig = buildEnvConfig();

module.exports = {
  development: { ...envConfig },
  test: {
    dialect: 'sqlite',
    storage: ':memory:',
    logging: false
  },
  production: {
    ...envConfig,
    logging: false
  }
>>>>>>> Stashed changes
};
