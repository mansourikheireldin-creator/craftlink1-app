import type { Href } from 'expo-router';
import type { AndroidSymbol } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';

/**
 * Bottom tabs for each side of the app, shared by the native tab bar (app-tabs.tsx) and the web
 * one (app-tabs.web.tsx) so they never drift apart. `name` is the route file in that tabs group.
 */
export type AppTab = {
  name: string;
  href: Href;
  label: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  /** Material Symbols name (Android and web). */
  md: AndroidSymbol;
};

/** Client app: src/app/(tabs). */
export const CLIENT_TABS: readonly AppTab[] = [
  { name: 'index', href: '/', label: 'الرئيسية', sf: { default: 'house', selected: 'house.fill' }, md: 'home' },
  { name: 'requests', href: '/requests', label: 'طلباتي', sf: { default: 'doc.text', selected: 'doc.text.fill' }, md: 'assignment' },
  {
    name: 'chats',
    href: '/chats',
    label: 'المحادثات',
    sf: { default: 'bubble.left.and.bubble.right', selected: 'bubble.left.and.bubble.right.fill' },
    md: 'chat',
  },
  {
    name: 'notifications',
    href: '/notifications',
    label: 'الإشعارات',
    sf: { default: 'bell', selected: 'bell.fill' },
    md: 'notifications',
  },
  { name: 'account', href: '/account', label: 'حسابي', sf: { default: 'person', selected: 'person.fill' }, md: 'person' },
];

/** Craftsman app: src/app/craftsman/(tabs) (design: "الصفحة الرئيسية (الحرفي)"). */
export const CRAFTSMAN_TABS: readonly AppTab[] = [
  { name: 'index', href: '/craftsman', label: 'الرئيسية', sf: { default: 'house', selected: 'house.fill' }, md: 'home' },
  {
    name: 'requests',
    href: '/craftsman/requests',
    label: 'الطلبات',
    sf: { default: 'briefcase', selected: 'briefcase.fill' },
    md: 'work',
  },
  {
    name: 'chats',
    href: '/craftsman/chats',
    label: 'المحادثات',
    sf: { default: 'bubble.left.and.bubble.right', selected: 'bubble.left.and.bubble.right.fill' },
    md: 'chat',
  },
  {
    name: 'more',
    href: '/craftsman/more',
    label: 'المزيد',
    sf: { default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' },
    md: 'apps',
  },
];
