"use client";

import { useEffect, useRef, useState } from "react";
import { Snowflake } from "lucide-react";
import { cn } from "@/lib/utils";

// Christmas season decorations (Dec 1 – Jan 6): snowfall with depth, strings of glass bulbs hanging
// in swags along the top, a snow bank with a Christmas tree and a snowman on it, and a Santa hat
// on the logo (CSS, keyed on <html data-holiday="on">). Colours follow the theme (--primary).
// Anyone can turn it off with the small switch; the choice is kept in this browser. With reduced
// motion: no falling snow and no twinkling.

const KEY = "viewlink-holiday";

/** Dec 1 through Jan 6, in the visitor's own time. */
export function isHolidaySeason(d = new Date()) {
  const m = d.getMonth();
  return m === 11 || (m === 0 && d.getDate() <= 6);
}

function readOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function HolidayMagic({
  toggle = true,
  sidebar = false,
}: {
  /** Show the on/off switch (bottom-right, next to the help button). */
  toggle?: boolean;
  /** The page has the 15rem sidebar on wide screens: keep the tree clear of it. */
  sidebar?: boolean;
}) {
  const [season, setSeason] = useState(false);
  const [on, setOn] = useState(true);

  // Season and the saved choice are only known in the browser.
  useEffect(() => {
    const t = setTimeout(() => {
      setSeason(isHolidaySeason());
      setOn(readOn());
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const active = season && on;
  useEffect(() => {
    const el = document.documentElement;
    if (active) el.dataset.holiday = "on";
    else delete el.dataset.holiday;
    return () => {
      delete el.dataset.holiday;
    };
  }, [active]);

  if (!season) return null;
  const flip = () => {
    const next = !on;
    setOn(next);
    try {
      localStorage.setItem(KEY, next ? "on" : "off");
    } catch {
      /* private mode: just for this visit */
    }
  };

  return (
    <>
      {active ? (
        <>
          <Snowfall />
          <Lights sidebar={sidebar} />
          <SnowScene sidebar={sidebar} />
        </>
      ) : null}
      {toggle ? (
        <button
          type="button"
          onClick={flip}
          aria-pressed={on}
          className="fixed right-24 bottom-6 z-[45] hidden items-center gap-2 rounded-full border bg-card/80 py-1.5 pr-2 pl-3 text-xs font-medium shadow-lg backdrop-blur transition hover:bg-card sm:flex"
        >
          <Snowflake className="size-3.5 text-primary" aria-hidden />
          Christmas magic
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
            {on ? "On" : "Off"}
          </span>
        </button>
      ) : null}
    </>
  );
}

// ---------- Snow ----------

type Flake = { x: number; y: number; r: number; vy: number; phase: number; sway: number; o: number; crystal: boolean; rot: number; spin: number };

/**
 * Snow in three depths: far (tiny, slow, faint), middle, and near (bigger, softer, a few drawn as
 * six-armed crystals that turn slowly). Drawn on one canvas that never blocks clicks.
 */
function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const area = (w * h) / 10000;
    const make = (depth: 0 | 1 | 2): Flake => {
      const near = depth === 2;
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: depth === 0 ? 0.6 + Math.random() * 0.8 : depth === 1 ? 1.3 + Math.random() * 1.2 : 2.6 + Math.random() * 2.4,
        vy: depth === 0 ? 0.25 + Math.random() * 0.25 : depth === 1 ? 0.5 + Math.random() * 0.4 : 0.8 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
        sway: depth === 0 ? 0.15 : depth === 1 ? 0.3 : 0.55,
        o: depth === 0 ? 0.35 + Math.random() * 0.2 : depth === 1 ? 0.55 + Math.random() * 0.25 : 0.7 + Math.random() * 0.25,
        crystal: near && Math.random() < 0.45,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.02,
      };
    };
    const flakes: Flake[] = [
      ...Array.from({ length: Math.round(Math.min(60, area * 0.6)) }, () => make(0)),
      ...Array.from({ length: Math.round(Math.min(32, area * 0.3)) }, () => make(1)),
      ...Array.from({ length: Math.round(Math.min(9, area * 0.08)) }, () => make(2)),
    ];

    // Each flake look is drawn once onto a small sprite; every frame just stamps the sprites
    // (gradients and glow shadows are far too costly to redraw for every flake, every frame).
    const SPRITE = 64;
    const sprite = (draw: (c: CanvasRenderingContext2D) => void) => {
      const s = document.createElement("canvas");
      s.width = s.height = SPRITE;
      const c = s.getContext("2d");
      if (c) draw(c);
      return s;
    };
    const softSprite = sprite((c) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.5, "rgba(255,255,255,0.6)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, SPRITE, SPRITE);
    });
    const crystalSprite = sprite((c) => {
      const len = 22;
      c.translate(32, 32);
      c.strokeStyle = "rgba(255,255,255,1)";
      c.lineWidth = 2.6;
      c.lineCap = "round";
      c.shadowColor = "rgba(255,255,255,0.8)";
      c.shadowBlur = 8;
      for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -len);
        c.moveTo(0, -len * 0.55);
        c.lineTo(-len * 0.28, -len * 0.78);
        c.moveTo(0, -len * 0.55);
        c.lineTo(len * 0.28, -len * 0.78);
        c.stroke();
      }
    });
    const soft = (f: Flake) => {
      const size = f.r * 3.6;
      ctx.globalAlpha = f.o;
      ctx.drawImage(softSprite, f.x - size / 2, f.y - size / 2, size, size);
    };
    const crystal = (f: Flake) => {
      const size = f.r * 6.4;
      ctx.globalAlpha = f.o;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.drawImage(crystalSprite, -size / 2, -size / 2, size, size);
      ctx.restore();
    };

    let raf = 0;
    let last = performance.now();
    // About 30 frames a second: smooth for gently falling snow, half the work of 60.
    const FRAME_MS = 1000 / 30;
    const tick = (now: number) => {
      if (now - last < FRAME_MS - 2) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(50, now - last) / 16.7;
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.phase += 0.012 * dt;
        f.y += f.vy * dt;
        f.x += Math.sin(f.phase) * f.sway * dt;
        f.rot += f.spin * dt;
        if (f.y > h + 10) {
          f.y = -10;
          f.x = Math.random() * w;
        }
        if (f.crystal) crystal(f);
        else soft(f);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    const vis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", vis);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[40] size-full" />;
}

