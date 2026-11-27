/**
 * What the site sells as one-time purchases (card via Stripe).
 *
 * PDFs: set `available: true` once the final file is uploaded to the private
 * Supabase Storage bucket "products" as `<slug>.pdf` and the price is final.
 * Until then they don't appear in the shop.
 */
export const CONSULTATION = {
  item: "consultation",
  name: "30-Minute Consultation",
  /** Price of one 30-minute session; people can book up to `maxSessions` back to back. */
  pricePerSessionCents: 5000,
  sessionMinutes: 30,
  maxSessions: 3,
  description:
    "One-on-one with JP. Event planning, venue deals, artist rollouts, promo strategy: bring your numbers and leave with a plan.",
  topics: [
    "Event planning / venue deal",
    "Artist release / rollout",
    "Promo & brand strategy",
    "Sponsorships",
    "Something else",
  ],
} as const;

export interface ShopProduct {
  slug: string;
  name: string;
  priceCents: number | null;
  pages?: number;
  description: string;
  audience: "events" | "artists" | "creators";
  available: boolean;
}

export const shopProducts: ShopProduct[] = [
  {
    slug: "venue-pitch-kit",
    name: "Venue Pitch Kit",
    priceCents: null,
    pages: 11,
    description: "Scout, pitch and lock the room: pitch one-pager, objections with answers, 5 deal types, deal sheet and venue tracker.",
    audience: "events",
    available: false,
  },
  {
    slug: "event-checklist",
    name: "Event Checklist",
    priceCents: null,
    pages: 13,
    description: "8 stages from booking the date to the debrief, 101 checkboxes, a crisis plan and a printable Night Sheet.",
    audience: "events",
    available: false,
  },
  {
    slug: "artist-launch-toolkit",
    name: "Artist Launch Toolkit",
    priceCents: 3700,
    pages: 12,
    description: "6-week rollout, split sheet, metadata and registrations, EPK checklist, pitch scripts and a 12-post content plan.",
    audience: "artists",
    available: false,
  },
  {
    slug: "custom-msgs",
    name: "Custom Msgs",
    priceCents: null,
    pages: 15,
    description: "31 copy-and-paste messages for venues, talent, media, sponsors and filling the room, plus the 100 Doors tracker.",
    audience: "events",
    available: false,
  },
  {
    slug: "ai-prompts",
    name: "AI Prompts",
    priceCents: null,
    pages: 10,
    description: "A master brief plus 21 prompts for planning, promo, talent and event night, and 7 fix-it prompts.",
    audience: "events",
    available: false,
  },
];

export const purchasableProducts = () =>
  shopProducts.filter((p) => p.available && typeof p.priceCents === "number");

export const findProduct = (slug: string) => shopProducts.find((p) => p.slug === slug);

/** 1 → "30 min", 2 → "1 hr", 3 → "1.5 hrs" */
export const sessionLength = (sessions: number) => {
  const mins = sessions * CONSULTATION.sessionMinutes;
  if (mins < 60) return `${mins} min`;
  const hrs = mins / 60;
  return `${hrs} hr${hrs === 1 ? "" : "s"}`;
};

export const formatCad = (cents: number) =>
  `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
