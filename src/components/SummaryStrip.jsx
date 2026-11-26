import { fullDate, money, monthYear, pctArrow, signedMoney, weekdayDate } from '../format.js';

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

// The four realized-profit totals worked out by the backend (/api/summary), each also
// as a share of the amount invested. `summary` is null until the first load finishes;
// `failed` means it couldn't load.
export function SummaryStrip({ summary, today, failed }) {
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
