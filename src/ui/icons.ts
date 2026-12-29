import type { BikeColor } from '../core/types.ts';
import showcaseBlueUrl from '../assets/bikes/showcase-blue.webp';
import showcaseRedUrl from '../assets/bikes/showcase-red.webp';
import showcaseGreenUrl from '../assets/bikes/showcase-green.webp';
import showcaseYellowUrl from '../assets/bikes/showcase-yellow.webp';
import showcasePurpleUrl from '../assets/bikes/showcase-purple.webp';
import showcaseOrangeUrl from '../assets/bikes/showcase-orange.webp';

const GARAGE_BIKE_URLS: Record<BikeColor, string> = {
  blue: showcaseBlueUrl,
  red: showcaseRedUrl,
  green: showcaseGreenUrl,
  yellow: showcaseYellowUrl,
  purple: showcasePurpleUrl,
  orange: showcaseOrangeUrl,
};

export type UiIconName =
  | 'settings'
  | 'heart'
  | 'coin'
  | 'home'
  | 'shop'
  | 'trophy'
  | 'team'
  | 'collection'
  | 'flag'
  | 'flame'
  | 'play'
  | 'undo'
  | 'shuffle'
  | 'hint'
  | 'magnet'
  | 'restart'
  | 'soundOn'
  | 'soundOff'
  | 'musicOn'
  | 'musicOff'
  | 'hapticOn'
  | 'hapticOff'
  | 'lock'
  | 'gift'
  | 'barrier'
  | 'crown'
  | 'edit'
  | 'check'
  | 'close'
  | 'signal'
  | 'tarp'
  | 'padlock'
  | 'star'
  | 'starEmpty'
  | 'share'
  | 'globe'
  | 'calendar'
  | 'quest';

const INK = '#231F3E';

