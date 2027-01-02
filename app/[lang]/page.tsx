import type { Metadata } from "next";

import dynamic from "next/dynamic";

import {
  localeAlternates,
  OG_IMAGES,
  OG_LOCALE,
  pageLocale,
  seoStringsFor,
  type LangParams,
} from "@/lib/seo";
import SiteHeader from "@/components/site-header";
import { SectionLocator } from "@/components/section-locator";
import SiteFooter from "@/components/site-footer";
import { HeroInteractive } from "@/components/hero-interactive";
import { UsefulArticles } from "./blog/_components/UsefulArticles";

// /fr/..., /anything/...: not a language, so a 404 rather than a third build.
// Set per page, not on app/[lang]/layout.tsx: Next applies the strictest value
// of every segment to the whole route, which would also 404 the blog's posts,
// whose slugs are only known at request time.
export const dynamicParams = false;

// For the article block. BLOG_REVALIDATE_SECONDS; Next needs the literal here.
export const revalidate = 3600;

const InteractiveFlow = dynamic(
  () =>
    import("@/components/interactive-flow").then((mod) => mod.InteractiveFlow),
  {
    loading: () => (
      <div className="h-96 w-full animate-pulse rounded-2xl bg-muted/20" />
    ),
  },
);

const LinkedInIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={props.className}
    {...props}
  >
    <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
  </svg>
);

// Multilingual dictionary for static landing page assets
const dict = {
  en: {
    heroTitle: "Flexible capital for MSMEs in Vietnam",
    heroSubtitle:
      "SMEs borrow directly from investors. They repay a fixed amount each working day, and the term can be extended if revenue dips.",
    processTitle: "A clearer, technology-enabled way to get funded",
    processSubtitle:
      "Investors transfer directly to the business's own bank account, and the business repays each investor directly. FundLok never holds customer money. We assess each business from its data and track every repayment.",
    heroCtaPrimary: "Get started",
    heroCtaSecondary: "See reference rates",
    ourSolution: "Our Solution",
    partnersEyebrow: "BACKED BY",
    partnersTitle: "Partners & programs",
    partnersSubtitle:
      "Startup programs that give FundLok cloud infrastructure, mentoring and introductions.",
    partnersStrategic: "Strategic partner",
    partnersInfra: "Cloud infrastructure partners",
    teamTitle: "Meet the team",
    teamSubtitle:
      "The people who run FundLok's technology, finance and growth.",
    teamCfo: "Chief Financial Officer",
    linkedInOf: "{name} on LinkedIn",
    teamCeo: "Founder & Chief Executive Officer",
    teamCto: "Chief Technological Officer",
  },
  vi: {
    heroTitle: "Sàn vốn linh hoạt cho SME tại Việt Nam",
    heroSubtitle:
      "Doanh nghiệp SME vay trực tiếp từ nhà đầu tư, trả một khoản cố định mỗi ngày làm việc và có thể gia hạn khi doanh thu giảm.",
    processTitle: "Vay vốn minh bạch hơn nhờ công nghệ",
    processSubtitle:
      "Nhà đầu tư chuyển thẳng vào tài khoản ngân hàng của doanh nghiệp, và doanh nghiệp trả trực tiếp cho từng nhà đầu tư. FundLok không giữ tiền của khách hàng. Chúng tôi thẩm định doanh nghiệp dựa trên dữ liệu và theo dõi từng khoản hoàn trả.",
    heroCtaPrimary: "Bắt đầu ngay",
    heroCtaSecondary: "Xem lãi suất tham khảo",
    ourSolution: "Giải pháp của chúng tôi",
    partnersEyebrow: "ĐỒNG HÀNH CÙNG",
    partnersTitle: "Đối tác & chương trình",
    partnersSubtitle:
      "Các chương trình khởi nghiệp hỗ trợ FundLok về hạ tầng đám mây, cố vấn và kết nối.",
    partnersStrategic: "Đối tác chiến lược",
    partnersInfra: "Đối tác hạ tầng đám mây",
    teamTitle: "Đội ngũ sáng lập",
    teamSubtitle:
      "Những người phụ trách công nghệ, tài chính và tăng trưởng của FundLok.",
    teamCfo: "Giám đốc Tài chính (CFO)",
    linkedInOf: "LinkedIn của {name}",
    teamCeo: "Nhà sáng lập & Giám đốc Điều hành (CEO)",
    teamCto: "Giám đốc Công nghệ (CTO)",
  },
};

