import { z } from 'zod';
import { HostEmployee } from '../models/HostEmployee.js';
import { ensureDefaultHostEmployees } from '../utils/defaultHostEmployees.js';
import { AppError } from '../utils/validity.js';
import { recordAuditLog } from '../utils/audit.js';

export const createHostEmployeeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Employee name is required.')
    .max(150, 'Employee name cannot exceed 150 characters.'),
  isActive: z.boolean().optional().default(true)
});

export const updateHostEmployeeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Employee name is required.')
    .max(150, 'Employee name cannot exceed 150 characters.'),
  isActive: z.boolean().optional()
});

export const updateHostEmployeeStatusSchema = z.object({
  isActive: z.boolean()
});

function formatEmployee(emp) {
  return {
    id: emp._id,
    _id: emp._id,
    name: emp.name,
    isActive: emp.isActive,
    isDefault: Boolean(emp.isDefault),
    sortOrder: emp.sortOrder ?? 0,
    createdAt: emp.createdAt,
    updatedAt: emp.updatedAt
  };
}

/**
 * Public endpoint: returns all active Whom to Meet employee names for Visitor Registration dropdown.
 */
export async function getPublicHostEmployees(_req, res, next) {
  try {
    await ensureDefaultHostEmployees();
    const employees = await HostEmployee.find({ isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    res.json({
      success: true,
      data: employees.map(formatEmployee)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin endpoint: returns all Whom to Meet employees (active and inactive).
 */
export async function listHostEmployees(_req, res, next) {
  try {
    await ensureDefaultHostEmployees();
    const employees = await HostEmployee.find({})
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    res.json({
      success: true,
      data: employees.map(formatEmployee)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin endpoint: add a new employee with case-insensitive duplicate prevention.
 */
export async function createHostEmployee(req, res, next) {
  try {
    await ensureDefaultHostEmployees();
    const { name, isActive } = req.validatedBody;
    const trimmedName = name.trim();
    const normalizedName = trimmedName.toLowerCase();

    const existing = await HostEmployee.findOne({ normalizedName }).lean();
    if (existing) {
      throw new AppError(
        `Employee "${existing.name}" already exists.`,
        409,
        'DUPLICATE_HOST_EMPLOYEE'
      );
    }

    const lastEmployee = await HostEmployee.findOne({})
      .sort({ sortOrder: -1 })
      .select('sortOrder')
      .lean();
    const nextSortOrder = (lastEmployee?.sortOrder || 0) + 1;

    const created = await HostEmployee.create({
      name: trimmedName,
      normalizedName,
      isActive: isActive ?? true,
      isDefault: false,
      sortOrder: nextSortOrder,
      createdBy: req.user._id,
      updatedBy: req.user._id
    });

    await recordAuditLog({
      req,
      action: 'HOST_EMPLOYEE_CREATED',
      resource: 'host_employee',
      resourceId: String(created._id),
      details: { name: created.name, isActive: created.isActive }
    });

    res.status(201).json({
      success: true,
      message: `Employee "${created.name}" added successfully.`,
      data: formatEmployee(created)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin endpoint: rename/update an existing employee.
 * Existing Visitor records and historical reports keep their originally saved whomToMeet value.
 */
export async function updateHostEmployee(req, res, next) {
  try {
    const { id } = req.params;
    const { name, isActive } = req.validatedBody;
    const trimmedName = name.trim();
    const normalizedName = trimmedName.toLowerCase();

    const employee = await HostEmployee.findById(id);
    if (!employee) {
      throw new AppError('Employee not found.', 404, 'HOST_EMPLOYEE_NOT_FOUND');
    }

    const duplicate = await HostEmployee.findOne({
      _id: { $ne: employee._id },
      normalizedName
    }).lean();
    if (duplicate) {
      throw new AppError(
        `Another employee named "${duplicate.name}" already exists.`,
        409,
        'DUPLICATE_HOST_EMPLOYEE'
      );
    }

    const previousName = employee.name;
    employee.name = trimmedName;
    employee.normalizedName = normalizedName;
    if (typeof isActive === 'boolean') {
      employee.isActive = isActive;
    }
    employee.updatedBy = req.user._id;
    await employee.save();

    await recordAuditLog({
      req,
      action: 'HOST_EMPLOYEE_UPDATED',
      resource: 'host_employee',
      resourceId: String(employee._id),
      details: { previousName, name: employee.name, isActive: employee.isActive }
    });

    res.json({
      success: true,
      message: `Employee updated to "${employee.name}".`,
      data: formatEmployee(employee)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin endpoint: activate or deactivate an employee.
 */
export async function toggleHostEmployeeStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { isActive } = req.validatedBody;

    const employee = await HostEmployee.findById(id);
    if (!employee) {
      throw new AppError('Employee not found.', 404, 'HOST_EMPLOYEE_NOT_FOUND');
    }

    employee.isActive = isActive;
    employee.updatedBy = req.user._id;
    await employee.save();

    await recordAuditLog({
      req,
      action: isActive ? 'HOST_EMPLOYEE_ACTIVATED' : 'HOST_EMPLOYEE_DEACTIVATED',
      resource: 'host_employee',
      resourceId: String(employee._id),
      details: { name: employee.name, isActive: employee.isActive }
    });

    res.json({
      success: true,
      message: `Employee "${employee.name}" ${isActive ? 'activated' : 'deactivated'}.`,
      data: formatEmployee(employee)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin endpoint: delete an employee from the directory.
 * Previously registered visitor records and historical reports retain their saved whomToMeet value.
 */
export async function deleteHostEmployee(req, res, next) {
  try {
    const { id } = req.params;
    const employee = await HostEmployee.findById(id);
    if (!employee) {
      throw new AppError('Employee not found.', 404, 'HOST_EMPLOYEE_NOT_FOUND');
    }

    const deletedName = employee.name;
    await HostEmployee.deleteOne({ _id: employee._id });

    await recordAuditLog({
      req,
      action: 'HOST_EMPLOYEE_DELETED',
      resource: 'host_employee',
      resourceId: String(id),
      details: { name: deletedName }
    });

    res.json({
      success: true,
      message: `Employee "${deletedName}" deleted. Existing historical records are preserved.`
    });
  } catch (err) {
    next(err);
  }
}
