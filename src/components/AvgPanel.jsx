import { useState } from 'react';
import { averageIn } from '../openGroups.js';
import { centsUp, money, qty } from '../format.js';
import { Field, SidePill } from './Controls.jsx';
import { Panel } from './Panel.jsx';

// What adding shares to a position at the stock's last price would do: those shares'
// cost and the new average per share. Only a calculation; nothing is saved.
export function AvgPanel({ group, lastPrice, onClose }) {
  const [sharesText, setSharesText] = useState('');
  const extra = Number(sharesText);
  const hasPrice = Number.isFinite(lastPrice);
  const result = sharesText === '' ? null : averageIn(group, extra, lastPrice);
  const error = hasPrice && sharesText !== '' && !(extra > 0) ? 'Enter a number of shares above 0.' : undefined;

  return (
    <Panel
      title={
        <>
          Average <span className="ticker">{group.symbol}</span>
        </>
      }
      titleExtra={<SidePill side={group.side} />}
      sub={`${qty(group.shares)} shares · break-even ${centsUp(group.finalAvg)} · last price ${
        hasPrice ? money(lastPrice) : '–'
      }`}
      cancelLabel="Close"
      onClose={onClose}
      onSubmit={(e) => e.preventDefault()}
    >
      {hasPrice ? (
        <>
          <Field id="avg-shares" label="Shares to add" error={error} help={`Bought at the last price, ${money(lastPrice)}.`}>
            <input
              id="avg-shares"
              className="input"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={sharesText}
              onChange={(e) => setSharesText(e.target.value)}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby="avg-shares-note"
              data-autofocus=""
            />
          </Field>

          <section className="box" aria-live="polite" aria-label="Average after adding shares">
            {result ? (
              <dl className="facts">
                <dt>
                  Price of {qty(extra)} shares ({qty(extra)} × {money(lastPrice)})
                </dt>
                <dd>{money(result.cost)}</dd>
                <dt>Shares after</dt>
                <dd>{qty(result.shares)}</dd>
                <dt className="facts__rule">Average cost per share</dt>
                <dd className="facts__rule">
                  <strong>{centsUp(result.average)}</strong>
                </dd>
              </dl>
            ) : (
              <p className="box__text">Type a number of shares to see the new average cost.</p>
            )}
            <p className="box__text" style={{ color: 'var(--muted)' }}>
              (shares × break-even + shares to add × last price) ÷ (shares + shares to add)
            </p>
          </section>
        </>
      ) : (
        <p className="box__text">There’s no last price for {group.symbol}, so there’s nothing to average with.</p>
      )}
    </Panel>
  );
}