// ---------- Lights ----------

const BULB_COLORS = ["var(--primary)", "#ff4d5e", "#ffc94d", "#7dd3fc", "#ffffff"];
const SWAGS = 7;
const PER_SWAG = 4;
const SAG = 22; // px the wire hangs down in the middle of each swag

/** Strings of glass bulbs hanging in swags across the top edge. */
function Lights({ sidebar }: { sidebar: boolean }) {
  const bulbs: { left: number; top: number; tilt: number; color: string; delay: number }[] = [];
  for (let s = 0; s < SWAGS; s++) {
    for (let k = 1; k <= PER_SWAG; k++) {
      const t = k / (PER_SWAG + 1);
      const i = s * PER_SWAG + k;
      bulbs.push({
        left: ((s + t) / SWAGS) * 100,
        top: 2 + SAG * 4 * t * (1 - t),
        // Bulbs hang straight down, leaning a little with the wire's slope.
        tilt: (0.5 - t) * -40,
        color: BULB_COLORS[i % BULB_COLORS.length],
        delay: (i * 0.37) % 2.6,
      });
    }
  }
  const wire = Array.from({ length: SWAGS }, (_, s) => {
    const x0 = (s / SWAGS) * 100;
    const x1 = ((s + 1) / SWAGS) * 100;
    return `M${x0} 2 Q ${(x0 + x1) / 2} ${2 + SAG * 2} ${x1} 2`;
  }).join(" ");

  return (
    <div aria-hidden className={cn("pointer-events-none fixed inset-x-0 top-0 z-[41] h-12", sidebar && "md:left-60")}>
      <svg className="absolute inset-0 size-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 48">
        <path d={wire} fill="none" stroke="rgba(30,40,32,.95)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        <path d={wire} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
      </svg>
      {bulbs.map((b, i) => (
        <span
          key={i}
          className="absolute flex -translate-x-1/2 flex-col items-center"
          style={{ left: `${b.left}%`, top: b.top, transform: `translateX(-50%) rotate(${b.tilt}deg)`, transformOrigin: "50% 0" }}
        >
          {/* metal cap */}
          <span className="h-[5px] w-[7px] rounded-t-[2px] bg-gradient-to-b from-[#8a8f8b] to-[#3d423e]" />
          {/* glass bulb: highlight, colour, soft glow */}
          <span
            className="vl-bulb -mt-px h-[15px] w-[10px]"
            style={{
              animationDelay: `${b.delay}s`,
              borderRadius: "50% 50% 50% 50% / 42% 42% 58% 58%",
              background: `radial-gradient(circle at 35% 28%, rgba(255,255,255,.95) 0 14%, ${b.color} 42%, color-mix(in oklab, ${b.color} 55%, black) 100%)`,
              boxShadow: `0 0 10px 2px color-mix(in oklab, ${b.color} 70%, transparent), 0 0 22px 6px color-mix(in oklab, ${b.color} 30%, transparent)`,
            }}
          />
        </span>
      ))}
    </div>
  );
}

