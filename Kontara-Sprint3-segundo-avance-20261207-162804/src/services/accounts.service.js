const crypto = require('node:crypto');
const repo = require('../repositories/accounts.repository');
const { AppError } = require('../utils/errors');
const subtypes = require('../../shared/subtipos-cuentas.json');
const reports = require('./reports.service');
const { OPENING_ACCOUNT_CODE } = repo;

function validSubtype(type, subtype) {
  if (!subtypes[type]?.includes(subtype)) {
    throw new AppError(
      422,
      'INVALID_ACCOUNT_SUBTYPE',
      'Selecciona un subtipo válido para el tipo de cuenta.',
    );
  }
}

async function create(companyId, input) {
  validSubtype(input.type, input.subtype);
  if (input.code === OPENING_ACCOUNT_CODE) {
    throw new AppError(
      422,
      'RESERVED_ACCOUNT_CODE',
      'Ese código de cuenta está reservado.',
    );
  }

  const openingBalance = input.openingBalance ?? '0.00';
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(openingBalance)) {
    throw new AppError(
      422,
      'INVALID_OPENING_BALANCE',
      'El saldo inicial no es válido.',
    );
  }
  const [whole, fraction = ''] = openingBalance.split('.');
  const normalizedBalance = `${BigInt(whole)}.${fraction.padEnd(2, '0')}`;
  if (
    normalizedBalance !== '0.00' &&
    ['REVENUE', 'EXPENSE'].includes(input.type)
  ) {
    throw new AppError(
      422,
      'INVALID_OPENING_BALANCE',
      'Las cuentas de ingresos y gastos deben iniciar en cero.',
    );
  }
  if (normalizedBalance !== '0.00' && !input.userId) {
    throw new AppError(
      422,
      'USER_REQUIRED',
      'Se requiere un usuario para registrar el saldo inicial.',
    );
  }

  try {
    return await repo.create({
      id: crypto.randomUUID(),
      companyId,
      ...input,
      openingBalance: normalizedBalance,
      openingDate: input.openingDate || new Date().toISOString().slice(0, 10),
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError')
      throw new AppError(
        409,
        'ACCOUNT_CODE_EXISTS',
        'Ya existe una cuenta con ese código en la empresa.',
      );
    throw error;
  }
}
async function list(companyId) {
  const [accounts, balance] = await Promise.all([
    repo.list(companyId),
    reports.trialBalance(
      companyId,
      '1000-01-01',
      new Date().toISOString().slice(0, 10),
    ),
  ]);
  const rows = new Map(balance.rows.map((row) => [row.account.id, row]));

  return accounts.map((account) => {
    const row = rows.get(account.id);
    const debit = BigInt((row?.closingDebit || '0.00').replace('.', ''));
    const credit = BigInt((row?.closingCredit || '0.00').replace('.', ''));
    const value =
      account.type === 'ASSET' || account.type === 'EXPENSE'
        ? debit - credit
        : credit - debit;
    const negative = value < 0n;
    const absolute = negative ? -value : value;

    return {
      ...account,
      balance: `${negative ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`,
      system: account.code === OPENING_ACCOUNT_CODE,
    };
  });
}
async function update(companyId, id, input) {
  const current = await repo.find(companyId, id);
  if (!current)
    throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'No se encontró la cuenta.');
  if (current.code === OPENING_ACCOUNT_CODE) {
    throw new AppError(
      403,
      'SYSTEM_ACCOUNT',
      'La cuenta de apertura no se puede modificar.',
    );
  }
  if (input.type || input.subtype) {
    validSubtype(input.type || current.type, input.subtype || current.subtype);
  }
  return repo.update(companyId, id, {
    ...current,
    ...input,
    active: input.active ?? current.active,
  });
}
module.exports = { list, create, update };
