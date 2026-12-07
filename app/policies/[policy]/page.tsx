import type { Metadata } from 'next';
import { loadDictionary } from '@/components/jfcars/locales';
import { publicSiteUrl } from '@/lib/email';
import { pageLanguage } from '@/lib/page-language';
import { JFCARS_EMAILS } from '@/lib/brand';
import { policyCopy } from '@/lib/policy-copy';
import { notFound } from 'next/navigation';

type PolicyProps = {
  params: Promise<{ policy: string }>;
  searchParams: Promise<{ lang?: string }>;
};

export async function generateMetadata({
  params,
  searchParams,
}: PolicyProps): Promise<Metadata> {
  const { policy } = await params;
  if (policy !== 'terms' && policy !== 'privacy') notFound();
  const language = pageLanguage((await searchParams).lang);
  const { flowCopy } = await loadDictionary(language);
  const canonical = new URL(`/policies/${policy}`, publicSiteUrl());
  if (language !== 'en') canonical.searchParams.set('lang', language);
  return {
    title: policy === 'terms' ? flowCopy.termsTitle : flowCopy.privacyTitle,
    alternates: { canonical },
  };
}

export default async function PolicyPage({
  params,
  searchParams,
}: PolicyProps) {
  const { policy } = await params;
  if (policy !== 'terms' && policy !== 'privacy') notFound();
  const { lang } = await searchParams;
  const language = pageLanguage(lang);
  const { flowCopy: copy } = await loadDictionary(language);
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
