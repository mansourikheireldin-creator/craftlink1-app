import type { AndroidSymbol } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';

/**
 * The client app's bottom tabs, shared by the native tab bar (app-tabs.tsx) and the web one
 * (app-tabs.web.tsx) so they never drift apart. `name` is the route file in src/app/(tabs).
 */
export type ClientTab = {
  name: 'index' | 'requests' | 'favorites' | 'notifications' | 'account';
  href: '/' | '/requests' | '/favorites' | '/notifications' | '/account';
  label: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  /** Material Symbols name (Android and web). */
  md: AndroidSymbol;
};

export const CLIENT_TABS: readonly ClientTab[] = [
  { name: 'index', href: '/', label: 'الرئيسية', sf: { default: 'house', selected: 'house.fill' }, md: 'home' },
  { name: 'requests', href: '/requests', label: 'طلباتي', sf: { default: 'doc.text', selected: 'doc.text.fill' }, md: 'assignment' },
  { name: 'favorites', href: '/favorites', label: 'المفضلة', sf: { default: 'heart', selected: 'heart.fill' }, md: 'favorite' },
  {
    name: 'notifications',
    href: '/notifications',
    label: 'الإشعارات',
    sf: { default: 'bell', selected: 'bell.fill' },
    md: 'notifications',
  },
  { name: 'account', href: '/account', label: 'حسابي', sf: { default: 'person', selected: 'person.fill' }, md: 'person' },
];
