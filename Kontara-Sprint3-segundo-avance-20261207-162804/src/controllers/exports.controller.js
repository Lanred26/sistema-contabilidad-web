const accounts = require('../services/accounts.service');
const reports = require('../services/reports.service');
const exportsService = require('../services/exports.service');
const asyncHandler = require('../utils/async-handler');
const { AppError } = require('../utils/errors');

const EXCEL_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function sendWorkbook(res, filename, buffer) {
  res.setHeader('Content-Type', EXCEL_TYPE);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
}

exports.accounts = asyncHandler(async (req, res) => {
  const data = await accounts.list(req.company.id);
  const buffer = await exportsService.accountsWorkbook(data);
  sendWorkbook(res, 'kontara-catalogo.xlsx', buffer);
});

exports.reports = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  if (from > to) {
    throw new AppError(
      422,
      'INVALID_DATE_RANGE',
      'La fecha inicial debe ser anterior o igual a la fecha final.',
    );
  }

  const [catalog, balance, statements, monthly] = await Promise.all([
    accounts.list(req.company.id),
    reports.trialBalance(req.company.id, from, to),
    reports.statements(req.company.id, from, to),
    reports.monthlyResults(req.company.id, to.slice(0, 4)),
  ]);
  const buffer = await exportsService.reportsWorkbook(
    catalog,
    balance,
    statements,
    monthly,
  );
  sendWorkbook(res, `kontara-reportes-${from}-${to}.xlsx`, buffer);
});