// ---------- Snow bank, tree and snowman ----------

/** A soft two-layer snow bank along the bottom, with a Christmas tree and a snowman standing on it. */
function SnowScene({ sidebar }: { sidebar: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-[41]">
      <svg className="absolute inset-x-0 bottom-0 h-4 w-full sm:h-5" preserveAspectRatio="none" viewBox="0 0 100 20">
        <defs>
          <linearGradient id="vl-snow-back" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e6f0ff" stopOpacity=".55" />
            <stop offset="1" stopColor="#ffffff" stopOpacity=".55" />
          </linearGradient>
          <linearGradient id="vl-snow-front" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#dfe9f5" />
          </linearGradient>
        </defs>
        <path d="M0 20 V9 Q 6 4 12 8 T 24 7 T 36 9 T 50 6 T 64 9 T 78 7 T 90 9 T 100 7 V20 Z" fill="url(#vl-snow-back)" />
        <path d="M0 20 V13 Q 5 9 10 12 T 22 11 T 34 13 T 46 10 T 58 13 T 70 11 T 82 13 T 94 11 T 100 12 V20 Z" fill="url(#vl-snow-front)" />
      </svg>
      <ChristmasTree className={cn("absolute -bottom-1 left-3 h-32 w-auto sm:-bottom-1.5 sm:h-44", sidebar ? "md:left-[16.5rem]" : "sm:left-8")} />
      <Snowman className="absolute right-[17rem] bottom-0.5 hidden h-28 w-auto sm:bottom-1 sm:block sm:h-32" />
    </div>
  );
}

/** One tier of the tree: concave sides down to a scalloped lower edge (n scallops). */
function tierPath(cx: number, top: number, bottom: number, half: number, n: number) {
  const left = cx - half;
  const right = cx + half;
  let d = `M${cx} ${top} Q ${cx + half * 0.35} ${top + (bottom - top) * 0.55} ${right} ${bottom}`;
  const step = (right - left) / n;
  for (let i = 0; i < n; i++) {
    const x1 = right - step * (i + 1);
    d += ` Q ${right - step * (i + 0.5)} ${bottom + 8} ${x1} ${bottom}`;
  }
  d += ` Q ${cx - half * 0.35} ${top + (bottom - top) * 0.55} ${cx} ${top} Z`;
  return d;
}

/** The snow lying along a tier's scalloped edge: the same curves, as a soft white line. */
function snowEdge(cx: number, bottom: number, half: number, n: number) {
  const right = cx + half;
  const step = (2 * half) / n;
  let d = `M${right} ${bottom - 1.5}`;
  for (let i = 0; i < n; i++) d += ` Q ${right - step * (i + 0.5)} ${bottom + 6.5} ${right - step * (i + 1)} ${bottom - 1.5}`;
  return d;
}

const TIERS = [
  { top: 20, bottom: 66, half: 24, n: 4 },
  { top: 42, bottom: 102, half: 37, n: 5 },
  { top: 70, bottom: 142, half: 51, n: 6 },
];

