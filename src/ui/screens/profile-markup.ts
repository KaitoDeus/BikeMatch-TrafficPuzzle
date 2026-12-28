/**
 * Renders the 6-card General Stats grid inside `#profile-stats-grid`
 * so `index.html` stays well under the 700-line cap.
 */
export function renderProfileStatsGridMarkup(): string {
  return `
    <div class="profile-stat-card">
      <div class="profile-stat-art" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="68" height="68">
          <path d="M12 22l4 13 4-3 4 3 4-13" fill="#ef4444" />
          <circle cx="20" cy="15" r="10.5" fill="#f59e0b" stroke="#fde047" stroke-width="2" />
          <text x="20" y="19" text-anchor="middle" font-size="12" font-weight="900" fill="#78350f">1</text>
        </svg>
      </div>
      <span class="profile-stat-label">First Try Wins</span>
      <strong id="profile-stat-first-try" class="profile-stat-value">0</strong>
    </div>

    <div class="profile-stat-card">
      <div class="profile-stat-art" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="68" height="68">
          <rect x="9" y="12" width="22" height="20" rx="4" fill="#cbd5e1" stroke="#64748b" stroke-width="2" />
          <rect x="13" y="8" width="14" height="7" rx="3" fill="#0284c7" />
          <rect x="14" y="16" width="12" height="10" rx="2" fill="#0369a1" />
          <text x="20" y="24" text-anchor="middle" font-size="9" font-weight="900" fill="#ffffff">1</text>
        </svg>
      </div>
      <span class="profile-stat-label">Total Wins</span>
      <strong id="profile-stat-wins" class="profile-stat-value">0</strong>
    </div>

    <div class="profile-stat-card">
      <div class="profile-stat-art" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="68" height="68">
          <rect x="11" y="7" width="3" height="27" rx="1.5" fill="#f59e0b" />
          <path d="M14 9h16l-3 6 3 6H14z" fill="#fef3c7" stroke="#78350f" stroke-width="1.6" />
          <rect x="15" y="10" width="5" height="5" fill="#451a03" />
          <rect x="20" y="15" width="5" height="5" fill="#451a03" />
        </svg>
      </div>
      <span class="profile-stat-label">Best Streak</span>
      <strong id="profile-stat-streak" class="profile-stat-value">0</strong>
    </div>

    <div class="profile-stat-card">
      <div class="profile-stat-art" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="68" height="68">
          <rect x="13" y="6" width="14" height="13" rx="5" fill="#f59e0b" stroke="#fde047" stroke-width="1.8" />
          <rect x="17" y="19" width="6" height="14" rx="2" fill="#64748b" />
          <rect x="21" y="25" width="4" height="2.5" fill="#475569" />
        </svg>
      </div>
      <span class="profile-stat-label">Levels Cleared</span>
      <strong id="profile-stat-cleared" class="profile-stat-value">0/6</strong>
    </div>

    <div class="profile-stat-card">
      <div class="profile-stat-art" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="68" height="68">
          <rect x="8" y="15" width="24" height="13" rx="6" fill="#ef4444" stroke="#991b1b" stroke-width="1.6" />
          <rect x="12" y="10" width="16" height="8" rx="4" fill="#f97316" />
          <circle cx="13" cy="28" r="4" fill="#1e293b" />
          <circle cx="27" cy="28" r="4" fill="#1e293b" />
        </svg>
      </div>
      <span class="profile-stat-label">Garage Bikes</span>
      <strong id="profile-stat-bikes" class="profile-stat-value">1/6</strong>
    </div>

    <div class="profile-stat-card">
      <div class="profile-stat-art" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="68" height="68">
          <circle cx="20" cy="18" r="10" fill="#ef4444" stroke="#991b1b" stroke-width="1.8" />
          <rect x="15" y="27" width="10" height="5" rx="2" fill="#0284c7" />
          <circle cx="17" cy="15" r="2.5" fill="#fca5a5" />
        </svg>
      </div>
      <span class="profile-stat-label">Total Score</span>
      <strong id="profile-stat-score" class="profile-stat-value">0</strong>
    </div>
  `;
}
