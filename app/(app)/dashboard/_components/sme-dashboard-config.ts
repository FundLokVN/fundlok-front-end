import {
  Cpu,
  ShoppingBag,
  HeartPulse,
  Factory,
  Utensils,
  Truck,
  HardHat,
  Briefcase,
  Sprout,
  Hammer,
  Sparkles,
  GraduationCap,
  HelpCircle,
  LucideIcon,
} from "lucide-react";

export interface IndustryTheme {
  gradient: string;
  borderColor: string;
  accentColor: string;
  badgeBg: string;
  /** Hover state for ghost/outline controls sitting on an industry-tinted surface. */
  hoverAccent: string;
  pulseColor: string;
  glowColor: string;
  icon: LucideIcon;
  tagline: string;
  taglineVi: string;
  patternClass: string;
}

export const INDUSTRY_THEMES: Record<string, IndustryTheme> = {
  "Technology & Software": {
    gradient:
      "from-blue-500/15 via-indigo-500/5 to-transparent dark:from-blue-500/10 dark:via-indigo-950/20 dark:to-transparent",
    borderColor:
      "border-blue-500/30 dark:border-blue-500/20 hover:border-blue-500/50",
    accentColor: "text-blue-600 dark:text-blue-400",
    badgeBg: "bg-blue-500/10 text-blue-600 border border-blue-500/20",
    hoverAccent:
      "hover:bg-blue-500/10 hover:text-blue-700 dark:hover:bg-blue-500/15 dark:hover:text-blue-200",
    pulseColor: "bg-blue-500",
    glowColor: "bg-blue-500/20 blur-3xl",
    icon: Cpu,
    tagline: "Building the software and automation other businesses run on.",
    taglineVi: "Làm phần mềm và tự động hóa cho các doanh nghiệp khác.",
    patternClass:
      "bg-[linear-gradient(to_right,#3b82f60a_1px,transparent_1px),linear-gradient(to_bottom,#3b82f60a_1px,transparent_1px)] [bg-size:20px_20px]",
  },
  "Retail & E-commerce": {
    gradient:
      "from-purple-500/15 via-pink-500/5 to-transparent dark:from-purple-500/10 dark:via-pink-950/20 dark:to-transparent",
    borderColor:
      "border-purple-500/30 dark:border-purple-500/20 hover:border-purple-500/50",
    accentColor: "text-purple-600 dark:text-purple-400",
    badgeBg: "bg-purple-500/10 text-purple-600 border border-purple-500/20",
    hoverAccent:
      "hover:bg-purple-500/10 hover:text-purple-700 dark:hover:bg-purple-500/15 dark:hover:text-purple-200",
    pulseColor: "bg-purple-500",
    glowColor: "bg-purple-500/20 blur-3xl",
    icon: ShoppingBag,
    tagline: "Selling to customers in shops and online.",
    taglineVi: "Bán hàng cho khách tại cửa hàng và trên mạng.",
    patternClass:
      "bg-[radial-gradient(#a855f710_1.5px,transparent_1.5px)] [bg-size:16px_16px]",
  },
  "Healthcare & Medical": {
    gradient:
      "from-teal-500/15 via-emerald-500/5 to-transparent dark:from-teal-500/10 dark:via-emerald-950/20 dark:to-transparent",
    borderColor:
      "border-teal-500/30 dark:border-teal-500/20 hover:border-teal-500/50",
    accentColor: "text-teal-600 dark:text-teal-400",
    badgeBg: "bg-teal-500/10 text-teal-600 border border-teal-500/20",
    hoverAccent:
      "hover:bg-teal-500/10 hover:text-teal-700 dark:hover:bg-teal-500/15 dark:hover:text-teal-200",
    pulseColor: "bg-teal-500",
    glowColor: "bg-teal-500/20 blur-3xl",
    icon: HeartPulse,
    tagline: "Caring for patients and running the clinics that treat them.",
    taglineVi: "Chăm sóc người bệnh và vận hành cơ sở y tế.",
    patternClass:
      "bg-[linear-gradient(to_right,#0d94880a_1px,transparent_1px),linear-gradient(to_bottom,#0d94880a_1px,transparent_1px)] [bg-size:24px_24px]",
  },
  Manufacturing: {
    gradient:
      "from-amber-500/15 via-orange-500/5 to-transparent dark:from-amber-500/10 dark:via-orange-950/20 dark:to-transparent",
    borderColor:
      "border-amber-500/30 dark:border-amber-500/20 hover:border-amber-500/50",
    accentColor: "text-amber-600 dark:text-amber-400",
    badgeBg: "bg-amber-500/10 text-amber-600 border border-amber-500/20",
    hoverAccent:
      "hover:bg-amber-500/10 hover:text-amber-700 dark:hover:bg-amber-500/15 dark:hover:text-amber-200",
    pulseColor: "bg-amber-500",
    glowColor: "bg-amber-500/20 blur-3xl",
    icon: Factory,
    tagline: "Running the factory lines that turn out finished goods.",
    taglineVi: "Vận hành dây chuyền nhà máy làm ra thành phẩm.",
    patternClass:
      "bg-[linear-gradient(45deg,#d9770608_25%,transparent_25%,transparent_75%,#d9770608_75%,#d9770608),linear-gradient(45deg,#d9770608_25%,transparent_25%,transparent_75%,#d9770608_75%,#d9770608)] [bg-size:20px_20px] [bg-position:0_0,10px_10px]",
  },
  "Food & Beverage / Hospitality": {
    gradient:
      "from-rose-500/15 via-red-500/5 to-transparent dark:from-rose-500/10 dark:via-red-950/20 dark:to-transparent",
    borderColor:
      "border-rose-500/30 dark:border-rose-500/20 hover:border-rose-500/50",
    accentColor: "text-rose-600 dark:text-rose-400",
    badgeBg: "bg-rose-500/10 text-rose-600 border border-rose-500/20",
    hoverAccent:
      "hover:bg-rose-500/10 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-200",
    pulseColor: "bg-rose-500",
    glowColor: "bg-rose-500/20 blur-3xl",
    icon: Utensils,
    tagline: "Serving food and drink, and looking after guests.",
    taglineVi: "Phục vụ đồ ăn, thức uống và chăm sóc khách.",
    patternClass:
      "bg-[radial-gradient(#f43f5e10_1.5px,transparent_1.5px)] [bg-size:20px_20px]",
  },
  "Logistics & Transportation": {
    gradient:
      "from-sky-500/15 via-cyan-500/5 to-transparent dark:from-sky-500/10 dark:via-cyan-950/20 dark:to-transparent",
    borderColor:
      "border-sky-500/30 dark:border-sky-500/20 hover:border-sky-500/50",
    accentColor: "text-sky-600 dark:text-sky-400",
    badgeBg: "bg-sky-500/10 text-sky-600 border border-sky-500/20",
    hoverAccent:
      "hover:bg-sky-500/10 hover:text-sky-700 dark:hover:bg-sky-500/15 dark:hover:text-sky-200",
    pulseColor: "bg-sky-500",
    glowColor: "bg-sky-500/20 blur-3xl",
    icon: Truck,
    tagline: "Moving goods from suppliers to customers on time.",
    taglineVi: "Chở hàng từ nhà cung cấp đến khách hàng đúng hẹn.",
    patternClass:
      "bg-[linear-gradient(to_right,#0284c70a_1px,transparent_1px),linear-gradient(to_bottom,#0284c70a_1px,transparent_1px)] [bg-size:30px_15px]",
  },
  "Construction & Real Estate": {
    gradient:
      "from-stone-500/15 via-slate-500/5 to-transparent dark:from-stone-500/10 dark:via-slate-900/40 dark:to-transparent",
    borderColor:
      "border-stone-500/30 dark:border-stone-500/20 hover:border-stone-500/50",
    accentColor: "text-stone-600 dark:text-stone-400",
    badgeBg: "bg-stone-500/10 text-stone-600 border border-stone-500/20",
    hoverAccent:
      "hover:bg-stone-500/10 hover:text-stone-700 dark:hover:bg-stone-500/15 dark:hover:text-stone-200",
    pulseColor: "bg-stone-500",
    glowColor: "bg-stone-500/20 blur-3xl",
    icon: HardHat,
    tagline: "Building homes and offices, and developing property.",
    taglineVi: "Xây nhà ở, văn phòng và phát triển bất động sản.",
    patternClass:
      "bg-[linear-gradient(to_right,#78716c0a_1px,transparent_1px),linear-gradient(to_bottom,#78716c0a_1px,transparent_1px)] [bg-size:18px_18px]",
  },
  "Professional Services": {
    gradient:
      "from-violet-500/15 via-fuchsia-500/5 to-transparent dark:from-violet-500/10 dark:via-fuchsia-950/20 dark:to-transparent",
    borderColor:
      "border-violet-500/30 dark:border-violet-500/20 hover:border-violet-500/50",
    accentColor: "text-violet-600 dark:text-violet-400",
    badgeBg: "bg-violet-500/10 text-violet-600 border border-violet-500/20",
    hoverAccent:
      "hover:bg-violet-500/10 hover:text-violet-700 dark:hover:bg-violet-500/15 dark:hover:text-violet-200",
    pulseColor: "bg-violet-500",
    glowColor: "bg-violet-500/20 blur-3xl",
    icon: Briefcase,
    tagline: "Giving other businesses expert advice and services.",
    taglineVi: "Tư vấn và cung cấp dịch vụ chuyên môn cho doanh nghiệp khác.",
    patternClass:
      "bg-[radial-gradient(#8b5cf610_1.5px,transparent_1.5px)] [bg-size:24px_24px]",
  },
  "Agriculture & Farming": {
    gradient:
      "from-green-500/15 via-lime-500/5 to-transparent dark:from-green-500/10 dark:via-lime-950/20 dark:to-transparent",
    borderColor:
      "border-green-500/30 dark:border-green-500/20 hover:border-green-500/50",
    accentColor: "text-green-600 dark:text-green-400",
    badgeBg: "bg-green-500/10 text-green-600 border border-green-500/20",
    hoverAccent:
      "hover:bg-green-500/10 hover:text-green-700 dark:hover:bg-green-500/15 dark:hover:text-green-200",
    pulseColor: "bg-green-500",
    glowColor: "bg-green-500/20 blur-3xl",
    icon: Sprout,
    tagline: "Growing the crops and livestock the food chain starts with.",
    taglineVi: "Nuôi trồng nông sản, khởi đầu của chuỗi cung ứng thực phẩm.",
    patternClass:
      "bg-[radial-gradient(#22c55e10_1.5px,transparent_1.5px)] [bg-size:18px_18px]",
  },
  "Furniture & Woodwork": {
    gradient:
      "from-orange-500/15 via-amber-500/5 to-transparent dark:from-orange-500/10 dark:via-amber-950/20 dark:to-transparent",
    borderColor:
      "border-orange-500/30 dark:border-orange-500/20 hover:border-orange-500/50",
    accentColor: "text-orange-600 dark:text-orange-400",
    badgeBg: "bg-orange-500/10 text-orange-600 border border-orange-500/20",
    hoverAccent:
      "hover:bg-orange-500/10 hover:text-orange-700 dark:hover:bg-orange-500/15 dark:hover:text-orange-200",
    pulseColor: "bg-orange-500",
    glowColor: "bg-orange-500/20 blur-3xl",
    icon: Hammer,
    tagline: "Crafting durable furniture and finished wood products.",
    taglineVi: "Chế tác nội thất bền vững và sản phẩm gỗ hoàn thiện.",
    patternClass:
      "bg-[linear-gradient(45deg,#ea580c08_25%,transparent_25%,transparent_75%,#ea580c08_75%,#ea580c08)] [bg-size:16px_16px]",
  },
  "Beauty & Personal Care": {
    gradient:
      "from-pink-500/15 via-rose-500/5 to-transparent dark:from-pink-500/10 dark:via-rose-950/20 dark:to-transparent",
    borderColor:
      "border-pink-500/30 dark:border-pink-500/20 hover:border-pink-500/50",
    accentColor: "text-pink-600 dark:text-pink-400",
    badgeBg: "bg-pink-500/10 text-pink-600 border border-pink-500/20",
    hoverAccent:
      "hover:bg-pink-500/10 hover:text-pink-700 dark:hover:bg-pink-500/15 dark:hover:text-pink-200",
    pulseColor: "bg-pink-500",
    glowColor: "bg-pink-500/20 blur-3xl",
    icon: Sparkles,
    tagline: "Serving everyday grooming and personal care routines.",
    taglineVi: "Phục vụ nhu cầu chăm sóc cá nhân và sắc đẹp hằng ngày.",
    patternClass:
      "bg-[radial-gradient(#ec489910_1.5px,transparent_1.5px)] [bg-size:14px_14px]",
  },
  "Education & Training": {
    gradient:
      "from-indigo-500/15 via-blue-500/5 to-transparent dark:from-indigo-500/10 dark:via-blue-950/20 dark:to-transparent",
    borderColor:
      "border-indigo-500/30 dark:border-indigo-500/20 hover:border-indigo-500/50",
    accentColor: "text-indigo-600 dark:text-indigo-400",
    badgeBg: "bg-indigo-500/10 text-indigo-600 border border-indigo-500/20",
    hoverAccent:
      "hover:bg-indigo-500/10 hover:text-indigo-700 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-200",
    pulseColor: "bg-indigo-500",
    glowColor: "bg-indigo-500/20 blur-3xl",
    icon: GraduationCap,
    tagline: "Teaching the skills local employers are hiring for.",
    taglineVi: "Đào tạo kỹ năng mà doanh nghiệp địa phương đang cần.",
    patternClass:
      "bg-[linear-gradient(to_right,#6366f10a_1px,transparent_1px),linear-gradient(to_bottom,#6366f10a_1px,transparent_1px)] [bg-size:22px_22px]",
  },
};

