import { ensureDatabase, json, requestUser, sameOrigin } from '@/lib/site-db';
import { emailLanguage, notifyCustomer, publicSiteUrl } from '@/lib/email';
import { loadServerCatalog } from '@/lib/catalog';
import { createOrder } from '@/lib/marketplace-store';
import type { OrderItem } from '@/lib/marketplace/types';
import { readJsonObject } from '@/lib/request-body';
import { ListingUnavailableError } from '@/lib/listing-store';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: 'Request origin is not allowed' }, { status: 403 });
  const user = await requestUser(request);
  if (!user) return json({ error: 'Sign in required' }, { status: 401 });
  const identity = user;
  const parsed = await readJsonObject(request, 50_000);
  if (!parsed.ok)
    return json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.value;
  const requested = Array.isArray(body.items) ? body.items : [];
  const requestKey =
    typeof body.requestKey === 'string' &&
    /^[0-9a-f-]{36}$/i.test(body.requestKey)
      ? body.requestKey
      : undefined;
  if (requested.length > 20)
    return json(
      { error: 'A request can contain up to 20 items', code: 'too_many_items' },
      { status: 400 },
    );
  if (!requested.length)
    return json({ error: 'Order is empty' }, { status: 400 });
  const rentalDetails =
    body.rentalDetails && typeof body.rentalDetails === 'object'
      ? (body.rentalDetails as Record<string, unknown>)
      : null;
  const rentalStart =
    typeof rentalDetails?.startDate === 'string' ? rentalDetails.startDate : '';
  const rentalEnd =
    typeof rentalDetails?.endDate === 'string' ? rentalDetails.endDate : '';
  const rentalDayCount =
    /^\d{4}-\d{2}-\d{2}$/.test(rentalStart) &&
    /^\d{4}-\d{2}-\d{2}$/.test(rentalEnd)
      ? Math.ceil(
          (Date.parse(`${rentalEnd}T00:00:00Z`) -
            Date.parse(`${rentalStart}T00:00:00Z`)) /
            86_400_000,
        )
      : 0;
  const requestsRental = requested.some(
    (value) =>
      value &&
      typeof value === 'object' &&
      (value as Record<string, unknown>).kind === 'rent',
  );
  const today = new Date().toISOString().slice(0, 10);
  if (
    requestsRental &&
    (rentalDetails?.termsAccepted !== true ||
      rentalStart < today ||
      !Number.isFinite(rentalDayCount) ||
      rentalDayCount < 1 ||
      rentalDayCount > 60)
  )
    return json(
      { error: 'Valid rental details are required' },
      { status: 400 },
    );
  const id = crypto.randomUUID();
  try {
    const db = await ensureDatabase();
    const previousOrder = async () => {
      if (!requestKey) return null;
      const previous = await db
        .prepare(`SELECT id, items, total FROM orders
        WHERE user_id = ? AND request_key = ?`)
        .bind(identity.id, requestKey)
        .first<{ id: string; items: string; total: number }>();
      return (
        previous &&
        json({
          ok: true,
          orderId: previous.id,
          items: JSON.parse(previous.items),
          total: previous.total,
        })
      );
    };
    const previous = await previousOrder();
    if (previous) return previous;
    const catalog = await loadServerCatalog(db);
    const seen = new Set<string>();
    const unavailable: number[] = [];
    const items = requested.flatMap((value, index) => {
      if (!value || typeof value !== 'object') return [];
      const requestedItem = value as Record<string, unknown>;
      const carId = Math.round(Number(requestedItem.carId));
      const kind: OrderItem['kind'] =
        requestedItem.kind === 'rent' ? 'rent' : 'buy';
      const key = `${carId}:${kind}`;
      if (!Number.isFinite(carId) || seen.has(key)) return [];
      const car = catalog.find(
        (item) =>
          item.id === carId &&
          !item.hidden &&
          item.available !== false &&
          !item.listingReservedAt,
      );
      if (!car || !Number.isFinite(car.price) || car.price <= 0) {
        unavailable.push(index);
        return [];
      }
      if (
        kind === 'rent' &&
        (car.origin !== 'local' ||
          car.rentable !== true ||
          !Number.isFinite(car.dailyRate) ||
          Number(car.dailyRate) <= 0)
      ) {
        unavailable.push(index);
        return [];
      }
      seen.add(key);
      return [
        {
          carId,
          vehicle: `${car.make} ${car.model}`,
          kind,
          amount:
            kind === 'rent'
              ? Math.round(Number(car.dailyRate)) * rentalDayCount
              : Math.round(Number(car.price)),
          ...(kind === 'rent'
            ? {
                rentalStart,
                rentalEnd,
                rentalDays: rentalDayCount,
                pickup: car.city || car.location || 'Local pickup',
              }
            : {}),
        },
      ];
    });
    if (!items.length || items.length !== requested.length)
      return json(
        {
          error: 'One or more listings are unavailable',
          code: 'unavailable_items',
          unavailable,
        },
        { status: 409 },
      );
    const total = items.reduce((sum, item) => sum + item.amount, 0);
    try {
      await createOrder(
        db,
        {
          id,
          userId: identity.id,
          email: identity.email,
          items,
          total,
          requestKey,
        },
        true,
      );
    } catch (error) {
      const existing = await previousOrder();
      if (existing) return existing;
      if (error instanceof ListingUnavailableError)
        return json(
          {
            error: 'One or more listings are unavailable',
            code: 'unavailable_items',
          },
          { status: 409 },
        );
      throw error;
    }
    const [subject, confirmation] = {
      en: [
        'JFcars received your request',
        'Our team will review availability and contact you.',
      ],
      fr: [
        'JFcars a reçu votre demande',
        'Notre équipe vérifiera la disponibilité et vous contactera.',
      ],
      es: [
        'JFcars recibió tu solicitud',
        'Nuestro equipo comprobará la disponibilidad y se pondrá en contacto contigo.',
      ],
      pt: [
        'A JFcars recebeu o seu pedido',
        'A nossa equipa verificará a disponibilidade e entrará em contacto.',
      ],
    }[emailLanguage(body.language)];
    await notifyCustomer(
      identity.email,
      subject,
      `${confirmation}\n\n${items.map((item) => item.vehicle).join('\n')}\n\n${id}\n${publicSiteUrl()}`,
    );
    return json({ ok: true, orderId: id, items, total });
  } catch {
    return json({ error: 'Order service unavailable' }, { status: 503 });
  }
}
