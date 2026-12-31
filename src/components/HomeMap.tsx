"use client";

import Image from "next/image";
import { useCallback, useState } from "react";
import { APP_NAME } from "@/lib/config";
import { niceDate } from "@/lib/dates";
import { DEMO_TRIP } from "@/lib/demo";
import type { MapMemento } from "@/lib/types";
import { Sheet } from "./Sheet";
import { TravelMap } from "./TravelMap";

const countries = new Set(DEMO_TRIP.map((m) => m.country)).size;

export function HomeMap() {
  const [open, setOpen] = useState<MapMemento[] | null>(null);
  const show = useCallback((items: MapMemento[]) => setOpen(items), []);
  const one = open?.length === 1 ? open[0] : null;
  return (
    <main className="fixed inset-x-0 top-0 bottom-[calc(72px+env(safe-area-inset-bottom))] flex flex-col bg-deep">
      <header className="z-10 px-[18px] pt-[calc(13px+env(safe-area-inset-top))] pb-3 text-white">
        <h1 className="font-title text-[34px] leading-none">{APP_NAME}</h1>
        <p className="text-[#d6ecea]">{DEMO_TRIP.length} mementos in {countries} countries</p>
      </header>
      <div className="relative min-h-0 flex-1">
        <TravelMap mementos={DEMO_TRIP} onOpen={show} />
        <p className="pointer-events-none absolute top-3 left-[18px] rounded-lg bg-sun px-3.5 py-2">Demo trip, with drawn pictures</p>
      </div>
      {open && (
        <Sheet title={one ? one.title : `${open.length} mementos here`} onClose={() => setOpen(null)}>
          {open.map((m) => (
            <figure key={m.id} className="mt-3">
              <Image src={m.photo} alt={m.title} width={1200} height={1500} className="max-h-[48dvh] w-full object-cover" />
              <figcaption className="mt-2">
                {!one && <b className="block">{m.title}</b>}
                {m.place}, {m.countryName}<br />{niceDate(m.date)}
              </figcaption>
            </figure>
          ))}
        </Sheet>
      )}
    </main>
  );
}
