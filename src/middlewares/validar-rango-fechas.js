const { AppError } = require('../utils/errors');

module.exports = (req, _res, next) => {
  if (req.query.from > req.query.to) {
    return next(
      new AppError(
        422,
        'INVALID_DATE_RANGE',
        'La fecha inicial debe ser anterior o igual a la fecha final.',
      ),
    );
  }

  next();
};
