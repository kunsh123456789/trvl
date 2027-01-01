import { useSyncExternalStore } from "react";
import { getAccount, onAccount } from "./account";
import { cloudStore, LimitError, openCloud, reloadCloud } from "./cloud-store";
import { deviceStore } from "./device-store";
import { ACCOUNTS, SAVED_WHERE } from "./platform";
import { EMPTY, type Status } from "./store";
import type { NewPhoto, SavedPin } from "./types";

/** The person's own mementos: in their account when signed in, otherwise on this device. Screens don't need to know which. */
const active = () => (getAccount().status === "in" ? cloudStore : deviceStore);
const waiting = () => getAccount().status === "loading";
const followAccount = () => { const a = getAccount(); openCloud(a.status === "in" ? a.id : ""); };
function subscribe(l: () => void) {
  followAccount(); // it may have changed while no screen was looking
  const off = [onAccount(() => { followAccount(); l(); }), deviceStore.shelf.subscribe(l), cloudStore.shelf.subscribe(l)];
  return () => off.forEach((f) => f());
}
export const useMyPins = () => useSyncExternalStore(subscribe, () => (waiting() ? EMPTY : active().shelf.view.placed), () => EMPTY);
/** Mementos that still need a location. */
export const useUnplaced = () => useSyncExternalStore(subscribe, () => (waiting() ? EMPTY : active().shelf.view.unplaced), () => EMPTY);
export const usePinStatus = () => useSyncExternalStore(subscribe, (): Status => (waiting() ? "loading" : active().shelf.view.status), () => "loading" as const);
export const useInAccount = () => useSyncExternalStore(onAccount, () => getAccount().status === "in", () => false);
export const useSavedWhere = () => (useInAccount() ? "Saved privately in your account." : ACCOUNTS ? "Saved on this device. Sign in under More to keep it in your account." : SAVED_WHERE);
export const reloadPins = () => reloadCloud();

export const savePin = (pin: SavedPin, added?: NewPhoto[]) => active().savePin(pin, added);
export const getPin = (id: string) => active().getPin(id);
export const getPictures = (key: string) => active().getPictures(key);
export const deletePin = (id: string) => active().deletePin(id);
export const deleteEverything = () => active().deleteEverything();
/** An address for the full picture, and how to let go of it. */
export async function getPhoto(key: string): Promise<{ url: string; release: () => void } | null> {
  const blob = await active().getPhoto(key);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  return { url, release: () => URL.revokeObjectURL(url) };
}
/** Why saving failed, in words for the person. */
export const whyNotSaved = (e: unknown) => (e instanceof LimitError ? `Your account holds up to ${getAccount().photoLimit} photos, and it’s full.`
  : getAccount().status === "in" ? "Your account couldn’t be reached." : "Storage is full, blocked or out of reach.");

/** Mementos still on this device while signed in, waiting to be moved. */
export const useLeftBehind = () => useSyncExternalStore(subscribe, () => (getAccount().status === "in" ? deviceStore.shelf.view.placed.length + deviceStore.shelf.view.unplaced.length : 0), () => 0);
const isUuid = (id: string) => /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);
/** Moves them one at a time. Each is deleted from the device only after the account has all of it. */
export async function moveToAccount(progress: (done: number, of: number) => void) {
  await reloadCloud(true); // so anything an interrupted move already sent is known about
  if (cloudStore.shelf.view.status !== "ready") throw new Error("offline");
  const ids = deviceStore.shelf.ids();
  for (const [i, id] of ids.entries()) {
    const pin = await deviceStore.getPin(id);
    if (pin) {
      const added: NewPhoto[] = [], photos = [];
      for (const p of pin.photos) {
        const pictures = await deviceStore.getPictures(p.key);
        if (!pictures) throw new Error("a photo is missing");
        const key = crypto.randomUUID();
        added.push({ key, ...pictures }); photos.push({ ...p, key });
      }
      await cloudStore.savePin({ ...pin, id: isUuid(pin.id) ? pin.id : crypto.randomUUID(), photos }, added); // accounts only take one kind of id
      await deviceStore.deletePin(id);
    }
    progress(i + 1, ids.length);
  }
}
