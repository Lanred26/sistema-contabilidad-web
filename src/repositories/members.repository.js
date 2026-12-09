const crypto = require('node:crypto');
const sequelize = require('../config/database');
const { Membership, User } = require('../models');

const userInclude = [{
  model: User,
  as: 'user',
  attributes: ['email', 'full_name', 'active'],
  required: true,
}];

function present(row) {
  return {
    id: row.id,
    userId: row.user_id,
    email: row.user.email,
    name: row.user.full_name,
    role: row.role,
    active: Boolean(row.active),
  };
}

async function list(companyId) {
  const rows = await Membership.findAll({
    where: { company_id: companyId },
    include: userInclude,
    order: [[{ model: User, as: 'user' }, 'full_name', 'ASC']],
  });
  return rows.map(present);
}

async function find(companyId, memberId) {
  const row = await Membership.findOne({
    where: { id: memberId, company_id: companyId },
    include: userInclude,
  });
  return row ? present(row) : null;
}

async function add(companyId, email, role) {
  const outcome = await sequelize.transaction(async (transaction) => {
    const user = await User.findOne({
      where: { email, active: true },
      attributes: ['id'],
      transaction,
    });
    if (!user) return { error: 'USER_NOT_FOUND' };

    const existing = await Membership.findOne({
      where: { company_id: companyId, user_id: user.id },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (existing?.active) return { error: 'ALREADY_MEMBER' };

    if (existing) {
      await existing.update({ active: true, role }, { transaction });
      return { id: existing.id };
    }

    const created = await Membership.create({
      id: crypto.randomUUID(),
      user_id: user.id,
      company_id: companyId,
      role,
      active: true,
    }, { transaction });
    return { id: created.id };
  });

  return outcome.error ? outcome : find(companyId, outcome.id);
}

async function update(companyId, memberId, changes) {
  await Membership.update(changes, {
    where: { id: memberId, company_id: companyId },
  });
  return find(companyId, memberId);
}

module.exports = { list, find, add, update };
