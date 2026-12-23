export const CUSTOMER_CODE_LENGTH = 10;
export const LICENSE_LENGTH = 20;

/**
 * Country code, first word of the name and initials of the other words, in uppercase, cut or padded with zeroes to
 * CUSTOMER_CODE_LENGTH characters. Accents and punctuation are dropped. Empty while the country or the name is missing.
 */
export function generateCustomerCode(country: string | null | undefined, name: string | null | undefined): string {
  const [firstWord, ...otherWords] = (name ?? '')
    .normalize('NFD')
    .replace(/[\p{M}'’]/gu, '')
    .toUpperCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(word => word);
  if (!country || !firstWord) {
    return '';
  }
  const acronym = otherWords.map(word => word.charAt(0)).join('');
  return (country.toUpperCase() + firstWord + acronym).slice(0, CUSTOMER_CODE_LENGTH).padEnd(CUSTOMER_CODE_LENGTH, '0');
}

/** Customer code completed with random digits, always LICENSE_LENGTH characters long. */
export function generateLicense(code: string): string {
  const digits = Array.from(crypto.getRandomValues(new Uint32Array(LICENSE_LENGTH)), value => value % 10).join('');
  return (code + digits).slice(0, LICENSE_LENGTH);
}
