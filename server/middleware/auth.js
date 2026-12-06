import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

/**
 * Verifies the logged-in user's JWT from Authorization: Bearer <token>
 * (or a "token" cookie) and sets req.userId.
 */
export function requireAuth(req, res, next) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(500).json({ error: 'Server auth is not configured.' });
  }

  let token = null;
  const authHeader = req.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (req.headers.cookie) {
    const match = req.headers.cookie
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith('token='));
    if (match) {
      token = decodeURIComponent(match.slice(6));
    }
  }

  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  try {
    const payload = jwt.verify(token, secret);
    const userId = payload.userId || payload.sub || payload.id;
    if (!userId || !mongoose.Types.ObjectId.isValid(String(userId))) {
      return res.status(401).json({ error: 'Invalid authentication token.' });
    }
    req.userId = String(userId);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

/**
 * Protects /internal/* routes with header x-api-key === INTERNAL_API_KEY.
 * Uses constant-time comparison and returns 401 for anything else.
 */
export function requireInternalApiKey(req, res, next) {
  const expected = process.env.INTERNAL_API_KEY;
  const provided = req.get('x-api-key');

  if (!expected || !provided) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');

  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  return next();
}
