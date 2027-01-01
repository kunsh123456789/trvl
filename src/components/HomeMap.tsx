"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APP_NAME } from "@/lib/config";
import { niceDate, today } from "@/lib/dates";
import { DEMO_TRIP } from "@/lib/demo";
import { adding, demoHidden, opening } from "@/lib/flags";
import { describe } from "@/lib/describe";
import { startLocation, useLocation, whereNow } from "@/lib/location";
import { beenHere, MAX_PHOTOS } from "@/lib/mementos";
import { PhotoError, preparePhoto, type ReadyPhoto } from "@/lib/photo";
import { deletePin, getPin, reloadPins, savePin, useMyPins, usePinStatus, useUnplaced } from "@/lib/pin-store";
import type { Place } from "@/lib/places";
import { DEVICE_FEATURES, FULL_APP } from "@/lib/platform";
import { makePostcard, sharePostcard } from "@/lib/postcard";
import type { MapMemento, SavedPin } from "@/lib/types";
import { AddPhoto, MementoForm, StartAdding, withPhoto, type Draft } from "./AddMemento";
import { Camera } from "./Camera";
import { Icon } from "./Icon";
import { ImportMany } from "./ImportMany";
import { Photos, usePhoto } from "./Photos";
import { PlaceSearch } from "./PlaceSearch";
import { Sheet } from "./Sheet";
import { TravelMap, type TravelMapHandle } from "./TravelMap";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function OwnerActions({ placed, onEdit, onMove, onDelete }: { placed: boolean; onEdit: () => void; onMove: () => void; onDelete: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  if (asking) return (
    <div className="mt-3 rounded-2xl bg-paper-pink p-4">
      <p className="font-bold">{failed ? "It couldn’t be deleted. Try again." : "Delete this memento and its photos? You can’t undo this."}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="btn-plain" onClick={() => setAsking(false)}>Keep it</button>
        <button className="btn" onClick={() => onDelete().catch(() => setFailed(true))}>Delete</button>
      </div>
    </div>
  );
  return (
    <div className={`mt-2 grid gap-2 ${placed ? "grid-cols-3" : "grid-cols-2"}`}>
      <button className="btn-plain px-2!" onClick={onEdit}>Edit</button>
      {placed && <button className="btn-plain px-2!" onClick={onMove}>Move pin</button>}
      <button className="btn-plain px-2! text-cherry" onClick={() => setAsking(true)}>Delete</button>
    </div>
  );
}

/** Turns the memento into one picture and opens the share menu. */
function ShareButton({ memento: m }: { memento: MapMemento }) {
  const [state, setState] = useState<"" | "busy" | "saved" | "failed">("");
  const { url } = usePhoto(m.photos.at(-1));
  const share = async () => {
    if (!url) return;
    setState("busy");
    try { const done = await sharePostcard(await makePostcard(m, url)); setState(done === "saved" ? "saved" : ""); } catch { setState("failed"); }
  };
  return <>
    <button className="btn-plain mt-2 w-full" disabled={!url || state === "busy"} onClick={() => void share()}><Icon name="share" />{state === "busy" ? "Making the picture…" : "Share as a picture"}</button>
    {state === "saved" && <p role="status" className="mt-2">The picture is in your downloads.</p>}
    {state === "failed" && <p role="alert" className="mt-2">The picture couldn’t be made. Try again.</p>}
  </>;
}

type Act = (m: MapMemento) => void | Promise<void>;
type Actions = { onStreets: Act; onEdit: Act; onMove: Act; onRetake: Act; onAddPhoto: (m: MapMemento, file: File) => Promise<string | null>; onDelete: Act };
function Details({ memento: m, onStreets, onEdit, onMove, onRetake, onAddPhoto, onDelete }: { memento: MapMemento } & Actions) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const choose = async (file?: File) => { if (!file) return; setBusy(true); setProblem(null); setProblem(await onAddPhoto(m, file)); setBusy(false); };
  return (
    <>
      <p className="mt-2 text-lg">{m.unplaced ? "Needs a location" : [m.place, m.countryName].filter(Boolean).join(", ")}{m.date && <><br /><span className="text-soft">{niceDate(m.date)}</span></>}</p>
      {m.story && <p className="mt-4 max-w-[65ch] text-lg wrap-anywhere whitespace-pre-wrap">{m.story}</p>}
      {m.tags.length > 0 && <ul aria-label="Tags" className="mt-4 flex flex-wrap gap-2">{m.tags.map((t) => <li key={t} className="rounded-full bg-paper-sky px-3.5 py-1 font-bold">{t}</li>)}</ul>}
      {m.unplaced ? <button className="btn mt-5 w-full" onClick={() => void onMove(m)}><Icon name="pin" />Put it on the map</button>
        : FULL_APP
        ? <a className="btn mt-5 w-full" href={`${FULL_APP}/#at=${m.lat.toFixed(5)},${m.lng.toFixed(5)}`} target="_blank" rel="noreferrer"><Icon name="streets" />See on the street map</a>
        : <button className="btn mt-5 w-full" onClick={() => void onStreets(m)}><Icon name="streets" />See on the street map</button>}
      {!m.demo && <>
        <input ref={input} type="file" accept="image/*" hidden data-testid="another-input" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
        <div className={`mt-2 grid gap-2 ${DEVICE_FEATURES ? "grid-cols-2" : ""}`}>
          {DEVICE_FEATURES && <button className="btn-plain px-2!" onClick={() => void onRetake(m)}><Icon name="camera" />{m.photos.length ? "Retake" : "Take a photo"}</button>}
          <button className="btn-plain px-2!" disabled={busy} onClick={() => input.current?.click()}><Icon name="photo" />{busy ? "Opening…" : "Add a photo"}</button>
        </div>
        {problem && <p role="alert" className="mt-3 rounded-2xl bg-paper-pink p-4">{problem}</p>}
      </>}
      {DEVICE_FEATURES && m.photos.length > 0 && <ShareButton memento={m} />}
      {!m.demo && <OwnerActions placed={!m.unplaced} onEdit={() => void onEdit(m)} onMove={() => void onMove(m)} onDelete={async () => onDelete(m)} />}
    </>
  );
}

