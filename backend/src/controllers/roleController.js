import { z } from 'zod';
import { Role } from '../models/Role.js';
import { ALL_PERMISSION_KEYS } from '../config/permissions.js';
import { AppError } from '../utils/validity.js';
import { recordAuditLog } from '../utils/audit.js';

export const createRoleSchema = z.object({
  name: z.string().trim().min(2, 'Role name is required.'),
  description: z.string().trim().optional().default(''),
  permissions: z.array(z.string()).default([])
});

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2, 'Role name is required.'),
  description: z.string().trim().optional().default(''),
  permissions: z.array(z.string()).default([])
});

function sanitizePermissions(keys) {
  const valid = new Set(ALL_PERMISSION_KEYS);
  return Array.from(new Set((keys || []).filter((k) => valid.has(k))));
}

export async function listRoles(_req, res, next) {
  try {
    const roles = await Role.find().sort({ isSystem: -1, name: 1 }).lean();
    res.json({ success: true, data: roles });
  } catch (err) {
    next(err);
  }
}

export async function createRole(req, res, next) {
  try {
    const { name, description, permissions } = req.validatedBody;
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    if (!slug || slug === 'super_admin') {
      throw new AppError('Invalid role name.', 400, 'INVALID_ROLE_NAME');
    }

    const existing = await Role.findOne({ $or: [{ slug }, { name }] });
    if (existing) {
      throw new AppError('A role with this name already exists.', 409, 'DUPLICATE_ROLE');
    }

    const role = await Role.create({
      name,
      slug,
      description,
      isSystem: false,
      permissions: sanitizePermissions(permissions)
    });

    await recordAuditLog({
      req,
      action: 'ROLE_CREATED',
      resource: 'role',
      resourceId: role._id.toString(),
      details: { name: role.name, permissions: role.permissions }
    });

    res.status(201).json({ success: true, data: role });
  } catch (err) {
    next(err);
  }
}

export async function updateRole(req, res, next) {
  try {
    const { name, description, permissions } = req.validatedBody;
    const role = await Role.findById(req.params.id);
    if (!role) {
      throw new AppError('Role not found.', 404, 'ROLE_NOT_FOUND');
    }

    if (role.slug === 'super_admin') {
      role.description = description;
      role.permissions = ALL_PERMISSION_KEYS;
    } else {
      role.name = role.isSystem ? role.name : name;
      role.description = description;
      role.permissions = sanitizePermissions(permissions);
    }

    await role.save();

    await recordAuditLog({
      req,
      action: 'ROLE_UPDATED',
      resource: 'role',
      resourceId: role._id.toString(),
      details: { slug: role.slug, permissions: role.permissions }
    });

    res.json({ success: true, data: role });
  } catch (err) {
    next(err);
  }
}
