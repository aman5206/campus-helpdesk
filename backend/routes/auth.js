import crypto from 'node:crypto';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { DEMO_ACCOUNTS, hashSecret, verifySecret } from '../db.js';

export function getJwtSecret() {
  return process.env.JWT_SECRET || 'campus-helpdesk-local-demo-jwt-secret';
}

// Lazy-cached scrypt verifiers so dotenv overrides from .env always apply
let cachedDemoPass = '';
let cachedDemoHash = '';
let cachedWardenPass = '';
let cachedWardenHash = '';
function getPassHash(isWarden) {
  if (isWarden) {
    const p = process.env.ADMIN_WARDEN_PASSWORD || 'demo123';
    if (!cachedWardenHash || cachedWardenPass !== p) {
      cachedWardenPass = p;
      cachedWardenHash = hashSecret(p);
    }
    return cachedWardenHash;
  }
  const p = process.env.DEMO_PASSWORD || 'demo123';
  if (!cachedDemoHash || cachedDemoPass !== p) {
    cachedDemoPass = p;
    cachedDemoHash = hashSecret(p);
  }
  return cachedDemoHash;
}

export function signUserToken(user, csrfToken = crypto.randomBytes(16).toString('hex')) {
  return jwt.sign(
    {
      id: user.id,
      username: user.username || user.id,
      name: user.name,
      role: user.role,
      team: user.team || '',
      csrf: csrfToken
    },
    getJwtSecret(),
    { expiresIn: '12h' }
  );
}

function parseCookies(cookieHeader = '') {
  const out = {};
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

export function requireAuth(allowedRoles = []) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    const cookies = parseCookies(req.headers.cookie || '');
    const usingCookie = !authHeader.startsWith('Bearer ') && Boolean(cookies.auth_token);
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : cookies.auth_token || '';

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Missing session token.' });
    }

    try {
      const decoded = jwt.verify(token, getJwtSecret());

      // Enforce CSRF check on state-changing requests authenticated via HTTP-only cookie
      if (usingCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
        const csrfHeader = req.headers['x-csrf-token'] || '';
        if (!csrfHeader || csrfHeader !== decoded.csrf) {
          return res.status(403).json({ error: 'Invalid or missing CSRF token.' });
        }
      }

      if (allowedRoles.length > 0 && !allowedRoles.includes(decoded.role)) {
        return res.status(403).json({ error: `Role "${decoded.role}" is not permitted for this action.` });
      }
      req.user = decoded;
      return next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired JWT token.' });
    }
  };
}

export function createAuthRouter() {
  const router = Router();

  router.get('/accounts', (_req, res) => {
    res.json({ accounts: DEMO_ACCOUNTS });
  });

  router.post('/login', (req, res) => {
    const { accountId, username, password } = req.body || {};
    const lookupKey = String(username || accountId || '').trim().toLowerCase();
    const account = DEMO_ACCOUNTS.find(
      (a) => a.id === accountId || a.id === lookupKey || (a.username && a.username.toLowerCase() === lookupKey)
    );
    if (!account) {
      return res.status(401).json({ error: 'Unknown demo account selected.' });
    }
    if (password !== undefined && password !== '') {
      if (!verifySecret(password, getPassHash(account.role === 'warden'))) {
        return res.status(401).json({ error: 'Invalid credentials.' });
      }
    }

    const csrfToken = crypto.randomBytes(16).toString('hex');
    const token = signUserToken(account, csrfToken);

    res.cookie('auth_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 12 * 3600 * 1000
    });

    return res.json({ token, csrfToken, user: account });
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie('auth_token', { path: '/' });
    res.json({ ok: true });
  });

  router.get('/me', requireAuth(), (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
