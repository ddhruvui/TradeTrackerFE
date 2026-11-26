import { useRef, useState } from 'react';
import { investmentProblem } from '../checks.js';
import { Field, MoneyInput } from './Controls.jsx';
import { Panel } from './Panel.jsx';

// The one amount invested across every term. Every view's profit % is measured against it.
export function InvestmentPanel({ invested, onSave, onClose }) {
  const initial = String(invested ?? 0);
  const [amount, setAmount] = useState(initial);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState('');
  const ref = useRef(null);

  const problem = investmentProblem(amount);
  const shown = tried ? problem : '';

  async function save(event) {
    event.preventDefault();
    if (problem) {
      setTried(true);
      ref.current?.focus();
      return;
    }
    setBusy(true);
    setServerError('');
    try {
      await onSave(amount === '' ? 0 : Number(amount));
    } catch (err) {
      setServerError(err.message);
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Invested amount"
      sub="One amount across all terms. Profit % uses it in every view."
      dirty={amount !== initial}
      onClose={onClose}
      onSubmit={save}
      actions={
        <button type="submit" className="btn btn--primary btn--lg" disabled={busy}>
          {busy ? 'Saving…' : 'Save amount'}
        </button>
      }
    >
      <Field id="invest-amount" label="Invested" error={shown}>
        <MoneyInput
          id="invest-amount"
          inputRef={ref}
          value={amount}
          onChange={setAmount}
          onFocus={(e) => e.target.select()}
          invalid={Boolean(shown)}
          describedBy={shown ? 'invest-amount-note' : undefined}
          data-autofocus=""
        />
      </Field>

      {serverError && (
        <p className="form-error" role="alert">
          {serverError}
        </p>
      )}
    </Panel>
  );
}
