'use client';

import { useStorefrontDictionary } from '@/components/jfcars/storefront-locale';

import { useEffect, useState, type SyntheticEvent } from 'react';
import {
  productUrl,
  sourceCurrencies,
  sourceMarkets,
  urgencies,
  type EBuyPage,
} from '@/lib/ebuy';
import type { Lang } from '@/lib/marketplace/types';
import { requestJson } from '../request-json';
import { EBuyStaffUpdate } from './StaffUpdate';
import { statusCopy } from '@/lib/ebuy-status-copy';
import {
  platformProductUrl,
  platformUnavailable,
  sourceMarketNames,
  type EBuyPlatform,
} from '@/lib/ebuy-platforms';
import { EBuyPlatformManager } from './PlatformManager';
import { EBuyQueueFilters } from './QueueFilters';
import { platformCopy } from './platform-copy';

const ebuyCopy = {
  en: [
    'Buy overseas with eBuy',
    'Sign in to request a quote',
    'Product name',
    'Product link',
    'Description',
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
  const dictionary = useStorefrontDictionary();
  const [
    title,
    login,
    product,
    link,
    description,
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
  const [page, setPage] = useState(1);
  const [pageData, setPageData] = useState<EBuyPage>({
    requests: [],
    hasNextPage: false,
  });
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(signedIn);
  const [filters, setFilters] = useState('');
  const [platforms, setPlatforms] = useState<EBuyPlatform[]>();
  const [platformError, setPlatformError] = useState(false);
  const [platformRefresh, setPlatformRefresh] = useState(0);
  const [platformId, setPlatformId] = useState('');
  const selectedPlatform = platforms?.find(({ id }) => id === platformId);
  const copy = platformCopy[lang];
  const platformUrl = '/api/ebuy/platforms' + (admin ? '?admin=1' : '');
  const url = admin ? '/api/ebuy?admin=1' : '/api/ebuy';
  const listUrl = `${url}${admin ? '&' : '?'}page=${page}${filters ? '&' + filters : ''}`;

  useEffect(() => {
    const controller = new AbortController();
    void requestJson<{ platforms: EBuyPlatform[] }>(
      platformUrl,
      undefined,
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) setPlatforms(data.platforms);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPlatformError(true);
      });
    return () => controller.abort();
  }, [platformUrl, platformRefresh]);
  const [pagesLabel, pageLabel] = {
    en: ['eBuy request pages', `Page ${page}`],
    fr: ['Pages des demandes eBuy', `Page ${page}`],
    es: ['Páginas de solicitudes eBuy', `Página ${page}`],
    pt: ['Páginas de pedidos eBuy', `Página ${page}`],
  }[lang];
  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    void requestJson<EBuyPage>(listUrl, undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setPageData(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(failure);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [signedIn, listUrl, refresh, failure]);

  function changePage(nextPage: number) {
    setError('');
    setLoading(true);
    setPageData((current) => ({
      ...current,
      requests: [],
      hasNextPage: false,
    }));
    setPage(nextPage);
  }

  function applyFilters(nextFilters: string) {
    if (filters === nextFilters && page === 1) return;
    setFilters(nextFilters);
    changePage(1);
  }

  async function save(body: object, form?: HTMLFormElement) {
    setError('');
    setBusy(true);
    try {
      await requestJson(url, body);
      if (form) {
        form.reset();
        setPlatformId('');
      }
      if (form && page !== 1) changePage(1);
      else {
        setLoading(true);
        setRefresh((version) => version + 1);
      }
    } catch (problem) {
      if (
        form &&
        problem instanceof Error &&
        problem.message === platformUnavailable
      ) {
        setError(copy.mismatch);
        setPlatformRefresh((version) => version + 1);
      } else {
        setError(admin && problem instanceof Error ? problem.message : failure);
      }
    } finally {
      setBusy(false);
    }
  }

  function submitRequest(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const productLink = data.get('productUrl');
    if (
      !selectedPlatform ||
      typeof productLink !== 'string' ||
      !platformProductUrl(productLink, selectedPlatform.domain)
    ) {
      setError(copy.mismatch);
      return;
    }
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
      {platformError && (
        <div className="operations-actions">
          <p role="alert">{copy.failure}</p>
          <button
            type="button"
            onClick={() => {
              setPlatformError(false);
              setPlatformRefresh((version) => version + 1);
            }}
          >
            {copy.retry}
          </button>
        </div>
      )}
      {!admin && platforms?.length === 0 && <p>{copy.none}</p>}
      {!signedIn ? (
        <>
          {!!platforms?.length && (
            <div className="operations-card">
              <h3>{copy.list}</h3>
              {sourceMarkets.map((item) => {
                const names = platforms
                  .filter((platform) => platform.market === item)
                  .map(({ name }) => name);
                return (
                  names.length > 0 && (
                    <p key={item}>
                      <strong>{sourceMarketNames[item][lang]}</strong> ·{' '}
                      {names.join(', ')}
                    </p>
                  )
                );
              })}
            </div>
          )}
          <button className="dialog-primary" onClick={signIn}>
            {login}
          </button>
        </>
      ) : (
        <>
          {admin && (
            <>
              {platforms && (
                <EBuyPlatformManager
                  platforms={platforms}
                  onSave={setPlatforms}
                />
              )}
              <EBuyQueueFilters
                queue={pageData.queue}
                platforms={platforms ?? []}
                onApply={applyFilters}
              />
            </>
          )}
          {!admin && !!platforms?.length && (
            <form className="operations-form" onSubmit={submitRequest}>
              <label>
                {copy.label}
                <select
                  name="platformId"
                  required
                  value={selectedPlatform?.id ?? ''}
                  onChange={(event) => {
                    setPlatformId(event.target.value);
                    setError('');
                  }}
                >
                  <option value="">{copy.choose}</option>
                  {sourceMarkets.map((item) => {
                    const available = platforms.filter(
                      (platform) => platform.market === item,
                    );
                    return (
                      available.length > 0 && (
                        <optgroup
                          key={item}
                          label={sourceMarketNames[item][lang]}
                        >
                          {available.map((platform) => (
                            <option key={platform.id} value={platform.id}>
                              {platform.name} · {platform.domain}
                            </option>
                          ))}
                        </optgroup>
                      )
                    );
                  })}
                </select>
              </label>
              <label>
                {product}
                <input name="productName" maxLength={150} required />
              </label>
              <label>
                {link}
                <input name="productUrl" type="url" maxLength={2048} required />
                <small>{copy.help}</small>
              </label>
              <label className="operations-wide">
                {description}
                <textarea name="description" maxLength={2000} required />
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
                <select
                  key={selectedPlatform?.id}
                  name="currency"
                  defaultValue={selectedPlatform?.currency}
                >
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
              <button className="dialog-primary" disabled={busy || loading}>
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
            {!loading && !pageData.requests.length && !error && (
              <p>
                {admin && filters ? 'No requests match these filters.' : empty}
              </p>
            )}
            {pageData.requests.map((item) => {
              const safeLink = productUrl(item.product_url);
              const marketName = sourceMarkets.find(
                (value) => value === item.source_market,
              );
              const reviewDue =
                Date.parse(item.created_at.replace(' ', 'T') + 'Z') +
                86_400_000;
              return (
                <article className="operations-card" key={item.id}>
                  <h3>{item.product_name}</h3>
                  <p>
                    {statusCopy[item.status][lang]} ·{' '}
                    {marketName
                      ? sourceMarketNames[marketName][lang]
                      : item.source_market}{' '}
                    · {item.platform_name && `${item.platform_name} · `}
                    {item.destination}
                  </p>
                  {item.customer_email && (
                    <p>
                      <a
                        href={`mailto:${encodeURIComponent(item.customer_email)}`}
                      >
                        {item.customer_email}
                      </a>
                    </p>
                  )}
                  {admin && (
                    <p className="ebuy-request-id">Request ID · {item.id}</p>
                  )}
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
                      {item.overdue === 1 && (
                        <strong className="ebuy-overdue">Overdue · </strong>
                      )}
                      {due} · {new Date(reviewDue).toLocaleString(lang)}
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
                        <button
                          className="dialog-primary"
                          disabled={busy || loading}
                        >
                          {approve}
                        </button>
                        <button
                          type="button"
                          disabled={busy || loading}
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
                    <EBuyStaffUpdate
                      key={item.last_event_id}
                      item={item}
                      busy={busy || loading}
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
          {(page > 1 || pageData.hasNextPage) && (
            <nav
              className="operations-actions ebuy-pagination"
              aria-label={pagesLabel}
            >
              <button
                type="button"
                disabled={page === 1 || busy || loading}
                onClick={() => changePage(page - 1)}
              >
                {dictionary.accessibilityCopy.previousPage}
              </button>
              <output>{pageLabel}</output>
              <button
                type="button"
                disabled={!pageData.hasNextPage || busy || loading}
                onClick={() => changePage(page + 1)}
              >
                {dictionary.accessibilityCopy.nextPage}
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
