// Dream math: each day the profit is round((balance × leverage / shareCost) × profit per
// share), to the cent, and is added to the balance. That sum is the next day's balance,
// so the gains compound. Leverage only sizes the position; the balance stays your own.
export function dreamBalance(investment, shareCost, profit, days, leverage = 1) {
  let balance = investment;
  if (!(shareCost > 0)) return balance;
  for (let day = 0; day < days; day += 1) {
    const gain = Math.round(((balance * leverage) / shareCost) * profit * 100) / 100;
    balance = Math.round((balance + gain) * 100) / 100;
  }
  return balance;
}

export const DREAM_DAYS = Array.from({ length: 14 }, (_, i) => (i + 1) * 10); // 10 … 140
export const DREAM_PROFITS = Array.from({ length: 10 }, (_, i) => (i + 1) / 10); // 0.1 … 1.0
