import { escapeHtml } from '../ui/escape-html.ts';
import type { OpsRole } from './auth.ts';
import type { OpsAuditLogRow, OpsUserRoleRow } from './data-sources.ts';
import { t, timeAgo, type Lang } from './i18n.ts';
import { icon } from './icons.ts';

export type AuditFilterKind =
  | 'all'
  | 'allowed'
  | 'denied'
  | 'error'
  | 'health_probe'
  | 'ops_role'
  | 'level_publish';

export interface AuditFilterState {
  query: string;
  filter: AuditFilterKind;
}

export function filterAuditLogs(
  logs: OpsAuditLogRow[],
  state: AuditFilterState,
): OpsAuditLogRow[] {
  const q = state.query.trim().toLowerCase();
  return logs.filter((row) => {
    if (state.filter === 'allowed' && row.outcome !== 'allowed') return false;
    if (state.filter === 'denied' && row.outcome !== 'denied') return false;
    if (state.filter === 'error' && row.outcome !== 'error') return false;
    if (state.filter === 'health_probe' && row.action !== 'health_probe') return false;
    if (state.filter === 'ops_role' && !row.action.startsWith('ops_role_')) return false;
    if (state.filter === 'level_publish' && row.action !== 'level_publish') return false;

    if (q) {
      const hay = `${row.action} ${row.actor_role} ${row.target ?? ''} ${row.outcome}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderAuditTableHtml(rows: OpsAuditLogRow[], totalCount: number, lang: Lang): string {
  if (totalCount === 0) {
    return `<div class="empty-inline">${escapeHtml(t(lang, 'noAuditLogs'))}</div>`;
  }
  if (rows.length === 0) {
    return `
      <div class="empty-block">
        <p class="empty-title">${escapeHtml(t(lang, 'noAuditMatch'))}</p>
        <button type="button" class="btn btn-quiet empty-action" id="btn-reset-audit-filter">${escapeHtml(t(lang, 'clearFilter'))}</button>
      </div>
    `;
  }
  return `
    <table>
      <thead>
        <tr>
          <th>${escapeHtml(t(lang, 'thAction'))}</th>
          <th>${escapeHtml(t(lang, 'thActor'))}</th>
          <th>${escapeHtml(t(lang, 'thTarget'))}</th>
          <th>${escapeHtml(t(lang, 'thOutcome'))}</th>
          <th class="th-num">${escapeHtml(t(lang, 'thUpdated'))}</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .slice(0, 50)
          .map((row) => {
            const outCls =
              row.outcome === 'allowed' ? 'is-ok' : row.outcome === 'denied' ? 'is-err' : 'is-warn';
            return `
              <tr>
                <td class="mono">${escapeHtml(row.action)}</td>
                <td class="mono">${escapeHtml(row.actor_role)}</td>
                <td class="mono">${escapeHtml(row.target ?? '—')}</td>
                <td><span class="status-tag ${outCls}">${escapeHtml(row.outcome)}</span></td>
                <td class="td-num mono">${escapeHtml(timeAgo(row.created_at, lang))}</td>
              </tr>
            `;
          })
          .join('')}
      </tbody>
    </table>
  `;
}

export function renderAccessPanel(opts: {
  role: OpsRole;
  users: OpsUserRoleRow[];
  auditLogs: OpsAuditLogRow[];
  auditFilter: AuditFilterState;
  lang: Lang;
}): string {
  const { role, users, auditLogs, auditFilter, lang } = opts;
  if (role === 'viewer') return '';

  const filtered = filterAuditLogs(auditLogs, auditFilter);
  const chips: Array<{ id: AuditFilterKind; label: string }> = [
    { id: 'all', label: t(lang, 'auditFilterAll') },
    { id: 'allowed', label: t(lang, 'auditFilterAllowed') },
    { id: 'denied', label: t(lang, 'auditFilterDenied') },
    { id: 'error', label: t(lang, 'auditFilterError') },
    { id: 'health_probe', label: t(lang, 'auditFilterProbe') },
    { id: 'ops_role', label: t(lang, 'auditFilterRole') },
    { id: 'level_publish', label: t(lang, 'auditFilterPublish') },
  ];

  const ownerAdminBlock =
    role !== 'owner'
      ? ''
      : `
        <div class="admin-role-block">
          <div class="panel-head">
            <h3>${escapeHtml(t(lang, 'roleMgmtTitle'))}</h3>
            <span class="meta-text mono">${users.length}</span>
          </div>
          <form id="form-grant-role" class="role-form" autocomplete="off">
            <input
              type="email"
              id="input-role-email"
              placeholder="${escapeHtml(t(lang, 'roleEmailPlaceholder'))}"
              required
            />
            <select id="select-role-value" aria-label="${escapeHtml(t(lang, 'roleSelectAria'))}">
              <option value="viewer">viewer</option>
              <option value="operator">operator</option>
              <option value="owner">owner</option>
            </select>
            <button type="submit" class="btn btn-primary">${escapeHtml(t(lang, 'roleGrantBtn'))}</button>
          </form>
          <div class="table-scroll">
            ${
              users.length === 0
                ? `<div class="empty-inline">${escapeHtml(t(lang, 'noData'))}</div>`
                : `
                  <table>
                    <thead>
                      <tr>
                        <th>${escapeHtml(t(lang, 'thEmail'))}</th>
                        <th>${escapeHtml(t(lang, 'thRole'))}</th>
                        <th class="th-num">${escapeHtml(t(lang, 'thUpdated'))}</th>
                        <th class="th-num">${escapeHtml(t(lang, 'thAction'))}</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${users
                        .map(
                          (u) => `
                        <tr>
                          <td class="mono">${escapeHtml(u.email ?? u.user_id)}</td>
                          <td><span class="status-tag ${u.role === 'owner' ? 'is-warn' : u.role === 'operator' ? 'is-ok' : 'is-pending'}">${escapeHtml(u.role)}</span></td>
                          <td class="td-num mono">${escapeHtml(timeAgo(u.created_at, lang))}</td>
                          <td class="td-num">
                            <button
                              type="button"
                              class="btn-inline"
                              data-revoke-email="${escapeHtml(u.email ?? '')}"
                              ${!u.email ? 'disabled' : ''}
                            >${escapeHtml(t(lang, 'roleRevoke'))}</button>
                          </td>
                        </tr>
                      `,
                        )
                        .join('')}
                    </tbody>
                  </table>
                `
            }
          </div>
        </div>
      `;

  return `
    ${ownerAdminBlock}
    <div class="audit-block">
      <div class="panel-head">
        <h3>${escapeHtml(t(lang, 'auditTitle'))}</h3>
        <span id="audit-count-meta" class="meta-text mono">${filtered.length}/${auditLogs.length}</span>
      </div>
      <div class="filter-bar">
        <label class="search-field">
          <span class="search-icon">${icon('search')}</span>
          <input
            type="search"
            id="audit-search-input"
            value="${escapeHtml(auditFilter.query)}"
            placeholder="${escapeHtml(t(lang, 'auditSearchPlaceholder'))}"
            aria-label="${escapeHtml(t(lang, 'auditSearchAria'))}"
            autocomplete="off"
          />
        </label>
        <div class="chip-row" role="group" aria-label="${escapeHtml(t(lang, 'auditSearchAria'))}">
          ${chips
            .map((c) => {
              const active = auditFilter.filter === c.id;
              return `<button type="button" class="chip${active ? ' is-active' : ''}" data-audit-filter="${c.id}" aria-pressed="${active}">${escapeHtml(c.label)}</button>`;
            })
            .join('')}
        </div>
      </div>
      <div id="audit-table-wrap" class="table-scroll">
        ${renderAuditTableHtml(filtered, auditLogs.length, lang)}
      </div>
    </div>
  `;
}

export function bindAccessPanelEvents(opts: {
  container: HTMLElement;
  auditLogs: OpsAuditLogRow[];
  auditFilter: AuditFilterState;
  lang: Lang;
  onSetRole: (email: string, nextRole: OpsRole | 'revoke') => Promise<void>;
  onFilterChange: (next: AuditFilterState) => void;
}): void {
  const { container, auditLogs, auditFilter, lang, onSetRole, onFilterChange } = opts;

  const updateAuditRows = () => {
    const filtered = filterAuditLogs(auditLogs, auditFilter);
    const meta = container.querySelector<HTMLElement>('#audit-count-meta');
    const wrap = container.querySelector<HTMLElement>('#audit-table-wrap');
    if (meta) meta.textContent = `${filtered.length}/${auditLogs.length}`;
    if (wrap) {
      wrap.innerHTML = renderAuditTableHtml(filtered, auditLogs.length, lang);
      wrap.querySelector<HTMLButtonElement>('#btn-reset-audit-filter')?.addEventListener('click', () => {
        auditFilter.query = '';
        auditFilter.filter = 'all';
        const input = container.querySelector<HTMLInputElement>('#audit-search-input');
        if (input) input.value = '';
        syncChips();
        updateAuditRows();
        onFilterChange({ ...auditFilter });
      });
    }
  };

  const syncChips = () => {
    container.querySelectorAll<HTMLButtonElement>('[data-audit-filter]').forEach((btn) => {
      const active = btn.dataset.auditFilter === auditFilter.filter;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  };

  container.querySelector<HTMLInputElement>('#audit-search-input')?.addEventListener('input', (e) => {
    auditFilter.query = (e.target as HTMLInputElement).value;
    updateAuditRows();
    onFilterChange({ ...auditFilter });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-audit-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      auditFilter.filter = (btn.dataset.auditFilter as AuditFilterKind) ?? 'all';
      syncChips();
      updateAuditRows();
      onFilterChange({ ...auditFilter });
    });
  });

  container.querySelector<HTMLButtonElement>('#btn-reset-audit-filter')?.addEventListener('click', () => {
    auditFilter.query = '';
    auditFilter.filter = 'all';
    const input = container.querySelector<HTMLInputElement>('#audit-search-input');
    if (input) input.value = '';
    syncChips();
    updateAuditRows();
    onFilterChange({ ...auditFilter });
  });

  const form = container.querySelector<HTMLFormElement>('#form-grant-role');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailInput = container.querySelector<HTMLInputElement>('#input-role-email');
    const roleSelect = container.querySelector<HTMLSelectElement>('#select-role-value');
    const email = emailInput?.value.trim() ?? '';
    const nextRole = (roleSelect?.value as OpsRole) ?? 'viewer';
    if (!email) return;
    await onSetRole(email, nextRole);
  });

  container.querySelectorAll<HTMLButtonElement>('[data-revoke-email]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const email = btn.dataset.revokeEmail ?? '';
      if (!email) return;
      await onSetRole(email, 'revoke');
    });
  });
}