export async function generateMetadata({
  params,
}: {
  params: LangParams;
}): Promise<Metadata> {
  const { locale, seo } = seoStringsFor(await pageLocale(params));

  return {
    alternates: localeAlternates("/", locale),
    // absolute: homeTitle already carries the brand ("FundLok | …"); the root
    // template would otherwise append a second "| FundLok".
    title: { absolute: seo.homeTitle },
    description: seo.homeDescription,
    keywords: [
      "FundLok",
      "vay vốn",
      "vay vốn cho doanh nghiệp",
      "vay tiền cho doanh nghiệp",
      "funding for SMEs in Vietnam",
      "SME funding Vietnam",
      "MSME funding Vietnam",
      "business funding Vietnam",
      "SME funding",
      "private credit",
      "flexible capital",
      "investor portal",
      "flexible funding",
      "Loc Vuong",
      "Huy Pham",
      "Edward Wong",
      "FundLok CEO",
      "FundLok CFO",
      "FundLok CTO",
      "FundLok founding team",
      "FundLok founders",
      // The hero <h1> phrase in both languages, and the shorter queries
      // people type for it. Google ignores this tag, so each phrase also leads
      // homeTitle and homeDescription in its own en.json / vi.json; this list
      // is for the engines that still read it, on both language versions.
      "Flexible capital for MSMEs in Vietnam",
      "flexible capital for SMEs in Vietnam",
      "flexible capital marketplace for SMEs",
      "SME funding platform Vietnam",
      "Sàn vốn linh hoạt cho SME tại Việt Nam",
      "Vốn linh hoạt cho SME tại Việt Nam",
      "sàn vốn linh hoạt",
      "sàn vốn linh hoạt cho SME",
      "vốn linh hoạt cho SME",
      "sàn huy động vốn SME",
      "nền tảng huy động vốn",
      "kết nối vốn doanh nghiệp SME",
      // The investor side of the same marketplace. "đầu tư SME" also leads
      // the vi homeDescription and an investor FAQ question, which is what
      // Google actually ranks on.
      "đầu tư SME",
      "đầu tư SMEs",
      "đầu tư vào SME",
      "đầu tư doanh nghiệp SME",
      "đầu tư doanh nghiệp vừa và nhỏ",
      "đầu tư vào doanh nghiệp vừa và nhỏ",
      "kênh đầu tư SME",
      "nền tảng đầu tư SME",
      "cơ hội đầu tư SME Việt Nam",
      "dau tu SME",
      "invest in SMEs",
      "invest in SMEs Vietnam",
      "SME investment Vietnam",
      "SME investing platform",
    ],
    openGraph: {
      url: localeAlternates("/", locale).canonical,
      title: seo.homeTitle,
      description: seo.homeOgDescription,
      type: "website",
      siteName: "FundLok",
      locale: OG_LOCALE[locale],
      images: OG_IMAGES[locale],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.homeTitle,
      description: seo.homeOgDescription,
    },
  };
}

