"use client";

import { useEffect, useRef, useState } from "react";
import { preparePhoto, type ReadyPhoto } from "@/lib/photo";
import type { ShownPhoto } from "@/lib/types";
import { Icon } from "./Icon";
import { usePhoto } from "./Photos";

/** The in-app camera. With `over`, the old photo lies faintly on top so the new one can be lined up with it. */
export function Camera({ over, onTaken, onClose, onChooseInstead }: { over?: ShownPhoto; onTaken: (photo: ReadyPhoto) => void; onClose: () => void; onChooseInstead: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), video = useRef<HTMLVideoElement>(null), frame = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"starting" | "live" | "busy" | "blocked" | "missing" | "failed">("starting");
  const [strength, setStrength] = useState(45);
  const [ratio, setRatio] = useState(3 / 4);
  const { url } = usePhoto(over);
  useEffect(() => { const d = dialog.current; if (!d?.open) d?.showModal(); return () => d?.close(); }, []);
  useEffect(() => {
    let stream: MediaStream | null = null, gone = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("", "NotFoundError");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
        if (gone || !video.current) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play();
        if (!gone) setState("live");
      } catch (e) { if (!gone) setState((e as Error).name === "NotAllowedError" ? "blocked" : "missing"); }
    })();
    return () => { gone = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const take = async () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    // Keep exactly what the frame shows, so it lines up with the old photo in the slider.
    const s = Math.min(v.videoWidth / ratio, v.videoHeight), w = Math.round(s * ratio), h = Math.round(s), canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d")!.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, w, h);
    setState("busy"); v.pause();
    try {
      const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.95));
      onTaken(await preparePhoto(new File([blob], "camera.jpg", { type: "image/jpeg" })));
    } catch { setState("failed"); void v.play().catch(() => {}); }
  };
  const broken = state === "blocked" || state === "missing";
  return (
    <dialog ref={dialog} aria-label="Camera" onCancel={(e) => { e.preventDefault(); onClose(); }} className="m-0 h-dvh max-h-none w-screen max-w-none bg-deep text-white">
      <div className="flex h-full flex-col items-center gap-4 px-4 pt-[calc(12px+env(safe-area-inset-top))] pb-[calc(18px+env(safe-area-inset-bottom))]">
        <div className="flex w-full items-center justify-between">
          <p className="font-title text-[22px]">{over ? "Line it up with the old photo" : "Take a photo"}</p>
          <button aria-label="Close camera" onClick={onClose} className="grid size-12 place-items-center rounded-full bg-white text-ink"><Icon name="close" /></button>
        </div>
        <div className="grid min-h-0 w-full flex-1 place-items-center [container-type:size]">
          {broken ? (
            <div role="alert" className="max-w-sm rounded-3xl bg-white p-6 text-ink">
              <p className="font-title text-2xl">{state === "blocked" ? "The camera is blocked" : "No camera found"}</p>
              <p className="mt-2">{state === "blocked" ? "Allow the camera for this site in your browser’s settings, or choose a photo you’ve already taken." : "Choose a photo you’ve already taken instead."}</p>
              <button className="btn mt-4 w-full" onClick={onChooseInstead}><Icon name="photo" />Choose a photo</button>
            </div>
          ) : (
            <div ref={frame} className="relative overflow-hidden rounded-3xl bg-black" style={{ aspectRatio: ratio, width: `min(100cqw, ${100 * ratio}cqh)` }}>
              <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
              {/* eslint-disable-next-line @next/next/no-img-element -- the person's own stored photo */}
              {url && <img src={url} alt="The old photo" onLoad={(e) => setRatio(Math.min(1.8, Math.max(0.5, e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)))} style={{ opacity: strength / 100 }} className="pointer-events-none absolute inset-0 h-full w-full object-cover" />}
            </div>
          )}
        </div>
        {state === "busy" && <p role="status">{over ? "Saving…" : "Finding where you are…"}</p>}
        {state === "failed" && <p role="alert" className="rounded-2xl bg-white px-4 py-3 text-ink">That photo didn’t work. Try again.</p>}
        {url && !broken && (
          <label className="flex w-full max-w-sm items-center gap-3 font-bold">Old photo
            <input type="range" min={0} max={90} value={strength} onChange={(e) => setStrength(Number(e.target.value))} className="h-11 flex-1 accent-sun" />
          </label>
        )}
        {!broken && <button aria-label="Take the photo" disabled={state !== "live" && state !== "failed"} onClick={() => void take()} className="size-20 shrink-0 rounded-full border-6 border-white bg-sun transition-transform active:scale-90 disabled:opacity-50" />}
      </div>
    </dialog>
  );
}
