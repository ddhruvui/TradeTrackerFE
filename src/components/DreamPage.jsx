import { useState } from 'react';
import { DREAM_DAYS, DREAM_PROFITS, dreamBalance } from '../dream.js';
import { money, pct2, price, qty } from '../format.js';
import { Field, MoneyInput } from './Controls.jsx';

const AFTER_TAX_KEEP = 0.6;

const toNumber = (text) => {
  const n = Number(text);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

// What-if page: no API, just the compounding table from four inputs. The multiplier
// sizes the shares (buying power); profit is added to the investment itself.
export function DreamPage() {
  const [investment, setInvestment] = useState('200000');
  const [shareCost, setShareCost] = useState('200');
  const [profit, setProfit] = useState('0.3');
  const [multiplier, setMultiplier] = useState('1.6');
  const [daysText, setDaysText] = useState('50');
  // Profit column under the mouse, so it lights up along with the hovered row.
  const [hoverCol, setHoverCol] = useState(null);
  // After tax: only the gain is taxed, and 60% of it is kept.
  const [afterTax, setAfterTax] = useState(false);

  const inv = toNumber(investment);
  const cost = toNumber(shareCost);
  const perShare = toNumber(profit);
  const lev = toNumber(multiplier);
  const shares = cost > 0 ? (inv * lev) / cost : 0;
  const isPicked = (p) => Math.abs(p - perShare) < 1e-9;
  // A profit per share that isn't one of the fixed columns (0.05, 0.25, 1.5…) gets its
  // own column, in order.
  const profits =
    perShare > 0 && !DREAM_PROFITS.some(isPicked)
      ? [...DREAM_PROFITS, perShare].sort((a, b) => a - b)
      : DREAM_PROFITS;
  // Same for days: a count that isn't one of the fixed rows (35, 7, 200…) gets its own
  // row, in order.
  const pickedDays = Math.floor(toNumber(daysText));
  const days =
    pickedDays > 0 && !DREAM_DAYS.includes(pickedDays)
      ? [...DREAM_DAYS, pickedDays].sort((a, b) => a - b)
      : DREAM_DAYS;
  const cellClass = (p, d) =>
    [isPicked(p) || d === pickedDays ? 'is-picked' : '', p === hoverCol ? 'is-col-hover' : '']
      .filter(Boolean)
      .join(' ') || undefined;
  const shown = (balance) => (afterTax ? (balance - inv) * AFTER_TAX_KEEP + inv : balance);

  return (
    <main className="main">
      <section aria-labelledby="dream-title">
        <div className="section-head">
          <h2 id="dream-title">Dream</h2>
          <span className="section-head__sub">
            Each day: round((balance × {lev} ÷ share cost) × profit per share) added to the balance; the sum is the next day’s balance
            {afterTax && '. After tax: 60% of the gain is kept'}
          </span>
          <div className="dream-tax">
            <span id="dream-tax-label">After Tax</span>
            <button
              type="button"
              className="switch"
              role="switch"
              aria-checked={afterTax}
              aria-labelledby="dream-tax-label"
              onClick={() => setAfterTax((on) => !on)}
            />
          </div>
        </div>
        <div className="dream-inputs">
          <Field id="dream-investment" label="Investment">
            <MoneyInput id="dream-investment" value={investment} onChange={setInvestment} />
          </Field>
          <Field id="dream-multiplier" label="Multiplier" help={`Shares bought with ${money(inv * lev)}`}>
            <div className="input-wrap">
              <span className="input-wrap__prefix" aria-hidden="true">
                ×
              </span>
              <input
                id="dream-multiplier"
                className="input"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.1"
                value={multiplier}
                onChange={(e) => setMultiplier(e.target.value)}
                aria-describedby="dream-multiplier-note"
              />
            </div>
          </Field>
          <Field id="dream-cost" label="Share cost">
            <MoneyInput id="dream-cost" value={shareCost} onChange={setShareCost} />
          </Field>
          <Field id="dream-profit" label="Profit per share">
            <MoneyInput id="dream-profit" value={profit} onChange={setProfit} step="0.01" />
          </Field>
          <Field id="dream-days" label="Days">
            <input
              id="dream-days"
              className="input"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={daysText}
              onChange={(e) => setDaysText(e.target.value)}
            />
          </Field>
        </div>
        <p className="dream-note num">
          Day 1: {qty(shares)} shares × {money(perShare)} = <strong>{money(shares * perShare)}</strong> → {money(dreamBalance(inv, cost, perShare, 1, lev))}
        </p>
      </section>

      <section className="board" aria-label="Balance after N days">
        <div className="dream-scroll">
          <table className="dream-table num" onMouseLeave={() => setHoverCol(null)}>
            <caption className="visually-hidden">Balance after N days, by profit per share</caption>
            <thead>
              <tr>
                <th scope="col" onMouseEnter={() => setHoverCol(null)}>
                  Days
                </th>
                {profits.map((p) => (
                  <th key={p} scope="col" className={cellClass(p)} onMouseEnter={() => setHoverCol(p)}>
                    {price(p)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d}>
                  <th
                    scope="row"
                    className={d === pickedDays ? 'is-picked' : undefined}
                    onMouseEnter={() => setHoverCol(null)}
                  >
                    {d}
                  </th>
                  {profits.map((p) => {
                    const balance = shown(dreamBalance(inv, cost, p, d, lev));
                    return (
                      <td key={p} className={cellClass(p, d)} onMouseEnter={() => setHoverCol(p)}>
                        {money(balance)}
                        <span className="dream-gain">({inv > 0 ? pct2(((balance - inv) / inv) * 100) : '–'})</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
