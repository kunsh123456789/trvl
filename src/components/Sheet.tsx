"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A panel that rises over the page. Escape, the backdrop and any close button all call onClose. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto mb-3 max-h-[88dvh] w-[min(100%-24px,460px)] overflow-auto rounded-2xl bg-white p-5 text-ink backdrop:bg-[#062028]/60 sm:mb-auto">
      <h2 className="font-title text-[27px] leading-tight text-balance">{title}</h2>
      {children}
      <button className="btn-plain mt-4 w-full" onClick={onClose}>Close</button>
    </dialog>
  );
}
