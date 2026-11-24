import {
  ageOn,
  EMPTY_FORM,
  isValidPhone,
  MESSAGES,
  nationalPhone,
  serverErrorsToForm,
  validateProfile,
  type ProfileForm,
} from '../profile-form';

// A fixed "today" so the age rules don't drift with the calendar.
const TODAY = new Date(2026, 10, 24, 12); // 24 Nov 2026

const form = (changes: Partial<ProfileForm> = {}): ProfileForm => ({
  ...EMPTY_FORM,
  firstName: 'Amine',
  lastName: 'Benali',
  birthDate: '2000-05-10',
  ...changes,
});

describe('age (client)', () => {
  it('counts a birthday only once it has been reached this year', () => {
    expect(ageOn('2011-11-24', TODAY)).toBe(15);
    expect(ageOn('2011-11-25', TODAY)).toBe(14);
  });

  it('accepts a client who turns 15 today', () => {
    expect(validateProfile(form({ birthDate: '2011-11-24' }), TODAY).birthDate).toBeUndefined();
  });

  it('rejects a client one day short of 15', () => {
    expect(validateProfile(form({ birthDate: '2011-11-25' }), TODAY).birthDate).toBe(MESSAGES.tooYoung);
  });

  it('rejects a birth date in the future and an implausible one', () => {
    expect(validateProfile(form({ birthDate: '2026-11-25' }), TODAY).birthDate).toBe(MESSAGES.futureDate);
    expect(validateProfile(form({ birthDate: '1900-01-01' }), TODAY).birthDate).toBe(MESSAGES.dateInvalid);
  });

  it('requires a birth date', () => {
    expect(validateProfile(form({ birthDate: null }), TODAY).birthDate).toBe(MESSAGES.required);
  });
});

describe('profile validation', () => {
  it('accepts a complete, valid form', () => {
    expect(validateProfile(form(), TODAY)).toEqual({});
  });

  it('accepts Arabic names, compound names and extra spaces', () => {
    const errors = validateProfile(form({ firstName: '  محمد   أمين ', lastName: "Ait-Ali O'Neil" }), TODAY);
    expect(errors).toEqual({});
  });

  it('rejects empty, numeric and over-long names', () => {
    expect(validateProfile(form({ firstName: '   ' }), TODAY).firstName).toBe(MESSAGES.required);
    expect(validateProfile(form({ lastName: 'Ali3' }), TODAY).lastName).toBe(MESSAGES.nameInvalid);
    expect(validateProfile(form({ firstName: 'a'.repeat(51) }), TODAY).firstName).toBe(MESSAGES.nameInvalid);
  });

  it('treats the phone as optional but validates it when given', () => {
    expect(validateProfile(form({ phone: '' }), TODAY).phone).toBeUndefined();
    expect(validateProfile(form({ phone: '12345' }), TODAY).phone).toBe(MESSAGES.phoneInvalid);
  });
});

describe('Algerian phone numbers', () => {
  it.each(['555 12 34 56', '0555123456', '+213555123456', '00213 6 61 23 45 67', '21 23 45 67'])(
    'accepts %s',
    (value) => expect(isValidPhone(value)).toBe(true),
  );

  it.each(['455123456', '55512345', '5551234567', 'abc'])('rejects %s', (value) =>
    expect(isValidPhone(value)).toBe(false),
  );

  it('normalises every prefix to the national number', () => {
    expect(nationalPhone('+213 555-12-34-56')).toBe('555123456');
    expect(nationalPhone('0555123456')).toBe('555123456');
  });
});

describe('server field errors', () => {
  it('maps API validation codes to the form messages', () => {
    expect(
      serverErrorsToForm([
        { field: 'firstName', code: 'required' },
        { field: 'birthDate', code: 'too_young' },
        { field: 'publicPhone', code: 'invalid' },
      ]),
    ).toEqual({
      firstName: MESSAGES.required,
      birthDate: MESSAGES.tooYoung,
      phone: MESSAGES.phoneInvalid,
    });
  });
});