function ChristmasTree({ className }: { className?: string }) {
  const cx = 60;
  // Fairy lights: a garland spiralling down the tree (warm white, with a few in the theme colour).
  const lights: { x: number; y: number; c: string; d: number }[] = [];
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const y = 34 + t * 102;
    const half = 12 + t * 40;
    const x = cx + Math.sin(t * Math.PI * 7) * half * 0.92;
    lights.push({ x, y, c: i % 4 === 0 ? "var(--primary)" : i % 7 === 3 ? "#ff6b7a" : "#fff1c2", d: (i * 0.29) % 2.6 });
  }
  const baubles = [
    { x: 52, y: 54, c: "#ff4d5e" },
    { x: 70, y: 76, c: "#ffc94d" },
    { x: 46, y: 96, c: "var(--primary)" },
    { x: 78, y: 104, c: "#ff4d5e" },
    { x: 36, y: 124, c: "#ffc94d" },
    { x: 62, y: 130, c: "#7dd3fc" },
    { x: 88, y: 132, c: "var(--primary)" },
  ];
  return (
    <svg viewBox="0 0 120 190" className={className} overflow="visible">
      <defs>
        <linearGradient id="vl-tree-shade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0a3d20" />
          <stop offset=".45" stopColor="#1f8a46" />
          <stop offset=".7" stopColor="#167237" />
          <stop offset="1" stopColor="#0b4524" />
        </linearGradient>
        <linearGradient id="vl-tree-depth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".14" />
          <stop offset=".6" stopColor="#000000" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity=".35" />
        </linearGradient>
        <radialGradient id="vl-bauble-shine" cx=".35" cy=".3" r=".7">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".95" />
          <stop offset=".35" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="vl-star-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fff4c2" stopOpacity=".95" />
          <stop offset=".4" stopColor="#ffcf4d" stopOpacity=".45" />
          <stop offset="1" stopColor="#ffcf4d" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="vl-ground-shadow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#000000" stopOpacity=".45" />
          <stop offset="1" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* shadow on the snow */}
      <ellipse cx={cx} cy="176" rx="52" ry="8" fill="url(#vl-ground-shadow)" />
      {/* trunk */}
      <path d="M53 138 L67 138 L69 168 Q60 171 51 168 Z" fill="#5b3a21" />
      <path d="M53 138 L58 138 L57 169 Q53 168.5 51 168 Z" fill="#3e2716" />

      {/* tiers, bottom first so upper tiers sit on top */}
      {[...TIERS].reverse().map((t, i) => (
        <g key={i}>
          <path d={tierPath(cx, t.top, t.bottom, t.half, t.n)} fill="url(#vl-tree-shade)" />
          <path d={tierPath(cx, t.top, t.bottom, t.half, t.n)} fill="url(#vl-tree-depth)" />
          {/* snow lying along the scalloped edge */}
          <path d={snowEdge(cx, t.bottom, t.half, t.n)} fill="none" stroke="#f4f8ff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" opacity=".95" />
        </g>
      ))}

      {/* garland of fairy lights */}
      <g>
        {lights.map((l, i) => (
          <circle key={i} cx={l.x} cy={l.y} r="1.35" fill={l.c} className="vl-bulb" style={{ animationDelay: `${l.d}s` }} />
        ))}
      </g>

      {/* glass baubles */}
      {baubles.map((b, i) => (
        <g key={i}>
          <rect x={b.x - 1.4} y={b.y - 5.8} width="2.8" height="1.8" rx=".5" fill="#c9cdd2" />
          <circle cx={b.x} cy={b.y} r="4.2" fill={b.c} />
          <circle cx={b.x} cy={b.y} r="4.2" fill="url(#vl-bauble-shine)" />
        </g>
      ))}

      {/* star with a soft glow */}
      <circle cx={cx} cy="20" r="16" fill="url(#vl-star-glow)" className="vl-bulb" />
      <path
        d="M60 8 L63.6 16.6 L72.8 17.3 L65.8 23.2 L68 32.2 L60 27.4 L52 32.2 L54.2 23.2 L47.2 17.3 L56.4 16.6 Z"
        fill="#ffd45e"
        stroke="#fff4c2"
        strokeWidth=".9"
        strokeLinejoin="round"
      />

      {/* gifts */}
      <g>
        <rect x="76" y="156" width="22" height="16" rx="2" fill="#e5383b" />
        <rect x="74.5" y="152" width="25" height="6" rx="1.5" fill="#f25257" />
        <rect x="85.5" y="152" width="3" height="20" fill="#ffd45e" />
        <path d="M87 152 C 80 144 77 152 87 152 C 97 152 94 144 87 152 Z" fill="#ffd45e" />
      </g>
      <g>
        <rect x="24" y="160" width="18" height="12" rx="2" style={{ fill: "var(--primary)" }} />
        <rect x="22.8" y="157" width="20.4" height="5" rx="1.5" style={{ fill: "color-mix(in oklab, var(--primary) 75%, white)" }} />
        <rect x="31.5" y="157" width="3" height="15" fill="#ffffff" />
        <path d="M33 157 C 27 151 25 157 33 157 C 41 157 39 151 33 157 Z" fill="#ffffff" />
      </g>
    </svg>
  );
}

