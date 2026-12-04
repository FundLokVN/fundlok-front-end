// Contract 1: "Điều khoản Dịch vụ và Đồng ý xử lý dữ liệu / Terms & Services
// and Data Consent", version 1.2. Based on the v1.0 final text locked on
// 17 November 2026 in “FundLok money flow and contracts – FINAL v1.0”,
// tab “1. Terms & Services + data consent”. Version 1.1 updates signup acceptance.
// Version 1.2 (contracts v1.1, 4 Dec 2026) updates Art. 3.4(c), 3.8, 4.4, 7, 9 and
// 10 (CIC reports, Zalo, requests, retention) and the third tick box.
// The Vietnamese text prevails. The public /terms page and signup gate
// share this text. TERMS_VERSION must match app/consent/documents.py.

export const TERMS_DISPLAY_VERSION = "1.2";
export const TERMS_VERSION = `tos-v${TERMS_DISPLAY_VERSION}`;

export interface Bilingual {
  vi: string;
  en: string;
}

export interface TermsClause {
  /** A clause's own bold label (Article 3); absent where the text runs on. */
  heading?: Bilingual;
  paragraphs: Bilingual[];
}

export interface TermsArticle {
  id: string;
  /** "Điều 3" / "Article 3". */
  badge: Bilingual;
  title: Bilingual;
  clauses: TermsClause[];
}

export const TERMS_TITLE: Bilingual = {
  vi: "Điều khoản Dịch vụ và Đồng ý xử lý dữ liệu",
  en: "Terms & Services and Data Consent",
};

/** Above Article 1: which language prevails, and how the Terms are signed. */
export const TERMS_PREFACE: Bilingual[] = [
  {
    vi: "Khi có khác biệt giữa bản tiếng Việt và bản tiếng Anh, bản tiếng Việt được ưu tiên áp dụng.",
    en: "If the Vietnamese and English texts differ, the Vietnamese text prevails.",
  },
  {
    vi: "Ký kết: tại màn hình đăng ký, Doanh nghiệp, Nhà đầu tư và người bảo lãnh cá nhân, bằng cách đánh dấu cả ba ô xác nhận riêng biệt rồi chọn “Chấp nhận và tiếp tục”; hệ thống ghi nhận phiên bản đã chấp nhận và thời điểm.",
    en: "Signed: on the sign-up screen, by SMEs, investors and personal guarantors, by ticking all three separate boxes and selecting ‘Accept and continue’; the system logs the version accepted and the time.",
  },
];

export const TERMS_PREVAILS: Bilingual = TERMS_PREFACE[0];

// Shown in full on the same screen as the tick boxes (Article 3,
// "Pre-signing disclosures").
export const DISCLOSURES_ARTICLE_ID = "article-3";

