export const BEST_SCORE_STORAGE_KEY = "snake-best-score";

export function readBestScore(): number {
  try {
    const stored = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);

    if (stored === null) {
      return 0;
    }

    const parsed = Number(stored);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function writeBestScore(score: number) {
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage failures and keep the game playable.
  }
}