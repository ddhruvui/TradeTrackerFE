import { dreamBalance } from './dream.js';
import { marginCharge } from './marginCharge.js';

// Open trades sorted by ticker A→Z (buys before shorts, newest entry first within each),
// then grouped by ticker and side. Buys and shorts of one ticker are averaged separately.
const newestFirst = (a, b) => (a < b ? 1 : a > b ? -1 : 0);
const createdMs = (trade) => (trade.createdAt ? new Date(trade.createdAt).getTime() : 0);

export function sortOpenByTicker(trades) {
  return [...trades].sort(
    (a, b) =>
      a.symbol.localeCompare(b.symbol) ||
      (a.side === b.side ? 0 : a.side === 'buy' ? -1 : 1) ||
      newestFirst(a.entryDate, b.entryDate) ||
      createdMs(b) - createdMs(a),
  );
}

// Share-weighted averages over a group's lots: the entry price (avgValue) and the final
// amount per share after margin charged (finalAvg), plus the lots' margin added up,
// worked out in whole cents.
function averages(trades, today) {
  let shares = 0;
  let totalCents = 0;
  let finalCents = 0;
  let marginCents = 0;
  for (const trade of trades) {
    const cents = Math.round(trade.quantity * trade.entryPrice * 100);
    const charged = Math.round(marginCharge(trade, today).amount * 100);
    shares += trade.quantity;
    totalCents += cents;
    marginCents += charged;
    finalCents += trade.side === 'short' ? cents - charged : cents + charged;
  }
  return {
    shares,
    avgValue: totalCents / 100 / shares,
    finalAvg: finalCents / 100 / shares,
    margin: marginCents / 100,
  };
}

// [{ symbol, side, trades, shares, avgValue, finalAvg, margin }], in display order.
export function groupOpenTrades(trades, today) {
  const groups = [];
  for (const trade of sortOpenByTicker(trades)) {
    const last = groups.at(-1);
    if (last && last.symbol === trade.symbol && last.side === trade.side) last.trades.push(trade);
    else groups.push({ symbol: trade.symbol, side: trade.side, trades: [trade] });
  }
  return groups.map((group) => ({ ...group, ...averages(group.trades, today) }));
}

// The exit price is the Dream page's amount with break-even (as shown, rounded up to the
// cent) as the investment: share cost $160, ×1, $3 profit per share, 1 day. That's
// break-even plus round(break-even ÷ 160 × 3, to the cent). A buy exits that gain above
// break-even; a short the same gain below it.
export const EXIT_DREAM = { shareCost: 160, multiplier: 1, profit: 3, days: 1 };

export function exitPrice(side, finalAvg) {
  const breakEven = Math.ceil(Number((finalAvg * 100).toFixed(6))) / 100;
  const { shareCost, multiplier, profit, days } = EXIT_DREAM;
  const target = dreamBalance(breakEven, shareCost, profit, days, multiplier);
  if (side !== 'short') return target;
  const gainCents = Math.round((target - breakEven) * 100);
  return (Math.round(breakEven * 100) - gainCents) / 100;
}

// Adding `extra` shares to a position at the last price: what they cost (extra × last
// price) and the new average per share,
// ((shares × break-even) + (extra × last price)) ÷ (shares + extra),
// with break-even as shown (rounded up to the cent). Null without a last price or a
// positive number of shares. Worked out in whole cents.
export function averageIn(group, extra, lastPrice) {
  if (!Number.isFinite(lastPrice) || !(extra > 0)) return null;
  const breakEvenCents = Math.ceil(Number((group.finalAvg * 100).toFixed(6)));
  const heldCents = Math.round(group.shares * breakEvenCents);
  const costCents = Math.round(extra * lastPrice * 100);
  const shares = group.shares + extra;
  return { cost: costCents / 100, shares, average: (heldCents + costCents) / 100 / shares };
}

// What closing every open position at its last price today would make: for a buy,
// shares × last price − (cost + margin); for a short, (proceeds − margin) − shares × last
// price. That's shares × (last − break-even), or (break-even − last) for a short, with
// the exact break-even rather than the one rounded up for display. Positions without a
// last price are left out and counted in `unpriced`. Worked out in whole cents.
export function closeAllToday(groups, lastPrices = {}) {
  let cents = 0;
  let priced = 0;
  let unpriced = 0;
  for (const group of groups) {
    const last = lastPrices[group.symbol];
    if (!Number.isFinite(last)) {
      unpriced += 1;
      continue;
    }
    const atLast = Math.round(group.shares * last * 100);
    const breakEven = Math.round(group.shares * group.finalAvg * 100);
    cents += group.side === 'short' ? breakEven - atLast : atLast - breakEven;
    priced += 1;
  }
  return { pnl: cents / 100, priced, unpriced };
}

// What's in the open positions now: shares × average entry price over every open
// position (buys and shorts alike, priced or not), in whole cents.
export function openInvested(groups) {
  let cents = 0;
  for (const group of groups) cents += Math.round(group.shares * group.avgValue * 100);
  return cents / 100;
}

// The open positions should hold 1.25× to 1.5× the amount invested.
export const INVESTED_RANGE = [1.25, 1.5];

// How the money in open positions compares with the amount invested: `ratio` (open ÷
// invested), whether it's within INVESTED_RANGE, and `adjust`, how much more (positive)
// or less (negative) to put in to reach the nearest end of the range (0 when within it).
// Null when nothing is invested.
export function investedRatio(open, invested) {
  if (!(invested > 0)) return null;
  const [low, high] = INVESTED_RANGE;
  const ratio = open / invested;
  const toCents = (n) => Math.round(n * 100) / 100;
  if (ratio < low) return { ratio, inRange: false, adjust: toCents(low * invested - open) };
  if (ratio > high) return { ratio, inRange: false, adjust: toCents(high * invested - open) };
  return { ratio, inRange: true, adjust: 0 };
}
