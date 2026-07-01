/**
 * server.js  –  JDonloder Auth Backend
 *
 * Express REST API with:
 *   - PostgreSQL via node-postgres (pg)
 *   - JWT authentication
 *   - CORS configured for the SPA frontend (file:// or localhost)
 *
 * Start:  node server.js
 * Dev:    npm run dev   (uses nodemon)
 */

'use strict';

require('dotenv').config();

const express = require('express');
const cors    = require('cors');

const authRouter = require('./routes/auth');

const app  = express();
const PORT = process.env.PORT || 3001;

/* ─────────────────────────────────────────────────────────
   Middleware
───────────────────────────────────────────────────────── */

// CORS – allow the SPA (opened from file:// or a local dev server)
app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (mobile apps, Postman, file://)
    if (!origin) return callback(null, true);

    const allowedOrigins = [
      'http://localhost:5500',   // VS Code Live Server default
      'http://127.0.0.1:5500',
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:8080',
      'http://127.0.0.1:8080',
    ];

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    // Also allow if origin is null (file:// protocol)
    return callback(null, true);
  },
  methods:     ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// Parse JSON bodies
app.use(express.json());

// Parse URL-encoded bodies
app.use(express.urlencoded({ extended: true }));

/* ─────────────────────────────────────────────────────────
   Routes
───────────────────────────────────────────────────────── */

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'JDonloder Auth API is running.',
    timestamp: new Date().toISOString()
  });
});

// Auth routes: /api/auth/register, /api/auth/login, /api/auth/profile, /api/auth/history
app.use('/api/auth', authRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.path} not found.` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[Error]', err.stack);
  res.status(500).json({ success: false, message: 'Internal server error.' });
});

/* ─────────────────────────────────────────────────────────
   Start
───────────────────────────────────────────────────────── */
app.listen(PORT, () => {
  console.log('╔══════════════════════════════════════════╗');
  console.log('║   JDonloder Auth Backend  – STARTED      ║');
  console.log(`║   http://localhost:${PORT}                  ║`);
  console.log('╠══════════════════════════════════════════╣');
  console.log('║  Endpoints:                              ║');
  console.log('║  GET  /api/health                        ║');
  console.log('║  POST /api/auth/register                 ║');
  console.log('║  POST /api/auth/login                    ║');
  console.log('║  GET  /api/auth/profile   (protected)    ║');
  console.log('║  GET  /api/auth/history   (protected)    ║');
  console.log('╚══════════════════════════════════════════╝');
});
