"use client";

import { useState } from "react";
import { unsplashSrcSet, type CuratedPhoto } from "@/lib/photos";

/**
 * Responsive marketing photograph: real Unsplash CDN source at up to 4K,
 * WebP/AVIF via auto=format, lazy-loaded with a blur-up placeholder so it
 * stays fast on slow connections. Always credited.
 */
export default function Photo({
  photo,
  className = "",
  imgClassName = "",
  priority = false,
  credit = true,
  sizes,
}: {
  photo: CuratedPhoto;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  credit?: boolean;
  sizes?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const { src, srcSet, sizes: defaultSizes } = unsplashSrcSet(photo.base);
  const tiny = `${photo.base}?auto=format&fit=crop&w=24&q=30&blur=10`;

  return (
    <div
      className={`img-blur-up relative overflow-hidden ${className}`}
      style={{ backgroundImage: `url(${tiny})` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        srcSet={srcSet}
        sizes={sizes ?? defaultSizes}
        alt={photo.alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={`h-full w-full object-cover ${loaded ? "opacity-100" : "opacity-0"} ${imgClassName}`}
      />
      {credit && (
        <a
          href={`${photo.creditUrl}?utm_source=solarsite_intelligence&utm_medium=referral`}
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-2 right-3 rounded bg-ink-950/50 px-2 py-0.5 text-[10px] text-ink-300 backdrop-blur hover:text-ink-100"
        >
          Photo: {photo.credit} / Unsplash
        </a>
      )}
    </div>
  );
}
