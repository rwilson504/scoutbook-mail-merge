import type { AddressBlock } from '../model/member-record.js';

export interface AddressParts {
  street?: string;
  city?: string;
  state?: string;
  postalCode?: string;
}

/** Only assembled when the report carries address columns (FR-009). */
export function buildAddressBlock(parts: AddressParts): AddressBlock | null {
  const street = (parts.street ?? '').trim();
  const city = (parts.city ?? '').trim();
  const state = (parts.state ?? '').trim();
  const postalCode = (parts.postalCode ?? '').trim();

  if (street === '' && city === '' && state === '' && postalCode === '') return null;

  const cityLine = [city, [state, postalCode].filter(Boolean).join(' ')]
    .filter((segment) => segment !== '')
    .join(', ');

  const lines = [street, cityLine].filter((line) => line !== '');
  return { lines, singleLine: lines.join(', ') };
}
