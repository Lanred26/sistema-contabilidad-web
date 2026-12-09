const {
  assembleTrialBalance,
  financialStatements,
  assembleMonthlyResults,
} = require('../src/services/reports.service');

const account = (id, type, active = true) => ({
  id,
  code: id,
  name: id,
  type,
  active,
});

test('la balanza conserva saldos iniciales, movimientos, centavos y cuentas inactivas', () => {
  const result = assembleTrialBalance(
    {
      accounts: [
        account('1000', 'ASSET'),
        account('2000', 'LIABILITY', false),
        account('4000', 'REVENUE'),
        account('5000', 'EXPENSE'),
      ],
      opening: [
        { accountId: '1000', debit: '100.01', credit: '0.00' },
        { accountId: '2000', debit: '0.00', credit: '100.01' },
      ],
      period: [
        { accountId: '1000', debit: '50.00', credit: '20.00' },
        { accountId: '4000', debit: '0.00', credit: '50.00' },
        { accountId: '5000', debit: '20.00', credit: '0.00' },
      ],
    },
    '2026-02-01',
    '2026-02-28',
  );

  expect(result.rows).toHaveLength(4);
  expect(result.rows[0].openingDebit).toBe('100.01');
  expect(result.rows[0].closingDebit).toBe('130.01');
  expect(result.rows[1].account.active).toBe(false);
  expect(result.rows[1].closingCredit).toBe('100.01');
  expect(result.totals).toEqual({
    openingDebit: '100.01',
    openingCredit: '100.01',
    periodDebit: '70.00',
    periodCredit: '70.00',
    closingDebit: '150.01',
    closingCredit: '150.01',
  });
  expect(result.balanced).toBe(true);
});

test('la balanza vacía y un descuadre previo se informan correctamente', () => {
  const empty = assembleTrialBalance(
    { accounts: [], opening: [], period: [] },
    '2026-01-01',
    '2026-01-31',
  );
  expect(empty.rows).toEqual([]);
  expect(empty.balanced).toBe(true);
  expect(empty.totals.closingDebit).toBe('0.00');

  const unbalanced = assembleTrialBalance(
    {
      accounts: [account('1000', 'ASSET')],
      opening: [{ accountId: '1000', debit: '1.00', credit: '0.00' }],
      period: [],
    },
    '2026-01-01',
    '2026-01-31',
  );
  expect(unbalanced.balanced).toBe(false);
});

test('el estado de resultados distingue utilidad y pérdida aunque los asientos cuadren', () => {
  const base = {
    accounts: [
      account('1000', 'ASSET'),
      account('4000', 'REVENUE'),
      account('5000', 'EXPENSE'),
    ],
    opening: [],
    period: [
      { accountId: '1000', debit: '100.00', credit: '20.00' },
      { accountId: '4000', debit: '0.00', credit: '100.00' },
      { accountId: '5000', debit: '20.00', credit: '0.00' },
    ],
  };
  const profitBalance = assembleTrialBalance(base, '2026-01-01', '2026-01-31');
  const profit = financialStatements(profitBalance);

  expect(profitBalance.balanced).toBe(true);
  expect(profit.incomeStatement.netIncome).toBe('80.00');
  expect(profit.balanceSheet.totalAssets).toBe('80.00');
  expect(profit.balanceSheet.totalEquity).toBe('80.00');
  expect(profit.balanceSheet.balanced).toBe(true);

  const lossBalance = assembleTrialBalance(
    {
      ...base,
      period: [
        { accountId: '1000', debit: '20.00', credit: '100.00' },
        { accountId: '4000', debit: '0.00', credit: '20.00' },
        { accountId: '5000', debit: '100.00', credit: '0.00' },
      ],
    },
    '2026-02-01',
    '2026-02-28',
  );
  const loss = financialStatements(lossBalance);

  expect(lossBalance.balanced).toBe(true);
  expect(loss.incomeStatement.netIncome).toBe('-80.00');
  expect(loss.balanceSheet.balanced).toBe(true);
});

test('el comparativo mensual conserva meses sin movimientos y pérdidas negativas', () => {
  const result = assembleMonthlyResults(
    [
      { month: 1, type: 'REVENUE', debit: '0.00', credit: '150.00' },
      { month: 1, type: 'EXPENSE', debit: '40.00', credit: '0.00' },
      { month: 2, type: 'REVENUE', debit: '0.00', credit: '10.00' },
      { month: 2, type: 'EXPENSE', debit: '70.00', credit: '0.00' },
    ],
    2026,
  );

  expect(result.months).toHaveLength(12);
  expect(result.months[0].netIncome).toBe('110.00');
  expect(result.months[1].netIncome).toBe('-60.00');
  expect(result.months[2].netIncome).toBe('0.00');
});
