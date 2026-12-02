import { SITE_URL } from "@/lib/site";

// Predefined content for Admin > Email: one click fills the subject, heading,
// body and button with a ready-made message, in the language the admin picks
// (not the console's own language: an admin reading the console in Vietnamese
// may still write to an English-speaking investor).
//
// The text is the email itself, not console chrome, so it lives here rather
// than in lib/i18n. It is user-facing copy all the same: the fundlok-domain
// rules apply to both languages (no rating language, no promised returns).
//
// The body is built as the HTML the rich-text editor itself produces (one
// <div> per line, <div><br></div> for a blank line) so editing it afterwards
// behaves like text the admin typed. It must not contain a newline character:
// the server's template runs nl2br over the body, which would double every
// line break.

export type EmailPresetId =
  "sme_onboarding" | "investor_onboarding" | "role_reminder";
export type EmailPresetLanguage = "vi" | "en";

export const EMAIL_PRESET_IDS: EmailPresetId[] = [
  "sme_onboarding",
  "investor_onboarding",
  "role_reminder",
];
export const EMAIL_PRESET_LANGUAGES: EmailPresetLanguage[] = ["vi", "en"];

// A paragraph: plain text, or a bold lead-in followed by text.
type Paragraph = string | { lead: string; text: string };

interface PresetSource {
  subject: string;
  heading: string;
  paragraphs: Paragraph[];
  buttonLabel: string;
  // A path on the public site. Logged-out recipients are sent through /login
  // and back (proxy.ts).
  buttonPath: string;
}

export interface EmailPresetContent {
  subject: string;
  heading: string;
  body: string;
  buttonLabel: string;
  buttonUrl: string;
}

// The template puts the button and the admin's signature after the body, so
// the body ends on the sign-off and the signature supplies the name.
const PRESETS: Record<
  EmailPresetId,
  Record<EmailPresetLanguage, PresetSource>
