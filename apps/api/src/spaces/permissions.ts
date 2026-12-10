/**
 * Space role resolution: owner (space.ownerId) > explicit membership rows.
 * Non-members resolve to null and every route answers 404 (existence-hiding),
 * mirroring the owner-scoping idiom of Parts I–II.
 */
import type { StoredSpace, StoredSpaceMember, SpaceRole } from './schemas.js';

export function resolveRole(
  space: Pick<StoredSpace, 'ownerId'>,
  members: StoredSpaceMember[],
  userId: string,
): SpaceRole | null {
  if (space.ownerId === userId) return 'owner';
  const member = members.find((m) => m.userId === userId);
  return member ? member.role : null;
}

export function roleAtLeast(role: SpaceRole | null, minimum: SpaceRole): boolean {
  if (!role) return false;
  const rank: Record<SpaceRole, number> = { viewer: 0, editor: 1, owner: 2 };
  return rank[role] >= rank[minimum];
}

/** Guard used by services: throws-ready boolean for the common route shape. */
export function requireRole(
  space: Pick<StoredSpace, 'ownerId'>,
  members: StoredSpaceMember[],
  userId: string,
  allowed: SpaceRole[],
): SpaceRole | null {
  const role = resolveRole(space, members, userId);
  return role && allowed.includes(role) ? role : null;
}
