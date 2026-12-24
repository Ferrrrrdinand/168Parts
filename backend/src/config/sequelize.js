require('dotenv').config();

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

const isMysql = (process.env.DB_TYPE || '').toLowerCase() === 'mysql';

const mysqlConfig = {
  dialect: 'mysql',
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  username: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'pasarin_db',
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000
  },
  logging: false
};

const activeConfig = isMysql ? mysqlConfig : pgConfig;

module.exports = {
  development: activeConfig,
  test: activeConfig,
  production: activeConfig
};

