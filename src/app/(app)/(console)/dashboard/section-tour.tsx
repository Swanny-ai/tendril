"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * A quick guided tour the first time a new account opens each dashboard section: a spotlight on
 * the important parts, one short tip at a time. Each section's tour shows once (kept in this
 * browser); "Skip all tips" turns them all off.
 */

/** Where a step points: the first element in <main> whose text starts with `text` (or matches `sel`). `card`: light up its whole card. */
type Target = { text?: string; sel?: string; card?: boolean; exact?: boolean };
type Step = { title: string; body: string; at?: Target[] };
type Tour = { id: string; steps: Step[] };

const TOURS: Record<string, Tour> = {
  "/dashboard": {
    id: "overview",
    steps: [
      { title: "Welcome to your dashboard", body: "This is your Overview: views, clicks and people reached across all your links, in one place.", at: [{ text: "Global dashboard" }] },
      { title: "Pick a time range", body: "Switch between the last 24 hours, 7 days and more. Every number and chart follows it.", at: [{ text: "Last 24 hours" }, { text: "Last 7 days" }] },
      { title: "See your traffic", body: "Views, clicks and reached over time. Tap a name under the chart to hide or show that line.", at: [{ text: "Performance overview", card: true }] },
      { title: "Make your first link", body: "Ready? Create a Deeplink or a Two-Steps link here. It takes under a minute.", at: [{ text: "Create link" }] },
    ],
  },
  "/dashboard/my-links": {
    id: "my-links",
    steps: [
      { title: "All your links", body: "Every Two-Steps and Deeplink you make lands here. Edit, copy, pause or check stats from each row.", at: [{ text: "My links" }] },
      { title: "Create from here too", body: "Start a new Two-Steps page or Deeplink straight from this list.", at: [{ text: "Two-Steps" }, { text: "Deeplink" }] },
    ],
  },
  "/dashboard/deeplinks": {
    id: "deeplinks",
    steps: [
      { title: "What a Deeplink does", body: "It opens your link in Safari or Chrome instead of Instagram's or TikTok's in-app browser, so people stay logged in and actually buy or subscribe.", at: [{ text: "Deeplinks" }] },
      { title: "Create one", body: "Paste where it should go, pick a name for the link, done. Put it in your bio and you're live.", at: [{ text: "New deep link" }] },
    ],
  },
  "/dashboard/links": {
    id: "two-steps",
    steps: [
      { title: "What Two-Steps is", body: "Step 1 is a clean page people see inside Instagram or TikTok. Step 2 opens in their real browser and sends them to your link.", at: [{ text: "Two-Steps" }] },
      { title: "Step 2: your choice", body: "Show your own custom page or a simple 18+ warning before the destination. You set this when you create the link.", at: [{ text: "New Two-Steps" }, { text: "Create" }, { text: "Upgrade to Pro" }] },
    ],
  },
  "/dashboard/templates": {
    id: "templates",
    steps: [
      { title: "Ready-made designs", body: "Templates give your page a finished look in one click. You can change every text, colour and link after.", at: [{ text: "Templates" }] },
      { title: "Use a template", body: "Find one you like and tap “Use template”. Your page is created and opens in the editor.", at: [{ text: "Use template" }] },
    ],
  },
  "/dashboard/analytics": {
    id: "analytics",
    steps: [
      { title: "Your analytics", body: "Views, visitors, clicks and the people who reached your destination, for all links or one at a time.", at: [{ text: "Analytics" }] },
      { title: "Filter and compare", body: "Pick one link above, or change the date range. The arrows show the change against the previous period.", at: [{ text: "All", exact: true }, { text: "Last 7 days" }] },
      { title: "Daily chart", body: "Views, clicks and reached day by day, so you can see which posts brought traffic.", at: [{ text: "Views, clicks and reached", card: true }, { text: "Views and clicks", card: true }] },
    ],
  },
  "/dashboard/link-health": {
    id: "link-health",
    steps: [
      { title: "Is your link working?", body: "We open each link the way Instagram, Facebook, TikTok and phones do, and check it escapes to the real browser and lands on the right page.", at: [{ text: "Link Health" }] },
      { title: "Fix problems fast", body: "Green means all good. If something breaks, you'll see what and where, so you can fix it before you lose visitors.", at: [{ sel: "main [data-slot=card]" }] },
    ],
  },
  "/dashboard/link-history": {
    id: "link-history",
    steps: [
      { title: "Every link you've ever posted", body: "Instagram keeps every link that was on your profile, even deleted ones. See them all here.", at: [{ text: "IG Link History" }] },
      { title: "Upload your Instagram download", body: "In Instagram, request your information download, then drop the .zip here. It's read in your browser.", at: [{ text: "Drop your Instagram" }] },
    ],
  },
  "/dashboard/domains": {
    id: "domains",
    steps: [
      { title: "Use your own domain", body: "Put your links on your own name, like yourname.com, instead of viewlink.me.", at: [{ text: "Custom domains" }] },
      { title: "Connect it", body: "Type your domain, add the record we show you at your domain provider, and we check it for you automatically.", at: [{ text: "Connect a domain", card: true }] },
    ],
  },
  "/dashboard/billing": {
    id: "pricing",
    steps: [
      { title: "Plans", body: "Start free and upgrade when you need more links, Two-Steps, custom domains or longer analytics. Cancel anytime.", at: [{ text: "Pick your plan" }] },
    ],
  },
  "/dashboard/affiliate": {
    id: "affiliate",
    steps: [
      { title: "Earn by inviting", body: "Share your invite link. Every time someone you invite pays, you get a share of it.", at: [{ text: "Earn" }] },
      { title: "Your invite link", body: "Copy it and post it anywhere. You can also pick your own short code.", at: [{ text: "Your invite link", card: true }] },
      { title: "Get paid", body: "Your earnings add up here. Request a payout once you reach the minimum.", at: [{ text: "Payouts", card: true }] },
    ],
  },
  "/dashboard/settings": {
    id: "settings",
    steps: [
      { title: "Settings", body: "Your account, look and security, all in one place.", at: [{ text: "Settings" }] },
      { title: "Make it yours", body: "Choose Glow, Purple, Dark, Light or your own colour for the dashboard.", at: [{ text: "Appearance", card: true }] },
    ],
  },
};

