import { generateCustomerCode, generateLicense } from './customer-code';

describe('Customer code and license generation', () => {
  it.each([
    ['LU', 'Peecko Luxembourg', 'LUPEECKOL0'],
    ['LU', 'Peecko', 'LUPEECKO00'],
    ['fr', 'société générale', 'FRSOCIETEG'],
    ['FR', "L'Oréal & Saint-Gobain", 'FRLOREALSG'],
    ['LU', 'Acme a b c d e f g h', 'LUACMEABCD'],
    ['LU', 'Luxembourg Air', 'LULUXEMBOU'],
    ['LU', '  ', ''],
    ['LU', null, ''],
    [null, 'Peecko', ''],
  ])('should generate the code for %s and %s', (country, name, expected) => {
    expect(generateCustomerCode(country, name)).toBe(expected);
  });

  it.each(['LUPEECKOL0', 'PEECKO_LU', 'A', 'X'.repeat(30)])('should generate a 20 character license for %s', code => {
    const license = generateLicense(code);

    expect(license).toHaveLength(20);
    expect(license.startsWith(code.slice(0, 20))).toBe(true);
    expect(license.slice(code.length)).toMatch(/^\d*$/);
  });

  it('should generate a different license each time', () => {
    expect(generateLicense('LUPL')).not.toBe(generateLicense('LUPL'));
  });
});
