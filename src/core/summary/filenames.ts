import type { MemberRecord } from '../model/member-record.js';

/** Filesystem-hostile characters, plus anything that would confuse a zip entry path. */
// eslint-disable-next-line no-control-regex -- control characters are exactly what must be stripped
const UNSAFE = /[<>:"/\\|?*\u0000-\u001f]/g;

/**
 * Two scouts can share a name, so uniqueness is settled with a stable ordinal rather than a
 * random or time-based suffix — FR-011 requires the same input to produce the same filenames
 * on every run (FR-015b).
 */
export function memberFilenames(members: readonly MemberRecord[], extension: string): string[] {
  const used = new Map<string, number>();

  return members.map((member) => {
    const base = safeName(`${member.lastName}-${member.firstName}`.replace(/^-|-$/g, '')) || 'member';
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);

    return seen === 0 ? `${base}.${extension}` : `${base}-${seen + 1}.${extension}`;
  });
}

function safeName(value: string): string {
  return value
    .replace(UNSAFE, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^\.+/, '')
    .toLowerCase()
    .slice(0, 80);
}