const DONE = (id: string) => `vl-tour-done:${id}`;
const ALL_OFF = "vl-tour-off";

function seen(id: string) {
  try {
    return localStorage.getItem(ALL_OFF) === "1" || localStorage.getItem(DONE(id)) === "1";
  } catch {
    return true; // private mode: no tips rather than the same tips every visit
  }
}
function remember(key: string) {
  try {
    localStorage.setItem(key, "1");
  } catch {
    /* private mode */
  }
}

function find(targets: Target[] | undefined): Element | null {
  const main = document.querySelector("main");
  if (!main || !targets) return null;
  for (const t of targets) {
    let el: Element | null = null;
    if (t.sel) el = document.querySelector(t.sel);
    if (!el && t.text) {
      const want = t.text.toLowerCase();
      el =
        [...main.querySelectorAll("h1, h2, h3, [data-slot=card-title], button, a, [role=tab], label, p")].find((e) => {
          const r = e.getBoundingClientRect();
          const label = (e.textContent ?? "").trim().toLowerCase();
          return r.width > 0 && r.height > 0 && (t.exact ? label === want : label.startsWith(want));
        }) ?? null;
    }
    if (el && t.card) el = el.closest("[data-slot=card]") ?? el;
    if (el) return el;
  }
  return null;
}

type Box = { top: number; left: number; width: number; height: number };

/** Accounts this young get the quick tips in each section. */
const NEW_ACCOUNT_MS = 14 * 24 * 60 * 60 * 1000;

