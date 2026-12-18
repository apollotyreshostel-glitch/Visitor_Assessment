import dotenv from 'dotenv';

if (process.env.NODE_ENV !== 'production') {
  dotenv.config();
}

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const DEV_JWT_FALLBACK = 'dev_fallback_secret_change_in_production_32chars';
const EXAMPLE_JWT_PLACEHOLDER = 'replace_with_a_strong_random_secret_at_least_32_chars';
const DEV_SUPER_ADMIN_EMAIL = 'superadmin@apollotyres.local';
const DEV_SUPER_ADMIN_PASSWORD = 'ChangeMe@123';
const DEV_CORS_ORIGINS = 'http://localhost:5175,http://localhost:5173';

export function isLocalhostUrl(value) {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    return (
      ['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]'].includes(host) ||
      host.endsWith('.localhost')
    );
  } catch {
    return /localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]/i.test(value);
  }
}

export function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function resolveConfiguredCorsOrigins() {
  const uniqueOrigins = Array.from(
    new Set(
      [process.env.CORS_ORIGIN, process.env.CLIENT_ORIGIN]
        .flatMap((v) => String(v || '').split(','))
        .map((v) => v.trim().replace(/\/+$/, ''))
        .filter(Boolean)
    )
  );
  if (uniqueOrigins.length > 0) return uniqueOrigins.join(',');
  return isProduction ? '' : DEV_CORS_ORIGINS;
}

const rawFrontendUrl = (process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '');
const derivedPublicVisitorUrl = rawFrontendUrl ? `${rawFrontendUrl}/visitor/register` : '';

export const env = {
  port: Number(process.env.PORT) || 5050,
  nodeEnv,
  isProduction,
  mongoUri: process.env.MONGO_URI || process.env.MONGODB_URI || '',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true' && !isProduction,
  jwtSecret: process.env.JWT_SECRET || (isProduction ? '' : DEV_JWT_FALLBACK),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  corsOrigin: resolveConfiguredCorsOrigins(),
  frontendUrl: rawFrontendUrl || (isProduction ? '' : 'http://localhost:5175'),
  publicVisitorUrl:
    (process.env.PUBLIC_VISITOR_URL || '').trim().replace(/\/+$/, '') ||
    derivedPublicVisitorUrl ||
    (isProduction ? '' : 'http://localhost:5175/visitor/register'),
  seedSuperAdminEmail:
    process.env.SEED_SUPER_ADMIN_EMAIL || (isProduction ? '' : DEV_SUPER_ADMIN_EMAIL),
  seedSuperAdminPassword:
    process.env.SEED_SUPER_ADMIN_PASSWORD || (isProduction ? '' : DEV_SUPER_ADMIN_PASSWORD),
  seedSuperAdminName: process.env.SEED_SUPER_ADMIN_NAME || 'Apollo Super Admin'
};

/**
 * Validates required environment variables before starting the server.
 * Enforces strict production security and origin checks when NODE_ENV=production.
 */
export function validateEnv() {
  const errors = [];

  if (!env.isProduction) {
    if (!env.useInMemoryDb && (!env.mongoUri || env.mongoUri.includes('<username>'))) {
      errors.push('MONGO_URI is required when USE_IN_MEMORY_DB is not true.');
    }
    if (!env.jwtSecret) {
      errors.push('JWT_SECRET is required.');
    }
    if (errors.length > 0) {
      throw new Error(`Invalid environment configuration:\n- ${errors.join('\n- ')}`);
    }
    return;
  }

  if (process.env.USE_IN_MEMORY_DB === 'true') {
    errors.push('USE_IN_MEMORY_DB must be false in production.');
  }

  if (
    !env.mongoUri ||
    env.mongoUri.includes('<username>') ||
    env.mongoUri.includes('<password>')
  ) {
    errors.push('MONGO_URI must be set to a valid MongoDB Atlas connection string in production.');
  }

  if (
    !env.jwtSecret ||
    env.jwtSecret === DEV_JWT_FALLBACK ||
    env.jwtSecret === EXAMPLE_JWT_PLACEHOLDER ||
    env.jwtSecret.length < 32
  ) {
    errors.push(
      'JWT_SECRET must be explicitly set to a strong random secret (at least 32 characters) in production.'
    );
  }

  const origins = env.corsOrigin
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (origins.length === 0) {
    errors.push(
      'CORS_ORIGIN (or CLIENT_ORIGIN) must be configured in production (e.g. https://visitorassessment.vercel.app).'
    );
  } else {
    for (const origin of origins) {
      if (origin === '*') {
        errors.push('CORS_ORIGIN cannot contain wildcard "*" in production.');
      } else if (!isValidHttpUrl(origin)) {
        errors.push(`CORS_ORIGIN contains an invalid URL: "${origin}".`);
      } else if (isLocalhostUrl(origin)) {
        errors.push(`CORS_ORIGIN cannot contain localhost URLs in production ("${origin}").`);
      }
    }
  }

  if (!env.publicVisitorUrl) {
    errors.push(
      'PUBLIC_VISITOR_URL (or FRONTEND_URL) must be configured in production (e.g. https://visitorassessment.vercel.app/visitor/register).'
    );
  } else if (!isValidHttpUrl(env.publicVisitorUrl) || isLocalhostUrl(env.publicVisitorUrl)) {
    errors.push(
      `PUBLIC_VISITOR_URL must be a valid non-localhost URL in production (received "${env.publicVisitorUrl}").`
    );
  }

  if (rawFrontendUrl && (!isValidHttpUrl(rawFrontendUrl) || isLocalhostUrl(rawFrontendUrl))) {
    errors.push(
      `FRONTEND_URL must be a valid non-localhost URL in production (received "${rawFrontendUrl}").`
    );
  }

  if (errors.length > 0) {
    throw new Error(`Invalid production environment configuration:\n- ${errors.join('\n- ')}`);
  }
}
