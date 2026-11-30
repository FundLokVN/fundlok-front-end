"use client";

import { useState, useRef } from "react";
import {
  m,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { EASE_OUT } from "@/lib/motion";
import {
  Building2,
  Banknote,
  ChevronDown,
  ChevronLeft,
  ArrowRight,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// Content structures for both roles in both English and Vietnamese
const contentData = {
  en: {
    sme: {
      steps: [
        {
          title: "Apply & KYB",
          detailTitle: "Apply & verify online",
          badge: "Step 1 · Apply",
          tags: [
            "Fully online",
            "Documents you already have",
            "No hard collateral",
          ],
          desc: "Apply online and verify your business in one guided flow. We work from documents you already have: your VAT declarations and e-invoices.",
          how: "One form, one identity check. We tell you up front what we need.",
          why: "No paperwork chase. Your application moves straight to review.",
          tech: "Uploads are checked as they land, so a missing or edited file is flagged straight away.",
          journeyTitle: "Your application",
          rows: [
            ["You apply online", "Step by step"],
            ["Your identity is verified", "Digitally"],
            ["Documents are checked", "Automatically"],
            ["Your file goes to review", "Ready to assess"],
          ],
          emphasis: "Simple for you. Checked properly on our side.",
        },
        {
          title: "Assess",
          detailTitle: "Business assessment",
          badge: "Step 2 · Assess",
          tags: [
            "Based on real cash flow",
            "Data and AI",
            "Business score 0–100",
          ],
          desc: "We look at how your business actually earns. Verified revenue and cash flow set your business score and reference rate.",
          how: "We analyse your tax data with data tools and AI, then our team reviews it.",
          why: "A fair read of your business means terms you can actually keep up with.",
          tech: "Automated analysis of your VAT and e-invoice data keeps the review fast and consistent.",
          journeyTitle: "Understanding your business",
          rows: [
            ["Revenue is verified", "From tax records"],
            ["Cash flow is analysed", "With data and AI"],
            ["Your score is set", "0–100"],
            ["A reference rate follows", "From your score"],
          ],
          emphasis: "Your business is judged on its own numbers.",
        },
        {
          title: "Offer",
          detailTitle: "Offer & confirmation",
          badge: "Step 3 · Offer",
          tags: ["All-in cost", "All fees upfront", "No prepayment penalty"],
          desc: "If your business is a fit, you get an offer with the rate, the daily amount and every fee spelled out. Take your time and sign only when it works for you.",
          how: "Review the terms online and confirm digitally when you are ready.",
          why: "All fees are disclosed before disbursement. Nothing is added after.",
          tech: "Offers are generated and routed for approval automatically, so every one follows the same rules.",
          journeyTitle: "Your offer",
          rows: [
            ["Your offer arrives", "Online"],
            ["Rate and fees are shown", "In full"],
            ["You review the terms", "At your pace"],
            ["You sign", "Only if it fits"],
          ],
          emphasis: "No surprises. Every fee is on the table before you sign.",
        },
        {
          title: "Disburse & Repay",
          detailTitle: "Disbursement & repayment",
          badge: "Step 4 · Repay",
          tags: [
            "Fixed daily repayment",
            "Relief when revenue dips",
            "Early repayment, no penalty",
          ],
          desc: "Once funded, investors transfer straight to your business account. You then repay a small, fixed amount each working day, directly to each investor.",
          how: "Track every payment on your dashboard, with reminders along the way.",
          why: "If verified revenue dips, the term can be extended to lower your daily payment. Interest applies to the extra time.",
          tech: "Your dashboard works out what you owe each investor every day, after the tax you withhold.",
          journeyTitle: "Funding and repayment",
          rows: [
            ["Investors transfer", "Straight to your account"],
            ["Daily repayment starts", "Fixed amount"],
            ["You pay each investor", "Directly"],
            ["Revenue dips?", "Term can extend"],
          ],
          emphasis: "Repayment that moves with your business.",
        },
      ],
    },
    investor: {
      steps: [
        {
          title: "Apply & KYC",
          detailTitle: "Sign up & verify",
          badge: "Step 1 · Join",
          tags: ["Verified investors only", "Secure access", "Fully online"],
          desc: "Sign up and verify your identity online. Every investor on FundLok is verified before they can invest.",
          how: "A short guided sign-up, then an identity check.",
          why: "A verified community keeps the marketplace credible for everyone.",
          tech: "Digital KYC and access controls run in the background.",
          journeyTitle: "Your sign-up",
          rows: [
            ["You register", "Online"],
            ["Your identity is verified", "Securely"],
            ["Access is approved", "Before you invest"],
            ["You are in", "Ready to browse"],
          ],
          emphasis: "Trust starts at the door.",
        },
        {
          title: "Browse Listings",
          detailTitle: "Browse listings",
          badge: "Step 2 · Browse",
          tags: ["Vetted SMEs", "Business score 0–100", "Verified revenue"],
          desc: "Every listing shows the business score, the verified revenue behind it, how fresh that data is, the fees and the backstop date.",
          how: "Filter by business score, industry and term to find what fits you.",
          why: "Everything you need for your own due diligence, in one place.",
          tech: "Listings update in real time as funding comes in.",
          journeyTitle: "Finding opportunities",
          rows: [
            ["Listings are presented", "In a standard format"],
            ["Business scores are shown", "0–100"],
            ["Revenue data is shared", "With its date"],
            ["You choose", "What to fund"],
          ],
          emphasis: "Clear data, your decision.",
        },
        {
          title: "Invest",
          detailTitle: "Reserve & transfer",
          badge: "Step 3 · Invest",
          tags: [
            "You choose the amount",
            "Sign online",
            "Pay the business directly",
          ],
          desc: "Pick an amount and sign the investing terms online to reserve it. Then transfer from your own bank account straight to the business's account and upload the receipt. The money never passes through FundLok.",
          how: "We show you the business's bank details. You transfer before your reservation runs out.",
          why: "All fees are disclosed before disbursement. Nothing is added after.",
          tech: "We check your receipt against your reservation and record it.",
          journeyTitle: "Your investment",
          rows: [
            ["You reserve", "And sign online"],
            ["You transfer", "Straight to the business"],
            ["You upload", "Your bank receipt"],
            ["We confirm", "Your investment"],
          ],
          emphasis:
            "Your money goes from your bank to the business. Never through us.",
        },
        {
          title: "Repayment",
          detailTitle: "Receive repayments",
          badge: "Step 4 · Earn",
          tags: ["Daily repayments", "Straight to your bank", "Live dashboard"],
          desc: "The business repays a fixed amount every working day, straight into your own bank account, in proportion to what you invested.",
          how: "Your dashboard shows what's due each day. If a payment doesn't arrive, you report it there.",
          why: "Steady daily cash flow from real businesses, not a lump sum at the end.",
          tech: "We work out each day's principal, interest and tax for every investor.",
          journeyTitle: "Your returns",
          rows: [
            ["The SME repays", "Every working day"],
            ["Your share", "Pro rata"],
            ["The money lands", "In your own bank"],
            ["Your dashboard shows", "Progress to date"],
          ],
          emphasis: "Your returns arrive daily, tracked to the dong.",
        },
      ],
    },
  },
  vi: {
    sme: {
      steps: [
        {
          title: "Đăng ký & KYB",
          detailTitle: "Đăng ký & xác thực trực tuyến",
          badge: "Bước 1 · Đăng ký",
          tags: [
            "Hoàn toàn trực tuyến",
            "Dùng giấy tờ sẵn có",
            "Không cần tài sản thế chấp",
          ],
          desc: "Đăng ký trực tuyến và xác thực doanh nghiệp trong một quy trình có hướng dẫn. Chúng tôi dùng giấy tờ bạn đã có sẵn: tờ khai VAT và hóa đơn điện tử.",
          how: "Một biểu mẫu, một bước xác minh danh tính. Chúng tôi nói rõ cần gì ngay từ đầu.",
          why: "Không phải chạy theo giấy tờ. Hồ sơ của bạn chuyển thẳng sang thẩm định.",
          tech: "Tài liệu được kiểm tra ngay khi tải lên, nên tệp thiếu hoặc đã bị chỉnh sửa sẽ bị phát hiện.",
          journeyTitle: "Hồ sơ của bạn",
          rows: [
            ["Bạn đăng ký trực tuyến", "Từng bước"],
            ["Danh tính được xác minh", "Trực tuyến"],
            ["Tài liệu được kiểm tra", "Tự động"],
            ["Hồ sơ chuyển sang thẩm định", "Sẵn sàng đánh giá"],
          ],
          emphasis: "Đơn giản với bạn. Kiểm tra kỹ lưỡng ở phía chúng tôi.",
        },
        {
          title: "Thẩm định",
          detailTitle: "Thẩm định doanh nghiệp",
          badge: "Bước 2 · Thẩm định",
          tags: [
            "Dựa trên dòng tiền thực",
            "Dữ liệu và AI",
            "Điểm doanh nghiệp 0–100",
          ],
          desc: "Chúng tôi xem doanh nghiệp của bạn thực sự tạo ra tiền thế nào. Doanh thu đã xác minh và dòng tiền quyết định điểm doanh nghiệp và lãi suất tham khảo.",
          how: "Chúng tôi phân tích dữ liệu thuế của bạn bằng công cụ dữ liệu và AI, rồi đội ngũ của chúng tôi xem xét lại.",
          why: "Đánh giá đúng doanh nghiệp nghĩa là điều khoản bạn thực sự theo kịp.",
          tech: "Phân tích tự động dữ liệu VAT và hóa đơn điện tử giúp việc thẩm định nhanh và nhất quán.",
          journeyTitle: "Hiểu doanh nghiệp của bạn",
          rows: [
            ["Doanh thu được xác minh", "Từ hồ sơ thuế"],
            ["Dòng tiền được phân tích", "Bằng dữ liệu và AI"],
            ["Điểm doanh nghiệp được xác định", "Thang 0–100"],
            ["Lãi suất tham khảo", "Theo điểm của bạn"],
          ],
          emphasis:
            "Doanh nghiệp của bạn được đánh giá bằng chính số liệu của mình.",
        },
        {
          title: "Đề xuất",
          detailTitle: "Đề xuất & xác nhận",
          badge: "Bước 3 · Đề xuất",
          tags: [
            "Chi phí trọn gói",
            "Công khai mọi khoản phí",
            "Không phạt trả trước hạn",
          ],
          desc: "Nếu doanh nghiệp phù hợp, bạn nhận đề xuất ghi rõ lãi suất, khoản trả hằng ngày và mọi khoản phí. Cứ cân nhắc kỹ và chỉ ký khi thấy phù hợp.",
          how: "Xem điều khoản trực tuyến và xác nhận bằng chữ ký số khi sẵn sàng.",
          why: "Mọi khoản phí được công bố trước khi giải ngân. Không phát sinh thêm sau đó.",
          tech: "Đề xuất được tạo và chuyển duyệt tự động, nên mọi đề xuất đều theo cùng một quy tắc.",
          journeyTitle: "Đề xuất của bạn",
          rows: [
            ["Đề xuất được gửi", "Trực tuyến"],
            ["Lãi suất và phí", "Hiển thị đầy đủ"],
            ["Bạn xem điều khoản", "Theo tốc độ của bạn"],
            ["Bạn ký", "Chỉ khi phù hợp"],
          ],
          emphasis:
            "Không bất ngờ. Mọi khoản phí đều rõ ràng trước khi bạn ký.",
        },
        {
          title: "Giải ngân & Hoàn trả",
          detailTitle: "Giải ngân & hoàn trả",
          badge: "Bước 4 · Hoàn trả",
          tags: [
            "Trả cố định hằng ngày",
            "Giãn thời hạn khi doanh thu giảm",
            "Trả sớm không bị phạt",
          ],
          desc: "Khi gọi vốn xong, nhà đầu tư chuyển thẳng vào tài khoản doanh nghiệp. Sau đó bạn trả một khoản nhỏ, cố định mỗi ngày làm việc, trực tiếp cho từng nhà đầu tư.",
          how: "Theo dõi từng khoản thanh toán trên bảng điều khiển, kèm nhắc nhở trong suốt quá trình.",
          why: "Nếu doanh thu đã xác minh giảm, thời hạn có thể được kéo dài để giảm khoản trả hằng ngày. Lãi được tính cho phần thời gian kéo dài.",
          tech: "Bảng điều khiển tính sẵn số tiền bạn trả cho từng nhà đầu tư mỗi ngày, sau phần thuế bạn khấu trừ.",
          journeyTitle: "Giải ngân và hoàn trả",
          rows: [
            ["Nhà đầu tư chuyển vốn", "Thẳng vào tài khoản của bạn"],
            ["Bắt đầu trả hằng ngày", "Khoản cố định"],
            ["Bạn trả từng nhà đầu tư", "Trực tiếp"],
            ["Doanh thu giảm?", "Có thể giãn thời hạn"],
          ],
          emphasis: "Hoàn trả thuận theo nhịp kinh doanh của bạn.",
        },
      ],
    },
    investor: {
      steps: [
        {
          title: "Đăng ký & KYC",
          detailTitle: "Đăng ký & xác thực",
          badge: "Bước 1 · Tham gia",
          tags: [
            "Chỉ nhà đầu tư đã xác thực",
            "Truy cập bảo mật",
            "Hoàn toàn trực tuyến",
          ],
          desc: "Đăng ký và xác minh danh tính trực tuyến. Mọi nhà đầu tư trên FundLok đều được xác thực trước khi đầu tư.",
          how: "Đăng ký nhanh có hướng dẫn, sau đó xác minh danh tính.",
          why: "Cộng đồng đã xác thực giúp sàn đáng tin cậy với tất cả mọi người.",
          tech: "KYC kỹ thuật số và kiểm soát truy cập vận hành phía sau.",
          journeyTitle: "Đăng ký của bạn",
          rows: [
            ["Bạn đăng ký", "Trực tuyến"],
            ["Danh tính được xác minh", "An toàn"],
            ["Quyền truy cập được duyệt", "Trước khi đầu tư"],
            ["Hoàn tất", "Sẵn sàng khám phá"],
          ],
          emphasis: "Niềm tin bắt đầu từ bước đầu tiên.",
        },
        {
          title: "Duyệt dự án",
          detailTitle: "Duyệt dự án",
          badge: "Bước 2 · Khám phá",
          tags: [
            "SME đã thẩm định",
            "Điểm doanh nghiệp 0–100",
            "Doanh thu đã xác minh",
          ],
          desc: "Mỗi dự án đều hiển thị điểm doanh nghiệp, doanh thu đã xác minh đằng sau điểm số, độ mới của dữ liệu, các khoản phí và hạn tất toán cuối cùng.",
          how: "Lọc theo điểm doanh nghiệp, ngành và kỳ hạn để tìm dự án phù hợp.",
          why: "Đủ thông tin để bạn tự thẩm định, tất cả ở một nơi.",
          tech: "Danh sách dự án cập nhật theo thời gian thực khi vốn được huy động.",
          journeyTitle: "Tìm cơ hội",
          rows: [
            ["Dự án được trình bày", "Theo định dạng chuẩn"],
            ["Điểm doanh nghiệp", "Thang 0–100"],
            ["Dữ liệu doanh thu", "Kèm ngày cập nhật"],
            ["Bạn quyết định", "Đầu tư vào đâu"],
          ],
          emphasis: "Dữ liệu rõ ràng, quyết định của bạn.",
        },
        {
          title: "Đầu tư",
          detailTitle: "Giữ chỗ & chuyển khoản",
          badge: "Bước 3 · Đầu tư",
          tags: [
            "Bạn chọn số tiền",
            "Ký trực tuyến",
            "Chuyển thẳng cho doanh nghiệp",
          ],
          desc: "Chọn số tiền và ký điều khoản đầu tư trực tuyến để giữ chỗ. Sau đó chuyển từ tài khoản ngân hàng của bạn thẳng vào tài khoản của doanh nghiệp và tải biên lai lên. Tiền không bao giờ đi qua FundLok.",
          how: "Chúng tôi hiển thị thông tin tài khoản của doanh nghiệp. Bạn chuyển khoản trước khi thời hạn giữ chỗ kết thúc.",
          why: "Mọi khoản phí được công bố trước khi giải ngân. Không phát sinh thêm sau đó.",
          tech: "Chúng tôi đối chiếu biên lai với khoản giữ chỗ của bạn và ghi nhận lại.",
          journeyTitle: "Khoản đầu tư của bạn",
          rows: [
            ["Bạn giữ chỗ", "Và ký trực tuyến"],
            ["Bạn chuyển khoản", "Thẳng cho doanh nghiệp"],
            ["Bạn tải lên", "Biên lai ngân hàng"],
            ["Chúng tôi xác nhận", "Khoản đầu tư của bạn"],
          ],
          emphasis:
            "Tiền đi từ ngân hàng của bạn tới doanh nghiệp. Không qua chúng tôi.",
        },
        {
          title: "Hoàn trả",
          detailTitle: "Nhận hoàn trả",
          badge: "Bước 4 · Nhận lãi",
          tags: [
            "Hoàn trả hằng ngày",
            "Thẳng vào ngân hàng của bạn",
            "Bảng điều khiển trực tiếp",
          ],
          desc: "Doanh nghiệp trả một khoản cố định mỗi ngày làm việc, thẳng vào tài khoản ngân hàng của bạn, theo tỷ lệ số vốn bạn đầu tư.",
          how: "Bảng điều khiển hiển thị số tiền đến hạn mỗi ngày. Nếu khoản nào không đến, bạn báo ngay tại đó.",
          why: "Dòng tiền đều đặn mỗi ngày từ doanh nghiệp thật, không phải chờ đến cuối kỳ.",
          tech: "Chúng tôi tính tiền gốc, tiền lãi và thuế của từng ngày cho mỗi nhà đầu tư.",
          journeyTitle: "Khoản nhận của bạn",
          rows: [
            ["Doanh nghiệp trả nợ", "Mỗi ngày làm việc"],
            ["Phần của bạn", "Theo tỷ lệ góp vốn"],
            ["Tiền về", "Tài khoản ngân hàng của bạn"],
            ["Bảng điều khiển", "Hiển thị tiến độ"],
          ],
          emphasis: "Tiền về mỗi ngày, theo dõi đến từng đồng.",
        },
      ],
    },
  },
};

/**
 * The audience gate: "SME or investor?", the question the section opens with.
 *
 * It is a tall scroll track (GATE_TRACK_VH) with one viewport-sized panel
 * pinned inside it, and the track's scroll progress (0 → 1) drives three beats:
 *
 *   approach  the panel is still scrolling into view. The heading drops in and
 *             the two cards slide in from opposite edges of the screen.
 *   hold      the panel is pinned with both cards seated, so the reader has a
 *             moment to choose.
 *   release   the panel fades as the track ends and the sequence takes over.
 *
 * Not choosing is a choice: the sequence starts on the SME flow, so scrolling
 * straight through the hold shows the Business process by default.
 */
const GATE_TRACK_VH = 185;

/**
 * One choice on the gate.
 *
 * `x` and `opacity` are the scroll-driven entrance and live on a wrapper that
 * does nothing else. The button inside owns the hover and selected colours.
 * They must not share an element: a CSS transition on the element framer-motion
 * writes `transform` to turns every scroll frame into a 300ms ease, so that card
 * trails behind its neighbour instead of tracking the scrollbar.
 */
function AudienceGateCard({
  icon: Icon,
  label,
  blurb,
  cta,
  selected,
  onChoose,
  x,
  opacity,
}: {
  icon: LucideIcon;
  label: string;
  blurb: string;
  cta: string;
  selected: boolean;
  onChoose: () => void;
  x: MotionValue<string>;
  opacity: MotionValue<number>;
}) {
  return (
    <m.div style={{ x, opacity }} className="h-full">
      <button
        type="button"
        onClick={onChoose}
        aria-pressed={selected}
        className={cn(
          "group flex h-full w-full cursor-pointer flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-[background-color,border-color,box-shadow] md:gap-3 md:p-8",
          selected
            ? "border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-500/10"
            : "border-border bg-card hover:border-emerald-500/50 hover:shadow-md",
        )}
      >
        <span
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-full transition-colors md:h-12 md:w-12",
            selected
              ? "bg-emerald-600 text-white"
              : "bg-muted text-muted-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400",
          )}
        >
          <Icon className="h-5 w-5 md:h-6 md:w-6" strokeWidth={1.75} />
        </span>
        <span className="font-sans text-xl font-extrabold tracking-tight text-foreground md:text-2xl">
          {label}
        </span>
        <span className="font-sans text-sm leading-relaxed text-muted-foreground">
          {blurb}
        </span>
        <span className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 md:mt-2">
          {cta}
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
        </span>
      </button>
    </m.div>
  );
}

