"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link2, Monitor, Radio, Smartphone, StickyNote, Tablet, TrendingDown, TrendingUp, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CountryFlag } from "@/components/country-flag";
import type { LiveStats } from "@/lib/analytics/global";
import { cn } from "@/lib/utils";

const POLL_MS = 5_000;

/** What each visit in the feed names: the link's address, or the note its owner gave it. Remembered in this browser. */
type FeedView = "links" | "notes";
const FEED_VIEW_KEY = "viewlink:live-feed-view";
const feedViewListeners = new Set<() => void>();
let feedViewNow: FeedView | null = null;

function readFeedView(): FeedView {
  if (feedViewNow) return feedViewNow;
  try {
    feedViewNow = localStorage.getItem(FEED_VIEW_KEY) === "notes" ? "notes" : "links";
  } catch {
    feedViewNow = "links";
  }
  return feedViewNow;
}

function saveFeedView(view: FeedView) {
  feedViewNow = view;
  try {
    localStorage.setItem(FEED_VIEW_KEY, view);
  } catch {
    // Storage is blocked: the choice still holds until the page is reloaded.
  }
  feedViewListeners.forEach((l) => l());
}

function subscribeFeedView(listener: () => void) {
  feedViewListeners.add(listener);
  return () => void feedViewListeners.delete(listener);
}

/** The visit's note, or null when the link has none (its label is then just its slug). */
const noteOf = (v: LiveStats["recent"][number]) => (v.label && v.path !== `/${v.label}` ? v.label : null);

