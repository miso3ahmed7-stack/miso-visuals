import type { Comparison, Project, SiteSettings } from "./types";

export const DEFAULT_SETTINGS: SiteSettings = {
  brand: "MISO_VISUALS",
  ownerName: "AHMED KHAMIS",
  role: "VIDEO EDITOR & MOTION DESIGNER",
  hero: {
    eyebrow: "Portfolio — Edit / Motion / Story",
    statementLine1: "The edit is",
    statementLine2: "everything.",
    subtitle: "Video editing, motion design and VFX for brands and creators.",
  },
  intro: {
    label: "The Cut",
    text: "We don't just cut clips. We shape *rhythm, tension and emotion*, frame by frame, until an idea becomes a *visual experience* people remember.",
  },
  about: {
    heading: "Visual storytellers working where *the edit meets motion.*",
    paragraphs: [
      "MISO_VISUALS is a creative production team led by Ahmed Khamis, video editor and motion designer.",
      "Our work starts long before the timeline. We look for the idea worth telling, then build the pacing, the sound, the typography and the movement around it. Every cut has a reason. Every transition carries the story forward.",
      "Raw footage is a starting point, not a limit. Our job is to take what's there and turn it into something deliberate, cinematic and unmistakably yours.",
    ],
    imageUrl: "/ahmed-khamis.webp",
    imageAlt: "Portrait of Ahmed Khamis",
  },
  services: [
    { id: "svc-editing", title: "High-End Video Editing", description: "Story-first editing with precise pacing, sound design and colour that holds attention from the first frame." },
    { id: "svc-motion", title: "Advanced Motion Graphics", description: "Kinetic typography, graphic systems and animated details that give every piece its own visual language." },
    { id: "svc-reels", title: "Creative Reel Concepts", description: "Ideas built for short-form: hooks, structure and rhythm designed around how people actually watch." },
    { id: "svc-story", title: "Visual Storytelling", description: "Turning raw material into a narrative with a beginning, a build and a payoff." },
    { id: "svc-social", title: "Premium Social Media Content", description: "Consistent, elevated content for feeds and stories that looks crafted, not churned out." },
    { id: "svc-direction", title: "Cinematic Visual Direction", description: "Look, tone and visual direction that unify a project, from the first concept to the final export." },
  ],
  team: {
    line1: "BUILT BY CREATIVES.",
    line2: "DELIVERED AS A TEAM.",
    text: "Every project passes through five desks. You talk to one person; specialists plan it, cut it, design it and check it.",
    roles: [
      { id: "r-direction", title: "Creative Direction", description: "Sets the look, the message and the references before a timeline is opened." },
      { id: "r-editing", title: "Editing", description: "Selects, trims and times the footage until the story holds attention." },
      { id: "r-motion", title: "Motion Design", description: "Builds the titles, graphics and charts, and moves them with the cut." },
      { id: "r-vfx", title: "VFX", description: "Separates, composites and grades every layer into one image." },
      { id: "r-quality", title: "Quality Control", description: "Checks colour, sound, captions and format before anything is delivered." },
    ],
    stats: [
      { id: "s-clients", value: 103, label: "Clients" },
      { id: "s-projects", value: 1342, label: "Projects delivered" },
    ],
  },
  process: [
    { id: "p-idea", title: "Idea", description: "Every project begins with a single question: what should the viewer feel?" },
    { id: "p-concept", title: "Concept", description: "The idea becomes a structure: references, pacing, tone and the shape of the story." },
    { id: "p-edit", title: "Editing", description: "Footage is selected, cut and timed. Rhythm is found. Sound locks the emotion in place." },
    { id: "p-motion", title: "Motion", description: "Typography, graphics and transitions are designed to move with the edit, never against it." },
    { id: "p-final", title: "Final Visual Experience", description: "Colour, polish and delivery. A finished piece built to be watched more than once." },
  ],
  contact: {
    headlineLine1: "HAVE A PROJECT IN MIND?",
    headlineLine2: "LET'S CREATE SOMETHING UNFORGETTABLE.",
    instagramHandle: "@miso_visuals",
    instagramUrl: "https://www.instagram.com/miso_visuals/",
    phone: "01286669302",
    phoneIntl: "+201286669302",
    whatsappText: "Hi MISO_VISUALS, I saw your website and I'd like to talk about a project.",
    note: "Tell us what you are making. Your brief opens in WhatsApp, ready to send.",
  },
  footer: { tagline: "BEYOND THE FRAME. BEYOND THE ORDINARY.", note: "Video editing, motion design and VFX." },
  seo: {
    title: "MISO_VISUALS | Video Editing, Motion Design & VFX",
    description: "MISO_VISUALS is a creative production team led by Ahmed Khamis. High-end video editing, motion graphics, VFX and creative direction for brands and creators.",
    ogImageUrl: "",
  },
};

const AT = "2026-11-21T00:00:00.000Z";

export const emptyProject = (): Project => ({
  id: "", title: "", description: "", category: "", year: "", coverUrl: "", posterUrl: "", instagramUrl: "", videoUrl: "",
  featured: false, published: true, order: 0, createdAt: "", updatedAt: "",
});
export const emptyComparison = (): Comparison => ({
  id: "", title: "", description: "", beforeLabel: "BEFORE", afterLabel: "AFTER", instagramUrl: "", videoUrl: "", posterUrl: "",
  beforeVideoUrl: "", afterVideoUrl: "", beforePosterUrl: "", afterPosterUrl: "", published: true, order: 0, createdAt: "", updatedAt: "",
});

