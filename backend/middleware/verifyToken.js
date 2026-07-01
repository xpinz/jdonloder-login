/**
 * middleware/verifyToken.js
 *
 * Express middleware that validates JWT from Authorization header.
 * Usage: add verifyToken as middleware on any protected route.
 *
 * Expected header:
 *   Authorization: Bearer <token>
 */

'use strict';

const jwt = require('jsonwebtoken');

function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];

  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message: 'No authorization header provided.'
    });
  }

  // Expect "Bearer <token>"
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({
      success: false,
      message: 'Authorization header format must be: Bearer <token>'
    });
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;   // attach payload to request
    next();
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Token has expired.'
        : 'Invalid token.';
    return res.status(401).json({ success: false, message });
  }
}

module.exports = verifyToken;
