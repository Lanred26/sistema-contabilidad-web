const { body, param, query } = require('express-validator');
const subtypes = require('../shared/subtipos-cuentas.json');

const validateCompany = param('companyId')
  .isUUID()
  .withMessage('El identificador de empresa no es válido.');
const validateAccountId = param('accountId')
  .isUUID()
  .withMessage('El identificador de cuenta no es válido.');
const validateMemberId = param('memberId')
  .isUUID()
  .withMessage('El identificador de integrante no es válido.');
const validateMember = [
  body('email').isEmail().normalizeEmail(),
  body('role').isIn(['ADMIN', 'ACCOUNTANT', 'VIEWER']),
  body().custom((value) =>
    Object.keys(value || {}).every((key) => ['email', 'role'].includes(key)),
  ),
];
const validateMemberUpdate = [
  validateMemberId,
  body('role').optional().isIn(['ADMIN', 'ACCOUNTANT', 'VIEWER']),
  body('active').optional().isBoolean({ strict: true }),
  body().custom((value) =>
    Object.keys(value || {}).length > 0 &&
    Object.keys(value || {}).every((key) => ['role', 'active'].includes(key)),
  ),
];
const validateAccount = [
  body('code')
    .isString()
    .trim()
    .isLength({ min: 1, max: 32 })
    .matches(/^[A-Za-z0-9.-]+$/),
  body('name').isString().trim().isLength({ min: 1, max: 160 }),
  body('type').isIn(['ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE']),
  body('subtype')
    .isString()
    .trim()
    .custom((value, { req }) => subtypes[req.body.type]?.includes(value))
    .withMessage('Selecciona un subtipo válido para el tipo de cuenta.'),
  body('openingBalance')
    .optional()
    .isString()
    .matches(/^\d{1,13}(\.\d{1,2})?$/)
    .withMessage('Indica un saldo inicial válido, aunque sea cero.'),
  body('openingDate')
    .optional()
    .isISO8601({ strict: true, strictSeparator: true })
    .matches(/^\d{4}-\d{2}-\d{2}$/),
  body()
    .custom((value) =>
      Object.keys(value || {}).every((key) =>
        [
          'code',
          'name',
          'type',
          'subtype',
          'openingBalance',
          'openingDate',
        ].includes(key),
      ),
    )
    .withMessage('La solicitud contiene campos no permitidos.'),
];
const validateAccountUpdate = [
  validateAccountId,
  body('name').optional().isString().trim().isLength({ min: 1, max: 160 }),
  body('type')
    .optional()
    .isIn(['ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE']),
  body('subtype')
    .optional({ nullable: true })
    .isString()
    .trim()
    .isLength({ max: 80 }),
  body('active')
    .optional()
    .custom((value) => typeof value === 'boolean')
    .withMessage('El estado debe ser verdadero o falso.'),
  body()
    .custom(
      (value) =>
        Object.keys(value || {}).length > 0 &&
        Object.keys(value || {}).every((key) =>
          ['name', 'type', 'subtype', 'active'].includes(key),
        ),
    )
    .withMessage('Indica al menos un campo válido para cambiar.'),
];
const validateEntry = [
  body('date')
    .isISO8601({ strict: true, strictSeparator: true })
    .matches(/^\d{4}-\d{2}-\d{2}$/),
  body('description').isString().trim().isLength({ min: 1, max: 240 }),
  body('lines').isArray({ min: 2, max: 100 }),
  body('lines.*.accountId').isUUID(),
  body('lines.*.debit')
    .optional()
    .isString()
    .matches(/^\d{1,13}(\.\d{1,2})?$/),
  body('lines.*.credit')
    .optional()
    .isString()
    .matches(/^\d{1,13}(\.\d{1,2})?$/),
  body('lines.*.description')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 240 }),
  body()
    .custom((value) =>
      Object.keys(value || {}).every((key) =>
        ['date', 'description', 'lines'].includes(key),
      ),
    )
    .withMessage('La solicitud contiene campos no permitidos.'),
  body('lines.*')
    .custom((line) =>
      Object.keys(line || {}).every((key) =>
        ['accountId', 'debit', 'credit', 'description'].includes(key),
      ),
    )
    .withMessage('Una línea contiene campos no permitidos.'),
];
const validateLedgerQuery = [
  validateAccountId,
  query('from')
    .isISO8601({ strict: true, strictSeparator: true })
    .matches(/^\d{4}-\d{2}-\d{2}$/),
  query('to')
    .isISO8601({ strict: true, strictSeparator: true })
    .matches(/^\d{4}-\d{2}-\d{2}$/),
  query()
    .custom((value) =>
      Object.keys(value || {}).every((key) => ['from', 'to'].includes(key)),
    )
    .withMessage('La consulta contiene campos no permitidos.'),
];

const validateReportQuery = [
  query('from')
    .isISO8601({ strict: true, strictSeparator: true })
    .matches(/^\d{4}-\d{2}-\d{2}$/),
  query('to')
    .isISO8601({ strict: true, strictSeparator: true })
    .matches(/^\d{4}-\d{2}-\d{2}$/),
  query()
    .custom((value) =>
      Object.keys(value || {}).every((key) => ['from', 'to'].includes(key)),
    )
    .withMessage('La consulta contiene campos no permitidos.'),
];

const validateMonthlyQuery = [
  query('year').isInt({ min: 2000, max: 9999 }),
  query()
    .custom((value) => Object.keys(value || {}).every((key) => key === 'year'))
    .withMessage('La consulta contiene campos no permitidos.'),
];

module.exports = {
  validateCompany,
  validateAccountId,
  validateMember,
  validateMemberUpdate,
  validateAccount,
  validateAccountUpdate,
  validateEntry,
  validateLedgerQuery,
  validateReportQuery,
  validateMonthlyQuery,
};
