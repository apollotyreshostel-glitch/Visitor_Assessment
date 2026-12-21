import { z } from 'zod';
import { VisitArea } from '../models/VisitArea.js';
import { ensureDefaultVisitAreas } from '../utils/defaultVisitAreas.js';
import { AppError } from '../utils/validity.js';
import { recordAuditLog } from '../utils/audit.js';

export const createVisitAreaSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Area name is required.')
    .max(120, 'Area name cannot exceed 120 characters.'),
  isActive: z.boolean().optional().default(true)
});

export const updateVisitAreaSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Area name is required.')
    .max(120, 'Area name cannot exceed 120 characters.'),
  isActive: z.boolean().optional()
});

export const updateVisitAreaStatusSchema = z.object({
  isActive: z.boolean()
});

function formatArea(area) {
  return {
    id: area._id,
    _id: area._id,
    name: area.name,
    isActive: area.isActive,
    isDefault: Boolean(area.isDefault),
    sortOrder: area.sortOrder ?? 0,
    createdAt: area.createdAt,
    updatedAt: area.updatedAt
  };
}

/**
 * Public endpoint: returns all active BU / Areas of Visit for Visitor Registration dropdown.
 */
export async function getPublicVisitAreas(_req, res, next) {
  try {
    await ensureDefaultVisitAreas();
    const areas = await VisitArea.find({ isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    res.json({
      success: true,
      data: areas.map(formatArea)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin endpoint: returns all BU / Areas of Visit (both active and inactive).
 */
export async function listVisitAreas(_req, res, next) {
  try {
    await ensureDefaultVisitAreas();
    const areas = await VisitArea.find({})
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    res.json({
      success: true,
      data: areas.map(formatArea)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin endpoint: add a new BU / Area of Visit with case-insensitive duplicate prevention.
 */
export async function createVisitArea(req, res, next) {
  try {
    await ensureDefaultVisitAreas();
    const { name, isActive } = req.validatedBody;
    const trimmedName = name.trim();
    const normalizedName = trimmedName.toLowerCase();

    const existing = await VisitArea.findOne({ normalizedName }).lean();
    if (existing) {
      throw new AppError(
        `Area "${existing.name}" already exists.`,
        409,
        'DUPLICATE_VISIT_AREA'
      );
    }

    const lastArea = await VisitArea.findOne({}).sort({ sortOrder: -1 }).select('sortOrder').lean();
    const nextSortOrder = (lastArea?.sortOrder || 0) + 1;

    const created = await VisitArea.create({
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
      action: 'VISIT_AREA_CREATED',
      resource: 'visit_area',
      resourceId: String(created._id),
      details: { name: created.name, isActive: created.isActive }
    });

    res.status(201).json({
      success: true,
      message: `BU / Area "${created.name}" added successfully.`,
      data: formatArea(created)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin endpoint: rename/update an existing BU / Area of Visit.
 * Preserves existing Visitor records' historical buArea string intact.
 */
export async function updateVisitArea(req, res, next) {
  try {
    const { id } = req.params;
    const { name, isActive } = req.validatedBody;
    const trimmedName = name.trim();
    const normalizedName = trimmedName.toLowerCase();

    const area = await VisitArea.findById(id);
    if (!area) {
      throw new AppError('BU / Area not found.', 404, 'VISIT_AREA_NOT_FOUND');
    }

    const duplicate = await VisitArea.findOne({
      _id: { $ne: area._id },
      normalizedName
    }).lean();
    if (duplicate) {
      throw new AppError(
        `Another area named "${duplicate.name}" already exists.`,
        409,
        'DUPLICATE_VISIT_AREA'
      );
    }

    const previousName = area.name;
    area.name = trimmedName;
    area.normalizedName = normalizedName;
    if (typeof isActive === 'boolean') {
      area.isActive = isActive;
    }
    area.updatedBy = req.user._id;
    await area.save();

    await recordAuditLog({
      req,
      action: 'VISIT_AREA_UPDATED',
      resource: 'visit_area',
      resourceId: String(area._id),
      details: { previousName, name: area.name, isActive: area.isActive }
    });

    res.json({
      success: true,
      message: `BU / Area updated to "${area.name}".`,
      data: formatArea(area)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin endpoint: activate or deactivate an existing BU / Area of Visit.
 */
export async function toggleVisitAreaStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { isActive } = req.validatedBody;

    const area = await VisitArea.findById(id);
    if (!area) {
      throw new AppError('BU / Area not found.', 404, 'VISIT_AREA_NOT_FOUND');
    }

    area.isActive = isActive;
    area.updatedBy = req.user._id;
    await area.save();

    await recordAuditLog({
      req,
      action: isActive ? 'VISIT_AREA_ACTIVATED' : 'VISIT_AREA_DEACTIVATED',
      resource: 'visit_area',
      resourceId: String(area._id),
      details: { name: area.name, isActive: area.isActive }
    });

    res.json({
      success: true,
      message: `BU / Area "${area.name}" ${isActive ? 'activated' : 'deactivated'}.`,
      data: formatArea(area)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin endpoint: delete a BU / Area of Visit from active options.
 * Existing Visitor records and historical reports retain their saved buArea values.
 */
export async function deleteVisitArea(req, res, next) {
  try {
    const { id } = req.params;
    const area = await VisitArea.findById(id);
    if (!area) {
      throw new AppError('BU / Area not found.', 404, 'VISIT_AREA_NOT_FOUND');
    }

    const deletedName = area.name;
    await VisitArea.deleteOne({ _id: area._id });

    await recordAuditLog({
      req,
      action: 'VISIT_AREA_DELETED',
      resource: 'visit_area',
      resourceId: String(id),
      details: { name: deletedName }
    });

    res.json({
      success: true,
      message: `BU / Area "${deletedName}" deleted. Existing historical records are preserved.`
    });
  } catch (err) {
    next(err);
  }
}
