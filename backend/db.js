/**
 * db.js  –  PostgreSQL connection pool
 * Uses node-postgres (pg) with Pool for connection reuse.
 */

'use strict';

require('dotenv').config();
const { Pool } = require('pg');

const isNeon = (process.env.DB_HOST || '').includes('neon.tech');

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME     || 'jdonloder_auth',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',
  ssl:      isNeon ? { rejectUnauthorized: false } : (process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false)
});

// Verify connection on startup
pool.connect((err, client, release) => {
  if (err) {
    console.error('[DB] Connection error:', err.message);
  } else {
    console.log('[DB] Connected to PostgreSQL:', process.env.DB_NAME);
    release();
  }
});

module.exports = pool;