function ago(ts: string, now: string) {
  const s = Math.max(0, Math.round((Date.parse(now) - Date.parse(ts)) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86_400)}d ago`;
}

function DeviceIcon({ device }: { device: string }) {
  const Icon = device === "mobile" ? Smartphone : device === "tablet" ? Tablet : Monitor;
  return <Icon className="size-3.5 shrink-0" aria-hidden />;
}

const deviceName = (device: string) => (device === "mobile" ? "Mobile" : device === "tablet" ? "Tablet" : "Desktop");

function useLive(initial: LiveStats) {
  const [data, setData] = useState(initial);
  const [online, setOnline] = useState(true);
  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/dashboard/live", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const next = (await res.json()) as LiveStats;
        if (!stopped) {
          setData(next);
          setOnline(true);
        }
      } catch {
        if (!stopped) setOnline(false);
      }
    };
    const id = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return { data, online };
}

/**
 * The overview's lower rows, sharing one live stream: the map (passed in) with Live activity
 * beside it, then Top countries (passed in) with the real-time overview.
 */
export function LivePanels({ initial, geo, map, countries }: { initial: LiveStats; geo: boolean; map: ReactNode; countries: ReactNode }) {
  const { data, online } = useLive(initial);
  const feedView = useSyncExternalStore(subscribeFeedView, readFeedView, () => "links" as const);
  const max = Math.max(1, ...data.perMinute.map((m) => m.views));
  const change = data.previousUsers ? (data.users - data.previousUsers) / data.previousUsers : null;

  return (
    <>
    <div className="grid gap-4 lg:grid-cols-3">
      {map}
      {/* On wide screens the feed fits the map's height and scrolls, so the map has no empty space. */}
      <Card className="lg:relative lg:min-h-80 lg:py-0">
        <div className="flex flex-col gap-(--card-spacing) lg:absolute lg:inset-0 lg:py-(--card-spacing)">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Live activity
            <span className={cn("relative flex size-2", online ? "text-[var(--sage)]" : "text-muted-foreground")} aria-hidden>
              {online ? <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" /> : null}
              <span className="relative inline-flex size-2 rounded-full bg-current" />
            </span>
          </CardTitle>
          <CardDescription>Showing the last {data.recent.length || 10} visitors</CardDescription>
          <CardAction>
            <div role="group" aria-label="Show in the feed" className="flex rounded-lg bg-muted p-0.5 text-xs font-medium">
              {(["links", "notes"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  aria-pressed={feedView === view}
                  onClick={() => saveFeedView(view)}
                  className={cn(
                    "rounded-md px-2.5 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                    feedView === view ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {view === "links" ? "Links" : "Notes"}
                </button>
              ))}
            </div>
          </CardAction>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col">
          {data.recent.length ? (
            <ul className="no-scrollbar min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain pb-6 [mask-image:linear-gradient(to_bottom,#000_calc(100%-2.5rem),transparent)]" aria-live="polite" aria-label="Recent visitors" tabIndex={0} data-testid="live-feed">
              {data.recent.map((v) => {
                const fresh = Date.parse(data.now) - Date.parse(v.ts) < 60_000;
                const note = feedView === "notes" ? noteOf(v) : null;
                const NameIcon = note ? StickyNote : Link2;
                return (
                  <li key={v.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <CountryFlag code={v.country} size="lg" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{v.countryName ? `Visitor from ${v.countryName}` : "New visitor"}</span>
                        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground" title={note ? v.url : v.label}>
                          <DeviceIcon device={v.device} />
                          <span className="shrink-0">{deviceName(v.device)}</span>
                          {note || v.url ? (
                            <>
                              <NameIcon className="ml-1 size-3.5 shrink-0" aria-hidden />
                              <span className="truncate">{note ?? v.url}</span>
                            </>
                          ) : null}
                        </span>
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground tabular-nums">
                      {fresh ? <Badge className="bg-[var(--persimmon-text)] text-[#0a0a0a]">New</Badge> : null}
                      {ago(v.ts, data.now)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">No visitors yet. Share a link and they&apos;ll show up here.</p>
          )}
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Radio className="size-3.5" /> {online ? "Live stream active · updates every 5 seconds" : "Reconnecting…"}
          </p>
        </CardContent>
        </div>
      </Card>
    </div>

    <div className="grid gap-4 lg:grid-cols-2">
      {countries}
      <Card>
        <CardHeader>
          <CardTitle>Real-time overview</CardTitle>
          <CardDescription>Views per minute, last 30 minutes</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-end gap-6">
            <div>
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Users className="size-4" /> Visitors right now
              </p>
              <p className="font-heading text-3xl font-semibold tabular-nums" data-testid="live-users">
                {data.users.toLocaleString("en-US")}
              </p>
              {change === null ? (
                <p className="text-xs text-muted-foreground">vs previous 30 minutes: no data</p>
              ) : (
                <p className={cn("flex items-center gap-1 text-xs font-medium", change >= 0 ? "text-[var(--sage-text)]" : "text-destructive")}>
                  {change >= 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                  {`${change >= 0 ? "+" : ""}${Math.round(change * 100)}% vs previous 30 minutes`}
                </p>
              )}
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Views (30 min)</p>
              <p className="font-heading text-3xl font-semibold tabular-nums">{data.views.toLocaleString("en-US")}</p>
            </div>
          </div>

          <div>
            <div className="flex h-24 items-end gap-[3px]" role="img" aria-label={`Views per minute over the last 30 minutes, ${data.views} in total`}>
              {data.perMinute.map((m) => (
                <div
                  key={m.minute}
                  title={`${new Date(m.minute).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}: ${m.views} views`}
                  className={cn("flex-1 rounded-t-sm", m.views ? "bg-[var(--chart-1)]" : "bg-muted")}
                  style={{ height: `${Math.max(6, (m.views / max) * 100)}%` }}
                />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
              <span>30 min ago</span>
              <span>Now</span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-medium">Top locations</p>
              {!geo ? (
                <p className="text-xs text-muted-foreground">Locations are part of Pro.</p>
              ) : data.topLocations?.length ? (
                <ul className="space-y-1 text-sm">
                  {data.topLocations.map((l) => (
                    <li key={l.code} className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <CountryFlag code={l.code} size="sm" />
                        <span className="truncate">{l.name}</span>
                      </span>
                      <span className="tabular-nums">{l.views}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">No visitors in the last 30 minutes.</p>
              )}
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Active links</p>
              {data.activeLinks.length ? (
                <ul className="space-y-1 text-sm">
                  {data.activeLinks.slice(0, 5).map((l) => (
                    <li key={l.url || l.label} className="flex justify-between gap-2">
                      <span className="truncate" title={l.label}>
                        {l.url || l.label}
                      </span>
                      <span className="tabular-nums">{l.views}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">No links visited in the last 30 minutes.</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
    </>
  );
}
