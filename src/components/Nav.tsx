"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { adding } from "@/lib/flags";
import { Icon } from "./Icon";

export function Nav() {
  const path = usePathname(), router = useRouter();
  const add = () => { adding.set(true); if (path !== "/") router.push("/"); };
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
      <nav aria-label="Main" className="fixed inset-x-4 bottom-[calc(14px+env(safe-area-inset-bottom))] z-20 mx-auto grid h-[72px] max-w-[400px] grid-cols-[1fr_76px_1fr] items-center rounded-full bg-white px-2 shadow-float">
        {item("/", "Map", "map")}
        <button aria-label="Add a memento" onClick={add} className="grid size-14 place-items-center justify-self-center rounded-full bg-sun transition-transform active:scale-90">
          <Icon name="plus" size={28} />
        </button>
        {item("/passport", "Passport", "passport")}
      </nav>
  );
}
