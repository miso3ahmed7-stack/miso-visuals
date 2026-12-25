"use client";
import { useEffect, useState } from "react";

// Also read by the inline script in (site)/page.tsx.
const MOTION_KEY = "mv:motion";

export default function MotionToggle() {
  const [off, setOff] = useState(false);
  useEffect(() => setOff(document.documentElement.dataset.motion === "off"), []);
  const flip = () => {
    try {
      localStorage.setItem(MOTION_KEY, off ? "on" : "off");
    } catch {}
    scrollTo(0, 0);
    location.reload(); // every scene is built once at load, so start clean
  };
  return <button type="button" className="motion-switch" onClick={flip}>{off ? "Turn motion on" : "Turn motion off"}</button>;
}
