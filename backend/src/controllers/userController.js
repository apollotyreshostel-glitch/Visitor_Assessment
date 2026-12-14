import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { ALL_PERMISSION_KEYS } from '../config/permissions.js';
import { resolveEffectivePermissions } from '../middleware/auth.js';
import { AppError } from '../utils/validity.js';
import { recordAuditLog } from '../utils/audit.js';

export const createUserSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is required.'),
    userId: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9._@-]{3,40}$/, 'User ID must be 3–40 characters (letters, numbers, ., _, -, @).')
      .optional()
      .or(z.literal('')),
    email: z
      .string()
      .trim()
      .email('Valid email is required.')
      .optional()
      .or(z.literal('')),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    roleId: z.string().min(1, 'Role is required.'),
    department: z.string().trim().optional().default(''),
    isActive: z.boolean().optional().default(true),
    useCustomPermissions: z.boolean().optional().default(false),
    permissions: z.array(z.string()).optional().default([])
  })
  .refine((d) => Boolean((d.userId || '').trim() || (d.email || '').trim()), {
    message: 'Please provide a User ID or Corporate Email.',
    path: ['userId']
  });

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is required.'),
    userId: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9._@-]{3,40}$/, 'User ID must be 3–40 characters (letters, numbers, ., _, -, @).')
      .optional()
      .or(z.literal('')),
    email: z
      .string()
      .trim()
      .email('Valid email is required.')
      .optional()
      .or(z.literal('')),
    roleId: z.string().min(1, 'Role is required.'),
    department: z.string().trim().optional().default(''),
    isActive: z.boolean(),
    useCustomPermissions: z.boolean().optional().default(false),
    permissions: z.array(z.string()).optional().default([])
  })
  .refine((d) => Boolean((d.userId || '').trim() || (d.email || '').trim()), {
    message: 'Please provide a User ID or Corporate Email.',
    path: ['userId']
  });

export const resetPasswordSchema = z.object({
  newPassword: z.string().min(8, 'New password must be at least 8 characters.')
});

function sanitizePermissionKeys(keys) {
  const valid = new Set(ALL_PERMISSION_KEYS);
  return Array.from(new Set((keys || []).filter((k) => valid.has(k))));
}

function serializeUser(user) {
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
    permissions: user.permissions || [],
    effectivePermissions: resolveEffectivePermissions(user),
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt
  };
}

export async function listUsers(req, res, next) {
  try {
    const search = (req.query.search || '').trim();
    const filter = {};
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { name: regex },
        { userId: regex },
        { email: regex },
        { department: regex }
      ];
    }

    const users = await User.find(filter)
      .populate('role')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      data: users.map(serializeUser)
    });
  } catch (err) {
    next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const body = req.validatedBody;
    const role = await Role.findById(body.roleId);
    if (!role) {
      throw new AppError('Selected role does not exist.', 400, 'INVALID_ROLE');
    }

    const cleanUserId = (body.userId || '').trim().toUpperCase();
    const cleanEmail = (body.email || '').trim().toLowerCase();

    if (cleanUserId) {
      const existingById = await User.findOne({ userId: cleanUserId });
      if (existingById) {
        throw new AppError('A user with this User ID already exists.', 409, 'DUPLICATE_USER_ID');
      }
    }

    if (cleanEmail) {
      const existingByEmail = await User.findOne({ email: cleanEmail });
      if (existingByEmail) {
        throw new AppError('A user with this email already exists.', 409, 'DUPLICATE_EMAIL');
      }
    }

    const roleType = role.slug === 'super_admin' ? 'super_admin' : 'user';
    const passwordHash = await bcrypt.hash(body.password, 12);

    const payload = {
      name: body.name,
      passwordHash,
      role: role._id,
      roleType,
      department: body.department,
      isActive: body.isActive,
      useCustomPermissions: roleType === 'super_admin' ? false : body.useCustomPermissions,
      permissions:
        roleType === 'super_admin'
          ? ALL_PERMISSION_KEYS
          : sanitizePermissionKeys(body.permissions),
      createdBy: req.user._id
    };
    if (cleanUserId) payload.userId = cleanUserId;
    if (cleanEmail) payload.email = cleanEmail;

    const created = await User.create(payload);

    const populated = await User.findById(created._id).populate('role').lean();

    await recordAuditLog({
      req,
      action: 'USER_CREATED',
      resource: 'user',
      resourceId: created._id.toString(),
      details: { email: created.email, roleType }
    });

    res.status(201).json({
      success: true,
      data: serializeUser(populated)
    });
  } catch (err) {
    next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const body = req.validatedBody;
    const user = await User.findById(req.params.id);
    if (!user) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    const role = await Role.findById(body.roleId);
    if (!role) {
      throw new AppError('Selected role does not exist.', 400, 'INVALID_ROLE');
    }

    const newRoleType = role.slug === 'super_admin' ? 'super_admin' : 'user';

    // Prevent locking out the last active Super Admin
    if (user.roleType === 'super_admin' && (!body.isActive || newRoleType !== 'super_admin')) {
      const otherActiveSuperAdmins = await User.countDocuments({
        _id: { $ne: user._id },
        roleType: 'super_admin',
        isActive: true
      });
      if (otherActiveSuperAdmins === 0) {
        throw new AppError(
          'Cannot deactivate or demote the last active Super Admin.',
          400,
          'LAST_SUPER_ADMIN'
        );
      }
    }

    const cleanUserId = (body.userId || '').trim().toUpperCase();
    const cleanEmail = (body.email || '').trim().toLowerCase();

    if (cleanUserId) {
      const existingById = await User.findOne({ userId: cleanUserId, _id: { $ne: user._id } });
      if (existingById) {
        throw new AppError('A user with this User ID already exists.', 409, 'DUPLICATE_USER_ID');
      }
    }

    if (cleanEmail) {
      const existingByEmail = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } });
      if (existingByEmail) {
        throw new AppError('A user with this email already exists.', 409, 'DUPLICATE_EMAIL');
      }
    }

    user.name = body.name;
    user.userId = cleanUserId || undefined;
    user.email = cleanEmail || undefined;
    user.role = role._id;
    user.roleType = newRoleType;
    user.department = body.department;
    user.isActive = body.isActive;
    user.useCustomPermissions =
      newRoleType === 'super_admin' ? false : body.useCustomPermissions;
    user.permissions =
      newRoleType === 'super_admin'
        ? ALL_PERMISSION_KEYS
        : sanitizePermissionKeys(body.permissions);

    await user.save();
    const populated = await User.findById(user._id).populate('role').lean();

    await recordAuditLog({
      req,
      action: 'USER_UPDATED',
      resource: 'user',
      resourceId: user._id.toString(),
      details: { email: user.email, isActive: user.isActive, roleType: newRoleType }
    });

    res.json({
      success: true,
      data: serializeUser(populated)
    });
  } catch (err) {
    next(err);
  }
}

export async function resetUserPassword(req, res, next) {
  try {
    const { newPassword } = req.validatedBody;
    const user = await User.findById(req.params.id);
    if (!user) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();

    await recordAuditLog({
      req,
      action: 'USER_PASSWORD_RESET',
      resource: 'user',
      resourceId: user._id.toString()
    });

    res.json({
      success: true,
      message: `Password reset successfully for ${user.email}.`
    });
  } catch (err) {
    next(err);
  }
}
