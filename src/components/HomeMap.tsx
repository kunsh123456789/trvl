"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APP_NAME } from "@/lib/config";
import { niceDate } from "@/lib/dates";
import { DEMO_TRIP } from "@/lib/demo";
import { adding, demoHidden } from "@/lib/flags";
import type { ReadyPhoto } from "@/lib/photo";
import { deletePin, getPhoto, getPin, savePin, useMyPins, usePinStatus } from "@/lib/pin-store";
import type { MapMemento } from "@/lib/types";
import { describe, MementoForm, StartAdding, type Draft } from "./AddMemento";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import { TravelMap, type TravelMapHandle } from "./TravelMap";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Photo({ memento, shape }: { memento: MapMemento; shape: string }) {
  const [url, setUrl] = useState(memento.photo);
  useEffect(() => {
    if (memento.photo || !memento.hasPhoto) return;
    let made: string | null = null, gone = false;
    getPhoto(memento.id).then((blob) => { if (blob && !gone) setUrl(made = URL.createObjectURL(blob)); }).catch(() => {});
    return () => { gone = true; if (made) URL.revokeObjectURL(made); };
  }, [memento.id, memento.photo, memento.hasPhoto]);
  if (!url) return <div className={`w-full bg-paper-mint ${shape}`} />;
  return <Image src={url} alt={memento.title} width={1200} height={1500} unoptimized={!memento.demo} className={`w-full object-cover ${shape}`} />;
}

