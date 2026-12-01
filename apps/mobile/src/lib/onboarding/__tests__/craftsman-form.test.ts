import {
  EMPTY_DRAFT,
  firstIncompleteStep,
  hoursFromSaved,
  MESSAGES,
  serverMessage,
  stepForServerField,
  toAreaHoursPayload,
  toPayload,
  toWorkingHours,
  validateArea,
  validateCrafts,
  validateHours,
  validatePersonal,
  validateProfileStep,
  type CraftsmanDraft,
} from '../craftsman-form';

const TODAY = new Date(2026, 10, 24, 12); // 24 Nov 2026

const completeDraft = (): CraftsmanDraft => ({
  personal: {
    firstName: 'Karim',
    lastName: 'Haddad',
    birthDate: '1990-03-15',
    birthPlace: 'Boumerdès',
    experienceYears: 10,
    qualification: 'certificate',
  },
  crafts: { primary: 'plumber', specialties: ['electrician'], otherName: '' },
  area: { mainCommune: 'boumerdes', served: ['thenia'] },
  hours: { ...EMPTY_DRAFT.hours },
  profile: { bio: 'Plombier depuis 10 ans.', photoUri: null, portfolio: [] },
});

describe('age (craftsman)', () => {
  it('accepts a craftsman who turns 18 today and rejects one a day younger', () => {
    const personal = completeDraft().personal;
    expect(validatePersonal({ ...personal, birthDate: '2008-11-24' }, TODAY).birthDate).toBeUndefined();
    expect(validatePersonal({ ...personal, birthDate: '2008-11-25' }, TODAY).birthDate).toBe(MESSAGES.tooYoung);
  });
});

describe('craftsman step validation', () => {
  it('accepts a complete draft on every step', () => {
    const d = completeDraft();
    expect(validatePersonal(d.personal, TODAY)).toEqual({});
    expect(validateCrafts(d.crafts)).toEqual({});
    expect(validateArea(d.area)).toEqual({});
    expect(validateHours(d.hours)).toEqual({});
    expect(validateProfileStep(d.profile)).toEqual({});
  });

  it('checks experience years and qualification', () => {
    const personal = completeDraft().personal;
    expect(validatePersonal({ ...personal, experienceYears: 61 }, TODAY).experienceYears).toBe(
      MESSAGES.experienceInvalid,
    );
    expect(validatePersonal({ ...personal, experienceYears: 2.5 }, TODAY).experienceYears).toBe(
      MESSAGES.experienceInvalid,
    );
    expect(validatePersonal({ ...personal, qualification: null }, TODAY).qualification).toBe(
      MESSAGES.qualificationRequired,
    );
  });

  it('requires a primary craft that still exists in the catalog', () => {
    expect(validateCrafts({ ...EMPTY_DRAFT.crafts }).primary).toBe(MESSAGES.primaryRequired);
    expect(validateCrafts(completeDraft().crafts, new Set(['electrician'])).primary).toBe(MESSAGES.unknownChoice);
  });

  it('requires a name when "other" craft is picked', () => {
    expect(validateCrafts({ primary: 'other', specialties: [], otherName: '' }).otherName).toBe(
      MESSAGES.otherRequired,
    );
  });

  it('rejects working hours that end before they start, and no working days', () => {
    const hours = { ...EMPTY_DRAFT.hours, common: { start: '17:00', end: '08:00' } };
    expect(validateHours(hours).ranges).toBe(MESSAGES.endBeforeStart);
    expect(validateHours({ ...EMPTY_DRAFT.hours, days: [] }).days).toBe(MESSAGES.daysRequired);
  });

  it('limits the bio to 300 characters', () => {
    expect(validateProfileStep({ ...EMPTY_DRAFT.profile, bio: 'x'.repeat(301) }).bio).toBe(MESSAGES.bioTooLong);
  });
});

describe('resuming the craftsman flow', () => {
  it('resumes at the first step with missing answers', () => {
    expect(firstIncompleteStep(structuredClone(EMPTY_DRAFT), TODAY)).toBe('info');
    const d = completeDraft();
    d.area = { mainCommune: null, served: [] };
    expect(firstIncompleteStep(d, TODAY)).toBe('area');
    expect(firstIncompleteStep(completeDraft(), TODAY)).toBe('profile');
  });

  it('sends a server field error back to the step that owns it', () => {
    expect(stepForServerField('servedCommunes')).toBe('area');
    expect(stepForServerField('workingHours')).toBe('hours');
    expect(stepForServerField('birthDate')).toBe('info');
    expect(serverMessage('birthDate', 'too_young')).toBe(MESSAGES.tooYoung);
    expect(serverMessage('primaryCraft', 'not_found')).toBe(MESSAGES.unknownChoice);
  });
});

describe('submission payload', () => {
  it('always serves the main commune, drops the primary from specialties and sends only working days', () => {
    const d = completeDraft();
    d.crafts.specialties = ['plumber', 'electrician'];
    d.hours = { ...d.hours, days: [1, 6], sameHours: false, perDay: { '1': { start: '09:00', end: '12:00' } } };
    d.personal.firstName = '  Karim  ';

    const payload = toPayload(d);

    expect(payload.firstName).toBe('Karim');
    expect(payload.servedCommunes).toEqual(['boumerdes', 'thenia']);
    expect(payload.specialties).toEqual(['electrician']);
    expect(payload.otherCraftName).toBeNull();
    expect(payload.workingHours).toEqual([
      { weekday: 1, start: '09:00', end: '12:00' },
      { weekday: 6, start: '08:00', end: '17:00' },
    ]);
  });

  it('sends an empty bio as null', () => {
    const d = completeDraft();
    d.profile.bio = '   ';
    expect(toPayload(d).bio).toBeNull();
  });
});

describe('editing area and hours after onboarding', () => {
  it('turns saved hours into the editor draft and back without changes', () => {
    const same = [
      { weekday: 0, start: '08:00', end: '16:00' },
      { weekday: 6, start: '08:00', end: '16:00' },
    ];
    const draft = hoursFromSaved(same, true);
    expect(draft).toMatchObject({ days: [0, 6], sameHours: true, common: { start: '08:00', end: '16:00' }, availableNow: true });
    expect(toWorkingHours(draft)).toEqual(same);

    const mixed = [
      { weekday: 1, start: '09:00', end: '12:00' },
      { weekday: 3, start: '14:00', end: '18:00' },
    ];
    const mixedDraft = hoursFromSaved(mixed, false);
    expect(mixedDraft.sameHours).toBe(false);
    expect(toWorkingHours(mixedDraft)).toEqual(mixed);
  });

  it('sorts days numerically and always serves the main commune', () => {
    const hours = { ...hoursFromSaved([], false), days: [6, 2, 0] };
    expect(toWorkingHours(hours).map((h) => h.weekday)).toEqual([0, 2, 6]);
    expect(toAreaHoursPayload({ mainCommune: 'dellys', served: ['thenia'] }, hours).servedCommunes).toEqual([
      'dellys',
      'thenia',
    ]);
  });
});
