export type Locale = 'en' | 'vi';

const LANG_STORAGE_KEY = 'bike_match_lang';

const MESSAGES: Record<Locale, Record<string, string>> = {
  en: {
    'nav.shop': 'Shop',
    'nav.ranks': 'Ranks',
    'nav.home': 'Home',
    'nav.teams': 'Teams',
    'nav.garage': 'Garage',
    'home.streakTitle': 'Streak Race',
    'home.streakSub': 'Multiply coin rewards!',
    'home.equipped': 'Equipped',
    'home.level': 'Level {n}',
    'home.daily': 'Daily Challenge',
    'home.dailyStreak': 'Daily Challenge · {n}d',
    'home.dailyCleared': 'Daily Cleared · Streak {n}',
    'home.rewards': 'Rewards',
    'settings.title': 'Settings',
    'settings.notifications': 'Notifications:',
    'settings.sound': 'Sound',
    'settings.music': 'Music',
    'settings.haptic': 'Haptic',
    'settings.soundVol': 'Sound Vol',
    'settings.musicVol': 'Music Vol',
    'settings.saveProgress': 'Save Your Progress',
    'settings.syncCloud': 'Sync Cloud Save',
    'settings.replayTutorial': 'Replay Tutorial',
    'settings.language': 'Language',
    'settings.terms': 'Terms',
    'settings.privacy': 'Privacy',
    'settings.resume': 'Resume',
    'settings.restart': 'Restart',
    'settings.quit': 'Quit',
    'sub.shop': 'Booster Shop',
    'sub.leaderboard': 'Leaderboard',
    'sub.teams': 'Rider Teams',
    'sub.collection': 'Bike Collection',
    'sub.streak': 'Streak Race',
    'sub.journey': 'Vietnam Journey',
    'lb.weekly': 'Weekly',
    'lb.players': 'Players',
    'lb.teams': 'Teams',
    'lb.daily': 'Daily',
    'tut.title': 'How to Play',
    'tut.basics': 'Basics',
    'tut.rules': 'Rules',
    'tut.boosters': 'Boosters',
    'tut.obstacles': 'Obstacles',
    'tut.gotIt': 'Got It · Play!',
    'tut.barrier': 'Barrier',
    'tut.barrierSub': 'Route Around',
    'tut.locks': 'Colored Locks',
    'tut.locksSub': 'Match Key Color',
    'tut.signal': 'Signal',
    'tut.signalSub': 'Flips Every N Moves',
    'tut.tarp': 'Mystery Tarp',
    'tut.tarpSub': 'Clear Neighbor to Reveal',
    'rewards.title': 'Daily Rewards & Quests',
    'rewards.loginHeading': '7-Day Login Streak',
    'rewards.questsHeading': 'Daily Quests',
    'rewards.claim': 'Claim',
    'rewards.claimed': 'Claimed',
    'rewards.locked': 'Locked',
    'rewards.day': 'Day {n}',
    'rewards.qClear': 'Clear 2 levels today',
    'rewards.qMatch': 'Match 10 triplets',
    'rewards.qBooster': 'Use 2 boosters',
    'result.share': 'Share Result',
    'result.copied': 'Result copied to clipboard!',
    'result.nextLevel': 'Next Level',
    'result.backHome': 'Back to Home',
    'result.replay': 'Replay',
    'result.retry': 'Retry Level',
    'hud.muted': 'SFX Muted',
    'hud.unmuted': 'SFX On',
  },
  vi: {
    'nav.shop': 'Cửa hàng',
    'nav.ranks': 'Xếp hạng',
    'nav.home': 'Trang chủ',
    'nav.teams': 'Hội xe',
    'nav.garage': 'Nhà xe',
    'home.streakTitle': 'Đua Chuỗi Thắng',
    'home.streakSub': 'Nhân xu khi thắng!',
    'home.equipped': 'Đang dùng',
    'home.level': 'Màn {n}',
    'home.daily': 'Thử thách Ngày',
    'home.dailyStreak': 'Thử thách Ngày · {n}n',
    'home.dailyCleared': 'Đã xong Ngày · Chuỗi {n}',
    'home.rewards': 'Quà ngày',
    'settings.title': 'Cài đặt',
    'settings.notifications': 'Thông báo:',
    'settings.sound': 'Âm thanh',
    'settings.music': 'Nhạc nền',
    'settings.haptic': 'Rung',
    'settings.soundVol': 'Âm lượng SFX',
    'settings.musicVol': 'Âm lượng Nhạc',
    'settings.saveProgress': 'Lưu tiến trình',
    'settings.syncCloud': 'Đồng bộ đám mây',
    'settings.replayTutorial': 'Xem lại hướng dẫn',
    'settings.language': 'Ngôn ngữ',
    'settings.terms': 'Điều khoản',
    'settings.privacy': 'Bảo mật',
    'settings.resume': 'Tiếp tục',
    'settings.restart': 'Chơi lại',
    'settings.quit': 'Thoát',
    'sub.shop': 'Cửa hàng Booster',
    'sub.leaderboard': 'Bảng xếp hạng',
    'sub.teams': 'Hội tay lái',
    'sub.collection': 'Bộ sưu tập xe',
    'sub.streak': 'Đua Chuỗi Thắng',
    'sub.journey': 'Hành trình Việt Nam',
    'lb.weekly': 'Tuần',
    'lb.players': 'Cá nhân',
    'lb.teams': 'Đội',
    'lb.daily': 'Hàng ngày',
    'tut.title': 'Cách chơi',
    'tut.basics': 'Cơ bản',
    'tut.rules': 'Luật',
    'tut.boosters': 'Trợ giúp',
    'tut.obstacles': 'Chướng ngại',
    'tut.gotIt': 'Đã hiểu · Chơi!',
    'tut.barrier': 'Rào chắn',
    'tut.barrierSub': 'Đi vòng tránh',
    'tut.locks': 'Ổ khóa màu',
    'tut.locksSub': 'Nhặt đúng màu chìa',
    'tut.signal': 'Đèn tín hiệu',
    'tut.signalSub': 'Đổi màu theo lượt',
    'tut.tarp': 'Xe phủ bạt',
    'tut.tarpSub': 'Mở ô kề để lộ màu',
    'rewards.title': 'Quà & Nhiệm vụ Ngày',
    'rewards.loginHeading': 'Điểm danh 7 ngày',
    'rewards.questsHeading': 'Nhiệm vụ hàng ngày',
    'rewards.claim': 'Nhận',
    'rewards.claimed': 'Đã nhận',
    'rewards.locked': 'Chưa mở',
    'rewards.day': 'Ngày {n}',
    'rewards.qClear': 'Vượt 2 màn hôm nay',
    'rewards.qMatch': 'Ghép 10 bộ 3 xe',
    'rewards.qBooster': 'Dùng 2 booster',
    'result.share': 'Chia sẻ',
    'result.copied': 'Đã sao chép kết quả!',
    'result.nextLevel': 'Màn tiếp',
    'result.backHome': 'Về trang chủ',
    'result.replay': 'Chơi lại',
    'result.retry': 'Thử lại',
    'hud.muted': 'Đã tắt SFX',
    'hud.unmuted': 'Đã bật SFX',
  },
};

let currentLocale: Locale = (() => {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'vi' ? 'vi' : 'en';
  } catch {
    return 'en';
  }
})();

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale): void {
  currentLocale = locale;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, locale);
  } catch {
    // Ignore storage quota errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
  }
}

export function toggleLocale(): Locale {
  const next: Locale = currentLocale === 'en' ? 'vi' : 'en';
  setLocale(next);
  return next;
}

export function t(key: string, params?: Record<string, string | number>): string {
  const dict = MESSAGES[currentLocale] ?? MESSAGES.en;
  let str = dict[key] ?? MESSAGES.en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

export function applyStaticTranslations(root: ParentNode = document): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLocale;
  }
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (key) el.textContent = t(key);
  });
}
