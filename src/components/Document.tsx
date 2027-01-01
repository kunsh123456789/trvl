import Link from "next/link";
import type { ReactNode } from "react";

/** A plain page of reading, for the terms and the privacy policy. */
export function Document({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-paper-sky px-[18px] pt-[calc(20px+env(safe-area-inset-top))] pb-32">
      <article className="panel mx-auto max-w-2xl [&_h2]:mt-6 [&_h2]:font-title [&_h2]:text-[22px] [&_li]:mt-1.5 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        <Link href="/more" className="inline-flex min-h-11 items-center underline">Back</Link>
        <h1 className="font-title text-[38px] leading-tight">{title}</h1>
        <p className="rounded-2xl bg-paper-sun p-4">This is a draft for testing. It needs a legal check before the app opens to the public.</p>
        {children}
      </article>
    </main>
  );
}