/** Finished edits with their raw cuts, served from public/videos/<slug>-{before,after}.{mp4,jpg}. */
const EDITS = [
  { slug: "safer-lifts", title: "Safer lifts", description: "Four risky lifts, each followed by a safer one, in 21 seconds. Red and green 3D arrows, animated verdicts and muscle cards show the difference at a glance." },
  { slug: "chest", title: "Chest workout", description: "Nine exercises from incline press to cable crossover. 3D titles, neon motion arcs, muscle maps and screens that swing in behind the coach to recap each part." },
  { slug: "coach", title: "Coach explainer", category: "Talking head", description: "One locked-off take at a table. Glowing Arabic captions, animated charts and full-screen motion graphics carry the argument." },
  { slug: "shoulders", title: "Shoulder workout", description: "Sixteen exercises in 45 seconds. Neon motion arcs, 3D titles and anatomy cards turn raw gym takes into a guided session." },
  { slug: "muscle-guide", title: "Muscle guide", description: "Eight muscle groups filmed against one plain wall. Bold 3D titles, animated arrows and live exercise lists turn it into a training guide." },
  { slug: "full-body", title: "Full body workout", description: "Eight exercises, one minute. Raw takes turned into a guided session with glowing titles, set counts and muscle maps." },
  { slug: "biceps", title: "Biceps workout", description: "Raw gym takes turned into a guided workout reel, with animated titles, anatomy callouts and a new grade." },
].map(({ slug, category = "Fitness reel", ...e }) => ({ slug, category, text: e, before: `/videos/${slug}-before`, after: `/videos/${slug}-after` }));

export const DEFAULT_PROJECTS: Project[] = EDITS.map((e, i) => ({
  ...emptyProject(), ...e.text, id: `prj-${e.slug}`, category: e.category, videoUrl: `${e.after}.mp4`, posterUrl: `${e.after}.jpg`,
  featured: i === 0, order: i, createdAt: AT, updatedAt: AT,
}));
export const DEFAULT_COMPARISONS: Comparison[] = [
  // The edits with the widest gap between raw and finished come first.
  ...[EDITS[0], EDITS[1], EDITS[3], EDITS[4], EDITS[2], ...EDITS.slice(5)].map((e, i) => ({
    ...emptyComparison(), ...e.text, id: `cmp-${e.slug}`, videoUrl: `${e.after}.mp4`, posterUrl: `${e.after}.jpg`,
    beforeVideoUrl: `${e.before}.mp4`, afterVideoUrl: `${e.after}.mp4`, beforePosterUrl: `${e.before}.jpg`, afterPosterUrl: `${e.after}.jpg`,
    order: i, createdAt: AT, updatedAt: AT,
  })),
];

/** Fill anything missing in stored settings from the defaults, so older saves keep working. */
export function mergeSettings(raw: Partial<SiteSettings> | null | undefined): SiteSettings {
  const d = structuredClone(DEFAULT_SETTINGS);
  if (!raw) return d;
  return {
    ...d, ...raw,
    hero: { ...d.hero, ...raw.hero }, intro: { ...d.intro, ...raw.intro }, team: { ...d.team, ...raw.team }, about: { ...d.about, ...raw.about },
    contact: { ...d.contact, ...raw.contact }, footer: { ...d.footer, ...raw.footer }, seo: { ...d.seo, ...raw.seo },
    services: raw.services ?? d.services, process: raw.process ?? d.process,
  };
}

/** Stills from the finished edits that fly in around "Selected work" (public/frames, 540x960). Neighbours differ. */
export const FRAMES = Array.from({ length: 14 }, (_, i) => `/frames/${String(i + 1).padStart(2, "0")}.webp`);

/** What a client can order. Also the choices in the contact brief. */
export const PROJECT_KINDS = ["Cinematic brand film", "YouTube video", "Reels", "Animation or 3D", "Something else"];
/** The four films in "What we make" (public/films, rendered in Blender for this site). door is the shape the film opens through. */
export const FORMATS = [
  { id: "cinematic", title: "Cinematic", door: "iris", kind: PROJECT_KINDS[0], cta: "Plan a brand film", text: "Brand films and commercials with the light, colour and pace of cinema.", makes: ["Brand films", "Commercials", "Colour grading"] },
  { id: "youtube", title: "YouTube", door: "wide", kind: PROJECT_KINDS[1], cta: "Plan a YouTube video", text: "Long videos people stay for: clear structure, sharp pacing, graphics that explain.", makes: ["Long-form edits", "Chapters and graphics", "Sound design"] },
  { id: "reels", title: "Reels", door: "tall", kind: PROJECT_KINDS[2], cta: "Plan a set of reels", text: "Vertical edits built around the first second, with captions and motion made for the phone.", makes: ["Reels", "TikTok", "Shorts"] },
  { id: "animation", title: "Animation", door: "key", kind: PROJECT_KINDS[3], cta: "Plan an animation", text: "Motion graphics and 3D that explain a product or give a brand its own movement.", makes: ["Motion graphics", "Logo animation", "3D"] },
];
