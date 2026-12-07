import { useEffect, useState } from 'react';
import { requestJson } from '../request-json';
import { telHref } from '@/lib/contact';

type Account = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: 'user' | 'admin';
  disabled: number;
  dealer_verified: number;
  email_verified_at: string | null;
};
type Archived = {
  id: string;
  title: string;
  archived_at: string;
  kind: 'part' | 'inquiry';
};

export function AdminRecords({
  view,
  onRestore,
}: {
  view: 'accounts' | 'archive';
  onRestore: () => void;
}) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [archive, setArchive] = useState<Archived[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const url = `/api/admin?view=${view}`;
  useEffect(() => {
    const controller = new AbortController();
    void requestJson<{ accounts?: Account[]; archive?: Archived[] }>(
      url,
      undefined,
      controller.signal,
    )
      .then((data) => {
        setAccounts(data.accounts ?? []);
        setArchive(data.archive ?? []);
        setLoaded(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load records.');
      });
    return () => controller.abort();
  }, [url]);

  async function save(body: object) {
    setBusy(true);
    setError('');
    try {
      await requestJson('/api/admin', body);
      const data = await requestJson<{
        accounts?: Account[];
        archive?: Archived[];
      }>(url);
      setAccounts(data.accounts ?? []);
      setArchive(data.archive ?? []);
      if (view === 'archive') onRestore();
    } catch (problem) {
      setError(
        problem instanceof Error
          ? problem.message
          : 'Could not save the change.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="operations">
      <h2>{view === 'accounts' ? 'User accounts' : 'Archived requests'}</h2>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {view === 'accounts'
        ? accounts.map((account) => (
            <form
              className="operations-form operations-card"
              key={`${account.id}:${account.disabled}:${account.role}`}
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void save({
                  action: 'account-update',
                  id: account.id,
                  role: data.get('role'),
                  disabled: data.get('enabled') !== 'true',
                });
              }}
            >
              <div className="operations-wide">
                <strong>{account.name}</strong>
                <br />
                {account.email} ·{' '}
                {account.email_verified_at ? 'Verified' : 'Unverified'}
                {account.phone && (
                  <>
                    <br />
                    <a href={telHref(account.phone)}>{account.phone}</a>
                  </>
                )}
              </div>
              <label>
                Role
                <select name="role" defaultValue={account.role}>
                  <option value="user">Customer</option>
                  <option value="admin" disabled={!account.email_verified_at}>
                    Administrator
                  </option>
                </select>
              </label>
              <label>
                Status
                <select
                  name="enabled"
                  defaultValue={account.disabled ? 'false' : 'true'}
                >
                  <option value="true">Enabled</option>
                  <option value="false">Disabled</option>
                </select>
              </label>
              <label>
                <span>Verified dealer</span>
                <input type="checkbox" checked={Boolean(account.dealer_verified)}
                  disabled={busy || Boolean(account.disabled) || !account.email_verified_at}
                  onChange={(event) => void save({
                    action: 'dealer-verification', id: account.id, verified: event.currentTarget.checked,
                  })}
                />
              </label>
              <button className="dialog-primary" disabled={busy}>
                Save account
              </button>
            </form>
          ))
        : archive.map((item) => (
            <article
              className="operations-card"
              key={`${item.kind}:${item.id}`}
            >
              <h3>{item.title}</h3>
              <p>
                {item.kind === 'part' ? 'Part request' : 'Seller inquiry'} ·{' '}
                {item.archived_at}
              </p>
              <button
                className="dialog-primary"
                disabled={busy}
                onClick={() =>
                  void save({ action: `${item.kind}-restore`, id: item.id })
                }
              >
                Restore
              </button>
            </article>
          ))}
      {loaded && !accounts.length && !archive.length && (
        <p>No records to show.</p>
      )}
    </section>
  );
}
