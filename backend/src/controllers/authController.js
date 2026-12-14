import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { resolveEffectivePermissions } from '../middleware/auth.js';
import { AppError } from '../utils/validity.js';
import { recordAuditLog } from '../utils/audit.js';

export const loginSchema = z
  .object({
    email: z.string().trim().optional(),
    userId: z.string().trim().optional(),
    identifier: z.string().trim().optional(),
    password: z.string().min(1, 'Password is required.')
  })
  .refine((d) => Boolean(d.identifier || d.email || d.userId), {
    message: 'User ID or corporate email is required.',
    path: ['email']
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.')
});

function formatAuthUser(user) {
  return {
    id: user._id,
    name: user.name,
    userId: user.userId || '',
    email: user.email || '',
    roleType: user.roleType,
    role: user.role
      ? { id: user.role._id, name: user.role.name, slug: user.role.slug }
      : null,
    department: user.department,
    isActive: user.isActive,
    useCustomPermissions: user.useCustomPermissions,
    permissions: resolveEffectivePermissions(user),
    lastLoginAt: user.lastLoginAt
  };
}

export async function login(req, res, next) {
  try {
    const { email, userId, identifier, password } = req.validatedBody;
    const rawLogin = (identifier || email || userId || '').trim();
    const user = await User.findOne({
      $or: [
        { email: rawLogin.toLowerCase() },
        { userId: rawLogin.toUpperCase() }
      ]
    })
      .select('+passwordHash')
      .populate('role');

    if (!user) {
      await recordAuditLog({
        req,
        action: 'LOGIN_FAILED',
        resource: 'auth',
        details: { identifier: rawLogin.toLowerCase(), reason: 'User not found' }
      });
      throw new AppError(
        'Invalid User ID / email or password.',
        401,
        'INVALID_CREDENTIALS'
      );
    }

    if (!user.isActive) {
      throw new AppError(
        'Your account has been deactivated. Contact Super Admin.',
        403,
        'ACCOUNT_INACTIVE'
      );
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      await recordAuditLog({
        req,
        actor: user,
        action: 'LOGIN_FAILED',
        resource: 'auth',
        details: { reason: 'Incorrect password' }
      });
      throw new AppError(
        'Invalid User ID / email or password.',
        401,
        'INVALID_CREDENTIALS'
      );
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = jwt.sign(
      { sub: user._id.toString(), roleType: user.roleType },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    await recordAuditLog({
      req,
      actor: user,
      action: 'LOGIN_SUCCESS',
      resource: 'auth',
      resourceId: user._id.toString()
    });

    res.json({
      success: true,
      data: {
        token,
        user: formatAuthUser(user)
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res) {
  res.json({
    success: true,
    data: {
      user: formatAuthUser(req.user)
    }
  });
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.validatedBody;
    const user = await User.findById(req.user._id).select('+passwordHash');
    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();

    await recordAuditLog({
      req,
      action: 'PASSWORD_CHANGED',
      resource: 'auth',
      resourceId: user._id.toString()
    });

    res.json({
      success: true,
      message: 'Password updated successfully.'
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res) {
  await recordAuditLog({
    req,
    action: 'LOGOUT',
    resource: 'auth',
    resourceId: req.user._id.toString()
  });
  res.json({ success: true, message: 'Logged out successfully.' });
}
