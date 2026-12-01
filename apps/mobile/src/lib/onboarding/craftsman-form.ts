/**
 * Client-side rules for craftsman onboarding. They mirror the server
 * (apps/api/src/lib/onboarding/craftsman-validation.ts) for instant feedback; the server re-checks
 * everything when the flow is submitted.
 */
import type { AreaHoursInput, CraftsmanProfileInput, WorkingHour } from './onboarding-api';
import { ageOn, MESSAGES as CLIENT_MESSAGES, NAME_PATTERN, toIsoDate } from './profile-form';

export const MIN_CRAFTSMAN_AGE = 18;
export const MAX_EXPERIENCE_YEARS = 60;
export const BIO_MAX = 300;
export const MAX_PORTFOLIO = 6;
export const OTHER_CRAFT = 'other';
/** Role selection is step 1; the craftsman screens are steps 2–6. */
export const CRAFTSMAN_TOTAL_STEPS = 6;

export type Qualification = 'certificate' | 'experience_only';
export type TimeRange = { start: string; end: string };

export type CraftsmanDraft = {
  personal: {
    firstName: string;
    lastName: string;
    /** YYYY-MM-DD, or null until picked. */
    birthDate: string | null;
    birthPlace: string;
    experienceYears: number;
    qualification: Qualification | null;
  };
  crafts: { primary: string | null; specialties: string[]; otherName: string };
  area: { mainCommune: string | null; served: string[] };
  hours: {
    /** Working days as Date#getDay (0 = Sunday). */
    days: number[];
    sameHours: boolean;
    /** Used for every day while sameHours is on. */
    common: TimeRange;
    /** Per-day ranges while sameHours is off (keyed by weekday). */
    perDay: Record<string, TimeRange>;
    availableNow: boolean;
  };
  profile: {
    bio: string;
    /**
     * Local device URIs only (file://, content://, blob:). They stay in the on-device draft and
     * are never sent to the server: there is no image upload endpoint yet.
     * TODO(uploads): upload through a signed ImageKit endpoint and store fileId/path server-side.
     */
    photoUri: string | null;
    portfolio: string[];
  };
};

export type DraftSection = keyof CraftsmanDraft;

export const DEFAULT_RANGE: TimeRange = { start: '08:00', end: '17:00' };

export const EMPTY_DRAFT: CraftsmanDraft = {
  personal: { firstName: '', lastName: '', birthDate: null, birthPlace: '', experienceYears: 0, qualification: null },
  crafts: { primary: null, specialties: [], otherName: '' },
  area: { mainCommune: null, served: [] },
  // Saturday–Thursday, the usual working week in Algeria.
  hours: { days: [6, 0, 1, 2, 3, 4], sameHours: true, common: DEFAULT_RANGE, perDay: {}, availableNow: false },
  profile: { bio: '', photoUri: null, portfolio: [] },
};

export const MESSAGES = {
  required: CLIENT_MESSAGES.required,
  nameInvalid: CLIENT_MESSAGES.nameInvalid,
  futureDate: CLIENT_MESSAGES.futureDate,
  dateInvalid: CLIENT_MESSAGES.dateInvalid,
  tooYoung: 'يجب أن يكون عمرك 18 سنة على الأقل للتسجيل كحرفي',
  placeInvalid: 'استخدم الحروف فقط (60 حرفاً كحد أقصى)',
  experienceInvalid: 'سنوات الخبرة بين 0 و60',
  qualificationRequired: 'اختر نوع المؤهل',
  primaryRequired: 'اختر حرفتك الرئيسية',
  otherRequired: 'اكتب اسم حرفتك',
  mainCommuneRequired: 'اختر بلديتك الرئيسية',
  servedRequired: 'اختر بلدية واحدة على الأقل',
  daysRequired: 'اختر يوم عمل واحداً على الأقل',
  endBeforeStart: 'يجب أن يكون وقت النهاية بعد وقت البداية',
  bioTooLong: 'النبذة 300 حرف كحد أقصى',
  unknownChoice: 'هذا الاختيار لم يعد متاحاً، اختر من جديد',
} as const;

// ---------- Weekdays and times ----------

/** Display order: Saturday first. */
export const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5] as const;
export const WEEKDAY_LABELS: Record<number, { full: string; short: string }> = {
  6: { full: 'السبت', short: 'س' },
  0: { full: 'الأحد', short: 'ح' },
  1: { full: 'الإثنين', short: 'ن' },
  2: { full: 'الثلاثاء', short: 'ث' },
  3: { full: 'الأربعاء', short: 'ر' },
  4: { full: 'الخميس', short: 'خ' },
  5: { full: 'الجمعة', short: 'ج' },
};

export const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const isValidRange = (r: TimeRange) =>
  /^\d{2}:\d{2}$/.test(r.start) && /^\d{2}:\d{2}$/.test(r.end) && toMinutes(r.end) > toMinutes(r.start);