export function HomeMap() {
  const mine = useMyPins(), status = usePinStatus(), hidden = demoHidden.use(), starting = adding.use(), unplaced = useUnplaced();
  const all = useMemo(() => (hidden ? mine : [...DEMO_TRIP, ...mine]), [hidden, mine]);
  const live = useLocation(), here = live.here;
  const [camera, setCamera] = useState<{ memento?: MapMemento } | null>(null);
  const [another, setAnother] = useState<{ memento: MapMemento; pin: SavedPin; photo: ReadyPhoto } | null>(null);
  const [files, setFiles] = useState<File[] | null>(null);
  const [passed, setPassed] = useState<string[]>([]);
  const [openIds, setOpenIds] = useState<string[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notice, setNotice] = useState("");
  const [found, setFound] = useState<Place | null>(null);
  const [picking, setPicking] = useState(false);
  const [listing, setListing] = useState(false);
  const map = useRef<TravelMapHandle>(null);
  const show = useCallback((items: MapMemento[]) => setOpenIds(items.map((m) => m.id)), []);
  const open = openIds && [...all, ...unplaced].filter((m) => openIds.includes(m.id));
  const nearby = useMemo(() => (here ? beenHere(mine.filter((m) => !passed.includes(m.id)), here, today(), here.at) : null), [here, mine, passed]);
  const one = open?.length === 1 ? open[0] : null;
  const countries = new Set(all.map((m) => m.country).filter(Boolean)).size;

  useEffect(() => {
    // A passport stamp opens its memento; a link from the artifact opens its spot.
    const id = opening.take();
    if (id) queueMicrotask(() => setOpenIds([id]));
    const at = /^#at=(-?[\d.]+),(-?[\d.]+)$/.exec(location.hash), lat = Number(at?.[1]), lng = Number(at?.[2]);
    if (!at || FULL_APP || !(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return;
    history.replaceState(null, "", location.pathname);
    const place = { name: "Your memento’s spot", where: "", country: "", lat, lng, zoom: 17 };
    queueMicrotask(() => { setFound(place); map.current?.showPlace(place); });
  }, []);
  const goTo = (place: Place) => { setFound(place); map.current?.showPlace(place); };
  const placeIt = async (m: MapMemento) => { setListing(false); await move(m); };
  const streets = (m: MapMemento) => { setOpenIds(null); map.current?.showStreets(m); };
  const begin = async (photo: ReadyPhoto | null) => {
    adding.set(false); setCamera(null);
    setPicking(true);
    const spot = await map.current?.pickSpot({ title: found || photo?.spot ? "Is this the right spot?" : "Slide the map to the spot", confirm: "Pin it here", start: found ?? photo?.spot, thumb: photo?.thumb });
    setPicking(false);
    if (spot) { setFound(null); setDraft({ spot, photo }); }
  };
  const edit = async (m: MapMemento) => {
    const pin = await getPin(m.id).catch(() => undefined);
    if (pin) { setOpenIds(null); setDraft({ pin, shown: m, spot: pin.lat === null || pin.lng === null ? null : { lat: pin.lat, lng: pin.lng }, photo: null }); }
  };
  const move = async (m: MapMemento) => {
    setOpenIds(null);
    setPicking(true);
    const spot = await map.current?.pickSpot({ title: "Slide the map to the spot", confirm: m.unplaced ? "Pin it here" : "Move it here", start: m.unplaced ? null : m, thumb: undefined });
    setPicking(false);
    if (!spot) return;
    try {
      const pin = await getPin(m.id);
      if (!pin) throw new Error("missing");
      const where = await describe(spot);
      await savePin({ ...pin, ...spot, ...where, title: pin.title === "Untitled" && where.place ? where.place : pin.title });
    } catch { setNotice("The pin wasn’t moved because it couldn’t be saved. Try again."); }
  };
  const addPhoto = async (m: MapMemento, file: File) => {
    try {
      const photo = await preparePhoto(file), pin = await getPin(m.id);
      if (!pin) return "This memento couldn’t be read. Try again.";
      setOpenIds(null); setAnother({ memento: m, pin, photo });
      return null;
    } catch (e) { return e instanceof PhotoError ? e.message : "That photo couldn’t be opened. Try another one."; }
  };
  const retake = (m: MapMemento) => {
    setPassed((ids) => [...ids, m.id]);
    if (m.photos.length >= MAX_PHOTOS) return setNotice(`“${m.title}” already has ${MAX_PHOTOS} photos. Remove one in Edit first.`);
    setOpenIds(null); setCamera({ memento: m });
  };
  const taken = async (photo: ReadyPhoto) => {
    const m = camera?.memento, now = { ...photo, date: today() };
    if (!m) { const spot = await whereNow(); return begin({ ...now, spot }); }
    setCamera(null);
    const pin = await getPin(m.id).catch(() => undefined);
    try { if (!pin) throw new Error("missing"); await savePin(...withPhoto(pin, photo, now.date)); setOpenIds([m.id]); }
    catch { if (pin) setAnother({ memento: m, pin, photo: now }); else setNotice("The photo wasn’t saved because the memento couldn’t be read."); } // the photo is kept, so saving can be tried again
  };
  const chooseInstead = () => { const m = camera?.memento; setCamera(null); if (m) setOpenIds([m.id]); else adding.set(true); };
  const findMe = () => { if (here) map.current?.showPlace({ name: "You", where: "", country: "", ...here, zoom: 17 }); else { wantMe.current = true; startLocation(); } };
  const wantMe = useRef(false);
  useEffect(() => { if (here && wantMe.current) { wantMe.current = false; map.current?.showPlace({ name: "You", where: "", country: "", lat: here.lat, lng: here.lng, zoom: 17 }); } }, [here]);
  const saved = (id: string) => {
    const pin = draft?.spot;
    setDraft(null);
    if (pin && !draft?.pin) map.current?.showStreets(pin); else setOpenIds([id]);
  };

  const remove = async (m: MapMemento) => { await deletePin(m.id); setOpenIds(null); };
  const actions: Actions = { onStreets: streets, onEdit: edit, onMove: placeIt, onRetake: retake, onAddPhoto: addPhoto, onDelete: remove };
  const idle = !starting && !draft && !picking && !camera && !another && !files;
  const suggest = idle && !found ? nearby : null;

  return (
    <main className="fixed inset-0 overflow-hidden bg-deep">
      <TravelMap ref={map} mementos={all} onOpen={show} found={found} me={here} raised={!!found || !!suggest} onFindMe={DEVICE_FEATURES ? findMe : undefined} />
      <header className="pointer-events-none absolute inset-x-4 top-[calc(14px+env(safe-area-inset-top))] z-20 flex flex-col items-start gap-2">
        <div className="pointer-events-auto relative z-10 w-full max-w-[440px]"><PlaceSearch floating label={FULL_APP ? "Search a town" : "Search an address"} onPick={goTo} /></div>
        <div className="flex flex-wrap items-baseline gap-x-2.5 rounded-[22px] bg-white px-5 py-2.5 shadow-float">
          <h1 className="font-title text-[22px] leading-none">{APP_NAME}</h1>
          <p className="leading-tight text-soft">{status === "loading" ? "Loading your map…" : status === "offline" ? "Not connected" : all.length ? `${count(all.length, "memento", "mementos")} in ${count(countries, "country", "countries")}` : "Tap + to add your first memento"}</p>
        </div>
        {!hidden && (
          <p className="pointer-events-auto flex items-center rounded-full bg-sun pl-4">Demo trip, drawn pictures
            <button aria-label="Remove the demo trip" onClick={() => demoHidden.set(true)} className="grid size-11 place-items-center"><Icon name="close" size={18} /></button>
          </p>
        )}
        {unplaced.length > 0 && <button onClick={() => setListing(true)} className="pointer-events-auto flex min-h-11 items-center gap-2 rounded-full bg-paper-pink px-4 font-bold shadow-float"><Icon name="pin" />{unplaced.length === 1 ? "1 memento needs a location" : `${unplaced.length} mementos need a location`}</button>}
        {status === "unavailable" && <p role="alert" className="pointer-events-auto rounded-2xl bg-white px-4 py-3 shadow-float">This browser is blocking storage, so new mementos can’t be saved. Private browsing often causes this.</p>}
        {status === "offline" && <div role="alert" className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-white py-2 pr-2 pl-4 shadow-float">Your mementos couldn’t be loaded.<button className="btn-plain min-h-11! shrink-0" onClick={() => void reloadPins()}>Try again</button></div>}
        {(live.status === "blocked" || live.status === "unavailable") && <p role="alert" className="pointer-events-auto rounded-2xl bg-white px-4 py-3 shadow-float">{live.status === "blocked" ? "Location is blocked. Allow it for this site in your browser’s settings, then try again." : "Your device couldn’t find where it is. Try again outdoors."}</p>}
        {notice && <button role="alert" onClick={() => setNotice("")} className="pointer-events-auto rounded-2xl bg-white px-4 py-3 text-left shadow-float">{notice}</button>}
      </header>
      {suggest && (
        <section aria-label="You’ve been here before" className="absolute inset-x-4 bottom-[calc(100px+env(safe-area-inset-bottom))] z-10 mx-auto max-w-[400px] rounded-[28px] bg-white p-5 shadow-float">
          <div className="flex items-center gap-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element -- a small stored picture, already the right size */}
            {suggest.thumb && <img src={suggest.thumb} alt="" className="size-16 rounded-2xl object-cover" />}
            <div className="min-w-0 flex-1"><h2 className="font-title text-[22px] leading-tight">You’ve been here before</h2><p className="mt-0.5 line-clamp-2 leading-snug text-soft">{suggest.title}{suggest.date && `, ${niceDate(suggest.date)}`}</p></div>
            <button aria-label="Not now" onClick={() => setPassed([...passed, suggest.id])} className="-mt-1 -mr-1 grid size-12 shrink-0 place-items-center self-start rounded-full bg-[#e9efec]"><Icon name="close" /></button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2"><button className="btn-plain px-2!" onClick={() => setOpenIds([suggest.id])}>Open it</button><button className="btn px-2!" onClick={() => retake(suggest)}><Icon name="camera" />{suggest.photos.length ? "Retake" : "Take a photo"}</button></div>
        </section>
      )}
      {camera && <Camera over={camera.memento?.photos[0]} onTaken={(p) => void taken(p)} onClose={() => setCamera(null)} onChooseInstead={chooseInstead} />}
      {another && <AddPhoto {...another} onSaved={() => { setAnother(null); setOpenIds([another.memento.id]); }} onClose={() => setAnother(null)} />}
      {files && <ImportMany files={files} onClose={() => setFiles(null)} onPlace={() => { setFiles(null); setListing(true); }} />}
      {found && idle && (
        <section aria-label="Search result" className="absolute inset-x-4 bottom-[calc(100px+env(safe-area-inset-bottom))] z-10 mx-auto max-w-[400px] rounded-[28px] bg-white p-5 shadow-float">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0"><h2 className="font-title text-[22px] leading-tight wrap-anywhere">{found.name}</h2>{found.where && <p className="mt-1 line-clamp-2 leading-snug text-soft">{found.where}</p>}</div>
            <button aria-label="Close search result" onClick={() => setFound(null)} className="-mt-1 -mr-1 grid size-12 shrink-0 place-items-center rounded-full bg-[#e9efec]"><Icon name="close" /></button>
          </div>
          <button className="btn mt-4 w-full" onClick={() => adding.set(true)}><Icon name="pin" />Pin a memento here</button>
        </section>
      )}
      {listing && (
        <Sheet title="Where were these taken?" onClose={() => setListing(false)}>
          <p className="mt-2 text-soft">These photos didn’t record a location. Tap one to put it on your map.</p>
          <ul className="mt-4 grid grid-cols-2 gap-3">
            {unplaced.map((m) => (
              // eslint-disable-next-line @next/next/no-img-element -- a small stored picture, already the right size
              <li key={m.id}><button className="w-full text-left" onClick={() => void placeIt(m)}>{m.thumb && <img src={m.thumb} alt="" className="aspect-square w-full rounded-2xl object-cover" />}<b className="mt-1.5 block wrap-anywhere">{m.title}</b></button></li>
            ))}
          </ul>
        </Sheet>
      )}
      {starting && <StartAdding onReady={(p) => void begin(p)} onCamera={() => { adding.set(false); setCamera({}); }} onMany={(f) => { adding.set(false); setFiles(f); }} onClose={() => adding.set(false)} />}
      {draft && <MementoForm draft={draft} onSaved={saved} onClose={() => setDraft(null)} />}
      {open && open.length > 0 && (
        <Sheet key={openIds?.join()} title={one ? one.title : `${open.length} mementos here`} onClose={() => setOpenIds(null)} hero={!!one?.photos.length && <Photos memento={one} shape="h-[52dvh]" />}>
          {one ? <Details memento={one} {...actions} /> : open.map((m) => (
            <article key={m.id} className="mt-5">
              <Photos memento={m} shape="h-[36dvh] rounded-2xl" />
              <h3 className="font-title mt-3 text-[22px] wrap-anywhere">{m.title}</h3>
              <Details memento={m} {...actions} />
            </article>
          ))}
        </Sheet>
      )}
    </main>
  );
}
