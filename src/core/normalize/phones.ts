export interface NormalizedPhone {
  value: string | null;
  parsed: boolean;
}

/** Reports mix `(555) 123-4567`, `5551234567`, and `555.123.4567`. */
export function normalizePhone(raw: string): NormalizedPhone {
  const trimmed = raw.trim();
  if (trimmed === '') return { value: null, parsed: true };

  const digits = trimmed.replace(/\D/g, '');
  const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;

  if (national.length !== 10) return { value: trimmed, parsed: false };

  return {
    value: `(${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`,
    parsed: true,
  };
}
