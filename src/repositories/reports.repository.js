const { Op, fn, col } = require('sequelize');
const sequelize = require('../config/database');
const { Account, Entry, Line } = require('../models');

async function sumLines(companyId, date, transaction) {
  const rows = await Line.findAll({
    where: { company_id: companyId },
    attributes: [
      'account_id',
      [fn('SUM', col('journal_lines.debit')), 'debit'],
      [fn('SUM', col('journal_lines.credit')), 'credit'],
    ],
    include: [
      {
        model: Entry,
        as: 'entry',
        attributes: [],
        required: true,
        where: { company_id: companyId, status: 'POSTED', entry_date: date },
      },
    ],
    group: ['journal_lines.account_id'],
    raw: true,
    transaction,
  });

  return rows.map(({ account_id, debit, credit }) => ({
    accountId: account_id,
    debit,
    credit,
  }));
}

async function trialBalance(companyId, from, to) {
  return sequelize.transaction(
    { isolationLevel: 'REPEATABLE READ' },
    async (transaction) => {
      const accountRows = await Account.findAll({
        where: { company_id: companyId },
        attributes: ['id', 'code', 'name', 'type', 'active'],
        order: [['code', 'ASC']],
        raw: true,
        transaction,
      });

      const opening = await sumLines(companyId, { [Op.lt]: from }, transaction);
      const period = await sumLines(
        companyId,
        { [Op.between]: [from, to] },
        transaction,
      );

      return { accounts: accountRows, opening, period };
    },
  );
}

async function monthlyResults(companyId, year) {
  const month = fn('MONTH', col('entry.entry_date'));
  const rows = await Line.findAll({
    where: { company_id: companyId },
    attributes: [
      [month, 'month'],
      [col('account.type'), 'type'],
      [fn('SUM', col('journal_lines.debit')), 'debit'],
      [fn('SUM', col('journal_lines.credit')), 'credit'],
    ],
    include: [
      {
        model: Entry,
        as: 'entry',
        attributes: [],
        required: true,
        where: {
          company_id: companyId,
          status: 'POSTED',
          entry_date: {
            [Op.between]: [`${year}-01-01`, `${year}-12-31`],
          },
        },
      },
      {
        model: Account,
        as: 'account',
        attributes: [],
        required: true,
        where: {
          company_id: companyId,
          type: { [Op.in]: ['REVENUE', 'EXPENSE'] },
        },
      },
    ],
    group: [month, col('account.type')],
    raw: true,
  });

  return rows;
}

module.exports = { trialBalance, monthlyResults };
