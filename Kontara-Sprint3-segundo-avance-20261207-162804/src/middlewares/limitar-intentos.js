const crypto = require('node:crypto');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const windowMs = 15 * 60 * 1000;

function blocked(req, res) {
  res.status(429).json({
    code: 'LOGIN_RATE_LIMITED',
    message: 'Demasiados intentos de acceso. Intenta de nuevo en unos minutos.',
    requestId: req.requestId,
  });
}

const byIp = rateLimit({
  windowMs,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: blocked,
});

const byAccount = rateLimit({
  windowMs,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const ip = ipKeyGenerator(req.ip || '', 56);
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';

    return crypto.createHash('sha256').update(`${ip}\0${email}`).digest('hex');
  },
  handler: blocked,
});

module.exports = [byIp, byAccount];
