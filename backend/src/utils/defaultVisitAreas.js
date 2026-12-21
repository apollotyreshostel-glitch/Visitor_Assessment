import { VisitArea } from '../models/VisitArea.js';
import { ApplicationSettings } from '../models/ApplicationSettings.js';

export const DEFAULT_VISIT_AREAS = [
  'IT-Department',
  'Project Site',
  'Project Office',
  'Project store',
  'BU-1',
  'BU-2',
  'BU-3',
  'BU-5',
  'BU-6',
  'BU-7',
  'BU-8',
  'CBU Lab',
  'Central Engineering',
  'Central kitchen',
  'Central Office',
  'Coal Boiler',
  'E T P',
  'Engineering Office',
  'Engineering Store',
  'Engineering Workshop',
  'Guest House',
  'HSE office',
  'IT Workstation',
  'IED Workstation',
  'MES',
  'Mixer Area',
  'Mould Shop',
  'MRSS YARD',
  'Occupational Health Center',
  'Outsource Department',
  'PCR FGS',
  'PCR Tech',
  'PCR Manufacturing',
  'Process Lab',
  'Quality Assurance',
  'RMS Lab',
  'RMS Office',
  'Safety Training Center',
  'Skill Development Center',
  'STC',
  'TBR Dieshop',
  'TBR FGS',
  'TBR Tech',
  'TBR Manufacturing',
  'Tyre Test Center',
  'WTP',
  'MHE',
  'BU04',
  'Project Site Office'
];

let seedPromise = null;

/**
 * Seeds the 49 default Apollo Tyres BU / Area of Visit records once when uninitialized
 * (idempotent & concurrency-safe via normalizedName upsert).
 * Never duplicates records and preserves admin edits/deletions after initialization.
 */
export async function ensureDefaultVisitAreas({ force = false } = {}) {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      if (!force) {
        const existingCount = await VisitArea.estimatedDocumentCount();
        if (existingCount > 0) {
          return { seeded: false, existingCount };
        }
        const settings = await ApplicationSettings.findOne({ key: 'global' })
          .select('visitAreasInitialized')
          .lean();
        if (settings?.visitAreasInitialized) {
          return { seeded: false, alreadyInitialized: true };
        }
      }

      const ops = DEFAULT_VISIT_AREAS.map((areaName, index) => {
        const trimmed = areaName.trim();
        const normalizedName = trimmed.toLowerCase();
        return {
          updateOne: {
            filter: { normalizedName },
            update: {
              $setOnInsert: {
                name: trimmed,
                normalizedName,
                isActive: true,
                isDefault: true,
                sortOrder: index + 1
              }
            },
            upsert: true
          }
        };
      });

      const result = await VisitArea.bulkWrite(ops, { ordered: false });
      await ApplicationSettings.findOneAndUpdate(
        { key: 'global' },
        { $set: { visitAreasInitialized: true } },
        { upsert: true }
      );
      return {
        seeded: true,
        insertedCount: result.upsertedCount || 0
      };
    } finally {
      seedPromise = null;
    }
  })();

  return seedPromise;
}