export const TERMS_ARTICLES: TermsArticle[] = [
  {
    id: "article-1",
    badge: {
      vi: "Điều 1",
      en: "Article 1",
    },
    title: {
      vi: "Về FundLok",
      en: "About FundLok",
    },
    clauses: [
      {
        paragraphs: [
          {
            vi: 'Nền tảng FundLok do Công ty Cổ phần FundLok (mã số doanh nghiệp 1501167629; trụ sở chính: Thửa đất số 31, Tờ bản đồ số 121, khóm Thuận Tiến B, phường Bình Minh, tỉnh Vĩnh Long, Việt Nam) ("FundLok") vận hành. FundLok là nền tảng công nghệ kết nối doanh nghiệp nhỏ và vừa cần vốn lưu động ("Doanh nghiệp") với nhà đầu tư cá nhân và tổ chức ("Nhà đầu tư").',
            en: 'The FundLok platform is operated by FundLok Joint-Stock Company (enterprise code 1501167629; head office: Land Parcel No. 31, Cadastral Map Sheet No. 121, Thuan Tien B Quarter, Binh Minh Ward, Vinh Long Province, Vietnam) ("FundLok"). FundLok is a technology platform that connects small and medium enterprises needing working capital ("SMEs") with individual and institutional investors ("Investors").',
          },
          {
            vi: "FundLok không phải là tổ chức tín dụng. FundLok không cho vay, không đi vay, không nhận tiền gửi, không giữ tiền của khách hàng và không bảo lãnh cho bất kỳ khoản vay nào.",
            en: "FundLok is not a credit institution. FundLok does not lend, does not borrow, does not take deposits, does not hold customers' money and does not guarantee any loan.",
          },
        ],
      },
    ],
  },
  {
    id: "article-2",
    badge: {
      vi: "Điều 2",
      en: "Article 2",
    },
    title: {
      vi: "Phạm vi và chấp nhận",
      en: "Scope and acceptance",
    },
    clauses: [
      {
        paragraphs: [
          {
            vi: "2.1. Điều khoản này áp dụng cho mọi người dùng nền tảng. Dịch vụ cụ thể được điều chỉnh thêm bởi Hợp đồng dịch vụ dành cho Doanh nghiệp hoặc Hợp đồng dịch vụ dành cho Nhà đầu tư.",
            en: "2.1. These Terms apply to every user of the platform. Specific services are further governed by the SME Service Agreement or the Investor Service Agreement.",
          },
          {
            vi: "2.2. Người dùng là cá nhân phải là công dân Việt Nam từ đủ 18 tuổi, có năng lực hành vi dân sự đầy đủ. Người dùng là tổ chức phải được thành lập hợp pháp tại Việt Nam và do người đại diện theo pháp luật hoặc người được ủy quyền hợp lệ thao tác.",
            en: "2.2. Individual users must be Vietnamese citizens aged 18 or over with full civil capacity. Organisations must be lawfully established in Vietnam and act through their legal representative or a duly authorised person.",
          },
          {
            vi: "2.3. Người dùng chấp nhận Điều khoản này sau khi đăng nhập bằng cách đánh dấu cả ba ô xác nhận và chọn “Chấp nhận và tiếp tục”. Các hợp đồng khác trên nền tảng được ký theo phương thức ghi trong từng hợp đồng: Doanh nghiệp và FundLok ký bằng chữ ký số của doanh nghiệp; Nhà đầu tư và người bảo lãnh ký bằng mã OTP gửi qua Zalo kèm xác nhận được ghi nhận trên nền tảng. Việc chấp nhận điện tử có giá trị như chữ ký theo Luật Giao dịch điện tử 2023.",
            en: "2.3. Users accept these Terms after signing in by ticking all three confirmation boxes and selecting ‘Accept and continue’. Other contracts on the platform are signed by the method stated in each contract: SMEs and FundLok sign with their company digital signatures; Investors and personal guarantors sign with an OTP sent by Zalo and a confirmation logged on the platform. Electronic acceptance has the effect of a signature under the Law on Electronic Transactions 2023.",
          },
        ],
      },
    ],
  },
  {
    id: "article-3",
    badge: {
      vi: "Điều 3",
      en: "Article 3",
    },
    title: {
      vi: "Thông tin công bố trước khi giao kết",
      en: "Pre-signing disclosures",
    },
    clauses: [
      {
        paragraphs: [
          {
            vi: "Người dùng xác nhận đã đọc và hiểu các nội dung sau trước khi sử dụng dịch vụ:",
            en: "Users confirm that they have read and understood the following before using the service:",
          },
        ],
      },
      {
        heading: {
          vi: "3.1. FundLok không phải là một bên của khoản vay.",
          en: "3.1. FundLok is not a party to any loan.",
        },
        paragraphs: [
          {
            vi: "Mỗi khoản vay là hợp đồng riêng giữa một Nhà đầu tư và Doanh nghiệp. FundLok không phải bên cho vay, bên vay, đại diện của bên vay hay bên bảo lãnh.",
            en: "Each loan is a separate contract between one Investor and the SME. FundLok is not the lender, the borrower, the borrower's agent or a guarantor.",
          },
        ],
      },
      {
        heading: {
          vi: "3.2. Không có bảo đảm.",
          en: "3.2. Nothing is guaranteed.",
        },
        paragraphs: [
          {
            vi: "FundLok không bảo đảm việc hoàn trả gốc, lãi, hay việc một khoản gọi vốn đủ vốn. Nhà đầu tư có thể mất một phần hoặc toàn bộ số tiền cho vay. FundLok không thu hồi nợ thay Nhà đầu tư; nếu Doanh nghiệp không trả, Nhà đầu tư tự yêu cầu Doanh nghiệp và Người bảo lãnh thực hiện nghĩa vụ.",
            en: "FundLok does not guarantee repayment of principal or interest, or that a listing will be funded. Investors may lose part or all of the money they lend. FundLok does not collect debts for Investors; if the SME does not pay, the Investor claims against the SME and its personal guarantor itself.",
          },
        ],
      },
      {
        heading: {
          vi: "3.3. Tiền chuyển trực tiếp.",
          en: "3.3. Money moves directly.",
        },
        paragraphs: [
          {
            vi: "Mọi khoản giải ngân và trả nợ chỉ được chuyển giữa tài khoản ngân hàng chính chủ của Nhà đầu tư và của Doanh nghiệp. Không bao giờ chuyển tiền vay hoặc tiền trả nợ vào tài khoản của FundLok. Chỉ phí dịch vụ của FundLok được thanh toán cho FundLok, theo hóa đơn riêng.",
            en: "Every disbursement and repayment moves only between the Investor's and the SME's own bank accounts. Never send loan money or repayments to FundLok's account. Only FundLok's service fees are paid to FundLok, against a separate invoice.",
          },
        ],
      },
      {
        heading: {
          vi: "3.4. Cách một khoản gọi vốn vận hành.",
          en: "3.4. How a listing works.",
        },
        paragraphs: [
          {
            vi: "(a) Trong thời gian tối đa 12 ngày, Nhà đầu tư đăng ký cho vay bằng cách bấm Xác nhận; có thể đăng ký nhiều lần và rút đăng ký đến hết ngày thứ 12 kể từ ngày đăng; chưa ký hợp đồng và chưa có tiền nào được chuyển. Ngày giải ngân là 14 ngày sau ngày đăng.",
            en: "(a) During a window of up to 12 days, Investors pledge by pressing Confirm; they may pledge more than once and withdraw a pledge until the end of day 12 after the listing date; nothing is signed and no money moves yet. The disbursement day is 14 days after the listing date.",
          },
          {
            vi: "(b) Đến hạn chấp nhận, 15:00 ngày thứ 13 kể từ ngày đăng, Doanh nghiệp có quyền chấp nhận hoặc không chấp nhận tổng số tiền đã đăng ký; nếu không chấp nhận, không có hợp đồng cho vay nào được giao kết. Khi chấp nhận, Doanh nghiệp (chữ ký số) và người bảo lãnh (OTP) ký ngay từng hợp đồng cho vay. Nếu Doanh nghiệp không phản hồi: tổng số đã đăng ký từ 50% mục tiêu trở lên được coi là chấp nhận; dưới 50% được coi là không chấp nhận; khi được coi là chấp nhận, Doanh nghiệp bị ràng buộc bởi từng hợp đồng cho vay như đã ký.",
            en: "(b) Until the acceptance deadline, 15:00 on day 13 after the listing date, the SME may accept or decline the total pledged; if it declines, no loan contract is concluded. On accepting, the SME (digital signature) and the guarantor (OTP) at once sign each loan contract. If the SME does not respond: pledges of 50% of the target or more count as accepted; below 50% count as declined; when deemed to accept, the SME is bound by each loan contract as if it had signed it.",
          },
          {
            vi: "(c) Nếu Doanh nghiệp chấp nhận hoặc được coi là chấp nhận, đăng ký của Nhà đầu tư là cuối cùng; vào ngày giải ngân mỗi Nhà đầu tư ký hợp đồng cho vay cho tổng số tiền đã đăng ký bằng mã OTP gửi qua Zalo, rồi chuyển tiền, trước 15 giờ, bằng mã VietQR do nền tảng cung cấp.",
            en: "(c) If the SME accepts or is deemed to accept, the Investors' pledges are final; on the disbursement day each Investor signs its loan contract for its total pledged with an OTP sent by Zalo, then transfers, before 3 pm, using the VietQR the platform provides.",
          },
          {
            vi: "(d) Nếu có Nhà đầu tư không chuyển tiền, khoản vay vẫn tiếp tục và phần thiếu hụt được mở lại ngay cho Nhà đầu tư mới, họ đăng ký, ký và chuyển tiền ngay.",
            en: "(d) If an Investor does not transfer, the loan goes ahead and the shortfall reopens at once for new Investors, who pledge, sign and transfer straight away.",
          },
          {
            vi: "(e) Mọi thời hạn tính theo ngày dương lịch và không lùi khi rơi vào ngày nghỉ cuối tuần hoặc ngày nghỉ lễ; kỳ trả nợ rơi vào thứ Hai đến thứ Sáu, kể cả ngày nghỉ lễ.",
            en: "(e) Every deadline counts calendar days and does not move when it falls on a weekend or public holiday; instalments fall Monday to Friday, including public holidays.",
          },
        ],
      },
      {
        heading: {
          vi: "3.5. Bằng chứng giao dịch.",
          en: "3.5. Evidence.",
        },
        paragraphs: [
          {
            vi: 'FundLok không có kết nối với ngân hàng. Khi giải ngân, Nhà đầu tư tải ảnh chụp lệnh chuyển và Doanh nghiệp tải ảnh chụp tiền đến; hai ảnh khớp nhau thì khoản giải ngân được xác nhận; nếu Doanh nghiệp không tải ảnh trong 24 giờ, khoản giải ngân được coi là đã nhận. Khi trả nợ, Doanh nghiệp tải ảnh chụp lệnh chuyển trước 18:00 ngày đến hạn (nếu không, kỳ trả được ghi nhận là trễ hạn trên nền tảng; lãi chậm trả tính theo Hợp đồng cho vay); Nhà đầu tư bấm "Đã nhận" hoặc "Chưa nhận"; sau 24 giờ không phản hồi, khoản trả nợ được coi là đã nhận. Trong cả hai trường hợp, bên nhận vẫn có quyền khiếu nại trong 30 ngày kèm sao kê ngân hàng chứng minh chưa nhận được tiền.',
            en: 'FundLok has no connection to any bank. On disbursement, the Investor uploads a screenshot of the transfer and the SME uploads a screenshot of the money arriving; when both match, the disbursement is confirmed; if the SME does not upload within 24 hours, the disbursement counts as received. On repayment, the SME uploads a screenshot of the transfer by 18:00 on the due date (otherwise the day is recorded as late on the platform; late interest follows the Loan Contract); the Investor presses "Received" or "Not received"; with no response within 24 hours, the repayment counts as received. In both cases the receiving party may still dispute within 30 days with a bank statement showing the money did not arrive.',
          },
        ],
      },
      {
        heading: {
          vi: "3.6. Phí.",
          en: "3.6. Fees.",
        },
        paragraphs: [
          {
            vi: "Doanh nghiệp trả phí kích hoạt 3% trên số tiền giải ngân được xác nhận, chưa gồm VAT. Nhà đầu tư trả phí dịch vụ 2,5%/năm trên gốc, chưa gồm VAT, xuất hóa đơn hằng tháng. Phí không bao giờ bị khấu trừ vào tiền gốc hoặc tiền trả nợ.",
            en: "SMEs pay a 3% activation fee on the confirmed disbursed amount plus VAT. Investors pay a service fee of 2.5% a year on principal, plus VAT, invoiced monthly. Fees are never deducted from principal or repayments.",
          },
        ],
      },
      {
        heading: {
          vi: "3.7. Thuế.",
          en: "3.7. Tax.",
        },
        paragraphs: [
          {
            vi: "Doanh nghiệp khấu trừ thuế thu nhập cá nhân 5% trên tiền lãi trả cho Nhà đầu tư cá nhân theo quy định pháp luật về thuế.",
            en: "The SME withholds 5% personal income tax on interest paid to individual Investors, as tax law requires.",
          },
        ],
      },
      {
        heading: {
          vi: "3.8. Rủi ro.",
          en: "3.8. Risks.",
        },
        paragraphs: [
          {
            vi: "Rủi ro tín dụng (Doanh nghiệp không trả nợ); rủi ro thanh khoản (FundLok không tổ chức thị trường thứ cấp; Nhà đầu tư có thể tự chuyển giao khoản vay theo Điều 14 của Hợp đồng cho vay nhưng có thể không tìm được bên nhận; không rút vốn trước hạn); rủi ro tập trung; rủi ro vận hành của nền tảng; rủi ro pháp lý và quy định. Kết quả đánh giá của FundLok là thông tin tham khảo, không phải lời khuyên đầu tư.",
            en: "Credit risk (the SME does not repay); liquidity risk (FundLok runs no secondary market; an Investor may transfer its loan itself under Article 14 of the Loan Contract but may find no buyer; no early withdrawal); concentration risk; platform operational risk; legal and regulatory risk. FundLok's assessment is information for reference, not investment advice.",
          },
        ],
      },
      {
        heading: {
          vi: "3.9. Hạn mức.",
          en: "3.9. Limits.",
        },
        paragraphs: [
          {
            vi: "Mỗi lần đăng ký cho vay tối thiểu 10.000.000 đồng (hoặc đúng số còn lại khi còn dưới 10.000.000 đồng) và tối đa bằng số tiền còn lại của Khoản gọi vốn. Dư nợ tối đa của một Doanh nghiệp trên nền tảng: 100.000.000 đồng.",
            en: "Each pledge is at least VND 10,000,000 (or exactly the remainder when less than VND 10,000,000 is left) and at most the amount still open on the Listing. Maximum outstanding per SME on the platform: VND 100,000,000.",
          },
        ],
      },
    ],
  },
  {
    id: "article-4",
    badge: {
      vi: "Điều 4",
      en: "Article 4",
    },
    title: {
      vi: "Tài khoản và nghĩa vụ người dùng",
      en: "Accounts and user obligations",
    },
    clauses: [
      {
        paragraphs: [
          {
            vi: "4.1. Người dùng cung cấp thông tin trung thực, đầy đủ và cập nhật khi thay đổi; chỉ dùng tài khoản ngân hàng đứng tên chính mình; không thao tác thay hoặc nhân danh người khác; bảo mật thông tin đăng nhập và OTP.",
            en: "4.1. Users provide true and complete information and update it when it changes; use only bank accounts in their own name; do not act for or in the name of another person; keep their login details and OTPs secure.",
          },
          {
            vi: "4.2. Người dùng tuân thủ quy định về phòng, chống rửa tiền. FundLok có quyền tạm khóa tài khoản và từ chối giao dịch khi có dấu hiệu gian lận hoặc vi phạm pháp luật. Người dùng cung cấp tài liệu giả mạo hoặc bị chỉnh sửa (ảnh chụp giao dịch, sao kê ngân hàng, tờ khai thuế, giấy tờ định danh) bị tạm khóa tài khoản để xác minh; khi gian lận được xác nhận, tài khoản bị khóa vĩnh viễn, FundLok tố giác với cơ quan nhà nước có thẩm quyền, và khoản vay liên quan được xử lý theo Hợp đồng cho vay.",
            en: "4.2. Users comply with anti-money-laundering rules. FundLok may suspend an account and refuse a transaction where there are signs of fraud or a breach of law. A user who provides forged or altered documents (transfer screenshots, bank statements, tax declarations, identity documents) has the account suspended for verification; once fraud is confirmed, the account is closed permanently, FundLok reports the conduct to the competent authorities, and the related loan is dealt with under the Loan Contract.",
          },
          {
            vi: "4.3. Khi Doanh nghiệp chấp nhận hoặc được coi là chấp nhận, Nhà đầu tư đã đăng ký cho vay mà không ký hoặc không chuyển tiền trước 15 giờ Ngày giải ngân sẽ bị khóa tài khoản ngay. Để mở lại ở lần đăng nhập tiếp theo, Nhà đầu tư phải xác minh danh tính (eKYC) lại và tự nhập câu xác nhận đã hiểu hậu quả và không tái phạm. Nếu tái phạm, tài khoản bị khóa vĩnh viễn. Các biện pháp này không áp dụng nếu Nhà đầu tư chứng minh được sự kiện bất khả kháng hoặc sự cố của hệ thống ngân hàng.",
            en: "4.3. Once the SME accepts or is deemed to accept, an Investor who pledged but does not sign or does not transfer before 3 pm on the Disbursement Date has its account locked at once. To unlock it at the next log-on, the Investor must complete identity verification (eKYC) again and type a sentence acknowledging the consequences and undertaking not to repeat. A repeat means the account is closed permanently. These measures do not apply if the Investor proves force majeure or a banking-system outage.",
          },
          {
            vi: "4.4. Nhà đầu tư chỉ yêu cầu thu hồi khoản nợ của mình bằng biện pháp hợp pháp: thương lượng, yêu cầu người bảo lãnh, khởi kiện tại Tòa án, hoặc chuyển giao quyền yêu cầu theo Điều 14 của Hợp đồng cho vay. Nhà đầu tư không đe dọa, quấy rối hay thuê dịch vụ đòi nợ. Vi phạm là căn cứ để FundLok chấm dứt tài khoản theo Điều 8.",
            en: "4.4. An Investor pursues its own claim only by lawful means: negotiation, calling on the personal guarantor, court action, or transferring the claim under Article 14 of the Loan Contract. The Investor must not threaten, harass or hire debt collectors. A breach is a ground for FundLok to close the account under Article 8.",
          },
        ],
      },
    ],
  },
  {
    id: "article-5",
    badge: {
      vi: "Điều 5",
      en: "Article 5",
    },
    title: {
      vi: "Vai trò và giới hạn trách nhiệm của FundLok",
      en: "FundLok's role and limits of liability",
    },
    clauses: [
      {
        paragraphs: [
          {
            vi: "5.1. FundLok cung cấp nền tảng, thẩm định hồ sơ, tạo mã QR, tính lịch trả nợ, lưu trữ hồ sơ và gửi thông báo. FundLok không quyết định đầu tư thay Nhà đầu tư và không ký hay vay thay Doanh nghiệp.",
            en: "5.1. FundLok provides the platform, assesses applications, generates QR codes, computes repayment schedules, keeps records and sends notices. FundLok does not make investment decisions for Investors and does not sign or borrow for SMEs.",
          },
          {
            vi: "5.2. FundLok không chịu trách nhiệm về việc Doanh nghiệp không trả nợ hoặc Nhà đầu tư không chuyển tiền. FundLok chịu trách nhiệm đối với thiệt hại phát sinh do lỗi của chính FundLok theo quy định pháp luật.",
            en: "5.2. FundLok is not liable for an SME failing to repay or an Investor failing to transfer. FundLok is liable for losses caused by its own fault as the law provides.",
          },
        ],
      },
    ],
  },
  {
    id: "article-6",
    badge: {
      vi: "Điều 6",
      en: "Article 6",
    },
    title: {
      vi: "Thông báo và hồ sơ điện tử",
      en: "Notices and electronic records",
    },
    clauses: [
      {
        paragraphs: [
          {
            vi: "Thông báo được gửi qua ứng dụng, Zalo hoặc email đã đăng ký; mọi mã OTP được gửi qua Zalo. Hồ sơ điện tử trên nền tảng (hợp đồng, ảnh chụp giao dịch, nhật ký thao tác) được lưu trữ và có thể dùng làm chứng cứ. Người dùng có thể xem và tải bản điện tử của mọi hợp đồng mình đã ký trên nền tảng; mỗi bản có giá trị pháp lý như nhau.",
            en: "Notices are sent through the app, or to the registered Zalo or email; every OTP is sent by Zalo. Electronic records on the platform (contracts, transfer screenshots, activity logs) are kept and may be used as evidence. Users can view and download an electronic copy of every contract they have signed on the platform; every copy has the same legal force.",
          },
        ],
      },
    ],
  },
  {
    id: "article-7",
    badge: {
      vi: "Điều 7",
      en: "Article 7",
    },
    title: {
      vi: "Sửa đổi Điều khoản",
      en: "Changes to these Terms",
    },
    clauses: [
      {
        paragraphs: [
          {
            vi: "FundLok thông báo trước ít nhất 30 ngày khi sửa đổi Điều khoản này. Người dùng không đồng ý có thể đóng tài khoản theo Điều 8 trước ngày sửa đổi có hiệu lực. Sửa đổi Điều 10 chỉ áp dụng khi người dùng đồng ý lại. Sửa đổi không làm thay đổi hợp đồng cho vay hay hợp đồng dịch vụ đã ký.",
            en: "FundLok gives at least 30 days' notice of changes to these Terms. A user who does not agree may close their account under Article 8 before the change takes effect. Changes to Article 10 apply only once the user consents again. Changes never alter loan contracts or service agreements already signed.",
          },
        ],
      },
    ],
  },
  {
    id: "article-8",
    badge: {
      vi: "Điều 8",
      en: "Article 8",
    },
    title: {
      vi: "Tạm ngừng và chấm dứt",
      en: "Suspension and termination",
    },
    clauses: [
      {
        paragraphs: [
          {
            vi: "Người dùng có thể đóng tài khoản khi không còn khoản vay, cam kết hoặc phí chưa thanh toán. FundLok có thể chấm dứt tài khoản khi người dùng vi phạm nghiêm trọng, sau khi thông báo. Nghĩa vụ phát sinh trước khi chấm dứt vẫn tiếp tục.",
            en: "Users may close their account when no loan, commitment or fee remains outstanding. FundLok may close an account for a serious breach, after notice. Obligations arising before closure continue.",
          },
        ],
      },
    ],
  },
  {
    id: "article-9",
    badge: {
      vi: "Điều 9",
      en: "Article 9",
    },
    title: {
      vi: "Luật áp dụng và giải quyết tranh chấp",
      en: "Governing law and disputes",
    },
    clauses: [
      {
        paragraphs: [
          {
            vi: "Điều khoản này được điều chỉnh và giải thích theo pháp luật nước Cộng hòa xã hội chủ nghĩa Việt Nam. Tranh chấp phát sinh từ hoặc liên quan đến Điều khoản này trước hết được giải quyết bằng thương lượng trong 30 ngày kể từ ngày một bên gửi yêu cầu bằng văn bản; hết thời hạn đó mà không thương lượng được, mỗi bên có quyền yêu cầu Tòa án có thẩm quyền của Việt Nam giải quyết, hoặc yêu cầu Trung tâm Trọng tài Quốc tế Việt Nam (VIAC) giải quyết theo Quy tắc tố tụng trọng tài của Trung tâm nếu các bên có thỏa thuận trọng tài bằng văn bản. Nếu một phần của Điều khoản này vô hiệu, các phần còn lại vẫn có hiệu lực (Điều 130 Bộ luật Dân sự 2015).",
            en: "These Terms are governed by and construed under the law of the Socialist Republic of Vietnam. Any dispute arising from or relating to these Terms is first settled by negotiation for 30 days from the date one party sends a written request; if it is not settled in that time, either party may take it to the competent Vietnamese court or, if the parties have a written arbitration agreement, to the Vietnam International Arbitration Centre (VIAC) under its Rules of Arbitration. If any part of these Terms is invalid, the rest remains in force (Civil Code 2015, Art. 130).",
          },
        ],
      },
    ],
  },
  {
    id: "article-10",
    badge: {
      vi: "Điều 10",
      en: "Article 10",
    },
    title: {
      vi: "Đồng ý xử lý dữ liệu cá nhân (ô đánh dấu riêng)",
      en: "Personal data consent (separate tick box)",
    },
    clauses: [
      {
        paragraphs: [
          {
            vi: "10.1. Bên kiểm soát dữ liệu: FundLok. Dữ liệu: thông tin định danh, giấy tờ tùy thân, ảnh khuôn mặt, thông tin liên hệ, tài khoản ngân hàng; với Doanh nghiệp, thêm hồ sơ pháp lý, báo cáo tài chính, sao kê và các giấy tờ Doanh nghiệp tự tải lên; với người bảo lãnh cá nhân của Doanh nghiệp, thông tin định danh, giấy tờ tùy thân, ảnh khuôn mặt, thông tin liên hệ và báo cáo thông tin tín dụng (CIC) nếu được tải lên; với mọi người dùng, ảnh chụp và chứng từ giao dịch, nhật ký thao tác trên nền tảng. Ảnh khuôn mặt, thông tin tài khoản ngân hàng và thông tin tín dụng được xử lý như dữ liệu cá nhân nhạy cảm.",
            en: "10.1. Controller: FundLok. Data: identity details, ID documents, face image, contact details, bank account; for SMEs, also legal documents, financial statements, statements and other papers the SME uploads itself; for the SME's personal guarantor, identity details, ID documents, face image, contact details and any credit report (CIC) uploaded; for every user, transfer screenshots and records and platform activity logs. Face images, bank-account details and credit information are treated as sensitive personal data.",
          },
          {
            vi: "10.2. Mục đích: định danh và xác thực khách hàng (eKYC), phòng chống rửa tiền, thẩm định hồ sơ vay, thực hiện hợp đồng, kể cả cung cấp cho các bên của cùng hợp đồng cho vay (Doanh nghiệp, Nhà đầu tư, người bảo lãnh) các thông tin ghi trong hợp đồng đó, báo cáo theo yêu cầu của cơ quan nhà nước có thẩm quyền, phát hiện gian lận và tố giác hành vi vi phạm pháp luật với cơ quan có thẩm quyền.",
            en: "10.2. Purposes: identifying and verifying customers (eKYC), anti-money laundering, assessing loan applications, performing contracts, including giving the parties to the same loan contract (SME, Investor, guarantor) the details written in that contract, reporting as competent authorities require, detecting fraud, and reporting suspected breaches of law to the competent authorities.",
          },
          {
            vi: "10.3. Chia sẻ cho bên xử lý (ô đánh dấu riêng): FundLok chia sẻ dữ liệu định danh với Công ty TPV Datatrust để thực hiện eKYC và xác minh doanh nghiệp (eKYB). TPV Datatrust chỉ xử lý theo chỉ dẫn của FundLok và không lưu trữ dữ liệu. FundLok gửi mã OTP và thông báo qua Zalo; số điện thoại và nội dung tin nhắn được chuyển cho đơn vị vận hành Zalo chỉ để gửi tin. FundLok không bán dữ liệu cá nhân.",
            en: "10.3. Sharing with a processor (separate tick box): FundLok shares identity data with TPV Datatrust to perform eKYC and business verification (eKYB). TPV Datatrust processes only on FundLok's instructions and does not store the data. FundLok sends OTPs and notices through Zalo; the phone number and message content go to Zalo's operator only to deliver them. FundLok does not sell personal data.",
          },
          {
            vi: "10.4. Quyền của chủ thể dữ liệu: được biết, truy cập, chỉnh sửa, rút lại sự đồng ý và yêu cầu xóa theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15. Rút lại sự đồng ý không ảnh hưởng đến xử lý đã thực hiện trước đó và đến dữ liệu phải lưu trữ theo luật; khi rút lại, người dùng có thể không tiếp tục sử dụng được dịch vụ. Người dùng gửi yêu cầu qua ứng dụng hoặc tới thư điện tử support@fundlok.com.",
            en: "10.4. Data subject rights: to be informed, access, correct, withdraw consent and request deletion under the Law on Personal Data Protection No. 91/2025/QH15. Withdrawal does not affect processing already done or data the law requires to be kept; after withdrawal the user may no longer be able to use the service. Users send requests through the app or to support@fundlok.com.",
          },
          {
            vi: "10.5. Lưu trữ: trong thời gian người dùng có tài khoản, sau đó trong thời hạn pháp luật yêu cầu (kể cả về kế toán, phòng, chống rửa tiền) hoặc đến khi hết thời hiệu khởi kiện đối với hợp đồng người dùng đã ký, tùy thời hạn nào dài hơn; hết thời hạn, dữ liệu được xóa hoặc hủy.",
            en: "10.5. Retention: while the user has an account, then for the period the law requires (including accounting and anti-money-laundering law) or until the limitation period on the user's contracts ends, whichever is longer; after that the data is deleted or destroyed.",
          },
          {
            vi: "10.6. FundLok chưa tự tra cứu thông tin tín dụng tại CIC và chưa kết nối dữ liệu ngân hàng; khi triển khai, FundLok sẽ xin đồng ý riêng. FundLok chỉ xử lý báo cáo thông tin tín dụng do Doanh nghiệp hoặc người bảo lãnh tự tải lên, để thẩm định hồ sơ vay.",
            en: "10.6. FundLok does not itself look up CIC credit data and has no bank-data connection; when introduced, FundLok will ask for separate consent. FundLok only processes credit reports the SME or the guarantor uploads, to assess the application.",
          },
          {
            vi: "10.7. Lưu trữ ở nước ngoài (cùng ô đánh dấu với Điều 10.3): Dữ liệu của người dùng, gồm dữ liệu cá nhân và các tài liệu tải lên, có thể được lưu trữ và xử lý trên hạ tầng điện toán đám mây của các nhà cung cấp dịch vụ do FundLok thuê, có thể có máy chủ đặt ngoài lãnh thổ Việt Nam. Khi đó, đây là việc chuyển dữ liệu cá nhân ra nước ngoài theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15. Mục đích: vận hành nền tảng, lưu trữ hồ sơ và sao lưu. Các nhà cung cấp chỉ lưu trữ và xử lý theo chỉ dẫn của FundLok và không được dùng dữ liệu cho mục đích riêng. FundLok áp dụng các biện pháp bảo mật và phân quyền truy cập, thực hiện các thủ tục chuyển dữ liệu ra nước ngoài theo quy định pháp luật, và có thể thay đổi nhà cung cấp hoặc nơi lưu trữ, kể cả chuyển về Việt Nam.",
            en: "10.7. Overseas storage (same tick box as Article 10.3): Users' data, including personal data and uploaded documents, may be stored and processed on the cloud infrastructure of service providers engaged by FundLok, which may have servers located outside Vietnam. Where that is the case, it is a transfer of personal data abroad under the Law on Personal Data Protection No. 91/2025/QH15. Purposes: running the platform, keeping records and backups. The providers store and process only on FundLok's instructions and may not use the data for their own purposes. FundLok applies security and access controls, completes the cross-border transfer procedures the law requires, and may change provider or storage location, including moving the data to Vietnam.",
          },
          {
            vi: "10.8. Hậu quả không mong muốn có thể xảy ra: Dù FundLok áp dụng các biện pháp bảo vệ, dữ liệu vẫn có thể bị truy cập trái phép, lộ hoặc mất do tấn công mạng, sự cố hệ thống của FundLok hoặc của bên xử lý dữ liệu, hoặc sự kiện bất khả kháng. Khi đó dữ liệu có thể bị dùng sai mục đích và dịch vụ có thể bị gián đoạn. FundLok thông báo cho người dùng và cơ quan có thẩm quyền theo quy định pháp luật.",
            en: "10.8. Unwanted consequences that may occur: Despite FundLok's safeguards, data may still be accessed without authority, leaked or lost through a cyberattack, a system failure at FundLok or at a data processor, or force majeure. The data could then be misused and the service interrupted. FundLok notifies users and the competent authorities as the law requires.",
          },
        ],
      },
    ],
  },
];