export const DEFAULT_THEME: IndustryTheme = {
  gradient:
    "from-zinc-500/15 via-slate-500/5 to-transparent dark:from-zinc-500/10 dark:via-zinc-900/40 dark:to-transparent",
  borderColor:
    "border-zinc-500/30 dark:border-zinc-500/20 hover:border-zinc-500/50",
  accentColor: "text-zinc-600 dark:text-zinc-400",
  badgeBg: "bg-zinc-500/10 text-zinc-600 border border-zinc-500/20",
  hoverAccent:
    "hover:bg-zinc-500/10 hover:text-zinc-700 dark:hover:bg-zinc-500/15 dark:hover:text-zinc-200",
  pulseColor: "bg-zinc-500",
  glowColor: "bg-zinc-500/20 blur-3xl",
  icon: HelpCircle,
  tagline: "Managing SME funding requests and project profiles.",
  taglineVi: "Quản lý yêu cầu tài trợ và thông tin dự án SME.",
  patternClass:
    "bg-[radial-gradient(#71717a10_1.5px,transparent_1.5px)] [bg-size:16px_16px]",
};

/**
 * The keys of INDUSTRY_THEMES are the canonical values the project application
 * form submits. `projects.industry` is free text on the backend, so existing
 * rows also hold shorter labels ("Retail", "Food & Beverage", "Hospitality").
 * Resolve those by keyword so they still get a theme instead of falling back to
 * the gray default. Order matters — the first match wins.
 */
