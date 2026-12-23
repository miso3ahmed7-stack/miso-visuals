import { ImageResponse } from "next/og";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "MISO_VISUALS — Ahmed Khamis, Video Editor & Motion Designer";
export default function OG() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", color: "#f2fff7", background: "radial-gradient(circle at 10% 0%, #14c75f 0%, #06512a 30%, #010302 72%)" }}>
        <div style={{ fontSize: 138, fontWeight: 900, letterSpacing: -4, display: "flex" }}>MISO<span style={{ color: "#1fff7a" }}>_</span>VISUALS</div>
        <div style={{ fontSize: 34, marginTop: 18, color: "#cfeedb" }}>Ahmed Khamis, Video Editor & Motion Designer</div>
      </div>
    ),
    size,
  );
}
