// Shared bet math and formatting for the dashboard and teams pages.
// Safe to import from client components (no data access here).

export type BetStats = {
  wins: number;
  losses: number;
  pushes: number;
  pnl: number;
};

export function winRate(stats: BetStats): number {
  const total = stats.wins + stats.losses;
  if (total === 0) return 0;
  return (stats.wins / total) * 100;
}

export function roi(stats: BetStats): number {
  const totalBets = stats.wins + stats.losses + stats.pushes;
  if (totalBets === 0) return 0;
  return (stats.pnl / (totalBets * 100)) * 100;
}

export const fmtInt = new Intl.NumberFormat("en-US");

export function formatPnL(pnl: number): string {
  const abs = fmtInt.format(Math.abs(Math.round(pnl)));
  return pnl >= 0 ? `+$${abs}` : `−$${abs}`;
}

export function formatRoi(r: number): string {
  const abs = Math.abs(r).toFixed(1);
  return r >= 0 ? `+${abs}%` : `−${abs}%`;
}

// Within ±0.5% ROI counts as break-even: too close to call at this sample size.
export const EVEN_BAND = 0.5;

export type Tone = "gain" | "loss" | "even";

export function toneOf(roiVal: number): Tone {
  if (roiVal >= EVEN_BAND) return "gain";
  if (roiVal <= -EVEN_BAND) return "loss";
  return "even";
}

export const TONE_ICON: Record<Tone, string> = { gain: "▲", loss: "▼", even: "●" };
export const TONE_TEXT: Record<Tone, string> = { gain: "profitable", loss: "losing", even: "about break-even" };

export function formatRecord(w: number, l: number, p = 0): string {
  return `${fmtInt.format(w)}–${fmtInt.format(l)}${p > 0 ? `–${fmtInt.format(p)}` : ""}`;
}