const INDUSTRY_ALIASES: ReadonlyArray<readonly [RegExp, string]> = [
  [/tech|software|saas|digital|\bit\b/i, "Technology & Software"],
  [
    /food|beverage|f&b|restaurant|hospitality|hotel|cafe|coffee|catering/i,
    "Food & Beverage / Hospitality",
  ],
  [/retail|e-?commerce|commerce|shop|store/i, "Retail & E-commerce"],
  [/health|medical|pharma|clinic|dental|\bbio/i, "Healthcare & Medical"],
  [
    /manufactur|factory|industrial|textile|garment|production/i,
    "Manufacturing",
  ],
  [
    /logistic|transport|shipping|freight|delivery|warehous/i,
    "Logistics & Transportation",
  ],
  [
    /construction|real estate|property|building|architect/i,
    "Construction & Real Estate",
  ],
  [
    /professional|consult|legal|account|advisory|financ|insurance/i,
    "Professional Services",
  ],
];

export const getIndustryTheme = (industry?: string | null): IndustryTheme => {
  if (!industry) return DEFAULT_THEME;
  if (INDUSTRY_THEMES[industry]) return INDUSTRY_THEMES[industry];

  const alias = INDUSTRY_ALIASES.find(([pattern]) => pattern.test(industry));
  return alias ? INDUSTRY_THEMES[alias[1]] : DEFAULT_THEME;
};

