const service = require('../services/reports.service');
const asyncHandler = require('../utils/async-handler');
const { AppError } = require('../utils/errors');

exports.trialBalance = asyncHandler(async (req, res) => {
  const { from, to } = req.query;

  if (from > to) {
    throw new AppError(
      422,
      'INVALID_DATE_RANGE',
      'La fecha inicial debe ser anterior o igual a la fecha final.',
    );
  }

  res.json({ data: await service.trialBalance(req.company.id, from, to) });
});

exports.statements = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  if (from > to) {
    throw new AppError(
      422,
      'INVALID_DATE_RANGE',
      'La fecha inicial debe ser anterior o igual a la fecha final.',
    );
  }

  res.json({ data: await service.statements(req.company.id, from, to) });
});

exports.monthly = asyncHandler(async (req, res) => {
  res.json({
    data: await service.monthlyResults(req.company.id, req.query.year),
  });
});
