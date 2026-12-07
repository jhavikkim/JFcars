'use client';

import { useEffect, useState, type SyntheticEvent } from 'react';
import {
  adminTransitions,
  productUrl,
  sourceCurrencies,
  sourceMarkets,
  urgencies,
  type EBuyRequest,
  type EBuyStatus,
} from '@/lib/ebuy';
import type { Lang } from '@/lib/marketplace/types';

const ebuyCopy = {
  en: [
    'Buy overseas with eBuy',
    'Sign in to request a quote',
    'Product name',
    'Product link',
    'Description',
    'Source market',
    'Listed price',
    'Currency',
    'Delivery city and country',
    'Urgency',
    'Request a quote',
    'Your requests',
    'No requests yet.',
    'Approve quote',
    'Decline quote',
    'Tracking reference',
    'Update history',
    'Could not save or load your request. Try again.',
  ],
  fr: [
    'Achetez à l’étranger avec eBuy',
    'Connectez-vous pour demander un devis',
    'Nom du produit',
    'Lien du produit',
    'Description',
    'Marché d’origine',
    'Prix affiché',
    'Devise',
    'Ville et pays de livraison',
    'Urgence',
    'Demander un devis',
    'Vos demandes',
    'Aucune demande.',
    'Accepter le devis',
    'Refuser le devis',
    'Référence de suivi',
    'Historique',
    'Impossible de charger ou d’enregistrer la demande. Réessayez.',
  ],
  es: [
    'Compra en el extranjero con eBuy',
    'Inicia sesión para pedir un presupuesto',
    'Nombre del producto',
    'Enlace del producto',
    'Descripción',
    'Mercado de origen',
    'Precio anunciado',
    'Moneda',
    'Ciudad y país de entrega',
    'Urgencia',
    'Pedir presupuesto',
    'Tus solicitudes',
    'Todavía no hay solicitudes.',
    'Aceptar presupuesto',
    'Rechazar presupuesto',
    'Referencia de seguimiento',
    'Historial',
    'No se pudo cargar o guardar la solicitud. Inténtalo de nuevo.',
  ],
  pt: [
    'Compre no estrangeiro com eBuy',
    'Inicie sessão para pedir um orçamento',
    'Nome do produto',
    'Ligação do produto',
    'Descrição',
    'Mercado de origem',
    'Preço anunciado',
    'Moeda',
    'Cidade e país de entrega',
    'Urgência',
    'Pedir orçamento',
    'Os seus pedidos',
    'Ainda não há pedidos.',
    'Aceitar orçamento',
    'Recusar orçamento',
    'Referência de rastreio',
    'Histórico',
    'Não foi possível carregar ou guardar o pedido. Tente novamente.',
  ],
};

const statusCopy: Record<EBuyStatus, Record<Lang, string>> = {
  submitted: { en: 'Submitted', fr: 'Reçue', es: 'Recibida', pt: 'Recebido' },
  unavailable: {
    en: 'Product unavailable',
    fr: 'Produit indisponible',
    es: 'Producto no disponible',
    pt: 'Produto indisponível',
  },
  quoted: {
    en: 'Quote available',
    fr: 'Devis disponible',
    es: 'Presupuesto disponible',
    pt: 'Orçamento disponível',
  },
  approved: { en: 'Approved', fr: 'Acceptée', es: 'Aprobada', pt: 'Aprovado' },
  declined: { en: 'Declined', fr: 'Refusée', es: 'Rechazada', pt: 'Recusado' },
  purchased: { en: 'Purchased', fr: 'Achetée', es: 'Comprada', pt: 'Comprado' },
  shipped: { en: 'Shipped', fr: 'Expédiée', es: 'Enviada', pt: 'Expedido' },
  delivered: { en: 'Delivered', fr: 'Livrée', es: 'Entregada', pt: 'Entregue' },
  cancelled: {
    en: 'Cancelled',
    fr: 'Annulée',
    es: 'Cancelada',
    pt: 'Cancelado',
  },
};

const quoteCopy = {
  en: [
    'JFcars checks availability and the current price within 24 hours. Your quote covers the goods and shipping to your destination.',
    'Customs charges are excluded and paid by the customer.',
    'Goods',
    'Shipping',
    'Goods + shipping',
    'I understand that I pay any customs charges.',
    'Review due',
  ],
  fr: [
    'JFcars vérifie la disponibilité et le prix actuel sous 24 heures. Le devis couvre les produits et le transport jusqu’à destination.',
    'Les frais de douane sont exclus et à la charge du client.',
    'Produits',
    'Transport',
    'Produits + transport',
    'Je comprends que les frais de douane sont à ma charge.',
    'Vérification avant le',
  ],
  es: [
    'JFcars comprueba la disponibilidad y el precio actual en un plazo de 24 horas. El presupuesto incluye los productos y el envío a destino.',
    'Los gastos de aduana quedan excluidos y corren a cargo del cliente.',
    'Productos',
    'Envío',
    'Productos + envío',
    'Entiendo que debo pagar los gastos de aduana.',
    'Revisión antes del',
  ],
  pt: [
    'A JFcars verifica a disponibilidade e o preço atual no prazo de 24 horas. O orçamento inclui os produtos e o transporte até ao destino.',
    'Os encargos aduaneiros estão excluídos e são pagos pelo cliente.',
    'Produtos',
    'Transporte',
    'Produtos + transporte',
    'Compreendo que os encargos aduaneiros são da minha responsabilidade.',
    'Verificação até',
  ],
};

