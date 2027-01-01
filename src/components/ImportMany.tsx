"use client";

import { useEffect, useRef, useState } from "react";
import { describe } from "@/lib/describe";
import { preparePhoto } from "@/lib/photo";
import { savePin, whyNotSaved } from "@/lib/pin-store";
import { Sheet } from "./Sheet";

type Tally = { done: number; placed: number; unplaced: number; unreadable: string[]; unsaved: string[]; why: string };
const photos = (n: number) => `${n} ${n === 1 ? "photo" : "photos"}`;

/** Adds photos one by one, each as its own memento. What's finished is already saved if it's stopped halfway. */
export function ImportMany({ files, onClose, onPlace }: { files: File[]; onClose: () => void; onPlace: () => void }) {
  const [tally, setTally] = useState<Tally>({ done: 0, placed: 0, unplaced: 0, unreadable: [], unsaved: [], why: "" });
  const [finished, setFinished] = useState(false);
  const stop = useRef(false), started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      const t: Tally = { done: 0, placed: 0, unplaced: 0, unreadable: [], unsaved: [], why: "" };
      for (const file of files) {
        if (stop.current) break;
        const photo = await preparePhoto(file).catch(() => null);
        if (!photo) t.unreadable.push(file.name);
        else try {
          const where = photo.spot ? await describe(photo.spot) : { place: "", country: "" }, key = crypto.randomUUID();
          await savePin({ id: crypto.randomUUID(), title: where.place || "Untitled", story: "", date: photo.date, lat: photo.spot?.lat ?? null, lng: photo.spot?.lng ?? null, ...where, tags: [], photos: [{ key, date: photo.date }], createdAt: Date.now() }, [{ key, full: photo.full, thumb: photo.thumb }]);
          if (photo.spot) t.placed++; else t.unplaced++;
        } catch (e) { t.why = whyNotSaved(e); t.unsaved.push(file.name); if (t.unsaved.length >= 3) stop.current = true; } // storage is full or blocked, so don't grind on
        t.done++;
        setTally({ ...t });
      }
      setFinished(true);
    })();
  }, [files]);
  const left = files.length - tally.done, close = () => { stop.current = true; onClose(); };
  return (
    <Sheet title={finished ? "Photos added" : "Adding your photos"} onClose={close} keepOpen>
      {!finished && <>
        <progress className="mt-5 h-3 w-full accent-ink" value={tally.done} max={files.length} aria-label="Photos added" />
        <p className="mt-2 text-lg">{tally.done} of {files.length}</p>
        <button className="btn-plain mt-4 w-full" onClick={() => { stop.current = true; }}>Stop here</button>
      </>}
      {finished && <>
        <ul className="mt-3 grid gap-1 text-lg">
          {tally.placed > 0 && <li>{photos(tally.placed)} pinned where you took {tally.placed === 1 ? "it" : "them"}.</li>}
          {tally.unplaced > 0 && <li>{photos(tally.unplaced)} didn’t record a location. Put {tally.unplaced === 1 ? "it" : "them"} on the map when you like.</li>}
          {!tally.placed && !tally.unplaced && <li>Nothing was added.</li>}
          {left > 0 && <li>{photos(left)} left out because you stopped or saving failed.</li>}
        </ul>
        {tally.unsaved.length > 0 && <p role="alert" className="mt-4 rounded-2xl bg-paper-pink p-4 wrap-anywhere"><b>Not saved:</b> {tally.unsaved.join(", ")}. {tally.why}</p>}
        {tally.unreadable.length > 0 && <p className="mt-4 rounded-2xl bg-paper-sun p-4 wrap-anywhere"><b>Couldn’t be opened:</b> {tally.unreadable.join(", ")}</p>}
        {tally.unplaced > 0 && <button className="btn mt-5 w-full" onClick={onPlace}>Choose locations</button>}
        <button className={`${tally.unplaced ? "btn-plain mt-2" : "btn mt-5"} w-full`} onClick={close}>Done</button>
      </>}
    </Sheet>
  );
}
