import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT) || 5050,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI || process.env.MONGODB_URI || '',
  useInMemoryDb:
    process.env.USE_IN_MEMORY_DB === 'true' && process.env.NODE_ENV !== 'production',
  jwtSecret: process.env.JWT_SECRET || 'dev_fallback_secret_change_in_production_32chars',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5175',
  publicVisitorUrl: process.env.PUBLIC_VISITOR_URL || 'http://localhost:5175/visitor/register',
  seedSuperAdminEmail: process.env.SEED_SUPER_ADMIN_EMAIL || 'superadmin@apollotyres.local',
  seedSuperAdminPassword: process.env.SEED_SUPER_ADMIN_PASSWORD || 'ChangeMe@123',
  seedSuperAdminName: process.env.SEED_SUPER_ADMIN_NAME || 'Apollo Super Admin'
};
