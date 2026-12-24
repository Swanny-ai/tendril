import { after, type NextRequest } from "next/server";
import { recordClick } from "@/lib/analytics/record";
import { clientIp } from "@/lib/analytics/visitor";
import { getRedirectTarget } from "@/lib/pages";
import { rateLimit } from "@/lib/rate-limit";
import { db } from "@/lib/db";
import { accessDenied } from "@/lib/smart-link-steps";
import { getSmartLink, recordSmartLinkEvent } from "@/lib/smart-links";

const NO_STORE = { "Cache-Control": "no-store", "Referrer-Policy": "strict-origin-when-cross-origin" };

function notFoundResponse() {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Link not available</title>` +
      `<body style="font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0;background:#151515;color:#ffffff">` +
      `<div style="text-align:center"><h1>This link isn't available</h1><p>It may have been removed or turned off.</p><p><a href="/">Go home</a></p></div>`,
    { status: 404, headers: { ...NO_STORE, "Content-Type": "text/html; charset=utf-8" } },
  );
}

export async function GET(request: NextRequest, ctx: RouteContext<"/go/[blockId]">) {
  const { blockId } = await ctx.params;
  if (!/^[a-z0-9]{10,40}$/i.test(blockId)) return notFoundResponse();

  const target = await getRedirectTarget(blockId);
  if (!target) return deepLinkHop(request, blockId);

  const confirmed = request.nextUrl.searchParams.get("ok") === "1";
  if (target.contentWarning && !confirmed) {
    return new Response(null, { status: 302, headers: { ...NO_STORE, Location: `/go/${blockId}/warning` } });
  }

  // Count the click after responding, so logging never delays the redirect.
  const headers = new Headers(request.headers);
  if (rateLimit(`click:${clientIp(headers)}:${blockId}`, 30, 60_000)) {
    after(() => recordClick({ headers }, target.pageId, target.blockId, target.contentWarning && confirmed).catch((e) => console.error("click log failed", e)));
  }

  return new Response(null, { status: 302, headers: { ...NO_STORE, Location: target.url } });
}

/**
 * The short hop of a deep link: its 18+ page's "Yes" button lands here (viewlink.me/go/<link id>),
 * then straight on to the destination. A single redirect, the same as before, so it adds no wait.
 */
async function deepLinkHop(request: NextRequest, id: string) {
  const row = await db.smartLink.findUnique({ where: { id }, select: { slug: true, domain: { select: { hostname: true } } } });
  if (!row) return notFoundResponse();
  // The cached loader applies the same rules as the link itself (turned off, plan limits...).
  const link = await getSmartLink(row.slug, row.domain?.hostname ?? null);
  if (!link || link.id !== id) return notFoundResponse();
  const headers = new Headers(request.headers);
  const denied = accessDenied(headers, link);
  if (denied) return denied;
  if (rateLimit(`smart:${clientIp(headers)}:${link.slug}:confirm`, 30, 60_000)) {
    after(async () => {
      try {
        for (const kind of ["confirm", "redirect"] as const) await recordSmartLinkEvent(headers, link.id, kind);
      } catch (e) {
        console.error("smart link log failed", e);
      }
    });
  }
  return new Response(null, { status: 302, headers: { ...NO_STORE, Location: link.destinationUrl } });
}
