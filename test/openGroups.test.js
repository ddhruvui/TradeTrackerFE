import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  averageIn,
  closeAllToday,
  exitPrice,
  groupOpenTrades,
  investedRatio,
  openInvested,
} from '../src/openGroups.js';

const today = '2026-10-19';
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≉ ${expected}`);
const lot = (symbol, side, quantity, entryPrice, entryDate, margin = 0) => ({
  id: `${symbol}-${side}-${entryDate}`,
  symbol,
  side,
  quantity,
  entryPrice,
  entryDate,
  exitPrice: null,
  exitDate: null,
  margin,
});

test('open trades sort by ticker A→Z, buys before shorts, newest entry first', () => {
  const groups = groupOpenTrades(
    [
      lot('TSLA', 'short', 5, 200, '2026-10-17'),
      lot('AAPL', 'buy', 10, 100, '2026-10-15'),
      lot('AAPL', 'short', 5, 130, '2026-10-17'),
      lot('AAPL', 'buy', 30, 120, '2026-10-18'),
    ],
    today,
  );
  assert.deepEqual(
    groups.map((g) => `${g.symbol} ${g.side}: ${g.trades.map((t) => t.entryDate).join(', ')}`),
    ['AAPL buy: 2026-10-18, 2026-10-15', 'AAPL short: 2026-10-17', 'TSLA short: 2026-10-17'],
  );
});

test('averages are weighted by shares: 10 @ $100 and 30 @ $120 average $115', () => {
  // Typed margins keep the final amounts fixed: ($1,000 + $5 + $3,600 + $15) ÷ 40 shares.
  const [aapl] = groupOpenTrades(
    [lot('AAPL', 'buy', 10, 100, '2026-10-15', 5), lot('AAPL', 'buy', 30, 120, '2026-10-18', 15)],
    today,
  );
  assert.equal(aapl.shares, 40);
  near(aapl.avgValue, 115);
  near(aapl.finalAvg, 115.5);
  near(aapl.margin, 20);
});

test('a short’s final average takes the margin off, using the calculated margin when none is typed', () => {
  // roundup(5 × 3 days (Oct 17–19) × $130 × 6 / 36000, 2) = roundup($0.325) = $0.33: ($650 − $0.33) ÷ 5.
  const [short] = groupOpenTrades([lot('AAPL', 'short', 5, 130, '2026-10-17')], today);
  near(short.avgValue, 130);
  near(short.finalAvg, 129.934);
  near(short.margin, 0.33);
});

test('NVDA lots 60 @ $186.40 (Nov 2) and 25 @ $191.75 (Nov 6) on Nov 9: break-even $188.19', () => {
  const [nvda] = groupOpenTrades(
    [lot('NVDA', 'buy', 60, 186.4, '2026-11-02'), lot('NVDA', 'buy', 25, 191.75, '2026-11-06')],
    '2026-11-09',
  );
  near(nvda.margin, 18.12); // $14.92 + $3.20
  assert.equal(Math.ceil(Number((nvda.finalAvg * 100).toFixed(6))) / 100, 188.19);
});

test('a buy exits at break-even plus round(break-even ÷ 160 × 3): Dream at $160, ×1, $3, 1 day', () => {
  // Break-even 188.1832 shows as $188.19; 188.19 ÷ 160 × 3 = 3.5285… → $3.53.
  assert.equal(exitPrice('buy', 188.1832), 191.72);
  assert.equal(exitPrice('buy', 160), 163);
});

test('a short exits the same gain below break-even', () => {
  // 246.56 ÷ 160 × 3 = 4.623 → $4.62 below $246.56.
  assert.equal(exitPrice('short', 246.56), 241.94);
  assert.equal(exitPrice('short', 160), 157);
});

test('averaging in: 15 more NVDA at $192.77 cost $2,891.55; 100 shares at $188.877', () => {
  // Break-even 188.1832 shows as $188.19: (85 × 188.19 + 15 × 192.77) ÷ 100.
  const r = averageIn({ shares: 85, finalAvg: 188.1832 }, 15, 192.77);
  assert.equal(r.cost, 2891.55);
  assert.equal(r.shares, 100);
  near(r.average, 188.877);
});

test('averaging in works the same for a short and with fractional shares', () => {
  const r = averageIn({ shares: 10, finalAvg: 246.56 }, 2.5, 240);
  assert.equal(r.cost, 600);
  near(r.average, (2465.6 + 600) / 12.5);
});

test('averaging in needs a last price and a positive number of shares', () => {
  assert.equal(averageIn({ shares: 10, finalAvg: 100 }, 5, undefined), null);
  assert.equal(averageIn({ shares: 10, finalAvg: 100 }, 0, 90), null);
  assert.equal(averageIn({ shares: 10, finalAvg: 100 }, NaN, 90), null);
});

const pos = (symbol, side, shares, finalAvg) => ({ symbol, side, shares, finalAvg });

test('closing everything today sums each position against its exact break-even', () => {
  const groups = [
    pos('AAPL', 'buy', 40, 115.0125), // shown as $115.02; 40 × 118.50 − 4600.50 = 139.50
    pos('TSLA', 'short', 5, 198), // 990 − 5 × 190 = 40
    pos('NVDA', 'buy', 2, 50), // no last price
  ];
  assert.deepEqual(closeAllToday(groups, { AAPL: 118.5, TSLA: 190 }), { pnl: 179.5, priced: 2, unpriced: 1 });
});

test('closing everything today can be a loss, and is zero with nothing priced', () => {
  const groups = [pos('TSLA', 'short', 3, 100)];
  assert.deepEqual(closeAllToday(groups, { TSLA: 101.25 }), { pnl: -3.75, priced: 1, unpriced: 0 });
  assert.deepEqual(closeAllToday(groups, {}), { pnl: 0, priced: 0, unpriced: 1 });
  assert.deepEqual(closeAllToday([], {}), { pnl: 0, priced: 0, unpriced: 0 });
});

test('closing everything today uses the margin to date from grouped lots', () => {
  // 10 sh at $100 for 1 day: margin ROUNDUP(1000 × 6 / 36000, 2) = $0.17, so break-even is $100.017.
  const groups = groupOpenTrades([lot('AAPL', 'buy', 10, 100, today)], today);
  assert.deepEqual(closeAllToday(groups, { AAPL: 101 }), { pnl: 9.83, priced: 1, unpriced: 0 });
});

test('money in open positions is shares × average entry over every position', () => {
  const groups = [
    { symbol: 'AAPL', side: 'buy', shares: 40, avgValue: 115.0125 }, // 4600.50
    { symbol: 'TSLA', side: 'short', shares: 5, avgValue: 198 }, // 990
  ];
  assert.equal(openInvested(groups), 5590.5);
  assert.equal(openInvested([]), 0);
});

test('open positions against the amount invested: 1.25× to 1.5× is in range', () => {
  assert.deepEqual(investedRatio(13000, 10000), { ratio: 1.3, inRange: true, adjust: 0 });
  assert.deepEqual(investedRatio(12500, 10000), { ratio: 1.25, inRange: true, adjust: 0 });
  assert.deepEqual(investedRatio(15000, 10000), { ratio: 1.5, inRange: true, adjust: 0 });
  assert.deepEqual(investedRatio(10000, 10000), { ratio: 1, inRange: false, adjust: 2500 });
  assert.deepEqual(investedRatio(16000, 10000), { ratio: 1.6, inRange: false, adjust: -1000 });
  assert.equal(investedRatio(5000, 0), null);
});

test('a fixed $0 margin leaves break-even at the entry price, for buys and shorts', () => {
  for (const side of ['buy', 'short']) {
    const zero = { ...lot('ZERO', side, 10, 100, '2026-09-01'), fixedMargin: true };
    const [group] = groupOpenTrades([zero], today);
    assert.equal(group.margin, 0);
    assert.equal(group.finalAvg, 100);
    assert.equal(closeAllToday([group], { ZERO: 100 }).pnl, 0);
  }
});
