"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { niceDate } from "@/lib/dates";
import { getPhoto } from "@/lib/pin-store";
import type { MapMemento, ShownPhoto } from "@/lib/types";
import { Icon } from "./Icon";

/** The address of a full picture, loaded while it's on screen. */
export function usePhoto(photo: ShownPhoto | undefined) {
  const [loaded, setLoaded] = useState<{ key: string; url: string | null } | null>(null);
  const key = photo?.key, fixed = photo?.url;
  useEffect(() => {
    if (!key || fixed) return;
    let release: (() => void) | null = null, gone = false;
    getPhoto(key).then((p) => { if (gone) return p?.release(); release = p?.release ?? null; setLoaded({ key, url: p?.url ?? null }); }, () => { if (!gone) setLoaded({ key, url: null }); });
    return () => { gone = true; release?.(); };
  }, [key, fixed]);
  return { url: fixed ?? (loaded?.key === key ? loaded?.url : null) ?? null, missing: !fixed && !!loaded && loaded.key === key && !loaded.url };
}

function Full({ photo, alt, className }: { photo: ShownPhoto; alt: string; className: string }) {
  const { url, missing } = usePhoto(photo);
  if (!url) return <div className={`grid place-items-center bg-paper-mint p-6 ${className}`}>{missing && "This photo couldn’t be loaded."}</div>;
  return <Image src={url} alt={alt} width={1200} height={1500} unoptimized={!photo.url} draggable={false} className={`object-cover ${className}`} />;
}

const when = (p: ShownPhoto, otherwise: string) => (p.date ? niceDate(p.date) : otherwise);

/** Two photos of one place, with a line to drag between them. */
function ThenAndNow({ then, now, title }: { then: ShownPhoto; now: ShownPhoto; title: string }) {
  const [at, setAt] = useState(50);
  const tag = "absolute bottom-3 rounded-full bg-white px-3 py-1 text-[15px] font-bold";
  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <Full photo={now} alt={`${title}, now`} className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}><Full photo={then} alt={`${title}, then`} className="h-full w-full" /></div>
      <span className={`${tag} left-3`} style={{ opacity: at > 38 ? 1 : 0 }}>{when(then, "Then")}</span>
      <span className={`${tag} right-3`} style={{ opacity: at < 62 ? 1 : 0 }}>{when(now, "Now")}</span>
      <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label="Compare then and now"
        className="peer absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0" />
      <div className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-white peer-focus-visible:bg-sun" style={{ left: `${at}%` }}>
        <span className="absolute top-1/2 left-1/2 grid size-12 -translate-1/2 place-items-center rounded-full bg-white shadow-float"><Icon name="slide" /></span>
      </div>
    </div>
  );
}

/** A memento's photos. With two or more, the first one slides against whichever later one is chosen. */
export function Photos({ memento: m, shape }: { memento: MapMemento; shape: string }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const later = m.photos.slice(1), now = later.find((p) => p.key === chosen) ?? later.at(-1);
  if (!m.photos.length) return null;
  return (
    <div>
      <div className={`overflow-hidden ${shape}`}>{now ? <ThenAndNow then={m.photos[0]} now={now} title={m.title} /> : <Full photo={m.photos[0]} alt={m.title} className="h-full w-full" />}</div>
      {later.length > 1 && (
        <ul aria-label="Choose a photo to compare" className="flex gap-2 overflow-x-auto px-6 pt-4 pb-1">
          {later.map((p) => (
            <li key={p.key} className="shrink-0">
              <button aria-pressed={p === now} aria-label={when(p, "No date")} onClick={() => setChosen(p.key)} className={`block size-16 overflow-hidden rounded-2xl border-3 ${p === now ? "border-ink" : "border-transparent opacity-75"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a small stored picture, already the right size */}
                {p.thumb && <img src={p.thumb} alt="" className="h-full w-full object-cover" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
