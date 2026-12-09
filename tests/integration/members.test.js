const crypto = require('node:crypto');

if (!process.env.TEST_DB_NAME) {
  test.skip('La gestión de integrantes requiere TEST_DB_NAME', () => {});
} else {
  process.env.DB_NAME = process.env.TEST_DB_NAME;

  const app = require('../../src/app');
  const database = require('../helpers/database');
  const auth = require('../../src/services/auth.service');
  const members = require('../../src/services/members.service');

  let server;
  let baseUrl;
  let companyId;
  let ownerId;
  let ownerCookie;
  let targetCookie;
  let viewerCookie;
  let foreignCookie;
  let targetEmail;

  async function send(method, path, cookie, body) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? JSON.parse(text) : null,
      cookie: response.headers.get('set-cookie')?.split(';')[0],
    };
  }

  beforeAll(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const suffix = crypto.randomUUID();
    const password = 'IntegrationPassword123!';
    const ownerEmail = `owner-${suffix}@example.test`;
    targetEmail = `target-${suffix}@example.test`;
    const viewerEmail = `viewer-${suffix}@example.test`;
    const foreignEmail = `foreign-${suffix}@example.test`;

    const owner = await auth.createDevelopmentUser({
      email: ownerEmail,
      password,
      name: 'Administración',
      companyName: 'Empresa compartida',
    });
    await auth.createDevelopmentUser({
      email: targetEmail,
      password,
      name: 'Contador',
      companyName: 'Empresa personal',
    });
    await auth.createDevelopmentUser({
      email: viewerEmail,
      password,
      name: 'Consulta',
      companyName: 'Empresa de consulta',
    });
    await auth.createDevelopmentUser({
      email: foreignEmail,
      password,
      name: 'Otra persona',
      companyName: 'Otra empresa',
    });

    companyId = owner.companyId;
    ownerId = owner.userId;
    await members.add(companyId, viewerEmail, 'VIEWER');

    ownerCookie = (await send('POST', '/api/v1/auth/sessions', null, {
      email: ownerEmail,
      password,
    })).cookie;
    targetCookie = (await send('POST', '/api/v1/auth/sessions', null, {
      email: targetEmail,
      password,
    })).cookie;
    viewerCookie = (await send('POST', '/api/v1/auth/sessions', null, {
      email: viewerEmail,
      password,
    })).cookie;
    foreignCookie = (await send('POST', '/api/v1/auth/sessions', null, {
      email: foreignEmail,
      password,
    })).cookie;
  });

  afterAll(async () => {
    if (server) {
      await new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
    await database.end();
  });

  test('solo el administrador lista e incorpora integrantes de su empresa', async () => {
    const path = `/api/v1/companies/${companyId}/members`;
    expect((await send('GET', path)).status).toBe(401);
    expect((await send('GET', path, viewerCookie)).status).toBe(403);
    expect((await send('GET', path, foreignCookie)).status).toBe(404);

    const before = await send('GET', path, ownerCookie);
    expect(before.status).toBe(200);
    expect(before.body.data).toHaveLength(2);

    expect((await send('POST', path, viewerCookie, {
      email: targetEmail,
      role: 'ADMIN',
    })).status).toBe(403);
    expect((await send('POST', path, ownerCookie, {
      email: targetEmail,
      role: 'INVALID',
    })).status).toBe(422);
    expect((await send('POST', path, ownerCookie, {
      email: `missing-${crypto.randomUUID()}@example.test`,
      role: 'VIEWER',
    })).status).toBe(404);

    const added = await send('POST', path, ownerCookie, {
      email: targetEmail,
      role: 'ACCOUNTANT',
    });
    expect(added.status).toBe(201);
    expect(added.body.data.role).toBe('ACCOUNTANT');
    expect((await send('POST', path, ownerCookie, {
      email: targetEmail,
      role: 'ACCOUNTANT',
    })).status).toBe(409);
  });

  test('los cambios de rol y desactivación afectan una sesión ya abierta', async () => {
    const base = `/api/v1/companies/${companyId}`;
    const account = {
      code: `T${crypto.randomUUID().slice(0, 8)}`,
      name: 'Cuenta del integrante',
      type: 'ASSET',
      subtype: 'Circulante',
    };
    expect((await send('POST', `${base}/accounts`, targetCookie, account)).status).toBe(201);

    const list = await send('GET', `${base}/members`, ownerCookie);
    const target = list.body.data.find((row) => row.email === targetEmail);
    const owner = list.body.data.find((row) => row.userId === ownerId);

    expect((await send('PATCH', `${base}/members/${owner.id}`, ownerCookie, {
      active: false,
    })).status).toBe(422);
    expect((await send('PATCH', `${base}/members/${target.id}`, ownerCookie, {
      role: 'VIEWER',
    })).status).toBe(200);
    expect((await send('POST', `${base}/accounts`, targetCookie, {
      ...account,
      code: `V${crypto.randomUUID().slice(0, 8)}`,
    })).status).toBe(403);
    expect((await send('GET', `${base}/accounts`, targetCookie)).status).toBe(200);

    expect((await send('PATCH', `${base}/members/${target.id}`, ownerCookie, {
      active: false,
    })).status).toBe(200);
    expect((await send('GET', `${base}/accounts`, targetCookie)).status).toBe(404);

    const restored = await send('POST', `${base}/members`, ownerCookie, {
      email: targetEmail,
      role: 'VIEWER',
    });
    expect(restored.status).toBe(201);
    expect(restored.body.data.id).toBe(target.id);
    expect((await send('GET', `${base}/accounts`, targetCookie)).status).toBe(200);
  });
}
