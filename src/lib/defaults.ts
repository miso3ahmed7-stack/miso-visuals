import type { Comparison, Project, SiteSettings } from "./types";

export const DEFAULT_SETTINGS: SiteSettings = {
  brand: "MISO_VISUALS",
  ownerName: "AHMED KHAMIS",
  role: "VIDEO EDITOR & MOTION DESIGNER",
  hero: {
    eyebrow: "Portfolio — Edit / Motion / Story",
    statementLine1: "BEYOND THE FRAME.",
    statementLine2: "BEYOND THE ORDINARY.",
    subtitle: "High-end video editing and motion design for creators and brands who want their story to be felt, not just watched.",
  },
  intro: {
    label: "The Cut",
    text: "I don't just cut clips. I shape *rhythm, tension and emotion* — frame by frame — until an idea becomes a *visual experience* people remember.",
  },
  about: {
    heading: "A visual storyteller working where *the edit meets motion.*",
    paragraphs: [
      "I'm Ahmed Khamis — a video editor and motion designer working under the name MISO_VISUALS.",
      "My work starts long before the timeline. I look for the idea worth telling, then build the pacing, the sound, the typography and the movement around it. Every cut has a reason. Every transition carries the story forward.",
      "Raw footage is a starting point, not a limit. My job is to take what's there and turn it into something deliberate, cinematic and unmistakably yours.",
    ],
    imageUrl: "",
    imageAlt: "Portrait of Ahmed Khamis",
  },
  services: [
    { id: "svc-editing", title: "High-End Video Editing", description: "Story-first editing with precise pacing, sound design and colour that holds attention from the first frame." },
    { id: "svc-motion", title: "Advanced Motion Graphics", description: "Kinetic typography, graphic systems and animated details that give every piece its own visual language." },
    { id: "svc-reels", title: "Creative Reel Concepts", description: "Ideas built for short-form — hooks, structure and rhythm designed around how people actually watch." },
    { id: "svc-story", title: "Visual Storytelling", description: "Turning raw material into a narrative with a beginning, a build and a payoff." },
    { id: "svc-social", title: "Premium Social Media Content", description: "Consistent, elevated content for feeds and stories that looks crafted, not churned out." },
    { id: "svc-direction", title: "Cinematic Visual Direction", description: "Look, tone and visual direction that unify a project — from the first concept to the final export." },
  ],
  process: [
    { id: "p-idea", title: "Idea", description: "Every project begins with a single question: what should the viewer feel?" },
    { id: "p-concept", title: "Concept", description: "The idea becomes a structure — references, pacing, tone and the shape of the story." },
    { id: "p-edit", title: "Editing", description: "Footage is selected, cut and timed. Rhythm is found. Sound locks the emotion in place." },
    { id: "p-motion", title: "Motion", description: "Typography, graphics and transitions are designed to move with the edit, never against it." },
    { id: "p-final", title: "Final Visual Experience", description: "Colour, polish and delivery — a finished piece built to be watched more than once." },
  ],
  contact: {
    headlineLine1: "HAVE A PROJECT IN MIND?",
    headlineLine2: "LET'S CREATE SOMETHING UNFORGETTABLE.",
    instagramHandle: "@miso_visuals",
    instagramUrl: "https://www.instagram.com/miso_visuals/",
    phone: "01286669302",
    phoneIntl: "+201286669302",
    note: "Send a message on Instagram or call directly to talk about your next project.",
  },
  footer: { tagline: "BEYOND THE FRAME. BEYOND THE ORDINARY.", note: "Video editing & motion design." },
  seo: {
    title: "MISO_VISUALS — Ahmed Khamis · Video Editor & Motion Designer",
    description: "Portfolio of Ahmed Khamis (MISO_VISUALS) — high-end video editing, advanced motion graphics, creative reel concepts and cinematic visual direction.",
    ogImageUrl: "",
  },
};

const AT = "2026-11-21T00:00:00.000Z";
const REELS = ["DblGVEPB0hQ", "DfkCw1rOMni", "DfGVvcABgWT"].map((c) => `https://www.instagram.com/reel/${c}/`);

export const emptyProject = (): Project => ({
  id: "", title: "", description: "", category: "", year: "", coverUrl: "", posterUrl: "", instagramUrl: "", videoUrl: "",
  featured: false, published: true, order: 0, createdAt: "", updatedAt: "",
});
export const emptyComparison = (): Comparison => ({
  id: "", title: "", description: "", beforeLabel: "BEFORE", afterLabel: "AFTER", instagramUrl: "", videoUrl: "", posterUrl: "",
  beforeVideoUrl: "", afterVideoUrl: "", beforePosterUrl: "", afterPosterUrl: "", published: true, order: 0, createdAt: "", updatedAt: "",
});

const BICEPS = {
  title: "Biceps workout",
  description: "Raw gym takes turned into a guided workout reel, with animated titles, anatomy callouts and a new grade.",
  videoUrl: "/videos/biceps-after.mp4",
};

export const DEFAULT_PROJECTS: Project[] = [
  { ...emptyProject(), ...BICEPS, id: "prj-biceps", category: "Fitness reel", posterUrl: "/videos/biceps-after.jpg", featured: true, createdAt: AT, updatedAt: AT },
];
export const DEFAULT_COMPARISONS: Comparison[] = [
  {
    ...emptyComparison(), ...BICEPS, id: "cmp-biceps", posterUrl: "/videos/biceps-after.jpg", createdAt: AT, updatedAt: AT,
    beforeVideoUrl: "/videos/biceps-before.mp4", afterVideoUrl: "/videos/biceps-after.mp4",
    beforePosterUrl: "/videos/biceps-before.jpg", afterPosterUrl: "/videos/biceps-after.jpg",
  },
  ...REELS.map((instagramUrl, i) => ({
    ...emptyComparison(), id: `cmp-seed-${i + 1}`, title: `Reel 0${i + 1}`,
    description: "Raw footage on one side, the finished edit on the other. Watch the full transformation on Instagram.",
    instagramUrl, order: i + 1, createdAt: AT, updatedAt: AT,
  })),
];

/** Fill anything missing in stored settings from the defaults, so older saves keep working. */
export function mergeSettings(raw: Partial<SiteSettings> | null | undefined): SiteSettings {
  const d = structuredClone(DEFAULT_SETTINGS);
  if (!raw) return d;
  return {
    ...d, ...raw,
    hero: { ...d.hero, ...raw.hero }, intro: { ...d.intro, ...raw.intro }, about: { ...d.about, ...raw.about },
    contact: { ...d.contact, ...raw.contact }, footer: { ...d.footer, ...raw.footer }, seo: { ...d.seo, ...raw.seo },
    services: raw.services ?? d.services, process: raw.process ?? d.process,
  };
}
