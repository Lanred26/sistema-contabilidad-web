const crypto = require('node:crypto');

if (!process.env.TEST_DB_NAME) {
  test.skip('Los reportes requieren TEST_DB_NAME', () => {});
} else {
  process.env.DB_NAME = process.env.TEST_DB_NAME;

  const app = require('../../src/app');
  const db = require('../helpers/database');
  const auth = require('../../src/services/auth.service');
  const accounts = require('../../src/services/accounts.service');
  const journals = require('../../src/services/journals.service');

  let server;
  let baseUrl;
  let companyId;
  let otherCompanyId;
  let cookie;
  let viewerCookie;

  async function send(path, session) {
    const response = await fetch(`${baseUrl}${path}`, {
      headers: session ? { Cookie: session } : {},
    });
    return { status: response.status, body: await response.json() };
  }

  async function login(email, password) {
    const response = await fetch(`${baseUrl}/api/v1/auth/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    expect(response.status).toBe(201);
    return response.headers.get('set-cookie').split(';')[0];
  }

  beforeAll(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const password = 'OnlyForIntegration123!';
    const ownerEmail = `report-${crypto.randomUUID()}@example.test`;
    const viewerEmail = `viewer-${crypto.randomUUID()}@example.test`;
    const owner = await auth.createDevelopmentUser({
      email: ownerEmail,
      password,
      name: 'Reporte',
      companyName: 'Empresa de reporte',
      role: 'ADMIN',
    });
    const viewer = await auth.createDevelopmentUser({
      email: viewerEmail,
      password,
      name: 'Consulta',
      companyName: 'Otra empresa',
      role: 'ADMIN',
    });

    companyId = owner.companyId;
    otherCompanyId = viewer.companyId;
    await db.execute(
      'INSERT INTO memberships (id, user_id, company_id, role) VALUES (?, ?, ?, ?)',
      [crypto.randomUUID(), viewer.userId, companyId, 'VIEWER'],
    );

    const cash = await accounts.create(companyId, {
      code: '1000',
      name: 'Caja',
      type: 'ASSET',
      subtype: 'Circulante',
    });
    const sales = await accounts.create(companyId, {
      code: '4000',
      name: 'Ventas',
      type: 'REVENUE',
      subtype: 'Ventas',
    });
    await journals.create(companyId, owner.userId, {
      date: '2026-01-15',
      description: 'Apertura',
      lines: [
        { accountId: cash.id, debit: '100.01' },
        { accountId: sales.id, credit: '100.01' },
      ],
    });
    await journals.create(companyId, owner.userId, {
      date: '2026-02-10',
      description: 'Venta',
      lines: [
        { accountId: cash.id, debit: '25.10' },
        { accountId: sales.id, credit: '25.10' },
      ],
    });

    cookie = await login(ownerEmail, password);
    viewerCookie = await login(viewerEmail, password);
  });

  afterAll(async () => {
    if (server) {
      await new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
    await db.end();
  });

  test('reporta saldos aislados por empresa y permite lectura al rol de consulta', async () => {
    const path = `/api/v1/companies/${companyId}/reports/trial-balance?from=2026-02-01&to=2026-02-28`;
    expect((await send(path)).status).toBe(401);

    const response = await send(path, viewerCookie);
    expect(response.status).toBe(200);
    expect(response.body.data.rows).toHaveLength(2);
    expect(response.body.data.rows[0].openingDebit).toBe('100.01');
    expect(response.body.data.rows[0].periodDebit).toBe('25.10');
    expect(response.body.data.rows[0].closingDebit).toBe('125.11');
    expect(response.body.data.totals.periodCredit).toBe('25.10');
    expect(response.body.data.balanced).toBe(true);

    const foreign = await send(
      `/api/v1/companies/${otherCompanyId}/reports/trial-balance?from=2026-02-01&to=2026-02-28`,
      cookie,
    );
    expect(foreign.status).toBe(404);
  });

  test('rechaza fechas inválidas y parámetros inesperados', async () => {
    const base = `/api/v1/companies/${companyId}/reports/trial-balance`;
    expect(
      (await send(`${base}?from=2026-03-01&to=2026-02-01`, cookie)).status,
    ).toBe(422);
    expect(
      (await send(`${base}?from=2026-02-01T00:00:00Z&to=2026-02-28`, cookie))
        .status,
    ).toBe(422);
    expect(
      (await send(`${base}?from=2026-02-01&to=2026-02-28&other=1`, cookie))
        .status,
    ).toBe(422);
  });

  test('permite descargar el catálogo y la balanza en Excel con una sesión de lectura', async () => {
    for (const path of [
      `/api/v1/companies/${companyId}/accounts/export`,
      `/api/v1/companies/${companyId}/reports/export?from=2026-02-01&to=2026-02-28`,
    ]) {
      const anonymous = await fetch(`${baseUrl}${path}`);
      expect(anonymous.status).toBe(401);

      const response = await fetch(`${baseUrl}${path}`, {
        headers: { Cookie: viewerCookie },
      });
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      expect(response.headers.get('content-disposition')).toContain('.xlsx');
      const buffer = Buffer.from(await response.arrayBuffer());
      expect(buffer.subarray(0, 2).toString()).toBe('PK');
      expect(buffer.length).toBeGreaterThan(1000);
    }
  });

  test('el saldo inicial, la pérdida y los resultados mensuales se reflejan en API y Excel', async () => {
    const createAccount = async (body) => {
      const response = await fetch(
        `${baseUrl}/api/v1/companies/${companyId}/accounts`,
        {
          method: 'POST',
          headers: { Cookie: cookie, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      const result = await response.json();
      expect(response.status).toBe(201);
      return result.data;
    };

    const bank = await createAccount({
      code: '1100',
      name: 'Banco de apertura',
      type: 'ASSET',
      subtype: 'Circulante',
      openingBalance: '120.00',
      openingDate: '2025-12-31',
    });
    const expenses = await createAccount({
      code: '5000',
      name: 'Gastos de operación',
      type: 'EXPENSE',
      subtype: 'Operación',
      openingBalance: '0.00',
      openingDate: '2026-02-01',
    });
    const payable = await createAccount({
      code: '2100',
      name: 'Proveedor por pagar',
      type: 'LIABILITY',
      subtype: 'Corto plazo',
      openingBalance: '50.00',
      openingDate: '2025-12-31',
    });

    const invalidOpening = await fetch(
      `${baseUrl}/api/v1/companies/${companyId}/accounts`,
      {
        method: 'POST',
        headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: '4100',
          name: 'Ingreso con saldo inicial',
          type: 'REVENUE',
          subtype: 'Ventas',
          openingBalance: '1.00',
          openingDate: '2025-12-31',
        }),
      },
    );
    expect(invalidOpening.status).toBe(422);

    const catalog = await send(
      `/api/v1/companies/${companyId}/accounts`,
      cookie,
    );
    expect(catalog.status).toBe(200);
    expect(catalog.body.data.find((row) => row.id === bank.id).balance).toBe(
      '120.00',
    );
    expect(catalog.body.data.find((row) => row.id === payable.id).balance).toBe(
      '50.00',
    );

    const balanceBefore = await send(
      `/api/v1/companies/${companyId}/reports/trial-balance?from=2026-01-01&to=2026-02-28`,
      cookie,
    );
    expect(balanceBefore.body.data.balanced).toBe(true);

    const movement = await fetch(
      `${baseUrl}/api/v1/companies/${companyId}/journal-entries`,
      {
        method: 'POST',
        headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: '2026-02-20',
          description: 'Gasto de prueba',
          lines: [
            { accountId: expenses.id, debit: '200.00' },
            { accountId: bank.id, credit: '200.00' },
          ],
        }),
      },
    );
    expect(movement.status).toBe(201);

    const payment = await fetch(
      `${baseUrl}/api/v1/companies/${companyId}/journal-entries`,
      {
        method: 'POST',
        headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: '2026-02-21',
          description: 'Pago parcial de proveedor',
          lines: [
            { accountId: payable.id, debit: '20.00' },
            { accountId: bank.id, credit: '20.00' },
          ],
        }),
      },
    );
    expect(payment.status).toBe(201);

    const sameAccount = await fetch(
      `${baseUrl}/api/v1/companies/${companyId}/journal-entries`,
      {
        method: 'POST',
        headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: '2026-02-22',
          description: 'Movimiento sin contrapartida',
          lines: [
            { accountId: bank.id, debit: '1.00' },
            { accountId: bank.id, credit: '1.00' },
          ],
        }),
      },
    );
    expect(sameAccount.status).toBe(422);
    const catalogAfter = await send(
      `/api/v1/companies/${companyId}/accounts`,
      cookie,
    );
    expect(
      catalogAfter.body.data.find((row) => row.id === payable.id).balance,
    ).toBe('30.00');

    const statements = await send(
      `/api/v1/companies/${companyId}/reports/statements?from=2026-01-01&to=2026-02-28`,
      cookie,
    );
    expect(statements.status).toBe(200);
    expect(statements.body.data.incomeStatement.netIncome).toBe('-74.89');
    expect(statements.body.data.balanceSheet.balanced).toBe(true);

    const monthly = await send(
      `/api/v1/companies/${companyId}/reports/monthly?year=2026`,
      cookie,
    );
    expect(monthly.status).toBe(200);
    expect(monthly.body.data.months[0].netIncome).toBe('100.01');
    expect(monthly.body.data.months[1].netIncome).toBe('-174.90');

    const workbook = await fetch(
      `${baseUrl}/api/v1/companies/${companyId}/reports/export?from=2026-01-01&to=2026-02-28`,
      { headers: { Cookie: cookie } },
    );
    expect(workbook.status).toBe(200);
    expect(
      Buffer.from(await workbook.arrayBuffer())
        .subarray(0, 2)
        .toString(),
    ).toBe('PK');
  });
}
