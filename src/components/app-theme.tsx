"use client";

import { useEffect, useState } from "react";
import { Moon, Palette, Sparkle, Sparkles, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

// The signed-in app can be glow (the default: black with green glows and glass cards), purple
// (the same with purple instead of green), custom (the same in a colour the person picks), dark
// (plain green on black) or light (white and green with soft green glows). The choice is kept in
// this browser and applied as <html data-theme="glow|purple|custom|dark|light"> while the app is
// open (custom also sets --brand and --brand-fg on <html>); the public site and bio pages keep
// their own look.

export type AppTheme = "glow" | "purple" | "custom" | "dark" | "light";
// v2: everyone moved to Glow when it became the default (the old "viewlink-theme" choice is dropped).
const KEY = "viewlink-theme-v2";
const COLOR_KEY = "viewlink-theme-color";
const EVENT = "viewlink-theme";
export const DEFAULT_CUSTOM_COLOR = "#3b82f6";
/** Quick picks next to the colour picker. */
export const COLOR_SWATCHES = ["#3b82f6", "#ec4899", "#f97316", "#ef4444", "#14b8a6", "#eab308", "#06b6d4", "#f43f5e"];

const HEX = /^#[0-9a-f]{6}$/i;
const cleanColor = (v: unknown) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : DEFAULT_CUSTOM_COLOR);
/** Black or white text on the colour, whichever reads better. */
export function textOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.62 ? "#0a0a0a" : "#ffffff";
}

/** Runs before the page paints (inline in the app layout), so a light page never flashes dark. */
export const APP_THEME_SCRIPT = `try{var d=document.documentElement,t=localStorage.getItem("${KEY}");d.dataset.theme=t==="light"||t==="dark"||t==="purple"||t==="custom"?t:"glow";if(t==="custom"){var c=localStorage.getItem("${COLOR_KEY}");if(!/^#[0-9a-f]{6}$/i.test(c||""))c="${DEFAULT_CUSTOM_COLOR}";var n=parseInt(c.slice(1),16),l=(0.299*((n>>16)&255)+0.587*((n>>8)&255)+0.114*(n&255))/255;d.style.setProperty("--brand",c);d.style.setProperty("--brand-fg",l>0.62?"#0a0a0a":"#ffffff")}}catch(e){document.documentElement.dataset.theme="glow"}`;

const asTheme = (v: unknown): AppTheme => (v === "light" || v === "dark" || v === "purple" || v === "custom" ? v : "glow");

function stored(): AppTheme {
  try {
    return asTheme(localStorage.getItem(KEY));
  } catch {
    return "glow";
  }
}

function storedColor(): string {
  try {
    return cleanColor(localStorage.getItem(COLOR_KEY));
  } catch {
    return DEFAULT_CUSTOM_COLOR;
  }
}

function applyColor(color: string | null) {
  const s = document.documentElement.style;
  if (color) {
    s.setProperty("--brand", color);
    s.setProperty("--brand-fg", textOn(color));
  } else {
    s.removeProperty("--brand");
    s.removeProperty("--brand-fg");
  }
}

function apply(theme: AppTheme) {
  document.documentElement.dataset.theme = theme;
  applyColor(theme === "custom" ? storedColor() : null);
}

/** Smooth cross-fade between two looks (instant where unsupported or with reduced motion). */
function transition(swap: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (doc.startViewTransition && !calm) doc.startViewTransition(swap);
  else swap();
}

export function setAppTheme(theme: AppTheme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* private mode: still switch for this visit */
  }
  transition(() => {
    apply(theme);
    window.dispatchEvent(new Event(EVENT));
  });
}

/** Pick the custom colour (and switch to the Custom theme). `smooth`: cross-fade (off while dragging the picker). */
export function setCustomColor(color: string, smooth = true) {
  const c = cleanColor(color);
  try {
    localStorage.setItem(COLOR_KEY, c);
    localStorage.setItem(KEY, "custom");
  } catch {
    /* private mode: still switch for this visit */
  }
  const swap = () => {
    document.documentElement.dataset.theme = "custom";
    applyColor(c);
    window.dispatchEvent(new Event(EVENT));
  };
  if (smooth) transition(swap);
  else swap();
}

