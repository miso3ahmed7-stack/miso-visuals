import { ImageResponse } from "next/og";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "MISO_VISUALS. Video editing, motion design and VFX";
export default function OG() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, color: "#eef3ef", background: "linear-gradient(160deg, #0d1511 0%, #060807 60%)" }}>
        <div style={{ fontSize: 34, color: "#93a098", display: "flex" }}>Video editing, motion design and VFX</div>
        <div style={{ fontSize: 150, fontWeight: 900, letterSpacing: -5, display: "flex", alignItems: "flex-end", width: "100%" }}>MISO<div style={{ flex: 1, height: 16, margin: "0 14px 22px", background: "#1fff7a" }} />VISUALS</div>
      </div>
    ),
    size,
  );
}
