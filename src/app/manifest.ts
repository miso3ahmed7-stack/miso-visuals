import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MISO_VISUALS", short_name: "MISO_VISUALS", description: "Video editing, motion design and VFX.",
    start_url: "/", display: "standalone", background_color: "#030504", theme_color: "#030504",
    icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png", purpose: "any" as const })),
  };
}