function Snowman({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 110 160" className={className} overflow="visible">
      <defs>
        <radialGradient id="vl-snow-ball" cx=".36" cy=".3" r=".78">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".62" stopColor="#f1f5fb" />
          <stop offset="1" stopColor="#bccbe0" />
        </radialGradient>
        <radialGradient id="vl-sm-shadow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#000000" stopOpacity=".42" />
          <stop offset="1" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="vl-carrot" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e86a1c" />
          <stop offset="1" stopColor="#ffa24a" />
        </linearGradient>
      </defs>

      <ellipse cx="55" cy="153" rx="38" ry="6.5" fill="url(#vl-sm-shadow)" />

      {/* twig arms with mittens */}
      <path d="M30 86 C 22 80 16 74 10 66 M16 74 L9 75 M20 78 L16 70" stroke="#6b4428" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M80 86 C 88 80 94 74 100 66 M94 74 L101 75 M90 78 L94 70" stroke="#6b4428" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <ellipse cx="9" cy="63" rx="5" ry="5.8" transform="rotate(-25 9 63)" style={{ fill: "var(--primary)" }} />
      <ellipse cx="101" cy="63" rx="5" ry="5.8" transform="rotate(25 101 63)" style={{ fill: "var(--primary)" }} />

      {/* snowballs */}
      <circle cx="55" cy="122" r="31" fill="url(#vl-snow-ball)" />
      <circle cx="55" cy="83" r="22" fill="url(#vl-snow-ball)" />
      <circle cx="55" cy="49" r="17" fill="url(#vl-snow-ball)" />

      {/* coal buttons */}
      {[76, 86, 112, 124].map((y) => (
        <circle key={y} cx="55" cy={y} r="2.3" fill="#2a2a2e" />
      ))}

      {/* scarf (theme colour, white stripes, fringe) */}
      <path d="M38 61 Q55 69 72 61 L73 68 Q55 77 37 68 Z" style={{ fill: "var(--primary)" }} />
      <path d="M62 66 L67 88 L58 89 L55 68 Z" style={{ fill: "color-mix(in oklab, var(--primary) 82%, black)" }} />
      <path d="M59.5 74 L65.5 73 M60.5 80 L66.8 79.2" stroke="#ffffff" strokeWidth="1.5" strokeOpacity=".85" />
      <path d="M59 89 L58.5 93 M61.5 89 L61.5 93.4 M64 88.8 L64.6 93 M66.4 88.6 L67.4 92.4" stroke="color-mix(in oklab, var(--primary) 82%, black)" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M43 64 L44.5 69.5 M55 66.8 L55.6 72.5 M67 64 L65.6 69.5" stroke="#ffffff" strokeWidth="1.5" strokeOpacity=".8" />

      {/* face */}
      <ellipse cx="49" cy="46" rx="1.9" ry="2.3" fill="#1f1f23" />
      <ellipse cx="61" cy="46" rx="1.9" ry="2.3" fill="#1f1f23" />
      <circle cx="49.6" cy="45.2" r=".6" fill="#ffffff" />
      <circle cx="61.6" cy="45.2" r=".6" fill="#ffffff" />
      <ellipse cx="44.5" cy="52" rx="3" ry="1.8" fill="#ff8fa3" opacity=".55" />
      <ellipse cx="65.5" cy="52" rx="3" ry="1.8" fill="#ff8fa3" opacity=".55" />
      <path d="M55 50 L69 53.5 Q 56.5 55.5 55 54 Z" fill="url(#vl-carrot)" />
      <path d="M60 51.6 L60.6 53.8 M64 52.5 L64.4 54.2" stroke="#c4561a" strokeWidth=".7" />
      {[47, 51, 55, 59, 63].map((x, i) => (
        <circle key={x} cx={x} cy={57 + (i === 0 || i === 4 ? -0.8 : i === 2 ? 0.8 : 0.3)} r=".95" fill="#2a2a2e" />
      ))}

      {/* knitted beanie with a pompom */}
      <path d="M38 41 C 38 24 72 24 72 41 Z" style={{ fill: "var(--primary)" }} />
      <path d="M43 40 L45 29 M50 40 L51 27 M57 40 L57 26.5 M64 40 L63 27.5 M70 40 L67.5 31" stroke="color-mix(in oklab, var(--primary) 70%, black)" strokeWidth="1" strokeOpacity=".45" />
      <rect x="36" y="38" width="38" height="7" rx="3.5" style={{ fill: "color-mix(in oklab, var(--primary) 70%, white)" }} />
      <circle cx="55" cy="23" r="5" fill="#ffffff" />
      <circle cx="53.6" cy="21.6" r="1.8" fill="#eef3fa" />
    </svg>
  );
}
