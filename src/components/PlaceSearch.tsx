"use client";

import { useEffect, useRef, useState } from "react";
import { searchAddresses } from "@/lib/address";
import { loadPlaces, searchPlaces, type Place } from "@/lib/places";
import { FULL_APP } from "@/lib/platform";
import { Icon } from "./Icon";

/** Towns appear as you type, from the app's own list. Street addresses are looked up when you press search. */
export function PlaceSearch({ label, floating, onPick }: { label: string; floating?: boolean; onPick: (place: Place) => void }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof loadPlaces>> | null>(null);
  const [found, setFound] = useState<{ query: string; state: "looking" | "failed" | "done"; places: Place[] } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open || !floating) loadPlaces().then(setRows, () => {}); }, [open, floating]);

  const asked = query.trim(), current = found?.query === asked ? found : null;
  const towns = rows && asked.length > 1 ? searchPlaces(rows, asked, current?.state === "done" ? 3 : 5) : [];
  const look = async () => {
    if (FULL_APP || asked.length < 3 || current?.state === "looking") return;
    input.current?.blur(); // puts the phone's keyboard away so the results show
    setFound({ query: asked, state: "looking", places: [] });
    const answer = await searchAddresses(asked).then((places) => ({ query: asked, state: "done" as const, places }), () => ({ query: asked, state: "failed" as const, places: [] }));
    setFound((f) => (f?.query === asked ? answer : f));
  };
  const choose = (p: Place) => { setQuery(""); setFound(null); setOpen(false); input.current?.blur(); onPick(p); };
  const row = (p: Place, i: number) => (
    <li key={`${i}${p.lat},${p.lng}`}>
      <button type="button" className="w-full rounded-xl px-2 py-2.5 text-left leading-snug" onClick={() => choose(p)}><b className="block text-lg wrap-anywhere">{p.name}</b><span className="text-soft wrap-anywhere">{p.where}</span></button>
    </li>
  );
  const show = asked.length > 1 && (open || !floating);
  return (
    <div className="relative" onKeyDown={(e) => { if (e.key === "Escape" && floating) { setOpen(false); input.current?.blur(); } }}>
      <form role="search" onSubmit={(e) => { e.preventDefault(); void look(); }} className={`flex items-center rounded-full bg-white pl-5 ${floating ? "shadow-float" : "border-2 border-ink/25 focus-within:border-ink"}`}>
        <input ref={input} type="search" enterKeyHint="search" autoComplete="off" aria-label={label} placeholder={label} value={query}
          onFocus={() => setOpen(true)} onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          className="h-13 min-w-0 flex-1 bg-transparent text-lg placeholder:text-soft focus:outline-none! focus:shadow-none!" />
        <button aria-label="Search" className="grid size-13 shrink-0 place-items-center rounded-full"><Icon name="search" /></button>
      </form>
      {show && (
        <div aria-live="polite" className={`mt-2 ${floating ? "absolute inset-x-0 top-full max-h-[min(56dvh,460px)] overflow-auto rounded-3xl bg-white p-3 shadow-float" : ""}`}>
          {current?.state === "done" && (current.places.length ? <ul aria-label="Addresses">{current.places.map(row)}</ul> : <p className="px-2 py-2.5">No address found. Check the spelling, or add the town: “10 Downing Street, London”.</p>)}
          {current?.state === "failed" && <p role="alert" className="px-2 py-2.5">The address search didn’t answer. Check your connection, then press search again.</p>}
          {towns.length > 0 && (current?.state !== "done" || !current.places.length) && <ul aria-label="Towns">{towns.map(row)}</ul>}
          {FULL_APP
            ? <p className="px-2 py-2.5 text-soft">{towns.length ? "" : "No town found. "}Street addresses need <a className="underline" href={FULL_APP} target="_blank" rel="noreferrer">the full app</a>.</p>
            : current?.state !== "done" && asked.length > 2 && (
              <button type="button" onClick={() => void look()} disabled={current?.state === "looking"} className="btn-plain mt-1 w-full rounded-2xl!">
                {current?.state === "looking" ? "Looking up addresses…" : <><Icon name="search" /><span className="truncate">Find address “{asked}”</span></>}
              </button>
            )}
          {!FULL_APP && <p className="px-2 pt-2 text-[15px] text-soft">Address searches are sent to OpenStreetMap.</p>}
        </div>
      )}
      {floating && open && <button type="button" tabIndex={-1} aria-label="Close search" onClick={() => setOpen(false)} className="fixed inset-0 -z-10 cursor-default" />}
    </div>
  );
}