const ICON_PATHS: Record<UiIconName, string> = {
  settings: `
    <circle cx="12" cy="12" r="8.5" fill="#94A3B8" stroke="${INK}" stroke-width="2"/>
    <path d="M12 2.5V5M12 19V21.5M2.5 12H5M19 12H21.5M5.2 5.2L7 7M17 17L18.8 18.8M18.8 5.2L17 7M7 17L5.2 18.8" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="12" cy="12" r="3.4" fill="#FFFFFF" stroke="${INK}" stroke-width="2"/>
  `,
  heart: `
    <path d="M12 20.5C12 20.5 3.5 15 3.5 8.8C3.5 5.9 5.8 3.8 8.4 3.8C10.1 3.8 11.4 4.7 12 6C12.6 4.7 13.9 3.8 15.6 3.8C18.2 3.8 20.5 5.9 20.5 8.8C20.5 15 12 20.5 12 20.5Z" fill="#F43F5E" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M6.8 8.2C7 7 7.9 6.2 9 6" stroke="#FFE4E6" stroke-width="1.8" stroke-linecap="round"/>
  `,
  coin: `
    <circle cx="12" cy="12" r="9.5" fill="#FFD43B" stroke="${INK}" stroke-width="2"/>
    <circle cx="12" cy="12" r="6.2" fill="#FAB005" stroke="${INK}" stroke-width="1.4"/>
    <path d="M12 8.4L13.1 10.6L15.5 11L13.7 12.7L14.2 15.1L12 13.9L9.8 15.1L10.3 12.7L8.5 11L10.9 10.6Z" fill="#FFF3BF"/>
  `,
  home: `
    <path d="M3.5 11L12 3.5L20.5 11V19.5C20.5 20.1 20.1 20.5 19.5 20.5H4.5C3.9 20.5 3.5 20.1 3.5 19.5V11Z" fill="#FFF6DF" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M2 11.5L12 3L22 11.5" stroke="#F43F5E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M2 11.5L12 3L22 11.5" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="9.5" y="13" width="5" height="7.5" rx="1.5" fill="#60A5FA" stroke="${INK}" stroke-width="1.8"/>
  `,
  shop: `
    <rect x="4" y="9" width="16" height="11.5" rx="2" fill="#FFF0F6" stroke="${INK}" stroke-width="2"/>
    <path d="M2.5 9L4.5 4H19.5L21.5 9H2.5Z" fill="#FF6B8B" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M7.5 4V9M12 4V9M16.5 4V9" stroke="#FFFFFF" stroke-width="2"/>
    <rect x="8.5" y="13" width="7" height="7.5" rx="1.2" fill="#38BDF8" stroke="${INK}" stroke-width="1.8"/>
  `,
  trophy: `
    <path d="M6.8 6.8H4.2C3.6 9.8 5.1 11.7 7.6 12M17.2 6.8H19.8C20.4 9.8 18.9 11.7 16.4 12" stroke="#F59E0B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M6.8 6.8H4.2C3.6 9.8 5.1 11.7 7.6 12M17.2 6.8H19.8C20.4 9.8 18.9 11.7 16.4 12" stroke="${INK}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M6.5 4.2C8.2 3.3 15.8 3.3 17.5 4.2L17.1 10.6C16.8 13.7 14.7 15.8 12 15.8C9.3 15.8 7.2 13.7 6.9 10.6L6.5 4.2Z" fill="#FFD43B" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round"/>
    <path d="M8.8 5.6C9.6 5.2 11 5.1 12.2 5.2L11.6 12.8C10.1 12.5 9.1 11.3 8.9 9.7L8.8 5.6Z" fill="#FFF3BF" opacity="0.72"/>
    <rect x="10.4" y="15.6" width="3.2" height="3" fill="#F59E0B" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>
    <rect x="7.5" y="18.3" width="9" height="2.6" rx="1.2" fill="#FFD43B" stroke="${INK}" stroke-width="1.8"/>
  `,
  team: `
    <path d="M12 3L19.5 6V11.5C19.5 16.2 16.2 19.5 12 21C7.8 19.5 4.5 16.2 4.5 11.5V6L12 3Z" fill="#38BDF8" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="12" cy="10.5" r="2.2" fill="#FFFFFF" stroke="${INK}" stroke-width="1.6"/>
    <path d="M8.5 16C8.5 14.2 10.1 13 12 13C13.9 13 15.5 14.2 15.5 16" fill="#FFFFFF" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
  `,
  collection: `
    <rect x="4" y="5" width="11" height="15" rx="2.5" fill="#D8B4FE" stroke="${INK}" stroke-width="2" transform="rotate(-7 9.5 12.5)"/>
    <rect x="9" y="4" width="11" height="15" rx="2.5" fill="#FFE066" stroke="${INK}" stroke-width="2"/>
    <path d="M14.5 8.5L15.4 10.4L17.5 10.7L16 12.2L16.3 14.3L14.5 13.3L12.7 14.3L13 12.2L11.5 10.7L13.6 10.4Z" fill="#F43F5E" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
  `,
  flag: `
    <path d="M5 3.5V20.5" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M5.5 4.5H19L16.5 8.8L19 13H5.5V4.5Z" fill="#F97316" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <rect x="8" y="6.5" width="3" height="2.5" fill="#FFFFFF"/>
    <rect x="11" y="9" width="3" height="2.5" fill="#FFFFFF"/>
  `,
  flame: `
    <path d="M12.5 3C14.5 6.5 18 8.8 18 13.2C18 16.9 15.3 20 12 20C8.7 20 6 17.2 6 13.5C6 10.8 7.6 8.5 9.4 7.2C9.4 9 10.4 10 11.4 10C10.5 7.5 11 5.2 12.5 3Z" fill="#F97316" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M12 12.5C13.2 14 14 15 14 16.5C14 17.9 13.1 19 12 19C10.9 19 10 17.9 10 16.5C10 15 10.8 13.8 12 12.5Z" fill="#FDE047"/>
  `,
  play: `
    <path d="M7 5L19 12L7 19V5Z" fill="currentColor" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
  `,
  undo: `
    <path d="M8 7L4 11L8 15" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M4.5 11H14.5C17.5 11 19.5 13 19.5 15.5C19.5 18 17.5 19.5 14.5 19.5H11" stroke="#38BDF8" stroke-width="3" stroke-linecap="round"/>
    <path d="M4.5 11H14.5C17.5 11 19.5 13 19.5 15.5C19.5 18 17.5 19.5 14.5 19.5H11" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
  `,
  shuffle: `
    <path d="M4 8H9L15 16H20M4 16H9L15 8H20" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M17.5 5.5L20.5 8L17.5 10.5M17.5 13.5L20.5 16L17.5 18.5" stroke="#10B981" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  hint: `
    <path d="M9 15.5C7 14 6 12.2 6 10C6 6.7 8.7 4 12 4C15.3 4 18 6.7 18 10C18 12.2 17 14 15 15.5V17.5H9V15.5Z" fill="#FFE066" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M9.5 20H14.5" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
  `,
  magnet: `
    <path d="M6 5V12.5C6 15.8 8.7 18.5 12 18.5C15.3 18.5 18 15.8 18 12.5V5" stroke="#E63946" stroke-width="4.5" stroke-linecap="butt"/>
    <path d="M6 5V12.5C6 15.8 8.7 18.5 12 18.5C15.3 18.5 18 15.8 18 12.5V5" stroke="${INK}" stroke-width="1.6" fill="none"/>
    <rect x="4" y="4" width="4" height="3.5" rx="1" fill="#CBD5E1" stroke="${INK}" stroke-width="1.6"/>
    <rect x="16" y="4" width="4" height="3.5" rx="1" fill="#CBD5E1" stroke="${INK}" stroke-width="1.6"/>
  `,
  restart: `
    <path d="M19 12A7 7 0 1 1 16.5 6.6" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M17 3.5V7.5H13" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  soundOn: `
    <path d="M4 9.5H8L13.5 5.5V18.5L8 14.5H4V9.5Z" fill="#0EA5E9" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M16.2 9.2C17.4 10.6 17.4 13.4 16.2 14.8M18.9 6.8C21 9.6 21 14.4 18.9 17.2" stroke="#0284C7" stroke-width="2.4" stroke-linecap="round"/>
  `,
  soundOff: `
    <path d="M4 9.5H8L13.5 5.5V18.5L8 14.5H4V9.5Z" fill="#CBD5E1" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M16 9L21 15M21 9L16 15" stroke="#DC2626" stroke-width="2.7" stroke-linecap="round"/>
  `,
  musicOn: `
    <path d="M9 17.5V6.5L18.5 4.5V15.5" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="7" cy="17.5" r="2.5" fill="#FFE066" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="16.5" cy="15.5" r="2.5" fill="#FFE066" stroke="${INK}" stroke-width="1.8"/>
  `,
  musicOff: `
    <path d="M9 17.5V6.5L18.5 4.5V15.5" stroke="#64748B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="7" cy="17.5" r="2.5" fill="#CBD5E1" stroke="${INK}" stroke-width="1.8"/>
    <path d="M4 5L20 19" stroke="#E63946" stroke-width="2.4" stroke-linecap="round"/>
  `,
  hapticOn: `
    <rect x="8" y="4" width="8" height="16" rx="2.2" fill="#FFE066" stroke="${INK}" stroke-width="2"/>
    <path d="M5 8.5L3.5 10.5L5 12.5L3.5 14.5M19 8.5L20.5 10.5L19 12.5L20.5 14.5" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  hapticOff: `
    <rect x="8" y="4" width="8" height="16" rx="2.2" fill="#CBD5E1" stroke="${INK}" stroke-width="2"/>
    <path d="M5 5L19 19" stroke="#E63946" stroke-width="2.4" stroke-linecap="round"/>
  `,
  lock: `
    <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" fill="#94A3B8" stroke="${INK}" stroke-width="2"/>
    <path d="M8 10.5V7.5C8 5.3 9.8 3.5 12 3.5C14.2 3.5 16 5.3 16 7.5V10.5" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
  `,
  gift: `
    <rect x="4" y="9" width="16" height="11" rx="2" fill="#F43F5E" stroke="${INK}" stroke-width="2"/>
    <rect x="3" y="6.5" width="18" height="4" rx="1.5" fill="#FFE066" stroke="${INK}" stroke-width="2"/>
    <path d="M12 6.5V20" stroke="#FFE066" stroke-width="2.6"/>
  `,
  barrier: `
    <rect x="4" y="7" width="16" height="10" rx="2.5" fill="#FACC15" stroke="${INK}" stroke-width="2"/>
    <path d="M7 7L10 17M13 7L16 17" stroke="${INK}" stroke-width="2.2"/>
  `,
  crown: `
    <path d="M3.5 18L5 7.5L9.5 12L12 5.5L14.5 12L19 7.5L20.5 18H3.5Z" fill="#FFD43B" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  `,
  edit: `
    <path d="M4 20H8L18.5 9.5L14.5 5.5L4 16V20Z" fill="#FFE066" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  `,
  check: `
    <path d="M5 12.5L9.5 17L19 7.5" stroke="#10B981" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  close: `
    <path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
  `,
  signal: `
    <rect x="7" y="2.5" width="10" height="19" rx="3.2" fill="#0F172A" stroke="#CBD5E1" stroke-width="1.8"/>
    <circle cx="12" cy="7.5" r="2.7" fill="#EF4444"/>
    <circle cx="12" cy="12" r="2.3" fill="#FACC15" opacity="0.45"/>
    <circle cx="12" cy="16.5" r="2.7" fill="#10B981"/>
  `,
  tarp: `
    <path d="M5.5 8.5Q12 4.5 18.5 8.5L20 17.5Q16 19.5 12 18.5Q8 19.5 4 17.5Z" fill="#64748B" stroke="#CBD5E1" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="12" cy="12" r="4.8" fill="#0F172A" stroke="#FACC15" stroke-width="1.7"/>
    <text x="12" y="14.6" text-anchor="middle" font-size="8.2" font-weight="800" fill="#FDE047" font-family="Fredoka, system-ui, sans-serif">?</text>
  `,
  padlock: `
    <path d="M8.5 11V7.8C8.5 5.4 10 3.8 12 3.8C14 3.8 15.5 5.4 15.5 7.8V11" stroke="#78350F" stroke-width="2.6" stroke-linecap="round" fill="none"/>
    <rect x="5" y="10.5" width="14" height="10" rx="2.8" fill="#FACC15" stroke="#78350F" stroke-width="2"/>
    <circle cx="12" cy="15.2" r="1.9" fill="#78350F"/>
    <path d="M12 16.5V18.4" stroke="#78350F" stroke-width="1.8" stroke-linecap="round"/>
  `,
  star: `
    <path d="M12 3L14.8 8.7L21 9.6L16.5 14L17.6 20.2L12 17.2L6.4 20.2L7.5 14L3 9.6L9.2 8.7L12 3Z" fill="#FFD43B" stroke="#78350F" stroke-width="1.8" stroke-linejoin="round"/>
  `,
  starEmpty: `
    <path d="M12 3L14.8 8.7L21 9.6L16.5 14L17.6 20.2L12 17.2L6.4 20.2L7.5 14L3 9.6L9.2 8.7L12 3Z" fill="#475569" stroke="#94A3B8" stroke-width="1.6" stroke-linejoin="round"/>
  `,
  share: `
    <circle cx="18" cy="5.5" r="2.6" fill="#38BDF8" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="6" cy="12" r="2.6" fill="#38BDF8" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="18" cy="18.5" r="2.6" fill="#38BDF8" stroke="${INK}" stroke-width="1.6"/>
    <path d="M8.3 10.7L15.7 6.8M8.3 13.3L15.7 17.2" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
  `,
  globe: `
    <circle cx="12" cy="12" r="9" fill="#38BDF8" stroke="${INK}" stroke-width="1.8"/>
    <ellipse cx="12" cy="12" rx="4.2" ry="9" stroke="#FFFFFF" stroke-width="1.5" fill="none"/>
    <path d="M3.5 12H20.5M4.8 8H19.2M4.8 16H19.2" stroke="#FFFFFF" stroke-width="1.4"/>
  `,
  calendar: `
    <rect x="3.5" y="5.5" width="17" height="15" rx="2.5" fill="#FFFBEB" stroke="${INK}" stroke-width="1.9"/>
    <path d="M3.5 9.5H20.5" stroke="#EF4444" stroke-width="4"/>
    <path d="M8 3.5V7M16 3.5V7" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M12 12.2L13.1 14.3L15.4 14.7L13.7 16.3L14.1 18.6L12 17.5L9.9 18.6L10.3 16.3L8.6 14.7L10.9 14.3Z" fill="#F59E0B"/>
  `,
  quest: `
    <rect x="4.5" y="3.5" width="15" height="17" rx="2.4" fill="#ECFDF5" stroke="${INK}" stroke-width="1.9"/>
    <path d="M8 9L9.8 10.8L13.2 7.4M8 15H16" stroke="#059669" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
  `,
};

export function renderIcon(name: UiIconName, size = 18): string {
  const scaled = Math.round(size * 1.5);
  return `<svg class="ui-svg-icon" width="${scaled}" height="${scaled}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
}

export function hydrateStaticIcons(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
    const name = el.dataset.icon as UiIconName | undefined;
    if (!name || !ICON_PATHS[name]) return;
    const size = Number(el.dataset.iconSize ?? 18);
    el.innerHTML = renderIcon(name, size);
  });
}

export function renderScooterSkinIcon(color: BikeColor, size = 76): string {
  const url = GARAGE_BIKE_URLS[color] ?? GARAGE_BIKE_URLS.blue;
  return `<img class="scooter-showcase-img" src="${url}" width="${size}" height="${size}" alt="${color} bike" loading="lazy" draggable="false" />`;
}