function OwnerActions({ onEdit, onMove, onDelete }: { onEdit: () => void; onMove: () => void; onDelete: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  if (asking) return (
    <div className="mt-3 rounded-2xl bg-paper-pink p-4">
      <p className="font-bold">{failed ? "It couldn’t be deleted. Try again." : "Delete this memento and its photo? You can’t undo this."}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="btn-plain" onClick={() => setAsking(false)}>Keep it</button>
        <button className="btn" onClick={() => onDelete().catch(() => setFailed(true))}>Delete</button>
      </div>
    </div>
  );
  return (
    <div className="mt-2 grid grid-cols-3 gap-2">
      <button className="btn-plain px-2!" onClick={onEdit}>Edit</button>
      <button className="btn-plain px-2!" onClick={onMove}>Move pin</button>
      <button className="btn-plain px-2! text-cherry" onClick={() => setAsking(true)}>Delete</button>
    </div>
  );
}

type Act = (m: MapMemento) => void | Promise<void>;
function Details({ memento: m, onStreets, onEdit, onMove, onDelete }: { memento: MapMemento; onStreets: Act; onEdit: Act; onMove: Act; onDelete: () => Promise<void> }) {
  return (
    <>
      <p className="mt-2 text-lg">{[m.place, m.countryName].filter(Boolean).join(", ")}{m.date && <><br /><span className="text-soft">{niceDate(m.date)}</span></>}</p>
      {m.story && <p className="mt-4 max-w-[65ch] text-lg wrap-anywhere whitespace-pre-wrap">{m.story}</p>}
      <button className="btn mt-5 w-full" onClick={() => void onStreets(m)}><Icon name="streets" />See on the street map</button>
      {!m.demo && <OwnerActions onEdit={() => void onEdit(m)} onMove={() => void onMove(m)} onDelete={onDelete} />}
    </>
  );
}

export function HomeMap() {
  const mine = useMyPins(), status = usePinStatus(), hidden = demoHidden.use(), starting = adding.use();
  const all = useMemo(() => (hidden ? mine : [...DEMO_TRIP, ...mine]), [hidden, mine]);
  const [openIds, setOpenIds] = useState<string[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notice, setNotice] = useState("");
  const map = useRef<TravelMapHandle>(null);
  const show = useCallback((items: MapMemento[]) => setOpenIds(items.map((m) => m.id)), []);
  const open = openIds && all.filter((m) => openIds.includes(m.id));
  const one = open?.length === 1 ? open[0] : null;
  const countries = new Set(all.map((m) => m.country).filter(Boolean)).size;

  const streets = (m: MapMemento) => { setOpenIds(null); map.current?.showStreets(m); };
  const begin = async (photo: ReadyPhoto | null) => {
    adding.set(false);
    const spot = await map.current?.pickSpot({ title: photo?.spot ? "Is this the right spot?" : "Slide the map to the spot", confirm: "Pin it here", start: photo?.spot, thumb: photo?.thumb });
    if (spot) setDraft({ spot, photo });
  };
  const edit = async (m: MapMemento) => {
    const pin = await getPin(m.id).catch(() => undefined);
    if (pin) { setOpenIds(null); setDraft({ pin, spot: { lat: pin.lat, lng: pin.lng }, photo: null }); }
  };
  const move = async (m: MapMemento) => {
    setOpenIds(null);
    const spot = await map.current?.pickSpot({ title: "Slide the map to the spot", confirm: "Move it here", start: m });
    if (!spot) return;
    try {
      const pin = await getPin(m.id);
      if (!pin) throw new Error("missing");
      await savePin({ ...pin, ...spot, ...(await describe(spot)) });
    } catch { setNotice("The pin wasn’t moved because this device couldn’t save it. Try again."); }
  };
  const saved = (id: string) => {
    const pin = draft?.spot;
    setDraft(null);
    if (pin && !draft?.pin) map.current?.showStreets(pin); else setOpenIds([id]);
  };

  const remove = async (m: MapMemento) => { await deletePin(m.id); setOpenIds(null); };

  return (
    <main className="fixed inset-0 overflow-hidden bg-deep">
      <TravelMap ref={map} mementos={all} onOpen={show} />
      <header className="pointer-events-none absolute top-[calc(14px+env(safe-area-inset-top))] left-4 flex max-w-[calc(100%-32px)] flex-col items-start gap-2">
        <div className="rounded-[22px] bg-white px-5 py-3 shadow-float">
          <h1 className="font-title text-[26px] leading-none">{APP_NAME}</h1>
          <p className="mt-1 leading-tight text-soft">{all.length ? `${count(all.length, "memento", "mementos")} in ${count(countries, "country", "countries")}` : "Tap + to add your first memento"}</p>
        </div>
        {!hidden && (
          <p className="pointer-events-auto flex items-center rounded-full bg-sun pl-4">Demo trip, drawn pictures
            <button aria-label="Remove the demo trip" onClick={() => demoHidden.set(true)} className="grid size-11 place-items-center"><Icon name="close" size={18} /></button>
          </p>
        )}
        {status === "unavailable" && <p role="alert" className="pointer-events-auto rounded-2xl bg-white px-4 py-3 shadow-float">This browser is blocking storage, so new mementos can’t be saved. Private browsing often causes this.</p>}
        {notice && <button role="alert" onClick={() => setNotice("")} className="pointer-events-auto rounded-2xl bg-white px-4 py-3 text-left shadow-float">{notice}</button>}
      </header>
      {starting && <StartAdding onReady={(p) => void begin(p)} onClose={() => adding.set(false)} />}
      {draft && <MementoForm draft={draft} onSaved={saved} onClose={() => setDraft(null)} />}
      {open && open.length > 0 && (
        <Sheet key={openIds?.join()} title={one ? one.title : `${open.length} mementos here`} onClose={() => setOpenIds(null)} hero={one?.hasPhoto && <Photo memento={one} shape="h-[52dvh]" />}>
          {one ? <Details memento={one} onStreets={streets} onEdit={edit} onMove={move} onDelete={() => remove(one)} /> : open.map((m) => (
            <article key={m.id} className="mt-5">
              {m.hasPhoto && <Photo memento={m} shape="h-[36dvh] rounded-2xl" />}
              <h3 className="font-title mt-3 text-[22px] wrap-anywhere">{m.title}</h3>
              <Details memento={m} onStreets={streets} onEdit={edit} onMove={move} onDelete={() => remove(m)} />
            </article>
          ))}
        </Sheet>
      )}
    </main>
  );
}
