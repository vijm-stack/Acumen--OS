// Synthetic data only. Nothing here comes from a real client or market feed.

export type Seniority = "Senior and above" | "Mid-level" | "Entry level";
export type Range = "3 months" | "6 months" | "12 months" | "24 months";

export interface Filters {
  role: string;
  location: string;
  seniority: Seniority;
  range: Range;
}

export const ROLES = ["Product Manager", "Cloud Technology Consultant", "Data Analyst", "UX Designer", "Software Engineer", "Program Manager"];
export const LOCATIONS = ["SF Bay Area", "San Francisco (city)", "Seattle", "New York", "Austin", "United States"];
export const SENIORITIES: Seniority[] = ["Senior and above", "Mid-level", "Entry level"];
export const RANGES: Range[] = ["3 months", "6 months", "12 months", "24 months"];

export const DEFAULT_FILTERS: Filters = {
  role: "Product Manager",
  location: "SF Bay Area",
  seniority: "Senior and above",
  range: "12 months",
};

export const sameFilters = (a: Filters, b: Filters) =>
  a.role === b.role && a.location === b.location && a.seniority === b.seniority && a.range === b.range;

const ROLE_BASE: Record<string, { postings: number; pay: number; supply: number }> = {
  "Product Manager": { postings: 1831, pay: 228, supply: 1.4 },
  "Data Analyst": { postings: 2410, pay: 128, supply: 2.2 },
  "UX Designer": { postings: 1290, pay: 156, supply: 2.9 },
  "Software Engineer": { postings: 4120, pay: 204, supply: 1.7 },
  "Program Manager": { postings: 1560, pay: 182, supply: 1.9 },
  "Cloud Technology Consultant": { postings: 640, pay: 172, supply: 1.7 },
};
const LOC: Record<string, { vol: number; pay: number }> = {
  "SF Bay Area": { vol: 1, pay: 1 },
  "San Francisco (city)": { vol: 0.42, pay: 1.03 },
  Seattle: { vol: 0.78, pay: 0.96 },
  "New York": { vol: 0.9, pay: 0.99 },
  Austin: { vol: 0.36, pay: 0.88 },
  "United States": { vol: 6.2, pay: 0.86 },
};
const SEN: Record<Seniority, { vol: number; pay: number; supply: number; word: string }> = {
  "Senior and above": { vol: 1, pay: 1, supply: 1, word: "senior" },
  "Mid-level": { vol: 0.8, pay: 0.78, supply: 1.25, word: "mid-level" },
  "Entry level": { vol: 0.38, pay: 0.58, supply: 1.9, word: "entry-level" },
};
const EMPLOYERS = [
  "Halcyon AI", "Brightline", "Orbital Systems", "Northwind Labs", "Cobalt Health", "Meridian Cloud", "Kestrel Data", "Lumen Works",
];

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const fmtK = (n: number) => `$${n}k`;

export const SUPPLY_LABELS = ["Tight", "Competitive", "Balanced", "Plenty"] as const;

export interface Seg { t: string; b?: boolean; cite?: number }

export interface Market {
  summary: Seg[];
  postings: number;
  yoy: number;
  trend: "Rising" | "Steady" | "Cooling";
  lastMonth: number;
  bars: number[]; // 0..1
  startLabel: string;
  endLabel: string;
  median: number;
  p25: number;
  p75: number;
  withPay: number;
  supply: number;
  supplyIdx: number;
  employers: { name: string; n: number }[];
  topShare: number;
  months: number;
}

export function computeMarket(f: Filters): Market {
  const r = ROLE_BASE[f.role] ?? ROLE_BASE["Product Manager"];
  const l = LOC[f.location] ?? LOC["SF Bay Area"];
  const s = SEN[f.seniority];
  const months = parseInt(f.range, 10);
  const h = hash(f.role + f.location + f.seniority);
  const isBase = f.role === "Product Manager" && f.location === "SF Bay Area" && f.seniority === "Senior and above";

  const postings = Math.round(r.postings * l.vol * s.vol * (months / 12));
  const yoy = isBase ? 11 : 3 + (h % 14) - (months >= 24 ? 2 : 0);
  const trend = yoy >= 8 ? "Rising" : yoy >= 0 ? "Steady" : "Cooling";
  const median = Math.round(r.pay * l.pay * s.pay);
  const p25 = Math.round(median * 0.9);
  const p75 = Math.round(median * (isBase ? 1.149 : 1.14));
  const supply = Math.round(r.supply * s.supply * 10) / 10;
  const supplyIdx = supply < 1.6 ? 0 : supply < 2.4 ? 1 : supply < 3.4 ? 2 : 3;

  const n = Math.min(12, months);
  const bars = Array.from({ length: n }, (_, i) => {
    const ramp = 0.5 + (i / Math.max(1, n - 1)) * 0.4;
    const noise = ((hash(f.role + f.location + i) % 100) / 100) * 0.18;
    return Math.min(1, ramp + noise - 0.05);
  });
  bars[n - 1] = 1;
  const lastMonth = Math.max(1, Math.round((postings / months) * 1.25));

  const pool = EMPLOYERS.map((_, i) => EMPLOYERS[(i + (isBase ? 0 : h)) % EMPLOYERS.length]);
  const scale = postings / 1831;
  const employers = [81, 71, 62].map((n0, i) => ({ name: pool[i], n: Math.max(1, Math.round(n0 * scale)) }));
  const topShare = Math.round((employers.reduce((a, e) => a + e.n, 0) / Math.max(1, postings)) * 100);

  const plural = f.role.endsWith("s") ? f.role : `${f.role}s`;
  const place = f.location === "San Francisco (city)" ? "city of San Francisco" : f.location;
  const summary: Seg[] = [
    { t: `Demand for ${s.word} ${plural} in the ${place} is up ` },
    { t: `${yoy}%`, b: true },
    { t: ` on last year, with ${postings.toLocaleString("en-US")} postings in the past ${months} months.` },
    { t: "", cite: 1 },
    { t: " The middle half of posted base pay sits between " },
    { t: `${fmtK(p25)} and ${fmtK(p75)}`, b: true },
    { t: "." },
    { t: "", cite: 2 },
    { t: ` Supply is ${SUPPLY_LABELS[supplyIdx].toLowerCase()} at about ${supply} candidates per opening` },
    { t: "", cite: 3 },
    { t: `, so expect to compete with ${employers[0].name} and ${employers[1].name}.` },
    { t: "", cite: 4 },
  ];

  return {
    summary, postings, yoy, trend, lastMonth, bars,
    startLabel: months === 24 ? "Nov ’24" : months === 3 ? "Aug" : months === 6 ? "May" : "Nov",
    endLabel: "Oct",
    median, p25, p75, withPay: Math.round(postings * 0.2354),
    supply, supplyIdx, employers, topShare, months,
  };
}

export const fmtMoney = fmtK;

export interface SourceRow { id: number; title: string; meta: string }
export function marketSources(f: Filters): SourceRow[] {
  const m = computeMarket(f);
  return [
    { id: 1, title: "Job postings index", meta: `${m.postings.toLocaleString("en-US")} postings · past ${m.months} months` },
    { id: 2, title: "Posted pay disclosures", meta: `${m.withPay} postings that list base pay` },
    { id: 3, title: "Candidate supply model", meta: `${m.supply} candidates per opening` },
    { id: 4, title: "Employer rollup", meta: `Top 3 employers = ${m.topShare}% of postings` },
  ];
}
