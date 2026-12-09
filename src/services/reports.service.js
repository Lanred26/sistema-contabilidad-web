const repository = require('../repositories/reports.repository');

function cents(value = '0') {
  const [whole, fraction = ''] = String(value).split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function decimal(value) {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  return `${negative ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`;
}

function sides(value) {
  return {
    debit: value > 0n ? value : 0n,
    credit: value < 0n ? -value : 0n,
  };
}

function assembleTrialBalance({ accounts, opening, period }, from, to) {
  const openingByAccount = new Map(opening.map((row) => [row.accountId, row]));
  const periodByAccount = new Map(period.map((row) => [row.accountId, row]));
  const totals = {
    openingDebit: 0n,
    openingCredit: 0n,
    periodDebit: 0n,
    periodCredit: 0n,
    closingDebit: 0n,
    closingCredit: 0n,
  };

  const rows = accounts.map((account) => {
    const previous = openingByAccount.get(account.id);
    const movement = periodByAccount.get(account.id);
    const openingSides = sides(
      cents(previous?.debit) - cents(previous?.credit),
    );
    const periodDebit = cents(movement?.debit);
    const periodCredit = cents(movement?.credit);
    const closingSides = sides(
      openingSides.debit - openingSides.credit + periodDebit - periodCredit,
    );
    const amounts = {
      openingDebit: openingSides.debit,
      openingCredit: openingSides.credit,
      periodDebit,
      periodCredit,
      closingDebit: closingSides.debit,
      closingCredit: closingSides.credit,
    };

    for (const key of Object.keys(totals)) totals[key] += amounts[key];

    return {
      account,
      ...Object.fromEntries(
        Object.entries(amounts).map(([key, value]) => [key, decimal(value)]),
      ),
    };
  });

  return {
    from,
    to,
    rows,
    totals: Object.fromEntries(
      Object.entries(totals).map(([key, value]) => [key, decimal(value)]),
    ),
    balanced:
      totals.openingDebit === totals.openingCredit &&
      totals.periodDebit === totals.periodCredit &&
      totals.closingDebit === totals.closingCredit,
  };
}

async function trialBalance(companyId, from, to) {
  const data = await repository.trialBalance(companyId, from, to);
  return assembleTrialBalance(data, from, to);
}

function financialStatements(balance) {
  const assets = [];
  const liabilities = [];
  const equity = [];
  const revenue = [];
  const expenses = [];
  let totalAssets = 0n;
  let totalLiabilities = 0n;
  let totalEquity = 0n;
  let totalRevenue = 0n;
  let totalExpenses = 0n;
  let accumulatedResult = 0n;

  for (const row of balance.rows) {
    const closingDebit = cents(row.closingDebit);
    const closingCredit = cents(row.closingCredit);
    const periodDebit = cents(row.periodDebit);
    const periodCredit = cents(row.periodCredit);
    const account = row.account;

    if (account.type === 'ASSET') {
      const value = closingDebit - closingCredit;
      assets.push({ account, amount: decimal(value) });
      totalAssets += value;
    } else if (account.type === 'LIABILITY') {
      const value = closingCredit - closingDebit;
      liabilities.push({ account, amount: decimal(value) });
      totalLiabilities += value;
    } else if (account.type === 'EQUITY') {
      const value = closingCredit - closingDebit;
      equity.push({ account, amount: decimal(value) });
      totalEquity += value;
    } else if (account.type === 'REVENUE') {
      const value = periodCredit - periodDebit;
      revenue.push({ account, amount: decimal(value) });
      totalRevenue += value;
      accumulatedResult += closingCredit - closingDebit;
    } else if (account.type === 'EXPENSE') {
      const value = periodDebit - periodCredit;
      expenses.push({ account, amount: decimal(value) });
      totalExpenses += value;
      accumulatedResult -= closingDebit - closingCredit;
    }
  }

  const netIncome = totalRevenue - totalExpenses;
  const totalEquityWithResult = totalEquity + accumulatedResult;
  const balanceDifference =
    totalAssets - totalLiabilities - totalEquityWithResult;

  return {
    from: balance.from,
    to: balance.to,
    incomeStatement: {
      revenue,
      expenses,
      totalRevenue: decimal(totalRevenue),
      totalExpenses: decimal(totalExpenses),
      netIncome: decimal(netIncome),
    },
    balanceSheet: {
      assets,
      liabilities,
      equity,
      totalAssets: decimal(totalAssets),
      totalLiabilities: decimal(totalLiabilities),
      registeredEquity: decimal(totalEquity),
      accumulatedResult: decimal(accumulatedResult),
      totalEquity: decimal(totalEquityWithResult),
      totalLiabilitiesAndEquity: decimal(
        totalLiabilities + totalEquityWithResult,
      ),
      difference: decimal(balanceDifference),
      balanced: balanceDifference === 0n,
    },
  };
}

async function statements(companyId, from, to) {
  const balance = await trialBalance(companyId, from, to);
  return financialStatements(balance);
}

function assembleMonthlyResults(rows, year) {
  const months = Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    revenue: 0n,
    expenses: 0n,
  }));

  for (const row of rows) {
    const month = months[Number(row.month) - 1];
    if (!month) continue;

    if (row.type === 'REVENUE') {
      month.revenue += cents(row.credit) - cents(row.debit);
    } else if (row.type === 'EXPENSE') {
      month.expenses += cents(row.debit) - cents(row.credit);
    }
  }

  return {
    year: Number(year),
    months: months.map((month) => ({
      month: month.month,
      revenue: decimal(month.revenue),
      expenses: decimal(month.expenses),
      netIncome: decimal(month.revenue - month.expenses),
    })),
  };
}

async function monthlyResults(companyId, year) {
  const rows = await repository.monthlyResults(companyId, year);
  return assembleMonthlyResults(rows, year);
}

module.exports = {
  trialBalance,
  assembleTrialBalance,
  financialStatements,
  statements,
  assembleMonthlyResults,
  monthlyResults,
};