/**
 * One stage, presented the way worldquant.com presents a belief: the title
 * IS the slide. Display type first, one lead paragraph, and the supporting
 * detail demoted to a quiet grid underneath rather than competing with it.
 *
 * leading-[1.1], not leading-none. Vietnamese stacks diacritics above the
 * cap height (ế, ữ, ộ) and a zero-leading display line clips them. The English
 * copy would have looked fine and the production language would not.
 */
function ScrollProgressItem({
  progress,
  range,
  className = "",
  children,
}: {
  progress: MotionValue<number>;
  range: [number, number];
  className?: string;
  children: React.ReactNode;
}) {
  const opacity = useTransform(progress, range, [0, 1], { clamp: true });
  const y = useTransform(progress, range, [14, 0], { clamp: true });

  return (
    <m.div style={{ opacity, y }} className={className}>
      {children}
    </m.div>
  );
}

function ScrollDrivenStageDetail({
  s,
  idx,
  totalSteps,
  currentLocale,
  scrollYProgress,
}: {
  s: (typeof contentData)["en"]["sme"]["steps"][number];
  idx: number;
  totalSteps: number;
  currentLocale: string;
  scrollYProgress: MotionValue<number>;
}) {
  // Normalize scroll progress within this stage's span (idx / totalSteps -> (idx + 1) / totalSteps)
  const stageProgress = useTransform(
    scrollYProgress,
    [idx / totalSteps, (idx + 1) / totalSteps],
    [0, 1],
    { clamp: true },
  );

  const cards = [
    [currentLocale === "vi" ? "Cách hoạt động" : "How this works", s.how],
    [currentLocale === "vi" ? "Tại sao quan trọng" : "Why this matters", s.why],
    [
      currentLocale === "vi" ? "Công nghệ hỗ trợ" : "Technology behind it",
      s.tech,
    ],
    [s.journeyTitle, s.emphasis],
  ];

  const cardRanges: [number, number][] = [
    [0.02, 0.12],
    [0.02, 0.12],
    [0.04, 0.14],
    [0.04, 0.14],
  ];

  const rowRanges: [number, number][] = [
    [0.58, 0.67],
    [0.67, 0.76],
    [0.76, 0.85],
    [0.85, 0.94],
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
      <div>
        <p className="mb-2 font-mono text-xs text-muted-foreground sm:mb-5">
          {String(idx + 1).padStart(2, "0")}
        </p>

        <h3 className="mb-3 max-w-[14ch] font-sans text-2xl font-extrabold leading-[1.15] tracking-tighter text-foreground sm:text-4xl md:text-6xl lg:text-7xl sm:mb-6">
          {(s as { detailTitle?: string }).detailTitle || s.title}
        </h3>

        <p className="mb-4 max-w-[52ch] font-sans text-sm leading-relaxed text-muted-foreground sm:text-base md:text-lg sm:mb-8">
          {s.desc}
        </p>

        <div className="flex flex-wrap gap-2">
          {s.tags.map((tag, tIdx) => (
            <span
              key={tIdx}
              className="rounded-full border border-border px-3 py-1 font-sans text-xs text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Supporting detail: items presented in a 2x2 grid on mobile */}
      <div className="flex flex-col gap-6 lg:pt-16">
        <div className="grid grid-cols-2 gap-3 sm:gap-6">
          {cards.map(([label, body], cIdx) => (
            <ScrollProgressItem
              key={label}
              progress={stageProgress}
              range={cardRanges[cIdx] ?? [0, 1]}
              className="border-t border-border pt-4"
            >
              <h4 className="mb-2 font-sans text-xs font-semibold text-foreground">
                {label}
              </h4>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                {body}
              </p>
            </ScrollProgressItem>
          ))}
        </div>

        <dl className="border-t border-border pt-4">
          <ScrollProgressItem progress={stageProgress} range={[0.5, 0.58]}>
            <dt className="mb-3 font-sans text-xs font-semibold text-foreground">
              {currentLocale === "vi"
                ? "Các bước thực hiện"
                : "What happens here"}
            </dt>
          </ScrollProgressItem>
          {s.rows.map((row, rIdx) => (
            <ScrollProgressItem
              key={rIdx}
              progress={stageProgress}
              range={rowRanges[rIdx] ?? [0.58, 0.95]}
              className="flex items-start justify-between gap-6 py-2"
            >
              <dd className="font-sans text-xs text-muted-foreground">
                {row[0]}
              </dd>
              <dd className="shrink-0 text-right font-sans text-xs font-bold text-foreground">
                {row[1]}
              </dd>
            </ScrollProgressItem>
          ))}
        </dl>
      </div>
    </div>
  );
}

function StaticStageDetail({
  s,
  idx,
  currentLocale,
}: {
  s: (typeof contentData)["en"]["sme"]["steps"][number];
  idx: number;
  currentLocale: string;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
      <div>
        <p className="mb-2 font-mono text-xs text-muted-foreground sm:mb-5">
          {String(idx + 1).padStart(2, "0")}
        </p>

        <h3 className="mb-3 max-w-[14ch] font-sans text-2xl font-extrabold leading-[1.15] tracking-tighter text-foreground sm:text-4xl md:text-6xl lg:text-7xl sm:mb-6">
          {(s as { detailTitle?: string }).detailTitle || s.title}
        </h3>

        <p className="mb-4 max-w-[52ch] font-sans text-sm leading-relaxed text-muted-foreground sm:text-base md:text-lg sm:mb-8">
          {s.desc}
        </p>

        <div className="flex flex-wrap gap-2">
          {s.tags.map((tag, tIdx) => (
            <span
              key={tIdx}
              className="rounded-full border border-border px-3 py-1 font-sans text-xs text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:pt-16">
        <div className="grid grid-cols-2 gap-3 sm:gap-6">
          {[
            [
              currentLocale === "vi" ? "Cách hoạt động" : "How this works",
              s.how,
            ],
            [
              currentLocale === "vi"
                ? "Tại sao quan trọng"
                : "Why this matters",
              s.why,
            ],
            [
              currentLocale === "vi"
                ? "Công nghệ hỗ trợ"
                : "Technology behind it",
              s.tech,
            ],
            [s.journeyTitle, s.emphasis],
          ].map(([label, body]) => (
            <div key={label} className="border-t border-border pt-4">
              <h4 className="mb-2 font-sans text-xs font-semibold text-foreground">
                {label}
              </h4>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                {body}
              </p>
            </div>
          ))}
        </div>

        <dl className="border-t border-border pt-4">
          <dt className="mb-3 font-sans text-xs font-semibold text-foreground">
            {currentLocale === "vi"
              ? "Các bước thực hiện"
              : "What happens here"}
          </dt>
          {s.rows.map((row, rIdx) => (
            <div
              key={rIdx}
              className="flex items-start justify-between gap-6 py-2"
            >
              <dd className="font-sans text-xs text-muted-foreground">
                {row[0]}
              </dd>
              <dd className="shrink-0 text-right font-sans text-xs font-bold text-foreground">
                {row[1]}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

export function InteractiveFlow() {
  const { locale } = useTranslations();
  const currentLocale = (locale === "vi" ? "vi" : "en") as "en" | "vi";
  const text = contentData[currentLocale];

  const [role, setRole] = useState<"sme" | "investor">("sme");
  const reduceMotion = useReducedMotion();
  const [activeStep, setActiveStep] = useState(0);

  const activeRoleData = role === "sme" ? text.sme : text.investor;

  const steps = activeRoleData.steps;
  const step = steps[Math.min(activeStep, steps.length - 1)];

  /**
   * Scroll-pinned sequence, after worldquant.com.
   *
   * The section is several viewports tall. Inside it a single panel is pinned,
   * and scrolling advances the stage rather than moving the panel. That answers
   * the thing tabs got wrong: the reader does not have to discover a control or
   * decide what to click, they just keep scrolling and all four stages arrive
   * in the order they actually happen.
   *
   * `useScroll` + `useTransform`, never a scroll listener (5.D). The progress
   * bar is a motion value, so it repaints without re-rendering React; only the
   * stage INDEX goes through state, and only when it actually changes, which is
   * three times across the whole section rather than once per frame (3.B).
   */
  const sequenceRef = useRef<HTMLDivElement>(null);
  // Pinned from the moment the wrapper's top reaches viewport top ("start start")
  // until the container's bottom reaches the viewport bottom ("end end"), which is
  // the exact point where sticky top-0 ceases to stick. This guarantees that all stages
  // — including the final stage — receive their full scroll distance inside the block.
  const { scrollYProgress } = useScroll({
    target: sequenceRef,
    offset: ["start start", "end end"],
  });
  const progressWidth = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  const mobileSectionRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const diffX = touchStartX.current - e.changedTouches[0].clientX;
    const diffY = touchStartY.current - e.changedTouches[0].clientY;

    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 40) {
      if (diffX > 0 && activeStep < steps.length - 1) {
        handleMobileStepChange(activeStep + 1);
      } else if (diffX < 0 && activeStep > 0) {
        handleMobileStepChange(activeStep - 1);
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  const handleMobileStepChange = (newIdx: number) => {
    const target = Math.max(0, Math.min(steps.length - 1, newIdx));
    setActiveStep(target);
  };

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    // Desktop scrollytelling drives activeStep on screens >= 1024px
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      return;
    }
    const idx = Math.min(steps.length - 1, Math.floor(v * steps.length));
    setActiveStep((prev) => (prev === idx ? prev : idx));
  });

  const handleRoleChange = (newRole: "sme" | "investor") => {
    setRole(newRole);
    setActiveStep(0);
  };

  const audiences = [
    {
      key: "sme" as const,
      icon: Building2,
      label: currentLocale === "vi" ? "Doanh nghiệp" : "SME",
      short: currentLocale === "vi" ? "Cho doanh nghiệp" : "For SMEs",
      blurb:
        currentLocale === "vi"
          ? "Tôi đang tìm nguồn vốn cho doanh nghiệp của mình."
          : "I am looking for funding for my business.",
      cta:
        currentLocale === "vi"
          ? "Xem quy trình Doanh nghiệp"
          : "View Business flow",
    },
    {
      key: "investor" as const,
      icon: Banknote,
      label: currentLocale === "vi" ? "Nhà đầu tư" : "Investor",
      short: currentLocale === "vi" ? "Cho nhà đầu tư" : "For Investors",
      blurb:
        currentLocale === "vi"
          ? "Tôi muốn cấp vốn cho các doanh nghiệp đã được thẩm định."
          : "I want to fund businesses that have been assessed.",
      cta:
        currentLocale === "vi"
          ? "Xem quy trình Nhà đầu tư"
          : "View Investor flow",
    },
  ];

  const gateContainerRef = useRef<HTMLDivElement>(null);

  // Scroll progress across the whole gate track (approach + hold), 0 → 1.
  const { scrollYProgress: gateTrackProgress } = useScroll({
    target: gateContainerRef,
    offset: ["start end", "end end"],
  });

  // The same number, copied through a plain function on purpose.
  //
  // framer-motion 12 hands a `useScroll({ target })` value that goes straight
  // into `useTransform(v, [in], [out])` to the browser's native ViewTimeline
  // instead of computing it in JS. For a target taller than the screen the
  // native "entry" range ends when the target's TOP reaches the top of the
  // screen, not when its bottom reaches the bottom, and its keyframes only
  // cover the ranges given, so anything outside them falls back to the inline
  // style. Opacity peaked early, faded back to 0 before the panel had pinned
  // and the hold was an empty screen, while `x` (not accelerated) stayed on the
  // JS progress. One value, one clock: everything below reads this copy.
  const gateProgress = useTransform(gateTrackProgress, (v) => v);

  // Landmarks, as fractions of the track: ~0.12 the panel's content is just
  // below the fold, 0.54 (100/185) its top reaches the top of the screen and it
  // pins, 1 the track ends and the sequence takes over.
  //
  // Approach: the heading drops in and the cards travel in from opposite screen
  // edges, seated a moment before the panel locks. The travel is in vw, not px,
  // so it starts off-screen at any width and needs no window read (which would
  // make the server render differ from the client).
  const headerY = useTransform(gateProgress, [0.1, 0.44], [-35, 0]);
  const headerOpacity = useTransform(gateProgress, [0.1, 0.38], [0, 1]);
  const leftCardX = useTransform(gateProgress, [0.12, 0.48], ["-45vw", "0vw"]);
  const rightCardX = useTransform(gateProgress, [0.12, 0.48], ["45vw", "0vw"]);
  const cardOpacity = useTransform(gateProgress, [0.12, 0.42], [0, 1]);

  // Hold: the "keep scrolling" hint shows while the cards are seated.
  const hintOpacity = useTransform(
    gateProgress,
    [0.5, 0.58, 0.82, 0.88],
    [0, 1, 1, 0],
  );

  // Release: the whole panel eases away as the track ends.
  const gateExitOpacity = useTransform(gateProgress, [0.86, 0.98], [1, 0]);
  const gateExitScale = useTransform(gateProgress, [0.86, 0.98], [1, 0.96]);
  const gateExitY = useTransform(gateProgress, [0.86, 0.98], [0, -18]);

  // Cards that are still transparent (approach) or already fading (release)
  // must not catch clicks meant for the page behind them.
  const gateInteractive = useTransform(gateProgress, (v) =>
    v > 0.4 && v < 0.93 ? "auto" : "none",
  );

  /**
   * Picking an audience takes you to the sequence.
   *
   * The sequence starts on the SME flow, so there is nothing to "default" to
   * when the reader scrolls past without choosing: that already IS the Business
   * process. A choice, from here or from the rail, is simply kept.
   */
  const chooseAudience = (key: "sme" | "investor") => {
    handleRoleChange(key);
    const target =
      typeof window !== "undefined" && window.innerWidth >= 1024
        ? sequenceRef.current
        : mobileSectionRef.current;
    target?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const staticAudienceGate = (
    <div className="mx-auto mb-14 max-w-3xl text-center lg:mb-20">
      <h3 className="mb-3 font-sans text-3xl font-extrabold leading-[1.15] tracking-tighter text-foreground md:text-5xl">
        {currentLocale === "vi"
          ? "Bạn là doanh nghiệp hay nhà đầu tư?"
          : "Are you an SME or an investor?"}
      </h3>
      <p className="mx-auto mb-8 max-w-[48ch] font-sans text-sm text-muted-foreground md:text-base">
        {currentLocale === "vi"
          ? "Chọn một bên để xem đúng quy trình dành cho bạn."
          : "Pick one to see the process that applies to you."}
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        {audiences.map((a) => {
          const Icon = a.icon;
          const isChosen = role === a.key;
          return (
            <button
              key={a.key}
              onClick={() => chooseAudience(a.key)}
              aria-pressed={isChosen}
              className={`group flex flex-col items-start gap-3 rounded-2xl border p-6 text-left transition-colors md:p-8 ${
                isChosen
                  ? "border-emerald-500 bg-emerald-500/5"
                  : "border-border bg-card hover:border-emerald-500/50"
              }`}
            >
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
                  isChosen
                    ? "bg-emerald-600 text-white"
                    : "bg-muted text-muted-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400"
                }`}
              >
                <Icon className="h-6 w-6" strokeWidth={1.75} />
              </span>
              <span className="font-sans text-xl font-extrabold tracking-tight text-foreground md:text-2xl">
                {a.label}
              </span>
              <span className="font-sans text-sm leading-relaxed text-muted-foreground">
                {a.blurb}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const audienceRail = (
    <div className="flex gap-1 rounded-2xl border border-border bg-card p-1 sm:p-1.5">
      {audiences.map((a) => (
        <button
          key={a.key}
          onClick={() => handleRoleChange(a.key)}
          aria-pressed={role === a.key}
          className={`rounded-xl px-2.5 py-1.5 text-[11px] font-sans font-bold transition-colors sm:px-4 sm:py-2 sm:text-xs ${
            role === a.key
              ? "bg-emerald-600 text-white"
              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          {a.short}
        </button>
      ))}
    </div>
  );

  // Reduced motion gets the whole story stacked, with no pin and no scrub.
  // Same content, same order, nothing that moves under the reader (6.B).
  if (reduceMotion) {
    return (
      <div className="w-full">
        {staticAudienceGate}
        <div className="space-y-14">
          {steps.map((s, idx) => (
            <div key={`${role}-${idx}`}>
              <StaticStageDetail
                s={s}
                idx={idx}
                currentLocale={currentLocale}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full">
      {/* Too short to pin a whole screen of content (a phone on its side, a
          window with devtools docked): show the plain, unpinned gate instead.
          Pure CSS, so rotating never unmounts the element useScroll tracks.
          639px is where the pinned content stops fitting on a phone. */}
      <div className="hidden [@media(max-height:639px)]:block">
        {staticAudienceGate}
      </div>

      {/* Audience gate: a scroll track with one viewport-tall panel pinned
          inside it (see GATE_TRACK_VH). No overflow clip on the panel: the
          cards travel in from the edges of the SCREEN, and the page wrapper
          already clips horizontally. */}
      <div
        ref={gateContainerRef}
        style={{ height: `${GATE_TRACK_VH}vh` }}
        className="relative w-full [@media(max-height:639px)]:hidden"
      >
        <div className="sticky top-0 flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 pb-8 pt-28 md:pt-24">
          <m.div
            style={{
              opacity: gateExitOpacity,
              scale: gateExitScale,
              y: gateExitY,
              pointerEvents: gateInteractive,
            }}
            className="mx-auto w-full max-w-3xl text-center"
          >
            <m.div style={{ y: headerY, opacity: headerOpacity }}>
              <h3
                id="audience-gate-title"
                className="mb-3 font-sans text-2xl font-extrabold leading-[1.15] tracking-tighter text-foreground sm:text-3xl md:text-5xl"
              >
                {currentLocale === "vi"
                  ? "Bạn là doanh nghiệp hay nhà đầu tư?"
                  : "Are you an SME or an investor?"}
              </h3>
              {/* On a short screen the hint below says the same, and the room is needed. */}
              <p className="mx-auto mb-5 max-w-[48ch] font-sans text-sm text-muted-foreground md:mb-8 md:text-base [@media(max-height:700px)]:hidden">
                {currentLocale === "vi"
                  ? "Chọn một bên để xem đúng quy trình dành cho bạn."
                  : "Pick one to see the process that applies to you."}
              </p>
            </m.div>

            <div
              role="group"
              aria-labelledby="audience-gate-title"
              className="grid gap-3 sm:grid-cols-2 sm:gap-4"
            >
              {audiences.map((a, i) => (
                <AudienceGateCard
                  key={a.key}
                  icon={a.icon}
                  label={a.label}
                  blurb={a.blurb}
                  cta={a.cta}
                  selected={role === a.key}
                  onChoose={() => chooseAudience(a.key)}
                  x={i === 0 ? leftCardX : rightCardX}
                  opacity={cardOpacity}
                />
              ))}
            </div>

            {/* Hint for scrolling harder */}
            <m.div
              style={{ opacity: hintOpacity }}
              className="mt-5 flex flex-col items-center justify-center gap-2 md:mt-8"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/80 px-4 py-1.5 text-xs font-medium text-muted-foreground shadow-sm backdrop-blur-sm">
                <span>
                  {currentLocale === "vi"
                    ? "Chọn một bên hoặc cuộn tiếp để xem quy trình Doanh nghiệp mặc định"
                    : "Choose an option or scroll to continue with Business process by default"}
                </span>
                <m.span
                  aria-hidden
                  animate={{ y: [0, 3, 0] }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="inline-block text-emerald-600 dark:text-emerald-400"
                >
                  <ChevronDown className="h-4 w-4" />
                </m.span>
              </div>
            </m.div>
          </m.div>
        </div>
      </div>

      {/* Exactly one viewport of scroll per stage, plus the pinned viewport height (Desktop). */}
      <div
        ref={sequenceRef}
        style={{ height: `${steps.length * 100 + 100}vh` }}
        className="relative hidden lg:block"
      >
        <div className="sticky top-0 flex min-h-[100dvh] flex-col">
          {/* Segmented indicator, after worldquant.com: one segment per stage,
              filled as the reader passes it, with the progress line running
              underneath. It is the wayfinding for the whole section, so it sits
              at the very top of the pinned area and never moves. */}
          <div className="border-b border-border pt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <span className="font-sans text-xs font-semibold text-muted-foreground">
                {currentLocale === "vi" ? "Quy trình" : "How it works"}
              </span>
              {audienceRail}
            </div>

            <ol className="grid grid-cols-2 md:grid-cols-4">
              {steps.map((s, idx) => {
                const isActive = idx === activeStep;
                const isDone = idx < activeStep;
                return (
                  <li
                    key={`${role}-seg-${idx}`}
                    aria-current={isActive ? "step" : undefined}
                    className={`border-l px-3 py-3 transition-colors first:border-l-0 ${
                      isActive || isDone
                        ? "border-emerald-500/40"
                        : "border-border"
                    }`}
                  >
                    <span
                      className={`block font-sans text-[11px] font-bold leading-snug transition-colors md:text-xs ${
                        isActive
                          ? "text-emerald-600 dark:text-emerald-400"
                          : isDone
                            ? "text-foreground"
                            : "text-muted-foreground"
                      }`}
                    >
                      {s.title}
                    </span>
                  </li>
                );
              })}
            </ol>

            {/* The scrubbed line. Sits on the section's own bottom rule so the
                bar reads as one object rather than a bar plus a stray track. */}
            <div className="-mb-px h-0.5 w-full bg-transparent">
              <m.div
                style={{ width: progressWidth }}
                className="h-full bg-emerald-500"
              />
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-center py-12">
            {/* The stage itself. Cross-fades as the scroll crosses each boundary. */}
            <m.div
              key={`${role}-${activeStep}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
            >
              <ScrollDrivenStageDetail
                s={step}
                idx={activeStep}
                totalSteps={steps.length}
                currentLocale={currentLocale}
                scrollYProgress={scrollYProgress}
              />
            </m.div>
          </div>
        </div>
      </div>

      {/* Mobile Flow (Phones & Tablets < 1024px):
          Full natural document height so all information is 100% visible,
          with sticky segmented controls, swipe support, and prev/next buttons. */}
      <div ref={mobileSectionRef} className="block lg:hidden w-full pt-4">
        {/* Sticky wayfinding bar */}
        <div className="sticky top-16 z-20 -mx-4 px-4 py-3 bg-background/95 backdrop-blur-md border-b border-border shadow-sm sm:-mx-6 sm:px-6">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-sans text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {currentLocale === "vi" ? "Quy trình" : "How it works"}
              </span>
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                {String(activeStep + 1).padStart(2, "0")}/
                {String(steps.length).padStart(2, "0")}
              </span>
            </div>
            {audienceRail}
          </div>

          {/* 4 Tabs in 2x2 grid */}
          <div className="grid grid-cols-2 gap-1.5">
            {steps.map((s, idx) => {
              const isActive = idx === activeStep;
              const isDone = idx < activeStep;
              return (
                <button
                  key={`${role}-mob-seg-${idx}`}
                  type="button"
                  onClick={() => handleMobileStepChange(idx)}
                  aria-pressed={isActive}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                    isActive
                      ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shadow-sm"
                      : isDone
                        ? "border-border/80 bg-card/60 text-foreground hover:bg-muted/50"
                        : "border-border/40 bg-card/30 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span className="truncate font-sans text-xs font-bold leading-tight">
                    {s.title}
                  </span>
                  <span
                    className={`ml-1.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-mono font-bold ${
                      isActive
                        ? "bg-emerald-600 text-white"
                        : isDone
                          ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {idx + 1}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Progress bar */}
          <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-border/40">
            <div
              style={{ width: `${((activeStep + 1) / steps.length) * 100}%` }}
              className="h-full bg-emerald-500 transition-[width] ease-out duration-300"
            />
          </div>
        </div>

        {/* Step Content: fully rendered with no height clamping, natural document flow */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="py-6 space-y-6"
        >
          {/* Step header */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                {String(activeStep + 1).padStart(2, "0")}
              </span>
              <span className="rounded-full border border-border bg-card px-2.5 py-0.5 font-sans text-xs font-medium text-muted-foreground">
                {step.badge}
              </span>
            </div>

            <h3 className="font-sans text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground leading-tight">
              {(step as { detailTitle?: string }).detailTitle || step.title}
            </h3>

            <p className="font-sans text-sm sm:text-base leading-relaxed text-muted-foreground">
              {step.desc}
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {step.tags.map((tag, tIdx) => (
                <span
                  key={tIdx}
                  className="rounded-full border border-border bg-card/60 px-3 py-1 font-sans text-xs text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* 4 Cards (How, Why, Tech, Journey/Emphasis) */}
          <div className="space-y-3 pt-2">
            <h4 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {currentLocale === "vi" ? "Chi tiết giai đoạn" : "Stage details"}
            </h4>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {[
                {
                  label:
                    currentLocale === "vi"
                      ? "Cách hoạt động"
                      : "How this works",
                  body: step.how,
                },
                {
                  label:
                    currentLocale === "vi"
                      ? "Tại sao quan trọng"
                      : "Why this matters",
                  body: step.why,
                },
                {
                  label:
                    currentLocale === "vi"
                      ? "Công nghệ hỗ trợ"
                      : "Technology behind it",
                  body: step.tech,
                },
                {
                  label: step.journeyTitle,
                  body: step.emphasis,
                },
              ].map((card, cIdx) => (
                <div
                  key={cIdx}
                  className="rounded-xl border border-border bg-card/70 p-3 sm:p-4 shadow-sm flex flex-col justify-start"
                >
                  <p className="mb-1 font-sans text-xs font-bold text-foreground">
                    {card.label}
                  </p>
                  <p className="font-sans text-[11px] sm:text-xs leading-relaxed text-muted-foreground">
                    {card.body}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* What happens here (Các bước thực hiện) */}
          <div className="space-y-3 pt-2">
            <h4 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {currentLocale === "vi"
                ? "Các bước thực hiện"
                : "What happens here"}
            </h4>
            <dl className="rounded-xl border border-border bg-card/60 p-4 divide-y divide-border/60 shadow-sm">
              {step.rows.map((row, rIdx) => (
                <div
                  key={rIdx}
                  className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
                >
                  <dt className="font-sans text-xs text-muted-foreground">
                    {row[0]}
                  </dt>
                  <dd className="shrink-0 text-right font-sans text-xs font-bold text-foreground">
                    {row[1]}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Stepper controls at bottom */}
          <div className="pt-4 border-t border-border flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleMobileStepChange(activeStep - 1)}
                disabled={activeStep === 0}
                className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                  activeStep === 0
                    ? "pointer-events-none opacity-40 border-border text-muted-foreground"
                    : "border-border bg-card hover:bg-muted text-foreground"
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
                <span>
                  {currentLocale === "vi" ? "Bước trước" : "Previous"}
                </span>
              </button>

              {/* Step indicator dots */}
              <div className="flex items-center gap-1.5">
                {steps.map((_, dotIdx) => (
                  <button
                    key={dotIdx}
                    type="button"
                    onClick={() => handleMobileStepChange(dotIdx)}
                    aria-label={`Go to step ${dotIdx + 1}`}
                    className={`h-2 rounded-full transition-[width,background-color] ${
                      dotIdx === activeStep
                        ? "w-6 bg-emerald-500"
                        : "w-2 bg-border hover:bg-muted-foreground"
                    }`}
                  />
                ))}
              </div>

              {activeStep < steps.length - 1 ? (
                <button
                  type="button"
                  onClick={() => handleMobileStepChange(activeStep + 1)}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-500 transition-colors"
                >
                  <span>{currentLocale === "vi" ? "Tiếp theo" : "Next"}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-500 transition-colors"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {currentLocale === "vi" ? "Hoàn tất" : "All done"}
                  </span>
                </button>
              )}
            </div>

            <p className="text-center font-sans text-[11px] text-muted-foreground">
              {currentLocale === "vi"
                ? "Vuốt sang trái / phải để chuyển bước nhanh"
                : "Swipe left / right to quickly change steps"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
