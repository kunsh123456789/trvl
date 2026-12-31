import type { Metadata } from "next";

export const metadata: Metadata = { title: "Offline" };

export default function Offline() {
  return (
    <main className="grid min-h-dvh content-center bg-paper-sun px-6 pb-32">
      <h1 className="font-title text-[38px] leading-none">You’re offline</h1>
      <p className="mt-3 text-lg">The map needs a connection. Reconnect, then open the map again.</p>
      {/* A plain link on purpose: a full page load is what checks the connection again. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="btn mt-6 justify-self-start">Open the map</a>
    </main>
  );
}
