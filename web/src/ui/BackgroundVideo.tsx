"use client";
import { useEffect, useRef } from "react";

/** Full-bleed looping video with no controls. The source ends with a "Merry Christmas!" title card, so we loop before it appears. */
export function BackgroundVideo({ src, loopEnd }: { src: string; loopEnd: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current; if (!v) return;
    const i = setInterval(() => { if (v.currentTime >= loopEnd) v.currentTime = 0.2; }, 80);
    void v.play().catch(() => {});
    return () => clearInterval(i);
  }, [loopEnd]);
  return (
    <video ref={ref} className="bg-video h-full w-full object-cover" src={src} autoPlay muted loop playsInline preload="auto" tabIndex={-1} aria-hidden
      controls={false} disablePictureInPicture disableRemotePlayback controlsList="nodownload nofullscreen noplaybackrate noremoteplayback" />
  );
}
