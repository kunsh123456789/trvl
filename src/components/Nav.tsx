"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Sheet } from "./Sheet";

export function Nav() {
  const path = usePathname();
  const [adding, setAdding] = useState(false);
  const item = (href: string, text: string) => {
    const on = path === href;
    return (
      <Link href={href} aria-current={on ? "page" : undefined}
        className={`relative grid h-full place-items-center font-bold ${on ? "after:absolute after:bottom-3 after:h-1 after:w-9 after:rounded-sm after:bg-cherry" : "text-soft"}`}>{text}</Link>
    );
  };
  return (
    <>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 grid h-[calc(72px+env(safe-area-inset-bottom))] grid-cols-[1fr_84px_1fr] items-center bg-white pb-[env(safe-area-inset-bottom)]">
        {item("/", "Map")}
        <button aria-label="Add photos" onClick={() => setAdding(true)} className="-mt-6 grid size-[68px] place-items-center justify-self-center rounded-full border-[5px] border-white bg-sun active:scale-95">
          <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M12 4v16M4 12h16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
        </button>
        {item("/passport", "Passport")}
      </nav>
      {adding && <Sheet title="Adding photos isn’t ready yet" onClose={() => setAdding(false)}><p className="mt-2">It arrives once accounts are in, so your photos have somewhere private to live.</p></Sheet>}
    </>
  );
}
