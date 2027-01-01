// Small stand-ins for the parts of Next.js the shared components use. Pages live on the hash, like #album.
import { useSyncExternalStore, type AnchorHTMLAttributes, type ImgHTMLAttributes } from "react";

const PAGES = ["/album", "/passport", "/more"];
const hash = (path: string) => (PAGES.includes(path) ? `#${path.slice(1)}` : "#map");
const listen = (f: () => void) => { addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); };
export const usePathname = () => useSyncExternalStore(listen, () => PAGES.find((p) => location.hash === hash(p)) ?? "/");
const router = { push: (path: string) => { location.hash = hash(path); } };
export const useRouter = () => router;

export function Link({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) { return <a href={hash(href)} {...rest} />; }
export function Image({ unoptimized: _, alt, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean }) { return <img alt={alt} {...rest} />; }
