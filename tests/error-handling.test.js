const express = require('express');
const { body } = require('express-validator');
const asyncHandler = require('../src/utils/async-handler');
const { AppError } = require('../src/utils/errors');
const requestId = require('../src/middlewares/request-id');
const validateRequest = require('../src/middlewares/validar-solicitud');
const validateDateRange = require('../src/middlewares/validar-rango-fechas');
const errorHandler = require('../src/middlewares/error-handler');
const { validateAccountUpdate } = require('../src/validaciones');

let server;
let baseUrl;

beforeAll(async () => {
  const app = express();
  app.use(requestId);
  app.use(express.json());

  app.get('/expected', asyncHandler(async () => {
    throw new AppError(422, 'TEST_ERROR', 'Error controlado.');
  }));
  app.get('/unexpected', asyncHandler(async () => {
    const error = new Error('Dato interno que no debe salir.');
    error.code = 'DATABASE_SECRET';
    throw error;
  }));
  app.post('/validation', body('name').notEmpty(), validateRequest, (_req, res) => {
    res.sendStatus(204);
  });
  app.get('/dates', validateDateRange, (_req, res) => {
    res.sendStatus(204);
  });
  app.patch(
    '/accounts/:accountId',
    validateAccountUpdate,
    validateRequest,
    (_req, res) => res.sendStatus(204),
  );
  app.use(errorHandler);

  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('el try/catch compartido envía errores controlados al middleware central', async () => {
  const response = await fetch(`${baseUrl}/expected`);
  const body = await response.json();

  expect(response.status).toBe(422);
  expect(body).toMatchObject({ code: 'TEST_ERROR', message: 'Error controlado.' });
  expect(body.requestId).toBe(response.headers.get('x-request-id'));
});

test('los errores inesperados no revelan mensajes ni códigos internos', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const response = await fetch(`${baseUrl}/unexpected`);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.code).toBe('INTERNAL_ERROR');
    expect(body.message).toBe('Ocurrió un error interno.');
    expect(JSON.stringify(body)).not.toContain('DATABASE_SECRET');
    expect(JSON.stringify(body)).not.toContain('Dato interno');
  } finally {
    log.mockRestore();
  }
});

test('la validación conserva los detalles al pasar por el middleware de errores', async () => {
  const response = await fetch(`${baseUrl}/validation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  const body = await response.json();

  expect(response.status).toBe(422);
  expect(body.code).toBe('VALIDATION_ERROR');
  expect(body.details).toEqual(expect.arrayContaining([
    expect.objectContaining({ field: 'name' }),
  ]));
});

test('el middleware rechaza un periodo invertido', async () => {
  const response = await fetch(`${baseUrl}/dates?from=2026-12-08&to=2026-12-07`);
  const body = await response.json();

  expect(response.status).toBe(422);
  expect(body.code).toBe('INVALID_DATE_RANGE');
});

test('editar una cuenta no exige campos de integrantes', async () => {
  const response = await fetch(
    `${baseUrl}/accounts/00000000-0000-4000-8000-000000000001`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: false }),
    },
  );

  expect(response.status).toBe(204);
});
