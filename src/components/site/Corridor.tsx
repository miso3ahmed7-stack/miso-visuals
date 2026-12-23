"use client";
import { useId } from "react";

/**
 * An illustrated frame used where no footage has been uploaded: the same shot, ungraded and graded.
 * It is always captioned as an illustration, never passed off as client work.
 */
const VP = { x: 800, y: 455 };
const ribs = [1, 0.74, 0.55, 0.41, 0.31, 0.235, 0.18];
const rect = (k: number) => ({ x0: VP.x - 800 * k, x1: VP.x + 800 * k, y0: VP.y - 455 * k, y1: VP.y + 445 * k });

export default function Corridor({ graded, className }: { graded?: boolean; className?: string }) {
  const id = useId().replace(/[^\w-]/g, "");
  const c = graded
    ? { bg: "#010302", wall: "#04170d", wall2: "#020c07", floor: "#032314", ceil: "#010805", rib: "#1fff7a", door: "#eafff3", man: "#000" }
    : { bg: "#7d817c", wall: "#8b8f89", wall2: "#7f837e", floor: "#959992", ceil: "#747873", rib: "#a3a7a0", door: "#c3c6bf", man: "#5b5f5a" };
  const d = rect(0.135);
  return (
    <svg className={className} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}h`} cx={VP.x} cy={VP.y + 20} r="620" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#c9ffe0" stopOpacity=".95" /><stop offset=".14" stopColor="#1fff7a" stopOpacity=".62" />
          <stop offset=".42" stopColor="#0a9a48" stopOpacity=".26" /><stop offset="1" stopColor="#053a1c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}f`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#d9ffe9" stopOpacity=".95" /><stop offset=".3" stopColor="#1fff7a" stopOpacity=".5" /><stop offset="1" stopColor="#1fff7a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill={c.bg} />
      {ribs.map((k, i) => {
        const a = rect(k), b = rect(ribs[i + 1] ?? 0.135);
        const even = i % 2 === 0;
        return (
          <g key={k}>
            <path d={`M${a.x0} ${a.y0}L${b.x0} ${b.y0}V${b.y1}L${a.x0} ${a.y1}Z`} fill={even ? c.wall : c.wall2} />
            <path d={`M${a.x1} ${a.y0}L${b.x1} ${b.y0}V${b.y1}L${a.x1} ${a.y1}Z`} fill={even ? c.wall2 : c.wall} />
            <path d={`M${a.x0} ${a.y0}L${b.x0} ${b.y0}H${b.x1}L${a.x1} ${a.y0}Z`} fill={c.ceil} />
            <path d={`M${a.x0} ${a.y1}L${b.x0} ${b.y1}H${b.x1}L${a.x1} ${a.y1}Z`} fill={c.floor} />
          </g>
        );
      })}
      {graded && <rect width="1600" height="900" fill={`url(#${id}h)`} />}
      {ribs.slice(1).map((k) => {
        const a = rect(k);
        return (
          <g key={k} fill="none" stroke={c.rib}>
            {graded && <path d={`M${a.x0} ${a.y1}V${a.y0}H${a.x1}V${a.y1}`} strokeWidth={k * 34} opacity=".13" />}
            {graded && <path d={`M${a.x0} ${a.y1}V${a.y0}H${a.x1}V${a.y1}`} strokeWidth={k * 16} opacity=".22" />}
            <path d={`M${a.x0} ${a.y1}V${a.y0}H${a.x1}V${a.y1}`} strokeWidth={k * 6} stroke={graded ? "#b6ffd4" : c.rib} />
          </g>
        );
      })}
      <rect x={d.x0} y={d.y0} width={d.x1 - d.x0} height={d.y1 - d.y0} fill={c.door} />
      {graded && <path d={`M${d.x0} ${d.y1}H${d.x1}L1180 900H420Z`} fill={`url(#${id}f)`} />}
      {/* The figure, walking toward the camera, and the shadow it throws at us */}
      <path d="M776 590H824L905 900H695Z" fill={graded ? "#010302" : "#777b76"} opacity={graded ? 0.82 : 0.5} />
      <g fill={c.man}>
        <ellipse cx="800" cy="418" rx="16" ry="20" />
        <path d="M792 430h16v14c17 3 27 9 30 24l9 62-10 3-6-24 3 47h-68l3-47-6 24-10-3 9-62c3-15 13-21 30-24Z" />
        <path d="M775 552h23l-3 42h-16ZM802 552h23l-4 42h-16Z" />
      </g>
    </svg>
  );
}