const urgencyCopy = {
  en: ['Flexible', 'Soon', 'Urgent'],
  fr: ['Flexible', 'Bientôt', 'Urgent'],
  es: ['Flexible', 'Pronto', 'Urgente'],
  pt: ['Flexível', 'Em breve', 'Urgente'],
};

async function api<T>(
  url: string,
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(
    url,
    body
      ? {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
          signal,
        }
      : { cache: 'no-store', signal },
  );
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(data?.error || 'Request failed');
  }
  return response.json() as Promise<T>;
}

export function EBuyPanel({
  lang,
  signedIn,
  signIn,
  admin = false,
}: {
  lang: Lang;
  signedIn: boolean;
  signIn?: () => void;
  admin?: boolean;
}) {
  const [
    title,
    login,
    product,
    link,
    description,
    market,
    price,
    currency,
    destination,
    urgency,
    submit,
    yours,
    empty,
    approve,
    decline,
    tracking,
    history,
    failure,
  ] = ebuyCopy[lang];
  const [intro, customs, goods, shipping, total, customsAcceptance, due] =
    quoteCopy[lang];
  const [requests, setRequests] = useState<EBuyRequest[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(signedIn);
  const url = admin ? '/api/ebuy?admin=1' : '/api/ebuy';
  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    void api<{ requests: EBuyRequest[] }>(url, undefined, controller.signal)
      .then((data) => setRequests(data.requests))
      .catch(() => {
        if (!controller.signal.aborted) setError(failure);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [signedIn, url, failure]);

  async function save(body: object, form?: HTMLFormElement) {
    setError('');
    setBusy(true);
    try {
      await api(url, body);
      form?.reset();
      setRequests((await api<{ requests: EBuyRequest[] }>(url)).requests);
    } catch (problem) {
      setError(admin && problem instanceof Error ? problem.message : failure);
    } finally {
      setBusy(false);
    }
  }

  function submitRequest(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void save(
      {
        ...Object.fromEntries(data),
        action: 'submit',
        amount: Number(data.get('amount')),
      },
      form,
    );
  }

  return (
    <section className={admin ? 'operations' : 'operations ebuy-page'}>
      <h2>{admin ? 'eBuy requests' : title}</h2>
      {!admin && (
        <>
          <p>{intro}</p>
          <p>{customs}</p>
        </>
      )}
      {!signedIn ? (
        <button className="dialog-primary" onClick={signIn}>
          {login}
        </button>
      ) : (
        <>
          {!admin && (
            <form className="operations-form" onSubmit={submitRequest}>
              <label>
                {product}
                <input name="productName" maxLength={150} required />
              </label>
              <label>
                {link}
                <input name="productUrl" type="url" maxLength={2048} required />
              </label>
              <label className="operations-wide">
                {description}
                <textarea name="description" maxLength={2000} required />
              </label>
              <label>
                {market}
                <select name="market">
                  {sourceMarkets.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
              <label>
                {price}
                <input
                  name="amount"
                  type="number"
                  min="0.01"
                  max="1000000000"
                  step="any"
                  required
                />
              </label>
              <label>
                {currency}
                <select name="currency">
                  {sourceCurrencies.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
              <label>
                {destination}
                <input name="destination" maxLength={200} required />
              </label>
              <label>
                {urgency}
                <select name="urgency">
                  {urgencies.map((item, index) => (
                    <option value={item} key={item}>
                      {urgencyCopy[lang][index]}
                    </option>
                  ))}
                </select>
              </label>
              <button className="dialog-primary" disabled={busy}>
                {submit}
              </button>
            </form>
          )}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          {!admin && <h3>{yours}</h3>}
          <div aria-busy={loading}>
            {!loading && !requests.length && !error && <p>{empty}</p>}
            {requests.map((item) => {
              const safeLink = productUrl(item.product_url);
              return (
                <article className="operations-card" key={item.id}>
                  <h3>{item.product_name}</h3>
                  <p>
                    {statusCopy[item.status][lang]} · {item.source_market} ·{' '}
                    {item.destination}
                  </p>
                  {item.customer_email && <p>{item.customer_email}</p>}
                  <p>{item.description}</p>
                  {safeLink && (
                    <a
                      href={safeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {link} · {item.source_amount} {item.source_currency}
                    </a>
                  )}
                  {item.status === 'submitted' && (
                    <p>
                      {due} ·{' '}
                      {new Date(
                        Date.parse(item.created_at.replace(' ', 'T') + 'Z') +
                          86_400_000,
                      ).toLocaleString(lang)}
                    </p>
                  )}
                  {item.quote_xaf !== null && (
                    <p>
                      {goods} · {item.goods_xaf?.toLocaleString(lang)} XAF
                      <br />
                      {shipping} · {item.shipping_xaf?.toLocaleString(lang)} XAF
                      <br />
                      <strong>
                        {total} · {item.quote_xaf.toLocaleString(lang)} XAF
                      </strong>
                      <br />
                      {customs}
                      <br />
                      {item.quote_details}
                    </p>
                  )}
                  {item.status === 'unavailable' && <p>{item.quote_details}</p>}
                  {item.tracking_reference && (
                    <p>
                      {tracking} · {item.tracking_reference}
                    </p>
                  )}
                  {!admin && item.status === 'quoted' && (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        void save({
                          action: 'decide',
                          id: item.id,
                          eventId: item.last_event_id,
                          status: 'approved',
                          customsAccepted: new FormData(
                            event.currentTarget,
                          ).has('customsAccepted'),
                        });
                      }}
                    >
                      <label>
                        <input
                          type="checkbox"
                          name="customsAccepted"
                          required
                        />{' '}
                        {customsAcceptance}
                      </label>
                      <div className="operations-actions">
                        <button className="dialog-primary" disabled={busy}>
                          {approve}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void save({
                              action: 'decide',
                              id: item.id,
                              eventId: item.last_event_id,
                              status: 'declined',
                            })
                          }
                        >
                          {decline}
                        </button>
                      </div>
                    </form>
                  )}
                  {admin && (
                    <StaffUpdate
                      key={item.last_event_id}
                      item={item}
                      busy={busy}
                      save={save}
                    />
                  )}
                  <details>
                    <summary>{history}</summary>
                    <ol>
                      {item.events.map((event, index) => (
                        <li key={index}>
                          {event.created_at.slice(0, 10)} ·{' '}
                          {statusCopy[event.status][lang]}
                          {event.details && ` · ${event.details}`}
                        </li>
                      ))}
                    </ol>
                  </details>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

function StaffUpdate({
  item,
  busy,
  save,
}: {
  item: EBuyRequest;
  busy: boolean;
  save: (body: object) => Promise<void>;
}) {
  const options = adminTransitions[item.status];
  const [status, setStatus] = useState(options?.[0] ?? '');
  if (!options) return null;
  return (
    <form
      className="operations-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void save({
          action: 'staff-update',
          id: item.id,
          eventId: item.last_event_id,
          status,
          goodsXaf: Number(data.get('goods')),
          shippingXaf: Number(data.get('shipping')),
          availabilityConfirmed: data.has('availabilityConfirmed'),
          details: data.get('details'),
          tracking: data.get('tracking'),
        });
      }}
    >
      <label>
        Next status
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value as EBuyStatus)}
        >
          {options.map((value) => (
            <option key={value} value={value}>
              {value === 'quoted' ? 'Publish quote' : statusCopy[value].en}
            </option>
          ))}
        </select>
      </label>
      {status === 'quoted' && (
        <>
          <label>
            Confirmed goods price in XAF
            <input
              name="goods"
              type="number"
              min="1"
              step="1"
              defaultValue={item.goods_xaf ?? ''}
              required
            />
          </label>
          <label>
            Shipping to destination in XAF
            <input
              name="shipping"
              type="number"
              min="0"
              step="1"
              defaultValue={item.shipping_xaf ?? ''}
              required
            />
          </label>
          <label className="operations-wide">
            Estimated delivery and quote notes
            <textarea
              name="details"
              maxLength={2000}
              defaultValue={item.quote_details ?? ''}
              required
            />
          </label>
          <div className="operations-wide">
            <label>
              <span>
                <input type="checkbox" name="availabilityConfirmed" required />{' '}
                I checked availability and the current price.
              </span>
            </label>
            <p>Exclude customs charges. The customer pays them separately.</p>
          </div>
        </>
      )}
      {status === 'unavailable' && (
        <label className="operations-wide">
          Availability update
          <textarea name="details" required maxLength={2000} />
        </label>
      )}
      {status === 'shipped' && (
        <label>
          Tracking reference
          <input name="tracking" maxLength={200} required />
        </label>
      )}
      <button className="dialog-primary" disabled={busy}>
        Save update
      </button>
    </form>
  );
}

type Account = {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  disabled: number;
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
    void api<{ accounts?: Account[]; archive?: Archived[] }>(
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
      await api('/api/admin', body);
      const data = await api<{ accounts?: Account[]; archive?: Archived[] }>(
        url,
      );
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