/** Date → HH:MM in local time (what the native time picker returns). */
export function toHhmm(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
/** HH:MM → today's local Date at that time. */
export function fromHhmm(hhmm: string): Date {
  const d = new Date();
  d.setHours(Number(hhmm.slice(0, 2)), Number(hhmm.slice(3, 5)), 0, 0);
  return d;
}

/** The range each selected day will be saved with. Days off get nothing. */
export function rangeFor(hours: CraftsmanDraft['hours'], weekday: number): TimeRange {
  return hours.sameHours ? hours.common : (hours.perDay[String(weekday)] ?? hours.common);
}

// ---------- Search ----------

/**
 * Loose matching for commune search: case- and accent-insensitive in French (Boumerdès →
 * boumerdes), and ignores Arabic diacritics, tatweel and hamza/madda forms of alef (أ إ آ → ا).
 */
export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ًͯ-ٰٟـ]/g, '')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .replace(/[-'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------- Validation per step ----------

export type Errors<K extends string> = Partial<Record<K, string>>;

const clean = (value: string) => value.replace(/\s+/g, ' ').trim();

function nameError(value: string, max: number, invalid: string): string | undefined {
  const v = clean(value);
  if (!v) return MESSAGES.required;
  if (v.length > max || !NAME_PATTERN.test(v)) return invalid;
  return undefined;
}

export type PersonalField = keyof CraftsmanDraft['personal'];
export function validatePersonal(p: CraftsmanDraft['personal'], today = new Date()): Errors<PersonalField> {
  const errors: Errors<PersonalField> = {};
  const first = nameError(p.firstName, 50, MESSAGES.nameInvalid);
  if (first) errors.firstName = first;
  const last = nameError(p.lastName, 50, MESSAGES.nameInvalid);
  if (last) errors.lastName = last;
  const place = nameError(p.birthPlace, 60, MESSAGES.placeInvalid);
  if (place) errors.birthPlace = place;

  if (!p.birthDate) errors.birthDate = MESSAGES.required;
  else if (p.birthDate > toIsoDate(today)) errors.birthDate = MESSAGES.futureDate;
  else {
    const age = ageOn(p.birthDate, today);
    if (age > 120) errors.birthDate = MESSAGES.dateInvalid;
    else if (age < MIN_CRAFTSMAN_AGE) errors.birthDate = MESSAGES.tooYoung;
  }

  if (!Number.isInteger(p.experienceYears) || p.experienceYears < 0 || p.experienceYears > MAX_EXPERIENCE_YEARS) {
    errors.experienceYears = MESSAGES.experienceInvalid;
  }
  if (!p.qualification) errors.qualification = MESSAGES.qualificationRequired;
  return errors;
}

export const needsOtherName = (c: CraftsmanDraft['crafts']) =>
  c.primary === OTHER_CRAFT || c.specialties.includes(OTHER_CRAFT);

export type CraftsField = 'primary' | 'otherName';
export function validateCrafts(c: CraftsmanDraft['crafts'], known?: ReadonlySet<string>): Errors<CraftsField> {
  const errors: Errors<CraftsField> = {};
  if (!c.primary) errors.primary = MESSAGES.primaryRequired;
  else if (known && !known.has(c.primary)) errors.primary = MESSAGES.unknownChoice;
  if (needsOtherName(c)) {
    const e = nameError(c.otherName, 50, MESSAGES.nameInvalid);
    if (e) errors.otherName = e === MESSAGES.required ? MESSAGES.otherRequired : e;
  }
  return errors;
}

export type AreaField = 'mainCommune' | 'served';
export function validateArea(a: CraftsmanDraft['area'], known?: ReadonlySet<string>): Errors<AreaField> {
  const errors: Errors<AreaField> = {};
  if (!a.mainCommune) errors.mainCommune = MESSAGES.mainCommuneRequired;
  else if (known && !known.has(a.mainCommune)) errors.mainCommune = MESSAGES.unknownChoice;
  if (a.served.length === 0 && !a.mainCommune) errors.served = MESSAGES.servedRequired;
  return errors;
}

export type HoursField = 'days' | 'ranges';
export function validateHours(h: CraftsmanDraft['hours']): Errors<HoursField> {
  const errors: Errors<HoursField> = {};
  if (h.days.length === 0) errors.days = MESSAGES.daysRequired;
  else if (h.days.some((d) => !isValidRange(rangeFor(h, d)))) errors.ranges = MESSAGES.endBeforeStart;
  return errors;
}

export type ProfileField = 'bio';
export function validateProfileStep(p: CraftsmanDraft['profile']): Errors<ProfileField> {
  return [...p.bio.trim()].length > BIO_MAX ? { bio: MESSAGES.bioTooLong } : {};
}

// ---------- Steps ----------

export type CraftsmanStep = 'info' | 'crafts' | 'area' | 'hours' | 'profile';
export const STEP_ROUTES = {
  info: '/onboarding/craftsman/info',
  crafts: '/onboarding/craftsman/crafts',
  area: '/onboarding/craftsman/area',
  hours: '/onboarding/craftsman/hours',
  profile: '/onboarding/craftsman/profile',
} as const;
export const STEP_NUMBER: Record<CraftsmanStep, number> = { info: 2, crafts: 3, area: 4, hours: 5, profile: 6 };

/** The first step whose answers are missing or invalid: where a restart resumes. */
export function firstIncompleteStep(d: CraftsmanDraft, today = new Date()): CraftsmanStep {
  if (Object.keys(validatePersonal(d.personal, today)).length) return 'info';
  if (Object.keys(validateCrafts(d.crafts)).length) return 'crafts';
  if (Object.keys(validateArea(d.area)).length) return 'area';
  if (Object.keys(validateHours(d.hours)).length) return 'hours';
  return 'profile';
}

/** Server field → the step that owns it. */
export function stepForServerField(field: string): CraftsmanStep {
  if (['primaryCraft', 'specialties', 'otherCraftName'].includes(field)) return 'crafts';
  if (['mainCommune', 'servedCommunes'].includes(field)) return 'area';
  if (['workingHours', 'availableNow'].includes(field)) return 'hours';
  if (field === 'bio') return 'profile';
  return 'info';
}

/** Arabic message for a server field error (codes from craftsman-validation.ts). */
export function serverMessage(field: string, code: string): string {
  if (code === 'too_young') return MESSAGES.tooYoung;
  if (code === 'future') return MESSAGES.futureDate;
  if (code === 'not_found') return MESSAGES.unknownChoice;
  if (code === 'end_before_start') return MESSAGES.endBeforeStart;
  if (code === 'too_long') return MESSAGES.bioTooLong;
  if (field === 'otherCraftName') return code === 'required' ? MESSAGES.otherRequired : MESSAGES.nameInvalid;
  if (field === 'birthPlace') return code === 'required' ? MESSAGES.required : MESSAGES.placeInvalid;
  if (field === 'workingHours') return MESSAGES.daysRequired;
  if (code === 'required') return MESSAGES.required;
  return MESSAGES.dateInvalid;
}

/** The submission body. Served communes always include the main commune. */
export function toPayload(d: CraftsmanDraft): CraftsmanProfileInput {
  const main = d.area.mainCommune ?? '';
  const served = d.area.served.includes(main) ? d.area.served : [main, ...d.area.served];
  const bio = d.profile.bio.trim();
  return {
    firstName: clean(d.personal.firstName),
    lastName: clean(d.personal.lastName),
    birthDate: d.personal.birthDate ?? '',
    birthPlace: clean(d.personal.birthPlace),
    experienceYears: d.personal.experienceYears,
    qualification: d.personal.qualification ?? 'experience_only',
    primaryCraft: d.crafts.primary ?? '',
    specialties: d.crafts.specialties.filter((s) => s !== d.crafts.primary),
    otherCraftName: needsOtherName(d.crafts) ? clean(d.crafts.otherName) : null,
    mainCommune: main,
    servedCommunes: served.filter(Boolean),
    workingHours: toWorkingHours(d.hours),
    availableNow: d.hours.availableNow,
    bio: bio || null,
  };
}

// ---------- Editing after onboarding (Phase 5) ----------

/** Only the selected days are sent, so a day off never keeps a time range. */
export function toWorkingHours(hours: CraftsmanDraft['hours']): WorkingHour[] {
  return [...hours.days].sort((a, b) => a - b).map((weekday) => ({ weekday, ...rangeFor(hours, weekday) }));
}

/** Saved hours → the editor's draft. "Same hours" is on when every day has the same range. */
export function hoursFromSaved(saved: WorkingHour[], availableNow: boolean): CraftsmanDraft['hours'] {
  const first = saved[0];
  const same = !first || saved.every((h) => h.start === first.start && h.end === first.end);
  return {
    days: saved.map((h) => h.weekday),
    sameHours: same,
    common: first ? { start: first.start, end: first.end } : DEFAULT_RANGE,
    perDay: same ? {} : Object.fromEntries(saved.map((h) => [String(h.weekday), { start: h.start, end: h.end }])),
    availableNow,
  };
}

/** The PUT /api/craftsman/area-hours body. Served communes always include the main commune. */
export function toAreaHoursPayload(area: CraftsmanDraft['area'], hours: CraftsmanDraft['hours']): AreaHoursInput {
  const main = area.mainCommune ?? '';
  const served = area.served.includes(main) ? area.served : [main, ...area.served];
  return { mainCommune: main, servedCommunes: served.filter(Boolean), workingHours: toWorkingHours(hours) };
}
