import { readdirSync, readFileSync } from 'node:fs';
import { Miniflare } from 'miniflare';
import { hashPassword } from '../../lib/auth';
import {
  createSellRequest,
  ensureNormalizedData,
} from '../../lib/marketplace-store';
import type { Car } from '../../lib/marketplace/types';

const origin = new URL(
  process.env.JFCARS_TEST_ORIGIN ?? 'http://127.0.0.1:3274',
);
const modules = readdirSync('dist/server', {
  recursive: true,
  encoding: 'utf8',
}).filter((path) => /\.m?js$/.test(path) && path !== 'index.js');
const mail = new Map<string, string>();
const mf = new Miniflare({
  host: origin.hostname,
  port: Number(origin.port),
  modulesRoot: 'dist/server',
  modules: ['index.js', ...modules].map((path) => ({
    type: 'ESModule',
    path: `dist/server/${path}`,
  })),
  compatibilityDate: '2026-05-15',
  compatibilityFlags: ['nodejs_compat'],
  d1Databases: ['DB'],
  r2Buckets: ['MEDIA'],
  assets: { directory: 'dist/client', routerConfig: { has_user_worker: true } },
  bindings: {
    JFCARS_PUBLIC_URL: origin.origin,
    JFCARS_WHATSAPP_NUMBER: '+12025550123',
    JFCARS_CLIENT_IP_SOURCE: 'nginx',
    RESEND_API_KEY: 'browser-test-fixture',
    JFCARS_FROM_EMAIL: 'JFcars <fixture@example.test>',
    JFCARS_UMAMI_WEBSITE_ID: '8cb9318a-e526-4eb0-9f23-f3a28f9eee50',
  },
  outboundService: async (request) => {
    if (request.url !== 'https://api.resend.com/emails')
      return new Response('External services are disabled in this test', {
        status: 503,
      });
    const message = (await request.json()) as { text: string; to: string[] };
    const url = message.text.match(
      /http:\/\/127\.0\.0\.1:\d+\/api\/auth\/verify\?\S+/,
    )?.[0];
    if (url) mail.set(message.to[0], url);
    return Response.json({ id: 'test-delivery' });
  },
});

async function seed() {
  const db = await mf.getD1Database('DB');
  for (const file of readdirSync('drizzle')
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    const statements = readFileSync(`drizzle/${file}`, 'utf8')
      .split('--> statement-breakpoint')
      .map((statement) => statement.trim())
      .filter(Boolean);
    await db.batch(statements.map((statement) => db.prepare(statement)));
  }
  await ensureNormalizedData(db);
  for (const [id, role] of [
    ['staff', 'admin'],
    ['buyer', 'user'],
    ['seller', 'user'],
  ]) {
    const credentials = await hashPassword('browser-tests-only-2026');
    await db
      .prepare(`INSERT INTO auth_users (id, email, name, password_hash,
      password_salt, password_iterations, role, email_verified_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`)
      .bind(
        id,
        `${id}@example.test`,
        `Test ${id}`,
        credentials.hash,
        credentials.salt,
        credentials.iterations,
        role,
      )
      .run();
  }
  await db
    .prepare(`INSERT INTO vehicles (id,make,model,year,price,mileage_km,fuel,body,origin,country,city)
    VALUES (9001,'Toyota','Fixture Hilux',2022,10000000,32000,'Diesel','Pickup','local','Cameroon','Douala'),
           (9002,'Volvo','Fixture XC40',2023,19000000,16000,'Electric','SUV','local','Cameroon','Douala')`)
    .run();
  await db
    .prepare(`INSERT INTO vehicle_media (vehicle_id,purpose,position,url) VALUES
    (9001,'card',0,'/jfcars-gallery-loading.webp'),(9002,'card',0,'/jfcars-central-africa-hero.webp')`)
    .run();
  const car: Car = {
    id: 9003,
    make: 'Honda',
    model: 'Fixture Jazz',
    year: 2020,
    price: 8000000,
    km: 50000,
    fuel: 'Petrol',
    body: 'Hatchback',
    location: 'Douala',
    image: '/jfcars-gallery-loading.webp',
    badge: '',
    origin: 'local',
    country: 'Cameroon',
    city: 'Douala',
    sellerType: 'Private',
    available: true,
  };
  if (
    !(await createSellRequest(
      db,
      'pending-fixture',
      'seller',
      car,
      'TESTCHASSIS9003',
    ))
  )
    throw new Error('Could not seed browser test listing');
}

try {
  await seed();
  const mailbox = (await import('node:http')).createServer(
    (request, response) => {
      const email =
        new URL(request.url ?? '/', origin).searchParams.get('email') || '';
      const url = mail.get(email);
      response.writeHead(url ? 200 : 404, {
        'Content-Type': 'application/json',
      });
      response.end(JSON.stringify({ url }));
    },
  );
  await new Promise<void>((resolve, reject) => {
    mailbox.once('error', reject);
    mailbox.listen(Number(origin.port) + 1, origin.hostname, resolve);
  });
  console.log(`JFcars browser tests listening at ${origin.origin}`);
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      mailbox.close();
      void mf.dispose();
    });
  }
} catch (error) {
  await mf.dispose();
  throw error;
}
