import { Permission } from '../models/Permission.js';

export async function listPermissions(_req, res, next) {
  try {
    const permissions = await Permission.find().sort({ module: 1, label: 1 }).lean();
    res.json({ success: true, data: permissions });
  } catch (err) {
    next(err);
  }
}
