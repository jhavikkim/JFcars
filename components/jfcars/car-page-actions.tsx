'use client';

import { useEffect, useState } from 'react';
import type { Lang } from '@/lib/marketplace/types';
import { sellerListingCopy } from './seller-listing-copy';
import { trackListingEvent } from './listing-events';

export async function shareCar(url: string, title: string) {
  const href = new URL(url, window.location.origin).href;
  if (navigator.share) {
    try {
      await navigator.share({ title, url: href });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError')
        return 'cancelled';
    }
  }
  await navigator.clipboard.writeText(href);
  return 'copied';
}

export function CarPageActions({
  id,
  lang,
  href,
  title,
  whatsapp,
  sample,
}: {
  id: number;
  lang: Lang;
  href: string;
  title: string;
  whatsapp: string;
  sample: boolean;
}) {
  const labels = sellerListingCopy[lang];
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!sample) trackListingEvent(id, 'view');
  }, [id, sample]);
  return (
    <>
      <div className="car-page-actions">
        {whatsapp && (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              if (!sample) trackListingEvent(id, 'whatsapp');
            }}
          >
            WhatsApp
          </a>
        )}
        <button
          type="button"
          onClick={async () => {
            setMessage('');
            try {
              if ((await shareCar(href, title)) === 'copied')
                setMessage(labels.copied);
            } catch {
              setMessage(labels.copyError);
            }
          }}
        >
          {labels.share}
        </button>
      </div>
      {message && <output>{message}</output>}
    </>
  );
}
