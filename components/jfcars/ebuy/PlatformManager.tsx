import { useState, type SyntheticEvent } from 'react';
import { sourceCurrencies, sourceMarkets } from '@/lib/ebuy';
import type { EBuyPlatform } from '@/lib/ebuy-platforms';
import { requestJson } from '../request-json';

type Props = {
  platforms: EBuyPlatform[];
  onSave: (platforms: EBuyPlatform[]) => void;
};

export function EBuyPlatformManager({ platforms, onSave }: Props) {
  const [editing, setEditing] = useState<EBuyPlatform | 'new'>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const selected = typeof editing === 'object' ? editing : undefined;

  function edit(platform: EBuyPlatform | 'new' | undefined) {
    setEditing(platform);
    setMessage('');
    setError('');
  }

  async function save(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    try {
      const result = await requestJson<{ platforms: EBuyPlatform[] }>(
        '/api/ebuy/platforms',
        {
          ...Object.fromEntries(fields),
          id: selected?.id,
          enabled: fields.has('enabled'),
        },
      );
      onSave(result.platforms);
      setEditing(undefined);
      setMessage('Platform saved.');
    } catch (problem) {
      setError(
        problem instanceof Error
          ? problem.message
          : 'Could not save the platform.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="operations-card ebuy-platform-manager">
      <summary>
        Manage sourcing platforms (
        {platforms.filter(({ enabled }) => enabled).length} active)
      </summary>
      <p>
        Active platforms accept new requests. Disabling one keeps its previous
        requests in the queue.
      </p>
      <ul className="ebuy-platform-list">
        {platforms.map((platform) => (
          <li key={platform.id}>
            <div>
              <strong>{platform.name}</strong>
              <div>
                {platform.market} · {platform.domain} · {platform.currency} ·{' '}
                {platform.enabled ? 'Active' : 'Disabled'}
              </div>
            </div>
            <button
              type="button"
              aria-label={`Edit ${platform.name}`}
              disabled={saving}
              onClick={() => edit(platform)}
            >
              Edit
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="dialog-primary"
        disabled={saving}
        onClick={() => edit('new')}
      >
        Add platform
      </button>
      {editing && (
        <form
          key={selected?.id ?? 'new'}
          className="operations-form"
          onSubmit={(event) => void save(event)}
        >
          <label>
            Platform name
            <input
              name="name"
              maxLength={80}
              defaultValue={selected?.name}
              required
            />
          </label>
          <label>
            Accepted domain
            <input
              name="domain"
              maxLength={253}
              defaultValue={selected?.domain}
              placeholder="example.com"
              required
            />
            <small>
              Use the product host. Its subdomains are accepted too.
            </small>
          </label>
          <label>
            Source market
            <select name="market" defaultValue={selected?.market}>
              {sourceMarkets.map((market) => (
                <option key={market}>{market}</option>
              ))}
            </select>
          </label>
          <label>
            Default currency
            <select name="currency" defaultValue={selected?.currency}>
              {sourceCurrencies.map((currency) => (
                <option key={currency}>{currency}</option>
              ))}
            </select>
          </label>
          <label className="operations-wide">
            <span>
              <input
                type="checkbox"
                name="enabled"
                defaultChecked={selected?.enabled ?? false}
              />{' '}
              Accept new requests
            </span>
          </label>
          <div className="operations-actions operations-wide">
            <button className="dialog-primary" disabled={saving}>
              Save platform
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => edit(undefined)}
            >
              Cancel edit
            </button>
          </div>
        </form>
      )}
      {message && <output>{message}</output>}
      {error && (
        <p role="alert" className="auth-error">
          {error}
        </p>
      )}
    </details>
  );
}
