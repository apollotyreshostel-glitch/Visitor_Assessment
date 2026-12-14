import { AuditLog } from '../models/AuditLog.js';

export async function recordAuditLog({
  req,
  actor = null,
  action,
  resource,
  resourceId = '',
  details = {}
}) {
  try {
    const user = actor || req?.user || null;
    await AuditLog.create({
      actorId: user?._id || null,
      actorEmail: user?.email || 'public-visitor',
      actorRole: user?.roleType || 'visitor',
      action,
      resource,
      resourceId: String(resourceId || ''),
      details,
      ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || '',
      userAgent: req?.headers?.['user-agent'] || ''
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
}
