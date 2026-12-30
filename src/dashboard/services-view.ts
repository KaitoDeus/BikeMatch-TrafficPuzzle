import { escapeHtml } from '../ui/escape-html.ts';
import {
  sanitizeExternalUrl,
  type GitHubIssueItem,
  type GitHubWorkflowRun,
  type HealthLogRow,
} from './data-sources.ts';
import { t, timeAgo, type Lang } from './i18n.ts';
import { icon } from './icons.ts';

export const SERVICES = [
  { key: 'vercel_web', label: 'Vercel production', host: 'bikematch-trafficpuzzle.vercel.app', url: 'https://bikematch-trafficpuzzle.vercel.app/' },
  { key: 'github_pages', label: 'GitHub Pages mirror', host: 'kaitodeus.github.io', url: 'https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/' },
  { key: 'levels_bucket', label: 'Supabase levels bucket', host: 'storage/v1/public/levels', url: 'https://llzkusczctwnraxnjiej.supabase.co/storage/v1/object/public/levels/manifest.json' },
  { key: 'supabase_api', label: 'Supabase REST API', host: 'llzkusczctwnraxnjiej.supabase.co', url: 'https://llzkusczctwnraxnjiej.supabase.co/rest/v1/' },
] as const;

export function formatCiStatus(st: string, lang: Lang): { label: string; cls: string } {
  if (st === 'success') return { label: t(lang, 'statusPassed'), cls: 'is-ok' };
  if (st === 'failure' || st === 'timed_out') return { label: t(lang, 'statusFailed'), cls: 'is-err' };
  if (st === 'cancelled') return { label: t(lang, 'statusCancelled'), cls: 'is-pending' };
  return { label: t(lang, 'statusRunning'), cls: 'is-warn' };
}

export function renderServicesLedger(
  logs: HealthLogRow[],
  lang: Lang,
): {
  html: string;
  okCount: number;
  degraded: Array<{ label: string; key: string; url: string; reason: string }>;
} {
  const bySvc = new Map<string, HealthLogRow[]>();
  for (const row of logs) {
    const list = bySvc.get(row.service_name) ?? [];
    list.push(row);
    bySvc.set(row.service_name, list);
  }
  let okCount = 0;
  const degraded: Array<{ label: string; key: string; url: string; reason: string }> = [];

  const html = SERVICES.map((svc) => {
    const rows = (bySvc.get(svc.key) ?? []).slice(0, 20);
    const latest = rows[0];
    const ok = latest ? latest.ok : null;
    if (ok === true) okCount += 1;
    if (ok === false && latest) {
      degraded.push({
        label: svc.label,
        key: svc.key,
        url: svc.url,
        reason: latest.status_code ? `HTTP ${latest.status_code}` : (latest.error_message ?? 'ERR'),
      });
    }
    const icoCls = ok === null ? 'is-pending' : ok ? 'is-ok' : 'is-err';
    const tagCls = ok === null ? 'is-pending' : ok ? 'is-ok' : 'is-err';
    const tagText = ok === null ? t(lang, 'svcPending') : ok ? t(lang, 'svcUp') : t(lang, 'svcDown');
    const metric = !latest
      ? t(lang, 'noData')
      : latest.ok
        ? `${latest.latency_ms} ms`
        : latest.status_code
          ? `HTTP ${latest.status_code}`
          : escapeHtml(latest.error_message ?? 'ERR');
    const ticks = Array.from({ length: 20 }, (_, i) => {
      const item = rows[19 - i];
      if (!item) return '<span class="u-tick is-empty"></span>';
      return `<span class="u-tick${item.ok ? '' : ' is-down'}" title="${escapeHtml(`${item.ok ? 'UP' : 'DOWN'} ${item.latency_ms} ms (${timeAgo(item.checked_at, lang)})`)}"></span>`;
    }).join('');
    return `
      <div class="service-row">
        <div class="svc-ident">
          <span class="svc-status-icon ${icoCls}">${icon(ok === null ? 'clock' : ok ? 'checkCircle' : 'xCircle')}</span>
          <div class="svc-meta">
            <span class="svc-name">${escapeHtml(svc.label)}</span>
            <a class="svc-host" href="${escapeHtml(sanitizeExternalUrl(svc.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(svc.host)}</a>
          </div>
        </div>
        <div class="uptime-tape" aria-label="${escapeHtml(svc.label)} history">${ticks}</div>
        <span class="svc-metric mono">${metric}</span>
        <span class="svc-tag-cell"><span class="status-tag ${tagCls}">${escapeHtml(tagText)}</span></span>
      </div>`;
  }).join('');

  return { html, okCount, degraded };
}

export function renderWorkflowsTable(runs: GitHubWorkflowRun[], lang: Lang): string {
  if (runs.length === 0) {
    return `<div class="empty-inline">${escapeHtml(t(lang, 'noWorkflows'))}</div>`;
  }
  return `<table><thead><tr><th>${escapeHtml(t(lang, 'thWorkflow'))}</th><th>${escapeHtml(t(lang, 'thStatus'))}</th><th>${escapeHtml(t(lang, 'thBranch'))}</th><th class="th-num">${escapeHtml(t(lang, 'thUpdated'))}</th></tr></thead><tbody>${runs
    .slice(0, 8)
    .map((r) => {
      const st = formatCiStatus(r.conclusion ?? r.status, lang);
      return `<tr><td><a href="${escapeHtml(sanitizeExternalUrl(r.html_url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.name)}</a></td><td><span class="status-tag ${st.cls}">${escapeHtml(st.label)}</span></td><td class="mono">${escapeHtml(r.head_branch)}</td><td class="td-num mono">${escapeHtml(timeAgo(r.updated_at, lang))}</td></tr>`;
    })
    .join('')}</tbody></table>`;
}

export function renderIssuesList(issues: GitHubIssueItem[], lang: Lang): string {
  if (issues.length === 0) {
    return `<div class="empty-block"><p class="empty-title">${escapeHtml(t(lang, 'noIssues'))}</p><p class="empty-hint">${escapeHtml(t(lang, 'noIssuesHint'))}</p></div>`;
  }
  return issues
    .map(
      (i) => `<div class="issue-row"><div class="issue-main"><span class="issue-ico ${i.isPr ? 'is-pr' : 'is-issue'}">${icon(i.isPr ? 'pr' : 'issue')}</span><div><a class="issue-title" href="${escapeHtml(sanitizeExternalUrl(i.html_url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(i.title)}</a><span class="issue-meta mono">#${i.number}, ${escapeHtml(timeAgo(i.updated_at, lang))}</span></div></div><span class="status-tag ${i.isPr ? 'is-ok' : 'is-warn'}">${i.isPr ? 'PR' : 'Issue'}</span></div>`,
    )
    .join('');
}
