"use client";

import type { Place } from "@/lib/places";
import { FULL_APP } from "@/lib/platform";
import { PlaceSearch } from "./PlaceSearch";
import { Sheet } from "./Sheet";

export function FindTown({ title, note, onPick, onClose }: { title: string; note: string; onPick: (place: Place | null) => void; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="mt-2 mb-4 text-soft">{note}</p>
      <div className="min-h-64"><PlaceSearch label={FULL_APP ? "Town or city" : "Address or town"} onPick={onPick} /></div>
      <button className="btn-plain mt-3 w-full" onClick={() => onPick(null)}>Find it on the map</button>
    </Sheet>
  );
}
