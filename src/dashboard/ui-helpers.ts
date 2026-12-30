import { escapeHtml } from '../ui/escape-html.ts';
import type { DashboardMetricsFile } from './data-sources.ts';
import { t, timeAgo, type Lang } from './i18n.ts';

export function bindDashboardTooltip(
  getMetrics: () => DashboardMetricsFile | null,
  getLang: () => Lang,
): void {
  const tip = document.getElementById('dash-tooltip')!;
  let shownAtY = 0;
  const hide = () => tip.classList.add('hidden');
  const showFor = (el: Element) => {
    const lang = getLang();
    const kind = el.getAttribute('data-tip-kind');
    if (kind === 'level') {
      const lvl = getMetrics()?.levels.find((l) => l.id === Number(el.getAttribute('data-level-id')));
      if (!lvl) return;
      tip.innerHTML = `<div class="tip-head"><span class="mono">L${lvl.id}</span><span>${escapeHtml(lvl.city)}</span></div><div class="tip-sub">${escapeHtml(lvl.mechanic)}</div><div class="tip-grid"><span>${escapeHtml(t(lang, 'thGrid'))}</span><strong class="mono">${escapeHtml(lvl.grid)}</strong><span>${escapeHtml(t(lang, 'thWinRate'))}</span><strong class="mono">${lvl.randomWinRate}%</strong><span>${escapeHtml(t(lang, 'thMoves'))}</span><strong class="mono">${lvl.minMoves}</strong><span>${escapeHtml(t(lang, 'thDock'))}</span><strong class="mono">${lvl.peakDock}/${lvl.dockCapacity}</strong><span>${escapeHtml(t(lang, 'thStates'))}</span><strong class="mono">${lvl.states}</strong></div>`;
    } else if (kind === 'lat') {
      tip.innerHTML = `<div class="tip-head"><span>${escapeHtml(el.getAttribute('data-svc') ?? '')}</span><span class="mono">${escapeHtml(el.getAttribute('data-ms') ?? '')} ms</span></div><div class="tip-sub mono">${escapeHtml(timeAgo(el.getAttribute('data-at'), lang))}</div>`;
    } else return;
    shownAtY = window.scrollY;
    tip.classList.remove('hidden');
    const r = el.getBoundingClientRect();
    tip.style.left = `${Math.min(window.innerWidth - 220, Math.max(12, r.left + r.width / 2 - 104))}px`;
    tip.style.top = `${r.top > 150 ? r.top - 10 : r.bottom + 10}px`;
    tip.style.transform = r.top > 150 ? 'translateY(-100%)' : 'none';
  };
  document.addEventListener('pointerover', (e) => {
    const h = (e.target as Element | null)?.closest?.('[data-tip-kind]');
    if (h) showFor(h);
  });
  document.addEventListener('pointerout', (e) => {
    const h = (e.target as Element | null)?.closest?.('[data-tip-kind]');
    const next = (e as PointerEvent).relatedTarget as Node | null;
    if (h && (!next || !h.contains(next))) hide();
  });
  document.addEventListener('focusin', (e) => {
    const h = (e.target as Element | null)?.closest?.('[data-tip-kind]');
    if (h) showFor(h);
  });
  document.addEventListener('focusout', (e) => {
    const h = (e.target as Element | null)?.closest?.('[data-tip-kind]');
    const next = (e as FocusEvent).relatedTarget as Node | null;
    if (h && (!next || !h.contains(next))) hide();
  });
  window.addEventListener(
    'scroll',
    () => {
      if (!tip.classList.contains('hidden') && Math.abs(window.scrollY - shownAtY) > 12) hide();
    },
    { passive: true },
  );
}

export function bindNavHighlight(): void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-nav]'));
  const activate = (key: string) => links.forEach((a) => a.classList.toggle('is-active', a.dataset.nav === key));
  let rafPending = false;
  const syncScroll = () => {
    rafPending = false;
    if (window.scrollY < 80) {
      activate('overview');
      return;
    }
    const visibleIds = ['overview', 'services', 'levels', 'editor', 'workflows', 'telemetry', 'access'].filter((id) => {
      const el = document.getElementById(id);
      return Boolean(el && !el.classList.contains('hidden'));
    });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80 && visibleIds.length > 0) {
      activate(visibleIds[visibleIds.length - 1]);
      return;
    }
    const anchorY = Math.max(160, window.innerHeight * 0.42);
    let current = 'overview';
    for (const id of visibleIds) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= anchorY) current = id;
    }
    activate(current);
  };
  const scheduleSync = () => {
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(syncScroll);
    }
  };
  links.forEach((a) =>
    a.addEventListener('click', () => {
      activate(a.dataset.nav ?? 'overview');
      window.setTimeout(scheduleSync, 180);
    }),
  );
  window.addEventListener('scroll', scheduleSync, { passive: true });
  window.addEventListener('hashchange', scheduleSync);
  window.addEventListener('resize', scheduleSync, { passive: true });
  syncScroll();
}
