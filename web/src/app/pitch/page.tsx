"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

/** The pitch is the recorded demo: a real round played on Sepolia, with captions. */
export default function Pitch() {
  return (
    <section className="relative -mt-[4.5rem] min-h-screen bg-[#7a0a1e] px-4 pb-16 pt-28 text-white">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-5">
        <h1 className="font-hero text-center text-4xl sm:text-5xl">Our pitch</h1>
        <p className="max-w-2xl text-center text-white/85">A real round of Find Your Santa played on Sepolia with the Zama relayer: create, join, shuffle under encryption, unseal, send a parcel and hunt.</p>
        <div className="w-full overflow-hidden rounded-2xl border-4 border-white bg-black shadow-2xl">
          <video className="aspect-video w-full" src="/video/find-your-santa-pitch.mp4" controls playsInline preload="metadata" />
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/villages" className="btn">Play now <ArrowRight className="ml-1 inline" size={16} /></Link>
          <Link href="/practice" className="btn btn-ghost">Try practice</Link>
        </div>
      </div>
    </section>
  );
}
