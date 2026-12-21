import crypto from 'crypto';
import { z } from 'zod';
import { ApplicationSettings } from '../models/ApplicationSettings.js';
import { Questionnaire } from '../models/Questionnaire.js';
import { VisitArea } from '../models/VisitArea.js';
import { ensureDefaultVisitAreas } from '../utils/defaultVisitAreas.js';
import { recordAuditLog } from '../utils/audit.js';

export const appearanceSchema = z.object({
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  sidebarBg: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  sidebarTextColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  buttonPrimaryBg: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  buttonPrimaryText: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  appBackground: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  themeMode: z.enum(['light', 'dark']),
  logoUrl: z.string().max(500000).optional().default(''),
  faviconUrl: z.string().max(500000).optional().default('')
});

export const contentSchema = z.object({
  appTitle: z.string().trim().min(2, 'Application title is required.'),
  dashboardHeading: z.string().trim().min(2, 'Dashboard heading is required.'),
  loginTitle: z.string().trim().min(2, 'Login title is required.'),
  loginSubtitle: z.string().trim().optional().default(''),
  visitorRegistrationHeading: z.string().trim().min(2, 'Visitor heading is required.'),
  instructionMessage: z.string().trim().optional().default(''),
  footerText: z.string().trim().optional().default(''),
  announcementBanner: z.string().trim().optional().default(''),
  buAreas: z.array(z.string().trim().min(1)).optional(),
  declarationAcknowledgementText: z.string().trim().min(5),
  healthDeclarations: z
    .array(
      z.object({
        id: z.string().optional(),
        text: z.string().trim().min(3, 'Declaration wording cannot be empty.'),
        required: z.boolean().default(true),
        active: z.boolean().default(true)
      })
    )
    .default([])
});

export const validitySchema = z.object({
  durationValue: z.coerce.number().int().min(1, 'Duration must be at least 1.'),
  durationUnit: z.enum(['hours', 'days']),
  ruleMode: z.enum(['from_visit_time', 'end_of_expiry_day'])
});

async function getOrCreateSettings() {
  let settings = await ApplicationSettings.findOne({ key: 'global' });
  if (!settings) {
    settings = await ApplicationSettings.create({ key: 'global' });
  }
  return settings;
}

export async function getPublicSettings(_req, res, next) {
  try {
    await ensureDefaultVisitAreas();
    const [settings, questionnaire, activeAreas] = await Promise.all([
      getOrCreateSettings(),
      Questionnaire.findOne({ key: 'primary_safety_assessment' })
        .select('publishedVersionId publishedVersionNumber')
        .lean(),
      VisitArea.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).select('name').lean()
    ]);

    res.json({
      success: true,
      data: {
        appearance: settings.appearance,
        content: {
          appTitle: settings.content.appTitle,
          dashboardHeading: settings.content.dashboardHeading,
          loginTitle: settings.content.loginTitle,
          loginSubtitle: settings.content.loginSubtitle,
          visitorRegistrationHeading: settings.content.visitorRegistrationHeading,
          instructionMessage: settings.content.instructionMessage,
          footerText: settings.content.footerText,
          announcementBanner: settings.content.announcementBanner,
          buAreas: activeAreas.map((a) => a.name),
          declarationAcknowledgementText: settings.content.declarationAcknowledgementText
        },
        qrActive: settings.qrConfig?.isActive ?? true,
        validityConfigured: Boolean(settings.validityConfig?.isConfigured),
        questionnairePublished: Boolean(questionnaire?.publishedVersionId)
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdminSettings(_req, res, next) {
  try {
    const settings = await getOrCreateSettings();
    res.json({
      success: true,
      data: settings
    });
  } catch (err) {
    next(err);
  }
}

export async function updateAppearanceSettings(req, res, next) {
  try {
    const settings = await getOrCreateSettings();
    settings.appearance = req.validatedBody;
    settings.updatedBy = req.user._id;
    await settings.save();

    await recordAuditLog({
      req,
      action: 'APPEARANCE_SETTINGS_UPDATED',
      resource: 'settings',
      details: { themeMode: settings.appearance.themeMode }
    });

    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
}

export async function updateContentSettings(req, res, next) {
  try {
    const body = req.validatedBody;
    const settings = await getOrCreateSettings();

    const normalizedDeclarations = body.healthDeclarations.map((item) => ({
      id: item.id || `decl_${crypto.randomUUID().slice(0, 8)}`,
      text: item.text,
      required: item.required,
      active: item.active
    }));

    const resolvedBuAreas = body.buAreas ?? settings.content?.buAreas ?? [];

    settings.content = {
      ...body,
      buAreas: resolvedBuAreas,
      healthDeclarations: normalizedDeclarations
    };
    settings.updatedBy = req.user._id;
    await settings.save();

    await recordAuditLog({
      req,
      action: 'CONTENT_SETTINGS_UPDATED',
      resource: 'settings',
      details: {
        buAreasCount: resolvedBuAreas.length,
        declarationsCount: normalizedDeclarations.length
      }
    });

    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
}

export async function updateValiditySettings(req, res, next) {
  try {
    const { durationValue, durationUnit, ruleMode } = req.validatedBody;
    const settings = await getOrCreateSettings();

    settings.validityConfig = {
      durationValue,
      durationUnit,
      ruleMode,
      isConfigured: true
    };
    settings.updatedBy = req.user._id;
    await settings.save();

    await recordAuditLog({
      req,
      action: 'VALIDITY_SETTINGS_UPDATED',
      resource: 'settings',
      details: settings.validityConfig
    });

    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
}
