import QRCode from 'qrcode';
import { z } from 'zod';
import { env, isLocalhostUrl, isValidHttpUrl } from '../config/env.js';
import { ApplicationSettings } from '../models/ApplicationSettings.js';
import { recordAuditLog } from '../utils/audit.js';
import { AppError } from '../utils/validity.js';

export const updateQrSchema = z.object({
  customPublicBaseUrl: z.string().trim().optional().default(''),
  isActive: z.boolean()
});

export function resolveFixedRegistrationUrl(settings) {
  const path = settings?.qrConfig?.registrationPath || '/visitor/register';
  const customBase = settings?.qrConfig?.customPublicBaseUrl?.trim();
  if (customBase) {
    const canUseCustomBase =
      isValidHttpUrl(customBase) && (!env.isProduction || !isLocalhostUrl(customBase));
    if (canUseCustomBase) {
      return `${customBase.replace(/\/+$/, '')}${path}`;
    }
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
    if (customPublicBaseUrl) {
      if (!isValidHttpUrl(customPublicBaseUrl)) {
        throw new AppError(
          'Custom public base URL must be a valid http(s) URL.',
          400,
          'INVALID_URL'
        );
      }
      if (env.isProduction && isLocalhostUrl(customPublicBaseUrl)) {
        throw new AppError(
          'Custom public base URL cannot point to localhost in production.',
          400,
          'INVALID_URL'
        );
      }
    }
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
