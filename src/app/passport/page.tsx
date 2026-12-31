import type { Metadata } from "next";

export const metadata: Metadata = { title: "Passport" };

export default function Passport() {
  return (
    <main className="min-h-dvh bg-paper-pink px-[18px] pt-[calc(20px+env(safe-area-inset-top))] pb-32">
      <h1 className="font-title text-[42px] leading-none">Passport</h1>
      <p className="mt-4 max-w-[60ch] text-lg">Your stamps and country count will live here. This page is built after adding photos works.</p>
    </main>
  );
}