/**
 * How loudly a surface is allowed to wear its industry identity.
 *
 * - `hero`  — one entity owns the screen (SME dashboard hero). Full immersion:
 *             tinted gradient surface, pattern, glow, tinted border.
 * - `list`  — one row among many (project lists, search results). Identity is a
 *             colored icon, a pill, and a thin left rail on a NEUTRAL surface.
 *             Repeated rows must share a background or they stop being
 *             comparable — no gradient, pattern, or glow at this tier.
 * - `inline` — a cell in a table or a line of text. Icon/text color only.
 *
 * Reach for this instead of `getIndustryTheme` on anything that repeats, so the
 * tier is a decision the call site declares rather than a habit it drifts into.
 */
export type IndustryTier = "hero" | "list" | "inline";

export interface IndustryChrome {
  icon: LucideIcon;
  /** Surface classes for the card itself. */
  surface: string;
  /** Left identity rail — empty when the tier does not get one. */
  rail: string;
  /** Industry pill — empty at `inline`, where there is no room for one. */
  badge: string;
  /** Text/icon accent. Safe at every tier. */
  accent: string;
  /** Decorative texture layer — empty outside `hero`. */
  pattern: string;
  /** Decorative glow layer — empty outside `hero`. */
  glow: string;
}

export const getIndustryChrome = (
  industry: string | null | undefined,
  tier: IndustryTier,
): IndustryChrome => {
  const theme = getIndustryTheme(industry);
  const badge = `${theme.badgeBg} ${theme.accentColor}`;

  switch (tier) {
    case "hero":
      return {
        icon: theme.icon,
        surface: `bg-gradient-to-br ${theme.gradient} ${theme.borderColor}`,
        rail: "",
        badge,
        accent: theme.accentColor,
        pattern: theme.patternClass,
        glow: theme.glowColor,
      };
    case "list":
      return {
        icon: theme.icon,
        surface: "bg-card border-border",
        rail: theme.pulseColor,
        badge,
        accent: theme.accentColor,
        pattern: "",
        glow: "",
      };
    case "inline":
      return {
        icon: theme.icon,
        surface: "",
        rail: "",
        badge: "",
        accent: theme.accentColor,
        pattern: "",
        glow: "",
      };
  }
};
