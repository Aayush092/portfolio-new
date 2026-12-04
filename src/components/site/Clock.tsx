"use client";

import { useEffect, useState } from "react";

function format(now: Date, timeZone: string) {
  const opts: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hour12: false, timeZoneName: "short" };
  try {
    return new Intl.DateTimeFormat("en-GB", { ...opts, timeZone }).formatToParts(now);
  } catch {
    return new Intl.DateTimeFormat("en-GB", opts).formatToParts(now);
  }
}

/** Your local time, ticking. Rendered after mount so server and browser never disagree. */
export function LocalClock({ timeZone, place, tip }: { timeZone: string; place: string; tip?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!now) return <p className="hero-clock" aria-hidden="true" />;
  const parts = format(now, timeZone);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return (
    <p className="hero-clock" data-tip={tip || undefined}>
      <span className="clock-face" aria-hidden="true">
        <i style={{ rotate: `${(Number(get("hour")) % 12) * 30 + Number(get("minute")) * 0.5}deg` }} />
        <i style={{ rotate: `${Number(get("minute")) * 6}deg` }} />
      </span>
      <span>
        {place ? `${place} ` : ""}
        <time dateTime={now.toISOString()}>
          {get("hour")}
          <span className="clock-colon">:</span>
          {get("minute")}
        </time>{" "}
        <span className="clock-zone">{get("timeZoneName")}</span>
      </span>
    </p>
  );
}
