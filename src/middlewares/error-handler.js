const { AppError } = require('../utils/errors');

module.exports = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error instanceof SyntaxError && error.status === 400 && 'body' in error)
    return res
      .status(400)
      .json({
        code: 'MALFORMED_JSON',
        message: 'El cuerpo JSON no es válido.',
        requestId: req.requestId,
      });

  const expected = error instanceof AppError;
  const status = expected ? error.status : 500;
  if (status >= 500)
    console.error({
      requestId: req.requestId,
      error: error.name || 'InternalError',
    });

  return res
    .status(status)
    .json({
      code: expected ? error.code : 'INTERNAL_ERROR',
      message: status >= 500 ? 'Ocurrió un error interno.' : error.message,
      requestId: req.requestId,
      ...(expected && error.details ? { details: error.details } : {}),
    });
};
