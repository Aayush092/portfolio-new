import Image from "next/image";
import type { MediaDTO } from "@/lib/content/types";

export function Media({
  media,
  className = "",
  sizes = "100vw",
  priority = false,
  alt,
}: {
  media: MediaDTO | null | undefined;
  className?: string;
  sizes?: string;
  priority?: boolean;
  alt?: string;
}) {
  if (!media) return <span className={`media-empty ${className}`} aria-hidden="true" />;
  const objectPosition = `${Math.round(media.focalX * 100)}% ${Math.round(media.focalY * 100)}%`;
  const label = alt ?? media.alt;

  if (media.mimeType.startsWith("video/")) {
    return (
      <video className={`media ${className}`} src={media.url} style={{ objectPosition }} autoPlay muted loop playsInline aria-label={label || undefined} />
    );
  }
  if (media.mimeType === "image/svg+xml" || !media.width || !media.height || media.mimeType === "image/gif") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className={`media ${className}`}
        src={media.url}
        alt={label}
        width={media.width ?? undefined}
        height={media.height ?? undefined}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        style={{ objectPosition }}
      />
    );
  }
  return (
    <Image
      className={`media ${className}`}
      src={media.url}
      alt={label}
      width={media.width}
      height={media.height}
      sizes={sizes}
      priority={priority}
      style={{ objectPosition }}
      {...(media.blurData ? { placeholder: "blur" as const, blurDataURL: media.blurData } : {})}
    />
  );
}
