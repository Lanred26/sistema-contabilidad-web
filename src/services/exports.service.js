const writeExcelFile = require('write-excel-file/node');

const HEADER_STYLE = {
  fontWeight: 'bold',
  backgroundColor: '#E8F2EB',
};

function header(...labels) {
  return labels.map((value) => ({ value, ...HEADER_STYLE }));
}

function amount(value) {
  const text = String(value);
  const match = /^-?\d+(?:\.\d{1,2})?$/.exec(text);
  if (!match) return text;

  const [whole, fraction = ''] = text.replace(/^-/, '').split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (cents > 999999999999999n) return text;

  return { value: Number(text), format: '#,##0.00' };
}

async function accountsWorkbook(accounts) {
  const data = [
    header('Código', 'Cuenta', 'Tipo', 'Subtipo', 'Saldo actual', 'Estado'),
    ...accounts.map((account) => [
      account.code,
      account.name,
      account.type,
      account.subtype || '',
      amount(account.balance || '0.00'),
      account.active ? 'Activa' : 'Inactiva',
    ]),
  ];

  return writeExcelFile([
    { sheet: 'Catálogo', data, stickyRowsCount: 1 },
  ]).toBuffer();
}

async function reportsWorkbook(accounts, balance, statements, monthly) {
  const catalog = [
    header('Código', 'Cuenta', 'Tipo', 'Subtipo', 'Saldo actual', 'Estado'),
    ...accounts.map((account) => [
      account.code,
      account.name,
      account.type,
      account.subtype || '',
      amount(account.balance || '0.00'),
      account.active ? 'Activa' : 'Inactiva',
    ]),
  ];
  const trialBalance = [
    ['Balanza de comprobación', balance.from, balance.to],
    header(
      'Código',
      'Cuenta',
      'Tipo',
      'Saldo inicial Debe',
      'Saldo inicial Haber',
      'Movimientos Debe',
      'Movimientos Haber',
      'Saldo final Debe',
      'Saldo final Haber',
    ),
    ...balance.rows.map((row) => [
      row.account.code,
      row.account.name,
      row.account.type,
      amount(row.openingDebit),
      amount(row.openingCredit),
      amount(row.periodDebit),
      amount(row.periodCredit),
      amount(row.closingDebit),
      amount(row.closingCredit),
    ]),
    [
      'TOTALES',
      '',
      '',
      amount(balance.totals.openingDebit),
      amount(balance.totals.openingCredit),
      amount(balance.totals.periodDebit),
      amount(balance.totals.periodCredit),
      amount(balance.totals.closingDebit),
      amount(balance.totals.closingCredit),
    ],
  ];
  const income = [
    ['Estado de resultados', statements.from, statements.to],
    header('Concepto', 'Cuenta', 'Importe'),
    ...statements.incomeStatement.revenue.map(({ account, amount: value }) => [
      'Ingreso',
      `${account.code} · ${account.name}`,
      amount(value),
    ]),
    ['Total ingresos', '', amount(statements.incomeStatement.totalRevenue)],
    ...statements.incomeStatement.expenses.map(({ account, amount: value }) => [
      'Gasto',
      `${account.code} · ${account.name}`,
      amount(value),
    ]),
    ['Total gastos', '', amount(statements.incomeStatement.totalExpenses)],
    ['Utilidad / pérdida', '', amount(statements.incomeStatement.netIncome)],
  ];
  const balanceSheet = [
    ['Balance general', statements.to],
    header('Grupo', 'Cuenta', 'Importe'),
    ...[
      ['Activo', statements.balanceSheet.assets],
      ['Pasivo', statements.balanceSheet.liabilities],
      ['Capital', statements.balanceSheet.equity],
    ].flatMap(([group, rows]) =>
      rows.map(({ account, amount: value }) => [
        group,
        `${account.code} · ${account.name}`,
        amount(value),
      ]),
    ),
    ['Total activo', '', amount(statements.balanceSheet.totalAssets)],
    ['Total pasivo', '', amount(statements.balanceSheet.totalLiabilities)],
    [
      'Resultado acumulado',
      '',
      amount(statements.balanceSheet.accumulatedResult),
    ],
    [
      'Pasivo más capital',
      '',
      amount(statements.balanceSheet.totalLiabilitiesAndEquity),
    ],
  ];
  const monthlyData = [
    ['Resultado mensual', monthly.year],
    header('Mes', 'Ingresos', 'Gastos', 'Utilidad / pérdida'),
    ...monthly.months.map((row) => [
      row.month,
      amount(row.revenue),
      amount(row.expenses),
      amount(row.netIncome),
    ]),
  ];

  return writeExcelFile([
    { sheet: 'Catálogo', data: catalog, stickyRowsCount: 1 },
    { sheet: 'Balanza', data: trialBalance, stickyRowsCount: 2 },
    { sheet: 'Resultados', data: income, stickyRowsCount: 2 },
    { sheet: 'Balance general', data: balanceSheet, stickyRowsCount: 2 },
    { sheet: 'Comparativo mensual', data: monthlyData, stickyRowsCount: 2 },
  ]).toBuffer();
}

module.exports = { accountsWorkbook, reportsWorkbook };
