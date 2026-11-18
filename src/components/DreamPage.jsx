import { useState } from 'react';
import { DREAM_DAYS, DREAM_PROFITS, dreamBalance } from '../dream.js';
import { money, pct2, price, qty } from '../format.js';
import { Field, MoneyInput } from './Controls.jsx';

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

  return (
    <main className="main">
      <section aria-labelledby="dream-title">
        <div className="section-head">
          <h2 id="dream-title">Dream</h2>
          <span className="section-head__sub">
            Each day: round((balance × {lev} ÷ share cost) × profit per share) added to the balance; the sum is the next day’s balance
          </span>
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
        </div>
        <p className="dream-note num">
          Day 1: {qty(shares)} shares × {money(perShare)} = <strong>{money(shares * perShare)}</strong> → {money(dreamBalance(inv, cost, perShare, 1, lev))}
        </p>
      </section>

      <section className="board" aria-label="Balance after N days">
        <div className="dream-scroll">
          <table className="dream-table num">
            <caption className="visually-hidden">Balance after N days, by profit per share</caption>
            <thead>
              <tr>
                <th scope="col">Days</th>
                {profits.map((p) => (
                  <th key={p} scope="col" className={isPicked(p) ? 'is-picked' : undefined}>
                    {price(p)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DREAM_DAYS.map((days) => (
                <tr key={days}>
                  <th scope="row">{days}</th>
                  {profits.map((p) => {
                    const balance = dreamBalance(inv, cost, p, days, lev);
                    return (
                      <td key={p} className={isPicked(p) ? 'is-picked' : undefined}>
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