export function SectionTour({ createdAt }: { createdAt: string }) {
  const pathname = usePathname();
  const tour = TOURS[pathname];
  // The tour that's open, and the section it belongs to (leaving the section hides it).
  const [open, setOpen] = useState<{ path: string; tour: Tour } | null>(null);
  const active = open?.path === pathname ? open.tour : null;
  const [step, setStep] = useState(0);
  const [box, setBox] = useState<Box | null>(null);

  // Start this section's tour once the page has settled and no other popup is open.
  useEffect(() => {
    if (!tour || seen(tour.id) || Date.now() - new Date(createdAt).getTime() > NEW_ACCOUNT_MS) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      const busy = document.querySelector('[role="dialog"][aria-modal="true"], [data-slot="dialog-content"]');
      if (busy && tries < 120) return;
      if (!find(tour.steps[0].at) && tries < 8) return; // give the page a moment to show its parts
      clearInterval(timer);
      setStep(0);
      setOpen({ path: pathname, tour });
    }, 500);
    return () => clearInterval(timer);
  }, [tour, pathname, createdAt]);

  const current = active?.steps[step];

  const measure = useCallback(() => {
    const el = find(current?.at);
    if (!el) return setBox(null);
    const r = el.getBoundingClientRect();
    setBox({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [current]);

  // Bring the highlighted part into view, then follow it while the page scrolls or resizes.
  useLayoutEffect(() => {
    if (!current) return;
    const el = find(current.at);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    let raf = requestAnimationFrame(measure);
    const onMove = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    const settle = setTimeout(measure, 450);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      clearTimeout(settle);
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [current, measure]);

  const finish = useCallback(() => {
    if (active) remember(DONE(active.id));
    setOpen(null);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, finish]);

  if (!active || !current) return null;
  const last = step === active.steps.length - 1;
  const pad = 8;

  // The tip sits under the highlighted part, or above it when there's no room below.
  const vw = typeof window === "undefined" ? 1024 : window.innerWidth;
  const vh = typeof window === "undefined" ? 768 : window.innerHeight;
  const cardW = Math.min(340, vw - 24);
  let tipStyle: React.CSSProperties;
  if (box) {
    const below = box.top + box.height + pad + 12;
    const fitsBelow = below + 210 < vh;
    const left = Math.min(Math.max(12, box.left), vw - cardW - 12);
    const fitsAbove = box.top - pad - 12 - 210 > 0;
    // Below, else above, else (a tall part filling the screen) pinned to the bottom of the screen.
    tipStyle = fitsBelow ? { top: below, left, width: cardW } : fitsAbove ? { bottom: vh - box.top + pad + 12, left, width: cardW } : { bottom: 24, left: Math.max(12, (vw - cardW) / 2), width: cardW };
  } else {
    tipStyle = { top: "50%", left: "50%", width: cardW, transform: "translate(-50%, -50%)" };
  }

  return (
    <div className="fixed inset-0 z-[58]" role="dialog" aria-modal="false" aria-labelledby="vl-tour-title">
      {/* Dim everything except the highlighted part (clicking the dim area closes the tips). */}
      {box ? (
        <div
          aria-hidden
          onClick={finish}
          className="absolute rounded-xl ring-2 ring-primary transition-all duration-300 ease-out"
          style={{
            top: box.top - pad,
            left: box.left - pad,
            width: box.width + pad * 2,
            height: box.height + pad * 2,
            boxShadow: "0 0 0 9999px rgba(0,0,0,0.6), 0 0 24px 4px color-mix(in oklab, var(--primary) 45%, transparent)",
          }}
        />
      ) : (
        <div aria-hidden onClick={finish} className="absolute inset-0 bg-black/60" />
      )}

      <div
        className="absolute rounded-2xl border bg-popover p-4 text-popover-foreground shadow-2xl transition-all duration-300 ease-out"
        style={{ ...tipStyle, boxShadow: "0 24px 60px -20px rgba(0,0,0,.8), 0 0 0 1px color-mix(in oklab, var(--primary) 25%, transparent)" }}
      >
        <div className="flex items-start gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
            <Sparkles className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium tracking-wide text-primary uppercase">
              Quick tip {active.steps.length > 1 ? `· ${step + 1} of ${active.steps.length}` : ""}
            </p>
            <h2 id="vl-tour-title" className="mt-0.5 font-semibold">
              {current.title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{current.body}</p>
          </div>
          <button type="button" onClick={finish} className="-mt-1 -mr-1 rounded-md p-1 text-muted-foreground hover:text-foreground" aria-label="Close tips">
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2">
          {active.steps.length > 1 ? (
            <div className="flex gap-1" aria-hidden>
              {active.steps.map((_, i) => (
                <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? "w-4 bg-primary" : "w-1.5 bg-muted-foreground/40"}`} />
              ))}
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => {
              remember(ALL_OFF);
              setOpen(null);
            }}
            className="ml-auto text-xs text-muted-foreground hover:text-foreground"
          >
            Skip all tips
          </button>
          {step > 0 ? (
            <Button size="sm" variant="ghost" onClick={() => setStep((s) => s - 1)} aria-label="Back">
              <ArrowLeft className="size-4" />
            </Button>
          ) : null}
          <Button size="sm" onClick={() => (last ? finish() : setStep((s) => s + 1))}>
            {last ? "Got it" : "Next"}
            {last ? null : <ArrowRight className="size-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}