// The three separate tick boxes on the sign-up screen, in Contract 1's own
// words. Each maps to one field of the backend's ConsentAcceptRequest.
export const TERMS_TICK_BOXES = {
  terms: {
    vi: "Tôi đã đọc và đồng ý Điều khoản Dịch vụ và các thông tin công bố tại Điều 3.",
    en: "I have read and agree to the Terms & Services and the disclosures in Article 3.",
  },
  data_processing: {
    vi: "Tôi đồng ý FundLok xử lý dữ liệu cá nhân của tôi theo Điều 10.1–10.2.",
    en: "I consent to FundLok processing my personal data under Articles 10.1–10.2.",
  },
  data_sharing_tpv: {
    vi: "Tôi đồng ý FundLok chia sẻ dữ liệu định danh với TPV Datatrust để eKYC/eKYB, và số điện thoại, nội dung tin nhắn với Zalo để gửi mã OTP, thông báo, theo Điều 10.3, và việc lưu trữ, xử lý dữ liệu của tôi trên hạ tầng điện toán đám mây có thể đặt ngoài Việt Nam theo Điều 10.7.",
    en: "I consent to FundLok sharing my identity data with TPV Datatrust for eKYC and eKYB, and my phone number and message content with Zalo to send OTPs and notices, under Article 10.3, and to my data being stored and processed on cloud infrastructure that may be located outside Vietnam under Article 10.7.",
  },
} satisfies Record<string, Bilingual>;

export type TickBox = keyof typeof TERMS_TICK_BOXES;

/** The line above the tick boxes where /terms lists them. */
export const TERMS_TICK_BOXES_INTRO: Bilingual = {
  vi: "Khi đăng ký, bạn sẽ được đề nghị xác nhận từng nội dung sau:",
  en: "When you register, you are asked to confirm each of the following:",
};
