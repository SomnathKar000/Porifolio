import React, { useCallback, useEffect, useRef, useState } from "react";
import { Contextvalues } from "../context/context";
import {
  Flake,
  Pointer,
  createFlake,
  flakeCountFor,
  isSnowSeason,
  snowSeasonYear,
  stepFlake,
} from "../utils/snow";

const STORAGE_KEY = "snow-enabled";

// The saved choice is scoped to one Snow season, so last winter's choice
// doesn't carry over into the next one.
const seasonKey = () => String(snowSeasonYear(new Date()));

const readPreference = (): boolean => {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === `${seasonKey()}:1`) return true;
    if (stored === `${seasonKey()}:0`) return false;
  } catch {
    /* storage unavailable: fall back to on */
  }
  return true;
};

const writePreference = (enabled: boolean) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, `${seasonKey()}:${enabled ? "1" : "0"}`);
  } catch {
    /* ignore */
  }
};

const useReducedMotion = (): boolean => {
  const [reduced, setReduced] = useState(
    () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!query) return;
    const onChange = () => setReduced(query.matches);
    // Older Safari only supports addListener/removeListener.
    if (query.addEventListener) {
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    }
    query.addListener(onChange);
    return () => query.removeListener(onChange);
  }, []);
  return reduced;
};

export const Snowfall: React.FC = () => {
  const { mode } = Contextvalues();
  const reducedMotion = useReducedMotion();
  // Snowfall only exists during the Snow season (checked once per page load).
  const [inSeason] = useState(() => isSnowSeason(new Date()));
  const [enabled, setEnabled] = useState<boolean>(readPreference);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const active = inSeason && enabled && !reducedMotion;

  const toggle = useCallback(() => {
    const next = !enabled;
    writePreference(next);
    setEnabled(next);
  }, [enabled]);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let pointer: Pointer | null = null;
    // Pointer movement accumulated since the last frame.
    let moveX = 0;
    let moveY = 0;
    let frame = 0;
    let last = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const target = flakeCountFor(width, height);
      if (flakes.length > target) flakes.length = target;
      while (flakes.length < target) {
        flakes.push(createFlake(width, height));
      }
    };

    const draw = (now: number) => {
      const step = Math.max(0, Math.min((now - last) / (1000 / 60), 3));
      last = now;
      ctx.clearRect(0, 0, width, height);
      const rgb = modeRef.current === "dark" ? "255,255,255" : "110,140,185";
      // Smooth the pointer velocity. When the mouse rests it decays to ~0,
      // so the snow simply falls past the cursor.
      if (pointer) {
        pointer.vx = pointer.vx * 0.8 + (moveX / Math.max(step, 0.1)) * 0.2;
        pointer.vy = pointer.vy * 0.8 + (moveY / Math.max(step, 0.1)) * 0.2;
      }
      moveX = 0;
      moveY = 0;
      for (const flake of flakes) {
        stepFlake(flake, step, now, width, height, pointer);
        ctx.beginPath();
        ctx.fillStyle = `rgba(${rgb},${flake.opacity})`;
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    };

    const start = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    // Mouse only: touch input never pushes the snow.
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") {
        pointer = null;
        return;
      }
      if (pointer) {
        moveX += e.clientX - pointer.x;
        moveY += e.clientY - pointer.y;
        pointer.x = e.clientX;
        pointer.y = e.clientY;
      } else {
        pointer = { x: e.clientX, y: e.clientY, vx: 0, vy: 0 };
      }
    };
    const onPointerLeave = () => {
      pointer = null;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    resize();
    start();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active]);

  if (!inSeason || reducedMotion) return null;

  return (
    <>
      {active && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="fixed inset-0 w-full h-full pointer-events-none z-[9990] opacity-90"
        />
      )}
      <button
        type="button"
        onClick={toggle}
        aria-pressed={enabled}
        aria-label={enabled ? "Stop the snow" : "Let it snow"}
        title={enabled ? "Stop the snow" : "Let it snow"}
        className="fixed bottom-4 left-4 z-[9991] h-9 w-9 rounded-full border border-white/10 bg-[#1a1b1e]/80 text-base backdrop-blur hover:bg-[#2a2b2e] transition-colors"
      >
        {enabled ? "🎄" : "❄️"}
      </button>
    </>
  );
};
