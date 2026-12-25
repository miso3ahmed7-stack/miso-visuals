"use client";
import { useEffect, useRef, useState } from "react";
import { parseInstagram, parseVideo } from "@/lib/media";

export type Playable = { videoUrl: string; instagramUrl: string; posterUrl: string; title: string };
export const playable = (p: Pick<Playable, "videoUrl" | "instagramUrl">) => !!parseVideo(p.videoUrl) || !!parseInstagram(p.instagramUrl);

/** Real video files and YouTube/Vimeo play directly; Instagram only through its official embed. */
export default function Player({ item, onEnded, onProgress }: { item: Playable; onEnded?: () => void; onProgress?: (k: number) => void }) {
  const v = parseVideo(item.videoUrl);
  const ig = parseInstagram(item.instagramUrl);
  if (v?.kind === "file") return <video className="player" src={v.src} poster={item.posterUrl || undefined} controls autoPlay playsInline onEnded={onEnded} onTimeUpdate={(e) => onProgress?.(e.currentTarget.currentTime / (e.currentTarget.duration || 1))} />;
  if (v) return <iframe className="player" src={v.src} title={item.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />;
  if (ig) return <InstagramEmbed embedUrl={ig.embedUrl} permalink={ig.permalink} title={item.title} />;
  return null;
}

function InstagramEmbed({ embedUrl, permalink, title }: { embedUrl: string; permalink: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    // Instagram's embed posts its size once it has really rendered. No message means it was blocked.
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== "https://www.instagram.com" || e.source !== frame.current?.contentWindow) return;
      clearTimeout(timer.current);
      setState("ready");
    };
    addEventListener("message", onMessage);
    timer.current = setTimeout(() => setState("failed"), 10_000);
    return () => {
      removeEventListener("message", onMessage);
      clearTimeout(timer.current);
    };
  }, []);
  const onLoad = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState((s) => (s === "ready" ? s : "failed")), 3000);
  };
  return (
    <div className="ig" data-state={state}>
      <iframe ref={frame} className="player" src={embedUrl} title={title} onLoad={onLoad} allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
      {state !== "ready" && (
        <div className="ig-cover" role="status">
          <p>{state === "loading" ? "Loading the reel…" : "Instagram didn't load here."}</p>
          <a className="btn" href={permalink} target="_blank" rel="noopener noreferrer">Watch on Instagram</a>
        </div>
      )}
    </div>
  );
}