> = {
  sme_onboarding: {
    vi: {
      subject: "Chào mừng bạn đến với FundLok. Gọi vốn chỉ cần 2 bước",
      heading: "Bắt đầu chiến dịch gọi vốn đầu tiên của bạn",
      paragraphs: [
        "Xin chào,",
        "Chào mừng bạn đến với FundLok.",
        "Để tạo chiến dịch gọi vốn đầu tiên, bạn cần hoàn thành 2 bước:",
        {
          lead: "1. Xác minh doanh nghiệp (KYB):",
          text: "Xác minh tài khoản doanh nghiệp để dùng được mọi tính năng trên nền tảng.",
        },
        {
          lead: "2. Đăng dự án gọi vốn:",
          text: "Giới thiệu doanh nghiệp, nêu mục tiêu gọi vốn và bắt đầu tiếp cận nhà đầu tư.",
        },
        "Nhấn nút bên dưới để xác minh KYB và đăng dự án.",
        "Nếu cần hỗ trợ, bạn trả lời email này hoặc liên hệ đội ngũ hỗ trợ của FundLok.",
        "Trân trọng,",
      ],
      buttonLabel: "Hoàn tất xác minh KYB",
      // Gated: an unverified SME goes through KYB first, then lands back on
      // the project form.
      buttonPath: "/project-application",
    },
    en: {
      subject: "Welcome to FundLok. Raise capital in 2 steps",
      heading: "Start your first fundraising campaign",
      paragraphs: [
        "Hello,",
        "Welcome to FundLok.",
        "To create your first fundraising campaign, complete these 2 steps:",
        {
          lead: "1. Verify your business (KYB):",
          text: "Verify your business account to use every feature on the platform.",
        },
        {
          lead: "2. Post your fundraising project:",
          text: "Describe your business and your funding goal, and start reaching investors.",
        },
        "Use the button below to complete KYB and post your project.",
        "If you need help, reply to this email or contact the FundLok support team.",
        "Best regards,",
      ],
      buttonLabel: "Complete KYB verification",
      buttonPath: "/project-application",
    },
  },
  investor_onboarding: {
    vi: {
      subject: "Chào mừng bạn đến với FundLok. Đầu tư chỉ cần 2 bước",
      heading: "Bắt đầu đầu tư cùng FundLok",
      paragraphs: [
        "Xin chào Quý nhà đầu tư,",
        "Chào mừng bạn đến với FundLok.",
        // Handbook §4/§5: "điểm doanh nghiệp và lãi suất tham khảo", never
        // "điểm tín nhiệm"; no "an toàn" next to investing.
        "Trên FundLok, bạn xem được điểm doanh nghiệp và lãi suất tham khảo, doanh thu đã xác minh và các rủi ro của từng doanh nghiệp trước khi quyết định. Để bắt đầu đầu tư, bạn cần hoàn thành 2 bước:",
        {
          lead: "1. Xác minh danh tính (KYC):",
          text: "Xác minh tài khoản cá nhân theo quy định để dùng được mọi tính năng đầu tư trên nền tảng.",
        },
        {
          lead: "2. Khám phá cơ hội đầu tư:",
          text: "Xem các dự án gọi vốn đã xác minh, đánh giá điểm doanh nghiệp, doanh thu và mức độ rủi ro, rồi đầu tư vào dự án phù hợp với bạn.",
        },
        "Nhấn nút bên dưới để xác minh KYC và xem các cơ hội đầu tư.",
        "Nếu cần hỗ trợ, bạn trả lời email này hoặc liên hệ đội ngũ hỗ trợ của FundLok.",
        "Trân trọng,",
      ],
      buttonLabel: "Hoàn tất xác minh KYC",
      buttonPath: "/kyc",
    },
    en: {
      subject: "Welcome to FundLok. Start investing in 2 steps",
      heading: "Start investing with FundLok",
      paragraphs: [
        "Dear Investor,",
        "Welcome to FundLok.",
        "On FundLok you see each business's score and reference rate, its verified revenue and its risks before you decide. To start investing, complete these 2 steps:",
        {
          lead: "1. Verify your identity (KYC):",
          text: "Verify your personal account, as the rules require, to use every investing feature on the platform.",
        },
        {
          lead: "2. Explore investment opportunities:",
          text: "Browse verified fundraising projects, review each business's score, revenue and risk level, and invest in the ones that suit you.",
        },
        "Use the button below to complete KYC and see the investment opportunities.",
        "If you need help, reply to this email or contact the FundLok support team.",
        "Best regards,",
      ],
      buttonLabel: "Complete KYC verification",
      buttonPath: "/kyc",
    },
  },
  role_reminder: {
    vi: {
      subject: "FundLok đang chờ bạn chọn vai trò",
      heading: "Đến lượt bạn chọn vai rồi!",
      paragraphs: [
        "Chào bạn,",
        "Tài khoản FundLok của bạn vẫn đang chờ phân vai. Tin vui là ghế đạo diễn thuộc về bạn!",
        {
          lead: "Doanh nghiệp (SME)",
          text: "Chọn vai trò này nếu bạn muốn gọi vốn cho doanh nghiệp của mình.",
        },
        {
          lead: "Nhà đầu tư",
          text: "Chọn vai trò này nếu bạn muốn tìm hiểu các dự án gọi vốn.",
        },
        "Bấm nút bên dưới, đăng nhập nếu được yêu cầu, rồi chọn vai trò phù hợp. Nếu cần hỗ trợ, bạn cứ trả lời email này nhé.",
        "Hẹn gặp bạn trên FundLok,",
      ],
      buttonLabel: "Chọn vai trò",
      buttonPath: "/select-role",
    },
    en: {
      subject: "Choose your role on FundLok",
      heading: "Time to cast yourself!",
      paragraphs: [
        "Hi there,",
        "Your FundLok account is still waiting for its casting decision. Good news: you’re the director.",
        {
          lead: "Business (SME)",
          text: "Choose this role if you’re looking to raise capital for your business.",
        },
        {
          lead: "Investor",
          text: "Choose this role if you’d like to explore fundraising projects.",
        },
        "Click below, sign in if prompted, and pick the role that fits. If you need a hand, just reply to this email.",
        "See you on FundLok,",
      ],
      buttonLabel: "Choose your role",
      buttonPath: "/select-role",
    },
  },
};

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const paragraphHtml = (paragraph: Paragraph) =>
  typeof paragraph === "string"
    ? `<div>${escapeHtml(paragraph)}</div>`
    : `<div><b>${escapeHtml(paragraph.lead)}</b> ${escapeHtml(paragraph.text)}</div>`;

export function emailPresetContent(
  id: EmailPresetId,
  language: EmailPresetLanguage,
): EmailPresetContent {
  const source = PRESETS[id][language];
  return {
    subject: source.subject,
    heading: source.heading,
    body: source.paragraphs.map(paragraphHtml).join("<div><br></div>"),
    buttonLabel: source.buttonLabel,
    buttonUrl: `${SITE_URL.replace(/\/+$/, "")}${source.buttonPath}`,
  };
}
