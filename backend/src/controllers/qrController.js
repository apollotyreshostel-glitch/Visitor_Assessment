import QRCode from 'qrcode';
import { z } from 'zod';
import { env } from '../config/env.js';
import { ApplicationSettings } from '../models/ApplicationSettings.js';
import { recordAuditLog } from '../utils/audit.js';
import { AppError } from '../utils/validity.js';

export const updateQrSchema = z.object({
  customPublicBaseUrl: z.string().trim().optional().default(''),
  isActive: z.boolean()
});

function resolveFixedRegistrationUrl(settings) {
  const path = settings?.qrConfig?.registrationPath || '/visitor/register';
  const customBase = settings?.qrConfig?.customPublicBaseUrl?.trim();
  if (customBase) {
    return `${customBase.replace(/\/+$/, '')}${path}`;
  }
  if (!env.publicVisitorUrl) {
    throw new AppError('PUBLIC_VISITOR_URL is not configured.', 500, 'CONFIG_ERROR');
  }
  return env.publicVisitorUrl;
}

export async function getQrInfo(req, res, next) {
  try {
    let settings = await ApplicationSettings.findOne({ key: 'global' });
    if (!settings) {
      settings = await ApplicationSettings.create({ key: 'global' });
    }

    const registrationUrl = resolveFixedRegistrationUrl(settings);
    const [qrDataUrl, qrSvg] = await Promise.all([
      QRCode.toDataURL(registrationUrl, {
        width: 512,
        margin: 2,
        color: {
          dark: '#2B1640',
          light: '#FFFFFF'
        }
      }),
      QRCode.toString(registrationUrl, {
        type: 'svg',
        margin: 2,
        color: {
          dark: '#2B1640',
          light: '#FFFFFF'
        }
      })
    ]);

    res.json({
      success: true,
      data: {
        registrationUrl,
        customPublicBaseUrl: settings.qrConfig?.customPublicBaseUrl || '',
        registrationPath: settings.qrConfig?.registrationPath || '/visitor/register',
        isActive: settings.qrConfig?.isActive ?? true,
        updatedAt: settings.qrConfig?.updatedAt || settings.updatedAt,
        qrDataUrl,
        qrSvg
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function updateQrConfig(req, res, next) {
  try {
    const { customPublicBaseUrl, isActive } = req.validatedBody;
    let settings = await ApplicationSettings.findOne({ key: 'global' });
    if (!settings) {
      settings = await ApplicationSettings.create({ key: 'global' });
    }

    settings.qrConfig.customPublicBaseUrl = customPublicBaseUrl;
    settings.qrConfig.isActive = isActive;
    settings.qrConfig.updatedAt = new Date();
    settings.qrConfig.updatedBy = req.user._id;
    await settings.save();

    await recordAuditLog({
      req,
      action: 'QR_CONFIG_UPDATED',
      resource: 'qr_config',
      details: { customPublicBaseUrl, isActive }
    });

    return getQrInfo(req, res, next);
  } catch (err) {
    next(err);
  }
}
