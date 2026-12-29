import { escapeHtml } from '../ui/escape-html.ts';
import type { OpsRole } from './auth.ts';
import type { OpsAuditLogRow, OpsUserRoleRow } from './data-sources.ts';
import { t, timeAgo, type Lang } from './i18n.ts';

export function renderAccessPanel(opts: {
  role: OpsRole;
  users: OpsUserRoleRow[];
  auditLogs: OpsAuditLogRow[];
  lang: Lang;
  onSetRole: (email: string, nextRole: OpsRole | 'revoke') => Promise<void>;
}): string {
  const { role, users, auditLogs, lang } = opts;
  if (role === 'viewer') return '';

  const auditRows =
    auditLogs.length === 0
      ? `<div class="empty-inline">${escapeHtml(t(lang, 'noAuditLogs'))}</div>`
      : `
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
            ${auditLogs
              .slice(0, 15)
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
        <span class="meta-text mono">${auditLogs.length}</span>
      </div>
      <div class="table-scroll">${auditRows}</div>
    </div>
  `;
}

export function bindAccessPanelEvents(
  container: HTMLElement,
  onSetRole: (email: string, nextRole: OpsRole | 'revoke') => Promise<void>,
): void {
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
