import { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { BirthDateSheet } from '@/components/onboarding/birth-date-sheet';
import { FieldCard } from '@/components/onboarding/form-field';
import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';
import { normalizeSearch } from '@/lib/onboarding/craftsman-form';
import type { CatalogCommune } from '@/lib/onboarding/onboarding-api';

const inputReset = Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} });

export function SearchField({ value, onChangeText }: { value: string; onChangeText: (v: string) => void }) {
  return (
    <View
      className="min-h-[48px] flex-row-reverse items-center gap-2 rounded-[14px] border px-3"
      style={{ borderColor: colors.ob.border, backgroundColor: colors.ob.card }}>
      <Icon ios="magnifyingglass" material="search" size={20} color={colors.ob.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="ابحث عن بلدية… (عربي أو Français)"
        placeholderTextColor={colors.ob.muted}
        accessibilityLabel="ابحث عن بلدية"
        autoCorrect={false}
        className="h-[44px] flex-1 p-0 font-tajawal-medium text-[15px] text-ob-text"
        style={[{ textAlign: 'right', writingDirection: 'rtl' }, inputReset]}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="مسح البحث">
          <Icon ios="xmark.circle.fill" material="cancel" size={18} color={colors.ob.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export const communeMatches = (c: CatalogCommune, q: string) =>
  !q || normalizeSearch(c.nameAr).includes(q) || normalizeSearch(c.nameFr).includes(q);

/** One commune, picked from a searchable sheet. Used for the craftsman's main commune and job requests. */
export function CommuneField({
  label,
  value,
  onChange,
  communes,
  error,
}: {
  label: string;
  value: string | null;
  onChange: (slug: string) => void;
  communes: CatalogCommune[];
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = communes.find((c) => c.slug === value) ?? null;
  const q = normalizeSearch(query);
  const list = communes.filter((c) => communeMatches(c, q));

  const choose = (slug: string) => {
    onChange(slug);
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <FieldCard
        label={label}
        icon={{ ios: 'mappin.and.ellipse', material: 'location_on' }}
        error={error}
        focused={open}
        onPress={() => setOpen(true)}
        accessibilityLabel={`${label}، ${selected ? selected.nameAr : 'غير محددة'}`}
        accessibilityHint="يفتح قائمة البلديات">
        <View className="flex-row-reverse items-center justify-between">
          <Text
            className="text-right font-tajawal-bold text-[16px]"
            style={{ color: selected ? colors.ob.text : colors.ob.muted }}>
            {selected ? `${selected.nameAr} · ${selected.nameFr}` : 'اختر البلدية'}
          </Text>
          <Icon ios="chevron.down" material="expand_more" size={18} color={colors.ob.muted} />
        </View>
      </FieldCard>

      <BirthDateSheet visible={open} title={label} onConfirm={() => setOpen(false)} onCancel={() => setOpen(false)}>
        <View className="pb-2">
          <SearchField value={query} onChangeText={setQuery} />
          <ScrollView style={{ maxHeight: 360 }} className="mt-2" keyboardShouldPersistTaps="handled">
            <View accessibilityRole="radiogroup">
              {list.map((c) => {
                const isSelected = c.slug === value;
                return (
                  <Pressable
                    key={c.slug}
                    onPress={() => choose(c.slug)}
                    accessibilityRole="radio"
                    accessibilityLabel={`${c.nameAr}، ${c.nameFr}`}
                    accessibilityState={{ checked: isSelected }}
                    className="min-h-[48px] flex-row-reverse items-center gap-3 rounded-[12px] px-3 active:bg-ob-tealSoft"
                    style={isSelected ? { backgroundColor: colors.ob.tealSoft } : undefined}>
                    <Text className="flex-1 text-right font-tajawal-bold text-[15px] text-ob-text">{c.nameAr}</Text>
                    <Text className="font-tajawal text-[13px] text-ob-muted">{c.nameFr}</Text>
                    {isSelected ? <Icon ios="checkmark" material="check" size={18} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </BirthDateSheet>
    </>
  );
}
