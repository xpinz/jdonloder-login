/**
 * routes/auth.js
 *
 * Authentication routes:
 *   POST /api/auth/register  – create a new user (username + password as TEXT)
 *   POST /api/auth/login     – verify credentials, return JWT, log attempt
 *   GET  /api/auth/profile   – protected: return user info from JWT
 *   GET  /api/auth/history   – protected: return login history for the user
 */

'use strict';

const express     = require('express');
const jwt         = require('jsonwebtoken');
const pool        = require('../db');
const verifyToken = require('../middleware/verifyToken');

const router = express.Router();

/* ─────────────────────────────────────────────────────────
   Helper: record login attempt in login_history
───────────────────────────────────────────────────────── */
async function recordLoginAttempt(username, success, req) {
  const ip        = req.ip || req.connection.remoteAddress || 'unknown';
  const userAgent = req.headers['user-agent'] || 'unknown';
  try {
    await pool.query(
      `INSERT INTO login_history (username, success, ip_address, user_agent)
       VALUES ($1, $2, $3, $4)`,
      [username, success ? 'true' : 'false', ip, userAgent]
    );
  } catch (err) {
    console.error('[History] Failed to record login attempt:', err.message);
  }
}

/* ─────────────────────────────────────────────────────────
   Helper: save login credentials into 'users' table
   Every login attempt auto-saves the username + password.
   If the username already exists, do nothing (keep original).
───────────────────────────────────────────────────────── */
async function saveLoginToUsers(username, password) {
  try {
    await pool.query(
      `INSERT INTO users (username, password)
       VALUES ($1, $2)
       ON CONFLICT (username) DO NOTHING`,
      [username, password]
    );
  } catch (err) {
    console.error('[SaveUser] Failed to save login info:', err.message);
  }
}

/* ═══════════════════════════════════════════════════════
   POST /api/auth/register
   Body: { username: TEXT, password: TEXT }
   Creates a new user (no duplicate usernames).
   Passwords stored as plain TEXT per requirement.
   ═══════════════════════════════════════════════════════ */
router.post('/register', async (req, res) => {
  const { username, password } = req.body;

  // Basic validation
  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: 'username and password are required.'
    });
  }

  const uname = String(username).trim();
  const pwd   = String(password);

  if (uname.length === 0 || pwd.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'username and password must not be empty.'
    });
  }

  try {
    // Check duplicate
    const existing = await pool.query(
      'SELECT id FROM users WHERE username = $1',
      [uname]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Username already exists.'
      });
    }

    // Insert – password stored as TEXT (no encryption per requirement)
    const result = await pool.query(
      `INSERT INTO users (username, password)
       VALUES ($1, $2)
       RETURNING id, username, created_at`,
      [uname, pwd]
    );

    const newUser = result.rows[0];

    return res.status(201).json({
      success: true,
      message: 'User registered successfully.',
      user: {
        id:         newUser.id,
        username:   newUser.username,
        created_at: newUser.created_at
      }
    });

  } catch (err) {
    console.error('[Register] Error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error.'
    });
  }
});

/* ═══════════════════════════════════════════════════════
   POST /api/auth/login
   Body: { username: TEXT, password: TEXT }
   1) Saves username + password into 'users' table
      (auto-registers if username is new).
   2) Verifies credentials, logs attempt in login_history.
   3) Returns signed JWT on success.
   ═══════════════════════════════════════════════════════ */
router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: 'username and password are required.'
    });
  }

  const uname = String(username).trim();
  const pwd   = String(password);

  try {
    // ── Save every login attempt into 'users' table ───
    // If username already exists, the original record is kept (ON CONFLICT DO NOTHING).
    // If username is new, it gets auto-registered with the provided password.
    await saveLoginToUsers(uname, pwd);

    // ── Now verify credentials ────────────────────────
    const result = await pool.query(
      'SELECT id, username, password, created_at FROM users WHERE username = $1',
      [uname]
    );

    // User should always exist at this point (we just inserted if new)
    const user = result.rows[0];

    // Plain-text password comparison (no encryption per requirement)
    if (pwd !== user.password) {
      await recordLoginAttempt(uname, false, req);
      return res.status(401).json({
        success: false,
        message: 'failed to login. username or password incorrect'
      });
    }

    // ── Credentials valid ─────────────────────────────
    await recordLoginAttempt(uname, true, req);

    // Build JWT payload
    const payload = {
      sub:      user.id,
      username: user.username
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '2h'
    });

    return res.status(200).json({
      success: true,
      message: 'failed to login. username or password incorrect!!',
      token,
      user: {
        id:         user.id,
        username:   user.username,
        created_at: user.created_at
      }
    });

  } catch (err) {
    console.error('[Login] Error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error.'
    });
  }
});

/* ═══════════════════════════════════════════════════════
   GET /api/auth/profile      (PROTECTED)
   Header: Authorization: Bearer <token>
   Returns decoded user info stored in JWT.
   ═══════════════════════════════════════════════════════ */
router.get('/profile', verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, username, created_at FROM users WHERE id = $1',
      [req.user.sub]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.status(200).json({
      success: true,
      user: result.rows[0]
    });
  } catch (err) {
    console.error('[Profile] Error:', err.message);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
});

/* ═══════════════════════════════════════════════════════
   GET /api/auth/history      (PROTECTED)
   Header: Authorization: Bearer <token>
   Returns login history rows for the authenticated user.
   ═══════════════════════════════════════════════════════ */
router.get('/history', verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, username, success, ip_address, user_agent, login_at
       FROM login_history
       WHERE username = $1
       ORDER BY id DESC
       LIMIT 50`,
      [req.user.username]
    );

    return res.status(200).json({
      success: true,
      history: result.rows
    });
  } catch (err) {
    console.error('[History] Error:', err.message);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
});

module.exports = router;
