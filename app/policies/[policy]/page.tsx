import { flowCopy } from '@/components/jfcars/config';
import { JFCARS_EMAILS } from '@/lib/brand';
import { policyCopy } from '@/lib/policy-copy';
import { notFound } from 'next/navigation';

export default async function PolicyPage({
  params,
  searchParams,
}: {
  params: Promise<{ policy: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const { policy } = await params;
  if (policy !== 'terms' && policy !== 'privacy') notFound();
  const { lang } = await searchParams;
  const language =
    lang === 'fr' || lang === 'es' || lang === 'pt' ? lang : 'en';
  const copy = flowCopy[language];
  const content = policyCopy[language];
  return (
    <main className="policy-page" lang={language}>
      <a href={`/?lang=${language}`}>{content.back}</a>
      <h1>{policy === 'terms' ? copy.termsTitle : copy.privacyTitle}</h1>
      {content[policy].map(([title, body], index) => (
        <section
          key={title}
          id={policy === 'terms' && index === 0 ? 'seller-listings' : undefined}
        >
          <h2>{title}</h2>
          <p>{body}</p>
        </section>
      ))}
      <a href={`mailto:${JFCARS_EMAILS.contact}`}>{JFCARS_EMAILS.contact}</a>
    </main>
  );
}
