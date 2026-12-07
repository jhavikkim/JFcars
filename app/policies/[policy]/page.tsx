import { flowCopy } from '@/components/jfcars/config';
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
  return (
    <main className="operations ebuy-page">
      <h1>{policy === 'terms' ? copy.termsTitle : copy.privacyTitle}</h1>
      <p>{policy === 'terms' ? copy.termsText : copy.privacyText}</p>
    </main>
  );
}
