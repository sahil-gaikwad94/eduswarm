/**
 * Companion identity (Phase 1): the learner names their engineering
 * companion and picks a visual shell. Persisted server-side at
 * `user.preferences.companion` (`{ name, shellId }`); until named, every
 * surface says the neutral "Companion".
 */
export type CompanionShellId = 'medallion' | 'orbit' | 'beacon' | 'prism';

export const COMPANION_SHELLS: Array<{ id: CompanionShellId; label: string; detail: string }> = [
  { id: 'medallion', label: 'Medallion', detail: 'The classic paper-and-ink seal' },
  { id: 'orbit', label: 'Orbit', detail: 'A gold satellite ring, always in motion' },
  { id: 'beacon', label: 'Beacon', detail: 'A steady ink disc with a warm signal dot' },
  { id: 'prism', label: 'Prism', detail: 'Split-light edges in your universe accent' },
];

export function isCompanionShellId(value: unknown): value is CompanionShellId {
  return value === 'medallion' || value === 'orbit' || value === 'beacon' || value === 'prism';
}

export interface CompanionPreference {
  name: string;
  shellId: CompanionShellId;
}

type UserLike = {
  preferences?: { companion?: { name?: string; shellId?: string } | null } | null;
} | null | undefined;

export function companionOf(user: UserLike): CompanionPreference | null {
  const raw = user?.preferences?.companion;
  const name = String(raw?.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!name) return null;
  return { name, shellId: isCompanionShellId(raw?.shellId) ? raw.shellId : 'medallion' };
}

export function companionName(user: UserLike): string {
  return companionOf(user)?.name || 'Companion';
}

export function companionShell(user: UserLike): CompanionShellId {
  return companionOf(user)?.shellId || 'medallion';
}
