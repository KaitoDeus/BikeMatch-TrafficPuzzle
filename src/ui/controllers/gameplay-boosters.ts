import type { SoundEffects } from '../../audio/sfx.ts';
import {
  applyMagnet,
  cloneState,
  getRemainingBikeCount,
  shuffleBoardColors,
  stashDockToReserve,
} from '../../core/engine.ts';
import type { GameState } from '../../core/types.ts';
import type { GameCanvasView } from '../../render/game-view.ts';
import type { BoosterKind, PlayerProfile } from '../../state/player-profile.ts';
import { recordDailyQuestProgress } from '../../state/progression.ts';
import { BOOSTER_COIN_COST } from '../screens/shop.ts';

export interface BoosterExecContext {
  state: GameState;
  undoStack: GameState[];
  view: GameCanvasView;
  sfx: SoundEffects;
  profile: PlayerProfile;
  btnUndo: HTMLButtonElement;
  consumeBoosterOrCoins: (kind: BoosterKind, fallbackCoinCost: number) => boolean;
  setStatusLine: (message: string, tone?: 'normal' | 'warn' | 'hint') => void;
  showToast: (msg: string) => void;
  persistAndSyncProfile: () => void;
  syncGameplayHud: () => void;
  scheduleEndModal: (finalState: GameState) => void;
}

export function executeShuffleBooster(ctx: BoosterExecContext): GameState | null {
  if (ctx.state.status !== 'playing' || ctx.view.isInputLocked()) return null;
  if (getRemainingBikeCount(ctx.state) <= 1) return null;

  const prev = cloneState(ctx.state);
  const shuffled = shuffleBoardColors(ctx.state);
  if (!shuffled) return null;
  if (!ctx.consumeBoosterOrCoins('shuffle', BOOSTER_COIN_COST.shuffle)) return null;

  ctx.undoStack.push(prev);
  recordDailyQuestProgress(ctx.profile, 'useBoosters', 1);
  ctx.persistAndSyncProfile();
  ctx.view.animateShuffle(shuffled);
  ctx.setStatusLine('Shuffled remaining bike colors on the board and tunnels!', 'hint');
  return shuffled;
}

export function executeReserveBooster(ctx: BoosterExecContext): GameState | null {
  if (ctx.state.status !== 'playing' || ctx.view.isInputLocked()) return null;
  if (ctx.state.dock.length === 0) {
    ctx.showToast('Dock is empty!');
    return null;
  }
  if ((ctx.state.reserve?.length ?? 0) >= 3) {
    ctx.showToast('Reserve row is full (3/3)!');
    return null;
  }

  const prev = cloneState(ctx.state);
  const res = stashDockToReserve(ctx.state);
  if (!res) return null;
  if (!ctx.consumeBoosterOrCoins('reserve', BOOSTER_COIN_COST.reserve)) return null;

  ctx.undoStack.push(prev);
  ctx.btnUndo.classList.remove('pulse-attention');
  recordDailyQuestProgress(ctx.profile, 'useBoosters', 1);
  ctx.persistAndSyncProfile();
  ctx.view.setState(res.nextState, true);
  ctx.sfx.playBooster();
  ctx.showToast(`Stored ${res.stashedCount} bike(s) in Reserve row!`);
  return res.nextState;
}

export function executeMagnetBooster(ctx: BoosterExecContext): {
  nextState: GameState;
  clearUndo: boolean;
} | null {
  if (ctx.state.status !== 'playing' || ctx.view.isInputLocked()) return null;

  const outcome = applyMagnet(ctx.state);
  if (!outcome) return null;
  if (!ctx.consumeBoosterOrCoins('magnet', BOOSTER_COIN_COST.magnet)) return null;

  ctx.btnUndo.classList.remove('pulse-attention');
  ctx.profile.coins += 15;
  recordDailyQuestProgress(ctx.profile, 'useBoosters', 1);
  recordDailyQuestProgress(ctx.profile, 'matches', 1);
  ctx.persistAndSyncProfile();
  ctx.view.animateMagnetOutcome(outcome);
  if (outcome.unlockedGarages && outcome.unlockedGarages.length > 0) ctx.sfx.playKeyUnlock();
  if (outcome.revealedBikeIds && outcome.revealedBikeIds.length > 0) ctx.sfx.playTarpReveal();
  ctx.setStatusLine('Magnet cleared a full color triplet (+15 Coins)!', 'hint');
  return { nextState: outcome.nextState, clearUndo: true };
}
