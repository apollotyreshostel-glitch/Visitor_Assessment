import bcrypt from 'bcryptjs';
import { ALL_PERMISSION_KEYS, PERMISSIONS } from '../config/permissions.js';
import { env } from '../config/env.js';
import { Permission } from '../models/Permission.js';
import { Role } from '../models/Role.js';
import { User } from '../models/User.js';
import { ApplicationSettings } from '../models/ApplicationSettings.js';
import { Questionnaire } from '../models/Questionnaire.js';
import { connectDB } from '../config/db.js';
import { importOfficialQuestionnaire } from './importOfficial.js';
import { ensureDefaultVisitAreas } from './defaultVisitAreas.js';
import { ensureDefaultHostEmployees } from './defaultHostEmployees.js';
import mongoose from 'mongoose';

export async function ensureSeedData() {
  // 1. Upsert all canonical permissions
  for (const perm of PERMISSIONS) {
    await Permission.findOneAndUpdate(
      { key: perm.key },
      { $set: perm },
      { upsert: true, returnDocument: 'after' }
    );
  }

  // 2. Ensure Super Admin role has all permissions
  const superAdminRole = await Role.findOneAndUpdate(
    { slug: 'super_admin' },
    {
      $set: {
        name: 'Super Admin',
        slug: 'super_admin',
        description: 'Full unrestricted access to all Apollo Tyres Visitor Assessment modules.',
        isSystem: true,
        permissions: ALL_PERMISSION_KEYS
      }
    },
    { upsert: true, returnDocument: 'after' }
  );

  // 3. Ensure standard User role exists (only creates if missing so admin edits persist)
  let standardUserRole = await Role.findOne({ slug: 'user' });
  if (!standardUserRole) {
    standardUserRole = await Role.create({
      name: 'User',
      slug: 'user',
      description: 'Standard authorized staff user with permissions assigned by Super Admin.',
      isSystem: true,
      permissions: ['access_checking']
    });
  }

  // 4. Ensure User indexes are sparse for optional userId/email and create initial Super Admin account
  try {
    const indexes = await User.collection.indexes();
    const emailIdx = indexes.find((idx) => idx.name === 'email_1');
    if (emailIdx && !emailIdx.sparse) {
      await User.collection.dropIndex('email_1');
    }
    await User.syncIndexes();
  } catch {
    // Ignore if collection does not exist yet
  }

  const normalizedSeedEmail = env.seedSuperAdminEmail
    ? env.seedSuperAdminEmail.trim().toLowerCase()
    : '';
  const superAdminQuery = normalizedSeedEmail
    ? { $or: [{ roleType: 'super_admin' }, { email: normalizedSeedEmail }] }
    : { roleType: 'super_admin' };

  const existingSuperAdmin = await User.findOne(superAdminQuery);
  if (!existingSuperAdmin) {
    if (!normalizedSeedEmail || !env.seedSuperAdminPassword) {
      throw new Error(
        'SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD must be set to create the initial Super Admin account.'
      );
    }
    const passwordHash = await bcrypt.hash(env.seedSuperAdminPassword, 12);
    await User.create({
      name: env.seedSuperAdminName,
      email: normalizedSeedEmail,
      passwordHash,
      role: superAdminRole._id,
      roleType: 'super_admin',
      useCustomPermissions: false,
      permissions: ALL_PERMISSION_KEYS,
      isActive: true,
      department: 'Corporate Safety & Security'
    });
  }

  // 5. Ensure global ApplicationSettings singleton exists
  const existingSettings = await ApplicationSettings.findOne({ key: 'global' });
  if (!existingSettings) {
    await ApplicationSettings.create({
      key: 'global'
    });
  }

  // 5b. Seed the 49 default BU / Areas of Visit if not yet initialized
  await ensureDefaultVisitAreas();

  // 5c. Seed the default Whom to Meet host employees if not yet initialized
  await ensureDefaultHostEmployees();

  // 6. Ensure primary Questionnaire draft document exists (auto-import official PDF questionnaire in non-test environments)
  const existingQuestionnaire = await Questionnaire.findOne({
    key: 'primary_safety_assessment'
  });
  if (!existingQuestionnaire) {
    await Questionnaire.create({
      key: 'primary_safety_assessment',
      title: 'Apollo Tyres Visitor Safety Assessment',
      description:
        'Official Apollo Tyres Visitor Questionnaire (FR-89S-91/00/14.02.2023).',
      status: 'draft',
      autoEvaluateEnabled: false,
      passPercentage: null,
      questions: []
    });
  }

  if (env.nodeEnv !== 'test') {
    await importOfficialQuestionnaire({ force: false });
  }

  return { superAdminRole, standardUserRole };
}

// Allow running `npm run seed` directly
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  (async () => {
    try {
      await connectDB(env.mongoUri);
      await ensureSeedData();
      console.log('Seed completed successfully.');
    } catch (err) {
      console.error('Seed failed:', err);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  })();
}