export default async function Page({ params }: { params: LangParams }) {
  // This page builds its copy on the server, so it takes the language from
  // the URL (/ or /en, the [lang] segment) rather than the client context —
  // the same source the layout and metadata use.
  const locale = await pageLocale(params);
  const currentLocale = locale;
  const strings = dict[currentLocale];

  // Sponsor-style partner tiers: each level renders as a labeled row of tiles.
  const partnerTiers = [
    {
      label: strings.partnersStrategic,
      logos: [
        {
          src: "/images/partners/sihub.webp",
          width: 500,
          height: 500,
          alt: "Startup and Innovation Hub of Ho Chi Minh City (SIHUB)",
          href: "https://www.sihub.gov.vn/",
          invertOnDark: false,
        },
      ],
    },
    {
      label: strings.partnersInfra,
      logos: [
        {
          src: "/images/partners/google-cloud-startups.webp",
          width: 500,
          height: 126,
          alt: "Google Cloud for Startups",
          href: "https://cloud.google.com/startup",
          invertOnDark: false,
        },
        {
          src: "/images/partners/cloudflare-startups.webp",
          width: 500,
          height: 145,
          alt: "Cloudflare for Startups",
          href: "https://www.cloudflare.com/forstartups/",
          invertOnDark: true,
        },
      ],
    },
  ];

  return (
    <>
      <div className="relative min-h-[100dvh] w-full bg-background text-foreground overflow-x-clip flex flex-col justify-between selection:bg-accent/20">
        <SiteHeader />

        {/* Right-edge scroll-spy rail showing the section currently in view */}
        <SectionLocator />

        {/* Main Container */}
        <div className="w-full flex-1 flex flex-col">
          {/* Hero Section Container */}
          <section
            id="hero"
            className="relative w-full min-h-[calc(100dvh-76px)] flex flex-col items-center overflow-hidden scroll-mt-20"
          >
            {/* Client interactive GUI logic (waves + mockup + animated headers) */}
            <HeroInteractive strings={strings} />
          </section>

          {/* Process Flow Section */}
          <section
            id="process"
            className="w-full py-16 px-6 max-w-6xl mx-auto border-t border-border/10 relative z-20 scroll-mt-20"
          >
            <div className="text-center mb-12">
              <h2 className="font-sans text-3xl md:text-4xl font-extrabold text-foreground tracking-tight mb-4">
                {strings.processTitle}
              </h2>
              <p className="font-sans text-sm md:text-base text-muted-foreground max-w-3xl mx-auto leading-relaxed">
                {strings.processSubtitle}
              </p>
            </div>

            <InteractiveFlow />
          </section>

          <UsefulArticles
            locale={locale}
            className="w-full py-16 px-6 max-w-6xl mx-auto border-t border-border/10 relative z-20"
          />

          {/* Partners / Sponsors Section */}
          <section
            id="partners"
            className="w-full py-16 px-6 max-w-6xl mx-auto border-t border-border/10 relative z-20 scroll-mt-20"
          >
            <div className="text-center mb-10">
              <p className="eyebrow mb-2">{strings.partnersEyebrow}</p>
              <h2 className="font-sans text-3xl font-extrabold text-foreground tracking-tight">
                {strings.partnersTitle}
              </h2>
              <p className="font-sans text-sm text-muted-foreground max-w-2xl mx-auto mt-2">
                {strings.partnersSubtitle}
              </p>
            </div>

            {/* Sponsor-style tiers: each partnership level is a labeled row of
                uniform logo tiles. */}
            <div className="flex flex-col items-center gap-12">
              {partnerTiers.map((tier) => (
                <div
                  key={tier.label}
                  className="w-full flex flex-col items-center gap-6"
                >
                  <p className="eyebrow">{tier.label}</p>
                  <div className="flex flex-wrap items-center justify-center gap-5 md:gap-6">
                    {tier.logos.map((logo) => (
                      <a
                        key={logo.src}
                        href={logo.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={logo.alt}
                        className="group flex items-center justify-center rounded-2xl border border-border/40 bg-card/60 dark:bg-white/[0.04] shadow-sm p-6 h-28 w-52 md:h-32 md:w-60 hover:-translate-y-1 hover:shadow-md hover:border-emerald-500/30 transition duration-300"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- plain file from public/, edge-cached; see components/logo.tsx */}
                        <img
                          src={logo.src}
                          alt={logo.alt}
                          // Intrinsic dimensions so the row reserves its space
                          // before the logos load, instead of reflowing.
                          width={logo.width}
                          height={logo.height}
                          loading="lazy"
                          decoding="async"
                          className={`max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105 ${
                            logo.invertOnDark
                              ? "dark:brightness-0 dark:invert"
                              : ""
                          }`}
                        />
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Meet Our Team Section */}
          <section
            id="team"
            className="w-full py-16 px-6 max-w-6xl mx-auto border-t border-border/10 relative z-20 scroll-mt-20"
          >
            <div className="text-center mb-12">
              <h2 className="font-sans text-4xl md:text-5xl font-extrabold leading-tight text-emerald-600 dark:text-emerald-400 tracking-tight mb-4">
                {strings.teamTitle}
              </h2>
              <p className="font-sans text-sm md:text-base text-muted-foreground max-w-3xl mx-auto leading-relaxed">
                {strings.teamSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Team Member 1: Huy Pham */}
              <div className="flex flex-col bg-card border border-border rounded-2xl p-5 transition-colors duration-200">
                <div className="relative aspect-square w-full rounded-2xl overflow-hidden mb-5 bg-slate-100 dark:bg-slate-800">
                  {/* eslint-disable-next-line @next/next/no-img-element -- plain file from public/, edge-cached; see components/logo.tsx */}
                  <img
                    src="/images/huy.webp"
                    width={672}
                    height={800}
                    loading="lazy"
                    decoding="async"
                    alt="Huy Pham"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-sans font-bold text-lg text-foreground">
                    Huy Pham
                  </h3>
                  <a
                    href="https://www.linkedin.com/in/huy-pham-5646bb49/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-emerald-600 transition-colors"
                    aria-label={strings.linkedInOf.replace(
                      "{name}",
                      "Huy Pham",
                    )}
                  >
                    <LinkedInIcon className="w-4 h-4" />
                  </a>
                </div>
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mb-3 uppercase tracking-wider">
                  {strings.teamCfo}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed font-sans font-medium">
                  {currentLocale === "vi"
                    ? "Huy phụ trách tài chính và giám sát chiến lược của FundLok. Anh giữ cho tài chính của công ty lành mạnh và tăng trưởng bền vững."
                    : "Huy leads FundLok's finance and strategic oversight. He keeps the company's finances sound and its growth sustainable."}
                </p>
              </div>

              {/* Team Member 2: Loc Vuong */}
              <div className="flex flex-col bg-card border border-border rounded-2xl p-5 transition-colors duration-200">
                <div className="relative aspect-square w-full rounded-2xl overflow-hidden mb-5 bg-slate-100 dark:bg-slate-800">
                  {/* eslint-disable-next-line @next/next/no-img-element -- plain file from public/, edge-cached; see components/logo.tsx */}
                  <img
                    src="/images/loc.webp"
                    width={533}
                    height={800}
                    loading="lazy"
                    decoding="async"
                    alt="Loc Vuong"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-sans font-bold text-lg text-foreground">
                    Loc Vuong
                  </h3>
                  <a
                    href="https://www.linkedin.com/in/lok-vuong/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-emerald-600 transition-colors"
                    aria-label={strings.linkedInOf.replace(
                      "{name}",
                      "Loc Vuong",
                    )}
                  >
                    <LinkedInIcon className="w-4 h-4" />
                  </a>
                </div>
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mb-3 uppercase tracking-wider">
                  {strings.teamCeo}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed font-sans font-medium">
                  {currentLocale === "vi"
                    ? "Lộc lớn lên trong môi trường doanh nghiệp vừa và nhỏ, nên hiểu những khó khăn về vốn mà nhiều doanh nghiệp gặp phải. Anh thành lập FundLok để cung cấp nguồn vốn linh hoạt, minh bạch hơn, dựa trên dòng tiền thực tế, tốc độ tăng trưởng và khả năng hoàn trả của doanh nghiệp. Mọi doanh nghiệp đều có thể tiếp cận vốn, và ai cũng có thể là nhà đầu tư."
                    : "Loc grew up around small and medium businesses and knows the funding problems many of them face. He founded FundLok to offer more flexible, transparent funding built around a business's real cash flow, growth pace and capacity to repay. Any business can get funding, and anyone can be an investor."}
                </p>
              </div>

              {/* Team Member 3: Edward Wong */}
              <div className="flex flex-col bg-card border border-border rounded-2xl p-5 transition-colors duration-200">
                <div className="relative aspect-square w-full rounded-2xl overflow-hidden mb-5 bg-slate-100 dark:bg-slate-800">
                  {/* eslint-disable-next-line @next/next/no-img-element -- plain file from public/, edge-cached; see components/logo.tsx */}
                  <img
                    src="/images/edward.webp"
                    width={800}
                    height={800}
                    loading="lazy"
                    decoding="async"
                    alt="Edward Wong"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-sans font-bold text-lg text-foreground">
                    Edward Wong
                  </h3>
                  <a
                    href="https://www.linkedin.com/in/eywong8/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-emerald-600 transition-colors"
                    aria-label={strings.linkedInOf.replace(
                      "{name}",
                      "Edward Wong",
                    )}
                  >
                    <LinkedInIcon className="w-4 h-4" />
                  </a>
                </div>
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mb-3 uppercase tracking-wider">
                  {strings.teamCto}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed font-sans font-medium">
                  {currentLocale === "vi"
                    ? "Edward phụ trách kiến trúc công nghệ của FundLok. Anh am hiểu ngành fintech và tập trung vào tự động hóa và thiết kế hệ thống. Là chuyên gia Agentic AI được NVIDIA chứng nhận, anh xây dựng phần công nghệ giúp FundLok mở rộng quy mô an toàn và hiệu quả."
                    : "Edward leads FundLok's technology architecture. He knows the fintech industry well and focuses on automation and system design. An NVIDIA-certified Agentic AI Professional, he builds the technology that lets FundLok scale securely and efficiently."}
                </p>
              </div>
            </div>
          </section>
        </div>

        <SiteFooter locale={locale} />
      </div>
    </>
  );
}
