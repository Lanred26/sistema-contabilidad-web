const crypto = require('node:crypto');
const sequelize = require('../config/database');
const { Account, Entry, Line } = require('../models');

const OPENING_ACCOUNT_CODE = '9999-APERTURA';
const fields = ['id', 'code', 'name', 'type', 'subtype', 'active'];
async function list(companyId) {
  const rows = await Account.findAll({
    where: { company_id: companyId },
    attributes: [...fields, 'created_at', 'updated_at'],
    order: [['code', 'ASC']],
  });
  return rows.map((row) => row.get({ plain: true }));
}
async function find(companyId, id) {
  const row = await Account.findOne({
    where: { company_id: companyId, id },
    attributes: fields,
  });
  return row ? row.get({ plain: true }) : null;
}
async function create({
  id,
  companyId,
  userId,
  code,
  name,
  type,
  subtype,
  openingBalance,
  openingDate,
}) {
  await sequelize.transaction(async (transaction) => {
    await Account.create(
      {
        id,
        company_id: companyId,
        code,
        name,
        type,
        subtype,
      },
      { transaction },
    );

    if (openingBalance === '0.00') return;

    const [offset] = await Account.findOrCreate({
      where: { company_id: companyId, code: OPENING_ACCOUNT_CODE },
      defaults: {
        id: crypto.randomUUID(),
        name: 'Patrimonio de apertura',
        type: 'EQUITY',
        subtype: 'Patrimonio de apertura',
        active: true,
      },
      transaction,
    });
    const entryId = crypto.randomUUID();
    const openingIsDebit = type === 'ASSET';

    await Entry.create(
      {
        id: entryId,
        company_id: companyId,
        user_id: userId,
        entry_date: openingDate,
        description: `Saldo inicial: ${code} · ${name}`,
      },
      { transaction },
    );
    await Line.bulkCreate(
      [
        {
          id: crypto.randomUUID(),
          entry_id: entryId,
          company_id: companyId,
          account_id: id,
          debit: openingIsDebit ? openingBalance : '0.00',
          credit: openingIsDebit ? '0.00' : openingBalance,
        },
        {
          id: crypto.randomUUID(),
          entry_id: entryId,
          company_id: companyId,
          account_id: offset.id,
          debit: openingIsDebit ? '0.00' : openingBalance,
          credit: openingIsDebit ? openingBalance : '0.00',
        },
      ],
      { transaction, validate: true },
    );
  });

  return find(companyId, id);
}
async function update(companyId, id, fields) {
  await Account.update(
    {
      name: fields.name,
      type: fields.type,
      subtype: fields.subtype || null,
      active: fields.active,
      updated_at: new Date(),
    },
    { where: { company_id: companyId, id } },
  );
  return find(companyId, id);
}
module.exports = { list, find, create, update, OPENING_ACCOUNT_CODE };
