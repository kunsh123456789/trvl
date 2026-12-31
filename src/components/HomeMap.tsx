"use client";

import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import { APP_NAME } from "@/lib/config";
import { niceDate } from "@/lib/dates";
import { DEMO_TRIP } from "@/lib/demo";
import type { MapMemento } from "@/lib/types";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import { TravelMap, type TravelMapHandle } from "./TravelMap";

const countries = new Set(DEMO_TRIP.map((m) => m.country)).size;

export function HomeMap() {
  const [open, setOpen] = useState<MapMemento[] | null>(null);
  const map = useRef<TravelMapHandle>(null);
  const show = useCallback((items: MapMemento[]) => setOpen(items), []);
  const streets = (m: MapMemento) => { setOpen(null); map.current?.showStreets(m); };
  const one = open?.length === 1 ? open[0] : null;
  const photo = (m: MapMemento, shape: string) => <Image src={m.photo} alt={m.title} width={1200} height={1500} className={`w-full object-cover ${shape}`} />;
  const details = (m: MapMemento) => (
    <>
      <p className="mt-2 text-lg">{m.place}, {m.countryName}<br /><span className="text-soft">{niceDate(m.date)}</span></p>
      <button className="btn mt-5 w-full" onClick={() => streets(m)}><Icon name="streets" />See on the street map</button>
    </>
  );
  return (
    <main className="fixed inset-0 overflow-hidden bg-deep">
      <TravelMap ref={map} mementos={DEMO_TRIP} onOpen={show} />
      <header className="pointer-events-none absolute top-[calc(14px+env(safe-area-inset-top))] left-4 flex flex-col items-start gap-2">
        <div className="rounded-[22px] bg-white px-5 py-3 shadow-float">
          <h1 className="font-title text-[26px] leading-none">{APP_NAME}</h1>
          <p className="mt-1 leading-tight text-soft">{DEMO_TRIP.length} mementos in {countries} countries</p>
        </div>
        <p className="rounded-full bg-sun px-4 py-1.5">Demo trip, with drawn pictures</p>
      </header>
      {open && (
        <Sheet title={one ? one.title : `${open.length} mementos here`} onClose={() => setOpen(null)} hero={one && photo(one, "h-[52dvh]")}>
          {one ? details(one) : open.map((m) => (
            <article key={m.id} className="mt-5">
              {photo(m, "h-[36dvh] rounded-2xl")}
              <h3 className="font-title mt-3 text-[22px]">{m.title}</h3>
              {details(m)}
            </article>
          ))}
        </Sheet>
      )}
    </main>
  );
}
