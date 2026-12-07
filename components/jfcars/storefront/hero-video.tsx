'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useMediaQuery } from '../useMediaQuery';

export function HeroVideo({
  src,
  poster,
  playLabel,
  pauseLabel,
}: {
  src: string;
  poster: string;
  playLabel: string;
  pauseLabel: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const heroIsVisible = useMediaQuery('(min-width: 701px)');
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const videoIsAvailable = heroIsVisible && !reduceMotion;
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!videoIsAvailable) return;

    const video = videoRef.current;
    if (!video) return;
    let intersects = false;
    const syncPlayback = () => {
      if (intersects && !document.hidden)
        void video.play().catch(() => setPlaying(false));
      else video.pause();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        intersects = entry.isIntersecting;
        syncPlayback();
      },
      { rootMargin: '160px 0px', threshold: 0.05 },
    );
    observer.observe(video);
    document.addEventListener('visibilitychange', syncPlayback);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
      video.pause();
    };
  }, [src, videoIsAvailable]);

  const toggle = () => {
    const video = videoRef.current;
    if (!video || !videoIsAvailable) return;
    if (video.paused) void video.play().catch(() => setPlaying(false));
    else video.pause();
  };

  if (!heroIsVisible) return null;

  if (reduceMotion) {
    return (
      <Image
        src={poster}
        alt=""
        fill
        unoptimized
        sizes="(min-width: 701px) 46vw, 0px"
        priority
        aria-hidden="true"
        style={{ objectFit: 'cover', objectPosition: 'center' }}
      />
    );
  }

  return (
    <>
      <video
        ref={videoRef}
        key={src}
        muted
        loop
        playsInline
        poster={poster}
        preload="none"
        aria-hidden="true"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      >
        <source src={src} />
      </video>
      <button
        type="button"
        className="hero-video-toggle"
        onClick={toggle}
        aria-label={playing ? pauseLabel : playLabel}
      >
        {playing ? <Pause /> : <Play />}
      </button>
    </>
  );
}
