import type { SoundEffects } from '../../audio/sfx.ts';
import type { LevelData } from '../../core/types.ts';
import { subscribeLeaderboardRealtime } from '../../services/backend-client.ts';
import type { PlayerProfile } from '../../state/player-profile.ts';
import type { ScreenId } from '../navigation.ts';
import { renderJourneyView } from '../screens/journey.ts';
import {
  renderCollectionView,
  renderLeaderboardView,
  renderStreakView,
  renderTeamsView,
  type LeaderboardTab,
} from '../screens/social.ts';

export interface SocialControllerDeps {
  profile: PlayerProfile;
  sfx: SoundEffects;
  lbPodium: HTMLDivElement;
  lbList: HTMLDivElement;
  teamStatusTitle: HTMLHeadingElement;
  teamStatusDesc: HTMLParagraphElement;
  btnTeamGift: HTMLButtonElement;
  teamsList: HTMLDivElement;
  collectionGrid: HTMLDivElement;
  streakSummaryText: HTMLParagraphElement;
  streakTiersRow: HTMLDivElement;
  streakRivalsList: HTMLDivElement;
  journeyList: HTMLDivElement;
  getActiveScreen: () => ScreenId;
  getLevelFiles: () => string[];
  getLevelMetas: () => LevelData[];
  getHomeSelectedLevelIndex: () => number;
  setHomeSelectedLevelIndex: (idx: number) => void;
  setHomeCarouselIndex: (idx: number) => void;
  onStartLevel: (idx: number) => void;
  showToast: (msg: string) => void;
  persistAndSyncProfile: () => void;
}

export function createSocialController(deps: SocialControllerDeps) {
  let activeLbTab: LeaderboardTab = 'weekly';
  let teamsSearchQuery = '';
  let unsubscribeRt: (() => void) | null = null;

  const ensureRealtime = (): void => {
    if (unsubscribeRt) return;
    unsubscribeRt = subscribeLeaderboardRealtime(() => {
      const s = deps.getActiveScreen();
      if (s === 'leaderboard') {
        renderLeaderboardView(deps.profile, activeLbTab, deps.lbPodium, deps.lbList);
      } else if (s === 'teams') {
        renderTeams();
      }
    });
  };

  const renderLeaderboard = (): void => {
    renderLeaderboardView(deps.profile, activeLbTab, deps.lbPodium, deps.lbList);
    ensureRealtime();
  };

  const renderTeams = (): void => {
    ensureRealtime();
    renderTeamsView(
      deps.profile,
      deps.sfx,
      deps.teamStatusTitle,
      deps.teamStatusDesc,
      deps.btnTeamGift,
      deps.teamsList,
      deps.showToast,
      deps.persistAndSyncProfile,
      teamsSearchQuery,
      () => deps.onStartLevel(deps.getHomeSelectedLevelIndex())
    );
  };

  const renderCollection = (): void => {
    renderCollectionView(
      deps.profile,
      deps.sfx,
      deps.collectionGrid,
      (idx) => deps.setHomeCarouselIndex(idx),
      deps.showToast,
      deps.persistAndSyncProfile,
      () => deps.onStartLevel(deps.getHomeSelectedLevelIndex())
    );
  };

  const renderStreak = (): void => {
    renderStreakView(
      deps.profile,
      deps.streakSummaryText,
      deps.streakTiersRow,
      deps.streakRivalsList
    );
  };

  const renderJourney = (): void => {
    renderJourneyView({
      journeyList: deps.journeyList,
      levelFiles: deps.getLevelFiles(),
      levelMetas: deps.getLevelMetas(),
      profile: deps.profile,
      homeSelectedLevelIndex: deps.getHomeSelectedLevelIndex(),
      sfx: deps.sfx,
      persistAndSyncProfile: deps.persistAndSyncProfile,
      showToast: deps.showToast,
      onSelectLevel: (idx) => {
        deps.setHomeSelectedLevelIndex(idx);
        deps.onStartLevel(idx);
      },
    });
  };

  return {
    setLbTab: (tab: LeaderboardTab) => {
      activeLbTab = tab;
      renderLeaderboard();
    },
    setTeamsSearchQuery: (q: string) => {
      teamsSearchQuery = q;
      renderTeams();
    },
    renderLeaderboard,
    renderTeams,
    renderCollection,
    renderStreak,
    renderJourney,
  };
}
