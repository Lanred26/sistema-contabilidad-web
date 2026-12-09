const config = require('./config/entorno');
const express = require('express');
const requestId = require('./middlewares/request-id');
const cookies = require('./middlewares/cookies');
const errorHandler = require('./middlewares/error-handler');
const { AppError } = require('./utils/errors');
const authRoutes = require('./routes/auth.routes');
const companyRoutes = require('./routes/companies.routes');
const path = require('node:path');

const app = express();
app.disable('x-powered-by');
if (config.mode === 'production') app.set('trust proxy', 1);
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'",
  );
  next();
});
app.use(requestId);
app.use(express.json({ limit: '32kb' }));
app.use(cookies);
app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.use(
  express.static(path.join(__dirname, '..', 'public'), {
    index: 'index.html',
    extensions: ['html'],
  }),
);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/companies/:companyId', companyRoutes);
app.use((_req, _res, next) =>
  next(new AppError(404, 'NOT_FOUND', 'No se encontró la ruta.')),
);
app.use(errorHandler);
module.exports = app;
