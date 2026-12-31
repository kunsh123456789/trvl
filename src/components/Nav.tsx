"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

export function Nav() {
  const path = usePathname();
  const [adding, setAdding] = useState(false);
  const item = (href: string, text: string, icon: "map" | "passport") => {
    const on = path === href;
    return (
      <Link href={href} aria-current={on ? "page" : undefined}
        className={`grid h-full content-center justify-items-center gap-0.5 rounded-full text-[15px] leading-tight font-bold ${on ? "text-ink" : "text-soft"}`}>
        <span className={`grid h-8 w-14 place-items-center rounded-full ${on ? "bg-paper-mint" : ""}`}><Icon name={icon} /></span>{text}
      </Link>
    );
  };
  return (
    <>
      <nav aria-label="Main" className="fixed inset-x-4 bottom-[calc(14px+env(safe-area-inset-bottom))] z-20 mx-auto grid h-[72px] max-w-[400px] grid-cols-[1fr_76px_1fr] items-center rounded-full bg-white px-2 shadow-float">
        {item("/", "Map", "map")}
        <button aria-label="Add photos" onClick={() => setAdding(true)} className="grid size-14 place-items-center justify-self-center rounded-full bg-sun transition-transform active:scale-90">
          <Icon name="plus" size={28} />
        </button>
        {item("/passport", "Passport", "passport")}
      </nav>
      {adding && <Sheet title="Adding photos isn’t ready yet" onClose={() => setAdding(false)}><p className="mt-3">It arrives once accounts are in, so your photos have somewhere private to live.</p></Sheet>}
    </>
  );
}
