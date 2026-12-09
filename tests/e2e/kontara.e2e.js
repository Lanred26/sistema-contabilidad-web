const crypto = require('node:crypto');
const { test, expect } = require('@playwright/test');

const navigation = (page) => page.locator('.nav-list');

async function createAccount(page, { code, name, type, subtype, opening = '0.00' }) {
  await navigation(page).getByRole('button', { name: 'Cuentas' }).click();
  await page.getByRole('button', { name: /Nueva cuenta/ }).click();
  await page.locator('#account-code').fill(code);
  await page.locator('#account-name').fill(name);
  await page.locator('#account-type').selectOption(type);
  await page.locator('#account-subtype').selectOption(subtype);
  if (opening !== '0.00') {
    await page.locator('#account-opening-balance').fill(opening);
  }
  await page.getByRole('button', { name: 'Guardar cuenta' }).click();
  await expect(page.getByRole('cell', { name })).toBeVisible();
}

async function recordMovement(page, { description, debitCode, creditCode, amount }) {
  await navigation(page).getByRole('button', { name: 'Registrar movimiento' }).click();
  await page.locator('#movement-description').fill(description);
  const debitOption = page.locator('#movement-account option').filter({ hasText: debitCode });
  const debitId = await debitOption.getAttribute('value');
  const creditOption = page.locator('#movement-counterpart option').filter({ hasText: creditCode });
  const creditId = await creditOption.getAttribute('value');
  await page.locator('#movement-account').selectOption(debitId);
  await page.locator('#movement-counterpart').selectOption(creditId);
  await page.locator('#movement-amount').fill(amount);
  await page.locator('form').getByRole('button', { name: 'Registrar movimiento' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen' })).toBeVisible();
}

test('el flujo completo muestra pérdida, exporta Excel y administra integrantes', async ({ page, request }) => {
  const unique = crypto.randomUUID();
  const email = `e2e-owner-${unique}@example.test`;
  const otherEmail = `e2e-member-${unique}@example.test`;
  const password = `Test-${crypto.randomBytes(16).toString('hex')}!`;

  await page.goto('/');
  await page.getByText('¿Es tu primera vez? Crear acceso de prueba').click();
  await page.locator('#signup-name').fill('Dueño E2E');
  await page.locator('#signup-company').fill('Empresa E2E');
  await page.locator('#signup-email').fill(email);
  await page.locator('#signup-password').fill(password);
  await page.getByRole('button', { name: 'Crear acceso de prueba' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen' })).toBeVisible();

  await createAccount(page, {
    code: '1000', name: 'Caja E2E', type: 'ASSET',
    subtype: 'Circulante', opening: '200.00',
  });
  await createAccount(page, {
    code: '4000', name: 'Ventas E2E', type: 'REVENUE', subtype: 'Ventas',
  });
  await createAccount(page, {
    code: '5000', name: 'Gastos E2E', type: 'EXPENSE', subtype: 'Operación',
  });

  await recordMovement(page, {
    description: 'Venta de prueba', debitCode: '1000', creditCode: '4000', amount: '100',
  });
  await recordMovement(page, {
    description: 'Gasto de prueba', debitCode: '5000', creditCode: '1000', amount: '150',
  });

  await navigation(page).getByRole('button', { name: 'Estados financieros' }).click();
  await page.getByRole('button', { name: 'Generar estados' }).click();
  const results = page.getByRole('region', { name: 'Estado de resultados' });
  await expect(results).toContainText('Pérdida');
  await expect(results).toContainText('-$50.00');
  await expect(page.getByRole('region', { name: 'Resultado mensual' })).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Exportar Excel' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.xlsx$/);

  const newUser = await request.post('/api/v1/auth/development-users', {
    data: {
      email: otherEmail,
      password,
      name: 'Integrante E2E',
      companyName: 'Empresa personal E2E',
    },
  });
  expect(newUser.status()).toBe(201);

  await navigation(page).getByRole('button', { name: 'Integrantes' }).click();
  await page.locator('#team-email').fill(otherEmail);
  await page.locator('#team-role').selectOption('ACCOUNTANT');
  await page.getByRole('button', { name: 'Agregar integrante' }).click();
  await expect(page.getByRole('cell', { name: otherEmail })).toBeVisible();
  await page.getByRole('combobox', { name: 'Permiso de Integrante E2E' }).selectOption('VIEWER');
  await expect(page.getByRole('combobox', { name: 'Permiso de Integrante E2E' })).toHaveValue('VIEWER');

  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);
  await page.getByRole('button', { name: /Entrar/ }).click();
  await expect(page.getByRole('heading', { name: 'Resumen' })).toBeVisible();
});
