export type DashIconName =
  | 'overview'
  | 'services'
  | 'levels'
  | 'workflows'
  | 'telemetry'
  | 'play'
  | 'external'
  | 'refresh'
  | 'probe'
  | 'search'
  | 'alert'
  | 'checkCircle'
  | 'xCircle'
  | 'clock'
  | 'issue'
  | 'pr'
  | 'globe'
  | 'arrowUpDown'
  | 'shield'
  | 'editor'
  | 'download'
  | 'upload'
  | 'trash';

const SVG_OPEN =
  '<svg class="d-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';

const PATHS: Record<DashIconName, string> = {
  overview:
    '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  services:
    '<path d="M22 12h-4l-3 7-6-14-3 7H2"/>',
  levels:
    '<path d="M4 20h16"/><path d="M6 16v-4"/><path d="M10 16V8"/><path d="M14 16v-6"/><path d="M18 16V4"/>',
  workflows:
    '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 6H13a3 3 0 0 1 3 3v6.5"/>',
  telemetry:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  play:
    '<polygon points="7 5 19 12 7 19 7 5"/>',
  external:
    '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  refresh:
    '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
  probe:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v3"/><path d="M12 18v3"/><path d="M3 12h3"/><path d="M18 12h3"/>',
  search:
    '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  alert:
    '<path d="m10.29 3.86-8.48 14.14A2 2 0 0 0 3.53 21h16.94a2 2 0 0 0 1.72-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  checkCircle:
    '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
  xCircle:
    '<circle cx="12" cy="12" r="9"/><path d="m9.5 9.5 5 5"/><path d="m14.5 9.5-5 5"/>',
  clock:
    '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  issue:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  pr:
    '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M6 8.5v7"/><path d="M18 15.5V9a3 3 0 0 0-3-3h-4"/><path d="m13 3.5-2.5 2.5L13 8.5"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/>',
  arrowUpDown:
    '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
  shield:
    '<path d="M12 3 5 6v6c0 4.5 3 8 7 9 4-1 7-4.5 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
  editor:
    '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/><path d="M15 3v18"/>',
  download:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  upload:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  trash:
    '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
};

export function icon(name: DashIconName, className = ''): string {
  const open = className ? SVG_OPEN.replace('class="d-icon"', `class="d-icon ${className}"`) : SVG_OPEN;
  return `${open}${PATHS[name]}</svg>`;
}

/**
 * Minimal flat geometric brand mark representing 3 unblocked traffic lanes
 * converging toward the Bike Match signal beacon.
 */
export function brandMarkSvg(): string {
  return `
    <svg class="brand-mark" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#1F2126" stroke="rgba(241,240,236,0.14)" stroke-width="1"/>
      <path d="M7.5 16.5V10.5" stroke="#8D8B84" stroke-width="2" stroke-linecap="round"/>
      <path d="M12 16.5V7.5" stroke="#E8A331" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M16.5 16.5V12.5" stroke="#8D8B84" stroke-width="2" stroke-linecap="round"/>
      <circle cx="12" cy="6" r="1.4" fill="#E8A331"/>
    </svg>
  `;
}

export function hydrateIcons(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-dicon]').forEach((el) => {
    const key = el.dataset.dicon as DashIconName | undefined;
    if (!key || !PATHS[key]) return;
    el.innerHTML = icon(key);
  });
}
