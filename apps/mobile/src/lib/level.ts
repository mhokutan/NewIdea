/** How full the level bar is (0 to 1). Level L starts at 25 x (L - 1)^2 points, the server's rule (services/api
 * levelFor); nextLevelAt is the server's own number. Before, the bar assumed 100 points per level and stayed empty. */
export function levelProgress(score: number, level: number, nextLevelAt: number): number {
  const from = 25 * (level - 1) ** 2, span = nextLevelAt - from;
  return span > 0 ? Math.min(1, Math.max(0, (score - from) / span)) : 0;
}
