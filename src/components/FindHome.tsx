"use client";

import { useEffect, useState } from "react";
import { loadPlaces, searchPlaces, type Place } from "@/lib/places";
import { Sheet } from "./Sheet";

export function FindHome({ onPick, onClose }: { onPick: (place: Place | null) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Awaited<ReturnType<typeof loadPlaces>> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { loadPlaces().then(setRows, () => setFailed(true)); }, []);
  const hits = rows ? searchPlaces(rows, query) : [];
  const searching = query.trim().length > 1;
  return (
    <Sheet title="Where’s home?" onClose={onClose}>
      <p className="mt-2 text-soft">Find your town, then place the pin exactly. Your home is saved only on this device.</p>
      <label className="mt-5 block font-bold" htmlFor="home-town">Town or city</label>
      <input id="home-town" type="search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)}
        className="mt-1.5 h-13 w-full rounded-2xl border-2 border-ink/25 px-4 text-lg focus:border-ink" />
      <div className="mt-2 min-h-40" aria-live="polite">
        {searching && !rows && !failed && <p className="py-3">Loading towns…</p>}
        {failed && <p className="py-3">The town list didn’t load. You can still find your home on the map.</p>}
        {searching && rows && !hits.length && <p className="py-3">No town found. Try a bigger one nearby, or find it on the map.</p>}
        <ul>
          {hits.map((p) => (
            <li key={`${p.lat},${p.lng},${p.name}`}>
              <button className="w-full rounded-xl py-2.5 text-left leading-snug" onClick={() => onPick(p)}><b className="block text-lg">{p.name}</b><span className="text-soft">{p.where}</span></button>
            </li>
          ))}
        </ul>
      </div>
      <button className="btn-plain w-full" onClick={() => onPick(null)}>Find it on the map</button>
    </Sheet>
  );
}
