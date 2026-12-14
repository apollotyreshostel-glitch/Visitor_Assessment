import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ALL_PERMISSION_KEYS } from '../config/permissions.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/validity.js';

export function resolveEffectivePermissions(user) {
  if (!user) return [];
  if (user.roleType === 'super_admin') {
    return ALL_PERMISSION_KEYS;
  }
  if (user.useCustomPermissions) {
    return Array.isArray(user.permissions) ? user.permissions : [];
  }
  return Array.isArray(user.role?.permissions) ? user.role.permissions : [];
}

export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication token missing.', 401, 'UNAUTHORIZED');
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch {
      throw new AppError('Invalid or expired authentication token.', 401, 'INVALID_TOKEN');
    }

    const user = await User.findById(decoded.sub).populate('role');
    if (!user) {
      throw new AppError('User account no longer exists.', 401, 'UNAUTHORIZED');
    }
    if (!user.isActive) {
      throw new AppError('Your account has been deactivated. Contact Super Admin.', 403, 'ACCOUNT_INACTIVE');
    }

    req.user = user;
    req.userPermissions = resolveEffectivePermissions(user);
    next();
  } catch (err) {
    next(err);
  }
}
