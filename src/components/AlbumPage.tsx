"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DEMO_TRIP } from "@/lib/demo";
import { adding, demoHidden, opening } from "@/lib/flags";
import { allTags, findMementos, newestFirst } from "@/lib/mementos";
import { reloadPins, useMyPins, usePinStatus, useUnplaced } from "@/lib/pin-store";
import { Icon } from "./Icon";

/** Every memento, newest first, with search and tags. */
export function AlbumPage() {
  const mine = useMyPins(), unplaced = useUnplaced(), status = usePinStatus(), hidden = demoHidden.use(), router = useRouter();
  const [query, setQuery] = useState(""), [tag, setTag] = useState<string | null>(null);
  const all = useMemo(() => newestFirst([...(hidden ? [] : DEMO_TRIP), ...mine, ...unplaced]), [hidden, mine, unplaced]);
  const tags = useMemo(() => allTags(all), [all]), active = tag && tags.includes(tag) ? tag : null;
  const shown = findMementos(all, query, active);
  const years = [...new Set(shown.map((m) => m.date?.slice(0, 4) ?? "No date"))];
  return (
    <main className="min-h-dvh bg-paper-sky px-[18px] pt-[calc(20px+env(safe-area-inset-top))] pb-32">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-title text-[42px] leading-none">Album</h1>
        {all.length === 0 ? (
          status === "loading" ? <p className="mt-4 text-lg">Loading your mementos…</p> : status === "offline" ? <><p role="alert" className="mt-4 text-lg">Your mementos couldn’t be loaded. They’re still safe in your account.</p><button className="btn mt-4" onClick={() => void reloadPins()}>Try again</button></> : <>
            <p className="mt-4 text-lg">Your mementos will fill this page, newest first.</p>
            <button className="btn mt-4" onClick={() => { adding.set(true); router.push("/"); }}><Icon name="plus" />Add a memento</button>
          </>
        ) : <>
          <div className="mt-5 flex h-13 max-w-[440px] items-center gap-3 rounded-full bg-white px-5">
            <Icon name="search" />
            <input type="search" aria-label="Search your mementos" placeholder="Search your mementos" value={query} onChange={(e) => setQuery(e.target.value)} className="h-full min-w-0 flex-1 bg-transparent text-lg placeholder:text-soft" />
          </div>
          {tags.length > 0 && <div role="group" aria-label="Tags" className="-mx-[18px] mt-3 flex gap-2 overflow-x-auto px-[18px] py-1">
            {tags.map((t) => <button key={t} aria-pressed={t === active} className="chip shrink-0" onClick={() => setTag(t === active ? null : t)}>{t}</button>)}
          </div>}
          {shown.length === 0 && <p className="mt-6 text-lg">Nothing matches. Try fewer words, or another tag.</p>}
          {years.map((year) => (
            <section key={year} className="mt-7">
              <h2 className="font-title text-[28px]">{year}</h2>
              <ul className="mt-2 columns-2 gap-3 md:columns-3 lg:columns-4">
                {shown.filter((m) => (m.date?.slice(0, 4) ?? "No date") === year).map((m, i) => (
                  <li key={m.id} className="mb-3 break-inside-avoid">
                    <button onClick={() => { opening.set(m.id); router.push("/"); }} className="block w-full overflow-hidden rounded-[22px] bg-white text-left transition-transform active:scale-[.98]">
                      {m.thumb
                        // eslint-disable-next-line @next/next/no-img-element -- a small stored picture, already the right size
                        ? <img src={m.thumb} alt="" loading="lazy" className={`w-full object-cover ${i % 3 === 1 ? "aspect-square" : "aspect-[4/5]"}`} />
                        : <span className="grid h-20 place-items-center bg-sun"><Icon name="pin" size={28} /></span>}
                      <span className="block px-4 pt-3 pb-4 leading-snug"><b className="block text-lg leading-tight wrap-anywhere">{m.title}</b>
                        <span className="mt-1 block text-soft">{m.unplaced ? "Needs a location" : [m.place, m.countryName].filter(Boolean).join(", ")}</span>
                        {m.photos.length > 1 && <span className="mt-1 block text-soft">{m.photos.length} photos</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>}
      </div>
    </main>
  );
}
