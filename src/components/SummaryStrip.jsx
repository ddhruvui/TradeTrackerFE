import { fullDate, money, monthYear, pctArrow, signedMoney, weekdayDate, wholeMoney } from '../format.js';
import { INVESTED_RANGE, investedRatio } from '../openGroups.js';

const tone = (n) => (n > 0 ? 'gain' : n < 0 ? 'loss' : 'flat');

function footnote({ count, margin }) {
  const trades = count === 0 ? 'No closed trades' : count === 1 ? '1 closed trade' : `${count} closed trades`;
  return margin > 0 ? `${trades} · ${money(margin)} margin` : trades;
}

function Skeleton() {
  return (
    <>
      <span className="sk" style={{ width: 120, height: 26 }} />
      <span className="sk" style={{ width: 90, height: 10 }} />
    </>
  );
}

function positions(n) {
  return n === 1 ? '1 open position' : `${n} open positions`;
}

// First card: what closing every open position in this term at its last price today
// would make (worked out here from break-even and last price; nothing is realized).
// `closeAll` is { pnl, priced, unpriced } from closeAllToday plus `open` (shares × avg
// entry over every open position, from openInvested); with it, the overall realized
// profit plus this, and the money in open positions against the amount invested, which
// should be 1.25× to 1.5× (red outside it). How much more or less to put in shows only
// with `allTerms`: the invested amount covers every term, so one term can't reach it.
function CloseAllCard({ closeAll, summary, failed, ready, allTerms }) {
  const { pnl, priced, unpriced, open = 0 } = closeAll;
  const exposure = investedRatio(open, summary?.invested);
  const [low, high] = INVESTED_RANGE;
  const hasOpen = priced + unpriced > 0;
  const pctOfInvested = summary?.invested > 0 ? (pnl * 100) / summary.invested : null;
  const withRealized = summary?.overall ? summary.overall.pnl + pnl : null;
  return (
    <article className="stat stat--close-all">
      <div>
        <h3 className="stat__label">If closed today</h3>
        <p className="stat__range">Every open position at its last price</p>
      </div>
      {!ready ? (
        failed ? (
          <>
            <p className="stat__value tone-flat">—</p>
            <p className="stat__foot">Unavailable</p>
          </>
        ) : (
          <Skeleton />
        )
      ) : (
        <>
          <p className={`stat__value tone-${tone(pnl)}`}>{signedMoney(pnl)}</p>
          {pctOfInvested != null && priced > 0 && (
            <p className="stat__share">
              <span className={`pct-chip tone-${tone(pctOfInvested)}`}>{pctArrow(pctOfInvested)}</span>
              <span className="stat__share-text">of invested</span>
            </p>
          )}
          <p className="stat__foot">
            {hasOpen ? positions(priced) : 'No open positions'}
            {exposure && hasOpen && (
              <>
                {' '}
                <span
                  className={`num ${exposure.inRange ? 'tone-gain' : 'tone-loss'}`}
                  title={`Shares × avg entry over every open position, against ${money(summary.invested)} invested (aim for ${low}×–${high}×)`}
                >
                  ({wholeMoney(open)} · {exposure.ratio.toFixed(2)}×)
                </span>
              </>
            )}
            {unpriced > 0 && ` · ${unpriced} without a last price`}
          </p>
          {allTerms && exposure && !exposure.inRange && (
            <p className="stat__foot">
              <span className="tone-loss">
                {exposure.adjust > 0
                  ? `Invest ${wholeMoney(exposure.adjust)} more to reach ${low}×`
                  : `Invest ${wholeMoney(-exposure.adjust)} less to get to ${high}×`}
              </span>
            </p>
          )}
          {withRealized != null && priced > 0 && (
            <p className="stat__foot" title="Overall realized profit plus closing everything today">
              Overall then <strong className={`num tone-${tone(withRealized)}`}>{signedMoney(withRealized)}</strong>
            </p>
          )}
        </>
      )}
    </article>
  );
}

// The four realized-profit totals worked out by the backend (/api/summary), each also
// as a share of the amount invested, after a card for closing everything today.
// `summary` is null until the first load finishes; `failed` means it couldn't load.
export function SummaryStrip({ summary, today, failed, closeAll, allTerms = true }) {
  const periods = [
    {
      key: 'week',
      label: 'This week',
      range: summary ? `${weekdayDate(summary.week.from)} – ${weekdayDate(summary.week.to)}` : 'Friday to Thursday',
    },
    { key: 'month', label: 'This month', range: monthYear(today) },
    { key: 'year', label: 'This year', range: `Jan 1 – today, ${today.slice(0, 4)}` },
    {
      key: 'overall',
      label: 'Overall',
      range: summary?.firstDate ? `Since ${fullDate(summary.firstDate)}` : 'All time',
    },
  ];
  return (
    <div className="summary">
      <CloseAllCard closeAll={closeAll} summary={summary} failed={failed} ready={Boolean(summary)} allTerms={allTerms} />
      {periods.map(({ key, label, range }) => {
        const period = summary?.[key];
        return (
          <article key={key} className="stat">
            <div>
              <h3 className="stat__label">{label}</h3>
              <p className="stat__range">{range}</p>
            </div>
            {period ? (
              <>
                <p className={`stat__value tone-${tone(period.pnl)}`}>{signedMoney(period.pnl)}</p>
                {period.pctOfInvestment != null && period.count > 0 && (
                  <p className="stat__share">
                    <span className={`pct-chip tone-${tone(period.pctOfInvestment)}`}>
                      {pctArrow(period.pctOfInvestment)}
                    </span>
                    <span className="stat__share-text">of invested</span>
                  </p>
                )}
                <p className="stat__foot">{footnote(period)}</p>
              </>
            ) : failed ? (
              <>
                <p className="stat__value tone-flat">—</p>
                <p className="stat__foot">Unavailable</p>
              </>
            ) : (
              <Skeleton />
            )}
          </article>
        );
      })}
    </div>
  );
}
