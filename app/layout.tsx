import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { env } from 'cloudflare:workers';
import { pageLanguage, pageLanguageHeader } from '@/lib/page-language';
import './globals.css';
export const metadata: Metadata = {
  metadataBase: new URL('https://jfcars.4rbl.com'),
  title: 'JFcars — Cars, rentals and parts in Central Africa',
  description:
    'JFcars, a Justandfun project: search, compare, buy or rent cars and request auto parts across Central African markets.',
  alternates: {
    canonical: '/',
    languages: {
      en: '/?lang=en',
      fr: '/?lang=fr',
      es: '/?lang=es',
      'pt-AO': '/?lang=pt',
      'x-default': '/',
    },
  },
  openGraph: {
    title: 'JFcars — Move happy',
    description:
      'A Justandfun project for cars, rentals and parts in Central Africa.',
    images: ['/og.jpg'],
    locale: 'en_US',
    alternateLocale: ['fr_FR', 'es_ES', 'pt_AO'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'JFcars — Move happy',
    description:
      'A Justandfun project for cars, rentals and parts in Central Africa.',
    images: ['/og.jpg'],
  },
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang = pageLanguage((await headers()).get(pageLanguageHeader));
  const websiteId = (env as { JFCARS_UMAMI_WEBSITE_ID?: string })
    .JFCARS_UMAMI_WEBSITE_ID;
  return (
    <html lang={lang} suppressHydrationWarning>
      <body>
        {children}
        {websiteId &&
          /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(websiteId) && (
            <script
              src="/jfcars-analytics.js"
              defer
              data-website-id={websiteId}
            />
          )}
      </body>
    </html>
  );
}
