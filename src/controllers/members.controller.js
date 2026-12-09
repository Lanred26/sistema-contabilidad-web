const crypto = require('node:crypto');
const service = require('../services/members.service');
const audit = require('../services/audit.service');
const asyncHandler = require('../utils/async-handler');

exports.list = asyncHandler(async (req, res) => {
  res.json({ data: await service.list(req.company.id) });
});

exports.add = asyncHandler(async (req, res) => {
  const member = await service.add(req.company.id, req.body.email, req.body.role);
  await audit.record({
    id: crypto.randomUUID(),
    userId: req.user.id,
    companyId: req.company.id,
    action: 'MEMBER_ADDED',
    resourceType: 'membership',
    resourceId: member.id,
    requestId: req.requestId,
  });
  res.status(201).json({ data: member });
});

exports.update = asyncHandler(async (req, res) => {
  const member = await service.update(
    req.company.id,
    req.params.memberId,
    req.user.id,
    req.body,
  );
  await audit.record({
    id: crypto.randomUUID(),
    userId: req.user.id,
    companyId: req.company.id,
    action: 'MEMBER_UPDATED',
    resourceType: 'membership',
    resourceId: member.id,
    requestId: req.requestId,
  });
  res.json({ data: member });
});