/** Back to the default (Glow): called on the sign-in and sign-up forms, so every new sign-in starts on Glow. */
export function resetAppTheme() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* private mode: nothing saved */
  }
}

const current = (): AppTheme => asTheme(document.documentElement.dataset.theme);

/**
 * The current app theme (glow while rendering on the server). Read again once on screen: parts of
 * the page that load later would otherwise keep the server's "glow".
 */
export function useAppTheme(): AppTheme {
  const [theme, setTheme] = useState<AppTheme>("glow");
  useEffect(() => {
    const read = () => setTheme(current());
    const timer = setTimeout(read, 0);
    window.addEventListener(EVENT, read);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(EVENT, read);
    };
  }, []);
  return theme;
}

/** The saved custom colour (the default until read in the browser). */
function useCustomColor(): string {
  const [color, setColor] = useState(DEFAULT_CUSTOM_COLOR);
  useEffect(() => {
    const read = () => setColor(storedColor());
    const timer = setTimeout(read, 0);
    window.addEventListener(EVENT, read);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(EVENT, read);
    };
  }, []);
  return color;
}

/** Keeps the saved theme on while the app is open, and takes it off when leaving to the public site. */
export function AppThemeScope() {
  useEffect(() => {
    apply(stored());
    window.dispatchEvent(new Event(EVENT));
    return () => {
      delete document.documentElement.dataset.theme;
      applyColor(null);
      window.dispatchEvent(new Event(EVENT));
    };
  }, []);
  return null;
}

/** Glow / Purple / Custom / Dark / Light switch for Settings, with the colour picker for Custom. */
export function ThemeSwitch() {
  const theme = useAppTheme();
  const color = useCustomColor();
  const options = [
    { value: "glow" as const, label: "Glow", icon: Sparkles },
    { value: "purple" as const, label: "Purple", icon: Sparkle },
    { value: "custom" as const, label: "Custom", icon: Palette },
    { value: "dark" as const, label: "Dark", icon: Moon },
    { value: "light" as const, label: "Light", icon: Sun },
  ];
  return (
    <div className="space-y-4">
      <div className="inline-flex flex-wrap rounded-3xl border bg-muted p-1" role="radiogroup" aria-label="Theme">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={theme === o.value}
            onClick={() => (o.value === "custom" ? setCustomColor(color) : setAppTheme(o.value))}
            className={cn(
              "flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              theme === o.value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.value === "custom" ? (
              <span className="size-3.5 rounded-full ring-1 ring-white/40" style={{ background: color }} aria-hidden />
            ) : (
              <o.icon className="size-4" aria-hidden />
            )}
            {o.label}
          </button>
        ))}
      </div>

      {/* Your own colour: the Glow look in any colour. */}
      <div className="flex flex-wrap items-center gap-2.5" role="group" aria-label="Your colour">
        <span className="mr-1 text-sm text-muted-foreground">Your colour</span>
        {COLOR_SWATCHES.map((c) => {
          const on = theme === "custom" && color === c;
          return (
            <button
              key={c}
              type="button"
              aria-label={`Use ${c}`}
              aria-pressed={on}
              onClick={() => setCustomColor(c)}
              className={cn("size-7 rounded-full transition-transform hover:scale-110", on ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : "ring-1 ring-white/20")}
              style={{ background: c }}
            />
          );
        })}
        <label
          className={cn(
            "relative flex size-7 cursor-pointer items-center justify-center overflow-hidden rounded-full ring-1 ring-white/20 transition-transform hover:scale-110",
            theme === "custom" && !COLOR_SWATCHES.includes(color) && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
          )}
          style={{ background: "conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ec4899, #ef4444)" }}
          title="Pick any colour"
        >
          <span className="sr-only">Pick any colour</span>
          <input
            type="color"
            value={color}
            onInput={(e) => setCustomColor((e.target as HTMLInputElement).value, false)}
            onChange={(e) => setCustomColor(e.target.value, false)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
        <span className="ml-1 font-mono text-xs text-muted-foreground uppercase">{color}</span>
      </div>
    </div>
  );
}
