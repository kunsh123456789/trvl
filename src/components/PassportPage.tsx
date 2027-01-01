"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { DEMO_TRIP } from "@/lib/demo";
import { demoHidden, opening } from "@/lib/flags";
import { useMyPins } from "@/lib/pin-store";
import { stampSvg } from "@/lib/stamp";

export function PassportPage() {
  const mine = useMyPins(), hidden = demoHidden.use(), router = useRouter();
  const all = useMemo(() => [...(hidden ? [] : DEMO_TRIP), ...mine].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")), [hidden, mine]);
  const countries = [...new Set(all.map((m) => m.countryName).filter(Boolean))].sort();
  return (
    <main className="min-h-dvh bg-paper-pink px-[18px] pt-[calc(20px+env(safe-area-inset-top))] pb-32">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-title text-[42px] leading-none">Passport</h1>
        {all.length === 0 ? <p className="mt-4 max-w-[60ch] text-lg">No stamps yet. Add a memento and its stamp appears here.</p> : (
          <>
            <p className="mt-4 text-lg"><b>{countries.length} {countries.length === 1 ? "country" : "countries"}:</b> {countries.join(", ")}</p>
            {!hidden && <p className="mt-3 inline-block rounded-full bg-sun px-4 py-1.5">Includes the demo trip</p>}
            <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
              {all.map((m) => (
                <li key={m.id}>
                  <button className="w-full rounded-2xl p-1 transition-transform active:scale-95" aria-label={`Open ${m.title}`} onClick={() => { opening.set(m.id); router.push("/"); }} dangerouslySetInnerHTML={{ __html: stampSvg(m) }} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
