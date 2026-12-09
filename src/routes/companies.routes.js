const express = require('express');
const accounts = require('../controllers/accounts.controller');
const journals = require('../controllers/journals.controller');
const reports = require('../controllers/reports.controller');
const exportsController = require('../controllers/exports.controller');
const members = require('../controllers/members.controller');
const authenticate = require('../middlewares/authenticate');
const companyAccess = require('../middlewares/company-access');
const authorize = require('../middlewares/authorize');
const { AppError } = require('../utils/errors');
const validateRequest = require('../middlewares/validar-solicitud');
const validateDateRange = require('../middlewares/validar-rango-fechas');
const {
  validateCompany,
  validateAccount,
  validateAccountUpdate,
  validateEntry,
  validateLedgerQuery,
  validateReportQuery,
  validateMonthlyQuery,
  validateMember,
  validateMemberUpdate,
} = require('../validaciones');
const router = express.Router({ mergeParams: true });
router.use(
  validateCompany,
  validateRequest,
  authenticate,
  (req, _res, next) => {
    if (!req.params.companyId)
      return next(
        new AppError(404, 'COMPANY_NOT_FOUND', 'No se encontró la empresa.'),
      );
    next();
  },
  companyAccess,
);
router.get('/members', authorize('ADMIN'), members.list);
router.post(
  '/members',
  authorize('ADMIN'),
  validateMember,
  validateRequest,
  members.add,
);
router.patch(
  '/members/:memberId',
  authorize('ADMIN'),
  validateMemberUpdate,
  validateRequest,
  members.update,
);
router.get('/accounts', accounts.list);
router.get('/accounts/export', exportsController.accounts);
router.post(
  '/accounts',
  authorize('ADMIN', 'ACCOUNTANT'),
  validateAccount,
  validateRequest,
  accounts.create,
);
router.patch(
  '/accounts/:accountId',
  authorize('ADMIN', 'ACCOUNTANT'),
  validateAccountUpdate,
  validateRequest,
  accounts.update,
);
router.post(
  '/journal-entries',
  authorize('ADMIN', 'ACCOUNTANT'),
  validateEntry,
  validateRequest,
  journals.create,
);
router.get(
  '/accounts/:accountId/ledger',
  validateLedgerQuery,
  validateRequest,
  validateDateRange,
  journals.ledger,
);
router.get(
  '/reports/trial-balance',
  validateReportQuery,
  validateRequest,
  validateDateRange,
  reports.trialBalance,
);
router.get(
  '/reports/statements',
  validateReportQuery,
  validateRequest,
  validateDateRange,
  reports.statements,
);
router.get(
  '/reports/monthly',
  validateMonthlyQuery,
  validateRequest,
  reports.monthly,
);
router.get(
  '/reports/export',
  validateReportQuery,
  validateRequest,
  validateDateRange,
  exportsController.reports,
);
module.exports = router;
