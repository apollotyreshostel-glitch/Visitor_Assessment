import { AppError } from '../utils/validity.js';

export function requireSuperAdmin(req, _res, next) {
  if (!req.user || req.user.roleType !== 'super_admin') {
    return next(
      new AppError('Access denied. Super Admin privileges required.', 403, 'FORBIDDEN')
    );
  }
  return next();
}

export function requirePermission(permissionKey) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    if (req.user.roleType === 'super_admin') {
      return next();
    }
    if (!req.userPermissions || !req.userPermissions.includes(permissionKey)) {
      return next(
        new AppError(
          `Access denied. Missing required permission: ${permissionKey}`,
          403,
          'FORBIDDEN'
        )
      );
    }
    return next();
  };
}

export function requireAnyPermission(...permissionKeys) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    if (req.user.roleType === 'super_admin') {
      return next();
    }
    const hasAny = permissionKeys.some((key) => req.userPermissions?.includes(key));
    if (!hasAny) {
      return next(
        new AppError('Access denied. Insufficient permissions.', 403, 'FORBIDDEN')
      );
    }
    return next();
  };
}
