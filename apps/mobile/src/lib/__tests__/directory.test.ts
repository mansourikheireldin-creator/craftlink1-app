import { experienceLabel } from '@/components/directory/craftsman-card';
import { craftLabel, directoryQuery } from '@/lib/directory';

const electrician = { slug: 'electrician', nameAr: 'كهربائي', nameFr: 'Électricien', nameEn: 'Electrician' };
const other = { slug: 'other', nameAr: 'أخرى', nameFr: 'Autre', nameEn: 'Other' };

describe('directoryQuery', () => {
  it('leaves out empty filters and always sends the page size', () => {
    expect(directoryQuery({})).toBe('limit=20');
    expect(directoryQuery({ craft: null, commune: null, availableNow: false, q: '   ' })).toBe('limit=20');
  });

  it('sends every set filter, trimmed, with paging', () => {
    const qs = new URLSearchParams(
      directoryQuery({ craft: 'appliance_repair', commune: 'boumerdes', availableNow: true, q: '  كهرباء ' }, 40, 10),
    );
    expect(Object.fromEntries(qs)).toEqual({
      craft: 'appliance_repair',
      commune: 'boumerdes',
      available: '1',
      q: 'كهرباء',
      offset: '40',
      limit: '10',
    });
  });
});

describe('craftLabel', () => {
  it('uses the Arabic catalog name, or the typed name for "Other"', () => {
    expect(craftLabel(electrician, null)).toBe('كهربائي');
    expect(craftLabel(other, 'تصليح الدراجات')).toBe('تصليح الدراجات');
    expect(craftLabel(other, null)).toBe('أخرى');
  });
});

describe('experienceLabel', () => {
  it('uses the right Arabic form for the number of years', () => {
    expect(experienceLabel(0)).toBe('خبرة أقل من سنة');
    expect(experienceLabel(1)).toBe('سنة خبرة');
    expect(experienceLabel(2)).toBe('سنتان خبرة');
    expect(experienceLabel(5)).toBe('5 سنوات خبرة');
    expect(experienceLabel(15)).toBe('15 سنة خبرة');
  });
});
