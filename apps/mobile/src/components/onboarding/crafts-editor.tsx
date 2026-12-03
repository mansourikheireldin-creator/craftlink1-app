import { Text, View } from 'react-native';

import { Chip, CraftTile, SectionLabel } from '@/components/onboarding/craftsman-controls';
import { TextFieldCard } from '@/components/onboarding/form-field';
import { needsOtherName, type CraftsmanDraft } from '@/lib/onboarding/craftsman-form';
import type { CatalogCraft } from '@/lib/onboarding/onboarding-api';

type Crafts = CraftsmanDraft['crafts'];
const COLUMNS = 3;

/**
 * One primary craft (tiles), optional extra specialties (chips), and a typed name for "أخرى".
 * Used by onboarding step 3 and by the craftsman's crafts editor.
 */
export function CraftsEditor({
  value: c,
  onChange,
  crafts,
  primaryError,
  otherError,
  onOtherBlur,
}: {
  value: Crafts;
  onChange: (patch: Partial<Crafts>) => void;
  crafts: CatalogCraft[];
  primaryError?: string;
  otherError?: string;
  onOtherBlur?: () => void;
}) {
  const choosePrimary = (slug: string) =>
    onChange({ primary: slug, specialties: c.specialties.filter((s) => s !== slug) });
  const toggleSpecialty = (slug: string) =>
    onChange({
      specialties: c.specialties.includes(slug) ? c.specialties.filter((s) => s !== slug) : [...c.specialties, slug],
    });

  const rows: CatalogCraft[][] = [];
  for (let i = 0; i < crafts.length; i += COLUMNS) rows.push(crafts.slice(i, i + COLUMNS));

  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="الحرفة الرئيسية" className="gap-3">
        {rows.map((row, r) => (
          <View key={r} className="flex-row-reverse gap-3">
            {row.map((craft) => (
              <CraftTile
                key={craft.slug}
                slug={craft.slug}
                icon={craft.icon}
                label={craft.nameAr}
                selected={c.primary === craft.slug}
                onPress={() => choosePrimary(craft.slug)}
              />
            ))}
            {/* Keep the last row's tiles the same width as the others. */}
            {Array.from({ length: COLUMNS - row.length }, (_, i) => (
              <View key={`pad-${i}`} className="flex-1" />
            ))}
          </View>
        ))}
      </View>
      {primaryError ? (
        <Text accessibilityRole="alert" className="mt-2 px-1 text-right font-tajawal-medium text-[13px] text-ob-danger">
          {primaryError}
        </Text>
      ) : null}

      <SectionLabel>التخصصات الإضافية (اختياري)</SectionLabel>
      <Text className="-mt-1 mb-3 px-1 text-right font-tajawal text-[13px] leading-[20px] text-ob-muted">
        {c.primary ? 'اختر مجالات أخرى تعمل فيها أيضاً' : 'اختر حرفتك الرئيسية أولاً'}
      </Text>
      <View className="flex-row-reverse flex-wrap gap-2">
        {crafts
          .filter((craft) => craft.slug !== c.primary)
          .map((craft) => (
            <Chip
              key={craft.slug}
              label={craft.nameAr}
              selected={c.specialties.includes(craft.slug)}
              onPress={() => toggleSpecialty(craft.slug)}
              disabled={!c.primary}
            />
          ))}
      </View>

      {needsOtherName(c) ? (
        <View className="mt-5">
          <TextFieldCard
            label="اسم حرفتك"
            icon={{ ios: 'pencil', material: 'edit' }}
            value={c.otherName}
            onChangeText={(v) => onChange({ otherName: v })}
            onBlur={onOtherBlur}
            placeholder="مثال: صيانة المسابح"
            maxLength={50}
            error={otherError}
          />
        </View>
      ) : null}
    </>
  );
}
