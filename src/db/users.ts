import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { auditLogs, roles, users } from './schema.ts';

const DEFAULT_ADMIN_EMAIL = 'ademolove@gmail.com';

function isConfiguredAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === DEFAULT_ADMIN_EMAIL) return true;
  const envAdmins = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return envAdmins.includes(normalized);
}

export async function ensureBaseRoles() {
  try {
    const baseRoles = [
      { name: 'customer', description: 'Standard retail shopper account' },
      { name: 'admin', description: 'Store manager and operations administrator' },
      { name: 'super_admin', description: 'Platform owner with full administrative authority' },
    ];
    for (const r of baseRoles) {
      await db
        .insert(roles)
        .values(r)
        .onConflictDoNothing({ target: roles.name });
    }
  } catch (error) {
    console.error('Failed to ensure base roles:', error);
    throw new Error('Database role initialization failed.', { cause: error });
  }
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  fullName?: string
) {
  try {
    await ensureBaseRoles();
    const shouldBeAdmin = isConfiguredAdminEmail(email);
    const targetRoleName = shouldBeAdmin ? 'super_admin' : 'customer';

    const roleRows = await db
      .select()
      .from(roles)
      .where(eq(roles.name, targetRoleName))
      .limit(1);

    const roleId = roleRows[0]?.id;
    if (!roleId) {
      throw new Error(`Role ${targetRoleName} not found`);
    }

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing[0]) {
      const updated = await db
        .update(users)
        .set({
          email,
          fullName: existing[0].fullName || fullName || '',
          roleId: shouldBeAdmin ? roleId : existing[0].roleId,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return await getUserWithRoleByUid(updated[0].uid);
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName: fullName || '',
        roleId,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();

    return await getUserWithRoleByUid(inserted[0].uid);
  } catch (error) {
    console.error('Failed to get or create user:', error);
    throw new Error('User profile synchronization failed.', { cause: error });
  }
}

export async function getUserWithRoleByUid(uid: string) {
  try {
    const rows = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        fullName: users.fullName,
        phone: users.phone,
        isActive: users.isActive,
        roleId: users.roleId,
        roleName: roles.name,
        createdAt: users.createdAt,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(eq(users.uid, uid))
      .limit(1);

    return rows[0] || null;
  } catch (error) {
    console.error('Failed to fetch user with role:', error);
    throw new Error('Database user lookup failed.', { cause: error });
  }
}

export async function recordAuditLog(params: {
  actorUserId?: number | null;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string | number;
  details?: Record<string, unknown>;
  ipAddress?: string;
}) {
  try {
    await db.insert(auditLogs).values({
      actorUserId: params.actorUserId ?? null,
      actorEmail: params.actorEmail || '',
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ? String(params.entityId) : '',
      details: params.details || {},
      ipAddress: params.ipAddress || '',
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}
