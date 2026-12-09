const repository = require('../repositories/members.repository');
const { AppError } = require('../utils/errors');

async function add(companyId, email, role) {
  try {
    const result = await repository.add(companyId, email.trim().toLowerCase(), role);
    if (result.error === 'USER_NOT_FOUND') {
      throw new AppError(404, 'USER_NOT_FOUND', 'Ese correo aún no tiene un acceso a Kontara.');
    }
    if (result.error === 'ALREADY_MEMBER') {
      throw new AppError(409, 'ALREADY_MEMBER', 'La persona ya pertenece a esta empresa.');
    }
    return result;
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      throw new AppError(409, 'ALREADY_MEMBER', 'La persona ya pertenece a esta empresa.');
    }
    throw error;
  }
}

async function update(companyId, memberId, actorId, changes) {
  const current = await repository.find(companyId, memberId);
  if (!current) {
    throw new AppError(404, 'MEMBER_NOT_FOUND', 'No se encontró al integrante.');
  }
  if (current.userId === actorId) {
    throw new AppError(422, 'SELF_MEMBERSHIP_CHANGE', 'No puedes cambiar tu propio acceso.');
  }
  return repository.update(companyId, memberId, changes);
}

module.exports = { list: repository.list, add, update };
