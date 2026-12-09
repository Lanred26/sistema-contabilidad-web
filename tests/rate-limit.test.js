const express = require('express');
const limitLogin = require('../src/middlewares/limitar-intentos');
const requestId = require('../src/middlewares/request-id');
const errorHandler = require('../src/middlewares/error-handler');

let server;
let baseUrl;

beforeAll(async () => {
  const app = express();
  app.use(requestId);
  app.use(express.json());
  app.post('/sessions', limitLogin, (req, res) => {
    res.sendStatus(req.body.password === 'valid' ? 201 : 401);
  });
  app.use(errorHandler);

  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});

async function attempt(email, password) {
  const response = await fetch(`${baseUrl}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  await response.text();
  return response.status;
}

test('los fallos de otra cuenta no bloquean el primer intento', async () => {
  for (let index = 0; index < 12; index++) {
    expect(await attempt(`otra-${index}@example.test`, 'invalid')).toBe(401);
  }

  expect(await attempt('nueva@example.test', 'valid')).toBe(201);
});

test('conserva el límite de diez fallos para una misma cuenta', async () => {
  for (let index = 0; index < 10; index++) {
    expect(await attempt('objetivo@example.test', 'invalid')).toBe(401);
  }

  const response = await fetch(`${baseUrl}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'objetivo@example.test', password: 'invalid' }),
  });
  const body = await response.json();

  expect(response.status).toBe(429);
  expect(body.code).toBe('LOGIN_RATE_LIMITED');
  expect(body.requestId).toBe(response.headers.get('x-request-id'));
  expect(await attempt('sin-intentos@example.test', 'valid')).toBe(201);
});

test('los accesos correctos no agotan el cupo', async () => {
  for (let index = 0; index < 12; index++) {
    expect(await attempt('correcto@example.test', 'valid')).toBe(201);
  }

  expect(await attempt('correcto@example.test', 'invalid')).toBe(401);
});
