const { validationResult } = require('express-validator');
const { AppError } = require('../utils/errors');

module.exports = (req, _res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const error = new AppError(
      422,
      'VALIDATION_ERROR',
      'La solicitud contiene datos inválidos.',
    );
    error.details = result
      .array()
      .map(({ path, msg }) => ({ field: path, message: msg }));
    return next(error);
  }
  next();
};
