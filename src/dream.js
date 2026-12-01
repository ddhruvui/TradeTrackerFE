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

// Percent mode: each day the position (balance × leverage) earns profit%, and that profit
// is added to the balance itself, compounding: investment × (1 + leverage × profit/100)^days,
// to the cent. Leverage only sizes the position, as in dollar mode.
export function dreamPctAmount(investment, profitPct, days, leverage = 1) {
  const amount = investment * (1 + (leverage * profitPct) / 100) ** days;
  return Math.round(amount * 100) / 100;
}
