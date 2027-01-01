"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";

/** A panel that rises from the bottom edge. Escape, the backdrop and the close button all call onClose. keepOpen ignores the backdrop, so a stray tap can't close a form. */
export function Sheet({ title, onClose, keepOpen, hero, children }: { title: string; onClose: () => void; keepOpen?: boolean; hero?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d?.open) d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && !keepOpen && onClose()}
      className="sheet mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-[480px] overflow-auto rounded-t-[28px] bg-white text-ink sm:mb-auto sm:rounded-[28px]">
      <div className="sticky top-0 z-10 h-0">
        <button aria-label="Close" onClick={onClose} className="absolute top-3 right-3 grid size-12 place-items-center rounded-full bg-white shadow-float"><Icon name="close" /></button>
      </div>
      {hero}
      <div className={`px-6 pb-[calc(24px+env(safe-area-inset-bottom))] ${hero ? "pt-5" : "pt-6"}`}>
        <h2 className={`font-title text-[30px] leading-[1.1] text-balance wrap-anywhere ${hero ? "" : "pr-14"}`}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
