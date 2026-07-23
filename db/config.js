const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'map',
  max: parseInt(process.env.DB_CONNECTION_LIMIT) || 10,
  port: parseInt(process.env.DB_PORT) || 5432,
});

module.exports = pool;