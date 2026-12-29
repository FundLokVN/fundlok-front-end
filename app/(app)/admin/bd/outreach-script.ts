// The words of Playbook 3.8 (Reaching SME leads through Zalo OA), as sent to
// Vietnamese shops, so they stay Vietnamese in both UI languages. A part in
// {curly brackets} is filled from the lead or left for the sender.
export const messages = {
  first: `Chào shop {Tên thương hiệu} ạ, em là {Tên}, {chức vụ} của FundLok (www.fundlok.com). FundLok là nền tảng cho vay ngang hàng (P2P lending), vừa mới ra mắt ạ.
Em có xem {tín hiệu cụ thể} của shop, thấy rất hợp với FundLok, nên em muốn mời {Tên thương hiệu} làm một trong những đối tác đầu tiên trên nền tảng. Shop đăng khoản vay trên FundLok thì:

* FundLok làm branding và marketing cho shop trên trang của FundLok
* Shop có cơ hội gọi vốn 20–100 triệu từ nhà đầu tư cá nhân, trả dần trong 1–6 tháng, không cần tài sản thế chấp
* Tiền vào thẳng tài khoản công ty

Ví dụ shop vay 50 triệu trong 3 tháng, lãi suất tham khảo 15–16%/năm (tối đa 20%/năm) tính trên số tiền vay ban đầu, thì tiền lãi khoảng 1,9–2 triệu, cộng phí kích hoạt 1,5 triệu + VAT.
Hiện FundLok nhận công ty TNHH hoặc cổ phần, có doanh thu từ 24 tháng và có xuất hoá đơn điện tử ạ.
Khi hồ sơ đạt và khoản vay lên sàn, FundLok bắt tay vào làm marketing cho shop liền, có cả chạy quảng cáo để nhiều người biết đến shop hơn, shop không cần đợi có vốn đâu ạ. Còn góp vốn hay không là do nhà đầu tư quyết định, nên có thể cần chút thời gian và em xin phép chưa hẹn trước ngày. Có tin gì mới em sẽ báo shop ngay nha.
Shop thấy sao ạ? Nếu anh chị cần thêm thông tin thì cứ nhắn lại trực tiếp cho em ạ, em sẽ tư vấn thêm những bước tiếp theo.`,
  reminder: `Dạ em nhắn lại một lần này thôi ạ. Lời mời hợp tác vẫn còn đó: shop đăng khoản vay trên FundLok, FundLok làm marketing cho shop. Anh/chị quan tâm thì nhắn em ở đây hoặc nhắn OA {link_OA} nha. Không hợp thì shop cứ bỏ qua, em không nhắn thêm nữa ạ.`,
  welcome: `Chào anh/chị, FundLok đây ạ. Cảm ơn shop đã nhắn! FundLok giúp công ty nhỏ gọi vốn ngắn hạn đến 100 triệu từ nhà đầu tư cá nhân, không cần tài sản thế chấp, trả đều mỗi ngày làm việc từ tiền bán hàng. Shop đăng khoản vay thì FundLok làm branding và marketing cho shop trên trang của FundLok nữa ạ. Anh/chị muốn FundLok liên hệ sao cho tiện ạ?`,
  consentCall: `Anh/chị đồng ý để nhân viên FundLok gọi điện cho mình về vốn kinh doanh, trong giờ làm việc ạ? Anh/chị có thể dừng bất cứ lúc nào bằng cách nhắn “dừng”.`,
  consentZalo: `Anh/chị đồng ý để nhân viên FundLok nhắn Zalo cho mình về vốn kinh doanh, trong giờ làm việc ạ? Anh/chị có thể dừng bất cứ lúc nào bằng cách nhắn “dừng”.`,
  noThanks: `Dạ không sao ạ, cảm ơn anh/chị đã trả lời. FundLok không nhắn thêm nữa đâu ạ. Khi nào cần, anh/chị nhắn “menu” ở đây là được nha.`,
  opening: `Dạ em chào anh/chị, em là {Tên} bên FundLok, mình có nhắn tin với nhau ạ. Cảm ơn anh/chị đã cho em gọi, em xin khoảng 10 phút thôi nha.`,
  closeCompany: `Nếu anh/chị thấy ổn, em hướng dẫn mình đăng ký trên www.fundlok.com và đăng khoản vay lên luôn nha. Đăng lên rồi nhà đầu tư mới xem và quyết định góp vốn, nên đây chưa phải quyết định cho vay ạ. Mình làm luôn nhé?`,
  closeHousehold: `Dạ tiếc quá, hiện FundLok mới nhận công ty TNHH hoặc cổ phần thôi ạ. Em ghi shop lại, nếu FundLok mở thêm cho hộ kinh doanh thì em báo liền. Giờ em chưa biết khi nào nên chưa dám hẹn ạ.`,
};
export type MessageId = keyof typeof messages;

// Asked on the call, in order. Guidance for each is admin.bd.script.notFit.
export const callQuestions = [
  "Shop mình bán chủ yếu ở đâu ạ: sàn, web hay cửa hàng?",
  "Mình là công ty hay hộ kinh doanh ạ? Có doanh thu được bao lâu rồi, và mình có xuất hoá đơn điện tử không?",
  "Doanh thu mỗi tháng của shop tầm bao nhiêu ạ?",
  "Mình cần vốn để làm gì, khoảng bao nhiêu, tầm tháng nào cần ạ?",
  "Mình đang có khoản vay nào khác không ạ?",
];

export const answers = [
  {
    question: "Lãi bao nhiêu?",
    answer:
      "Dạ em nói nhanh để anh/chị dễ hình dung nha: “Lãi suất tham khảo tối đa 20%/năm; doanh nghiệp có doanh thu ổn định thường khoảng 15–16%/năm, tức khoảng 1,25–1,3% mỗi tháng tính trên số tiền vay ban đầu.” Ngoài ra có phí kích hoạt 3% + VAT, xuất hoá đơn riêng, không trừ vào tiền vay. Còn lãi suất của shop mình thì xem hồ sơ xong em mới báo được con số cụ thể ạ.",
  },
  {
    question: "Trả trễ thì sao?",
    answer:
      "Dạ, lỡ trả trễ thì có lãi chậm trả, tính theo ngày: bằng 150% lãi suất khoản vay trên phần gốc trễ (tối đa 30%/năm), cộng 10%/năm trên phần lãi trễ. Mức này ghi rõ trong hợp đồng để anh/chị đọc kỹ trước khi ký. Nếu thấy dòng tiền sắp kẹt, anh/chị cứ nhắn em sớm nha.",
  },
  {
    question: "Sao em có thông tin shop?",
    answer:
      "Dạ em thấy shop mình trên {sàn/website}, thấy {tín hiệu cụ thể} nên mạnh dạn nhắn qua kênh liên hệ shop để công khai cho khách ạ. Anh/chị không muốn nhận tin nữa thì cứ nói em một tiếng, em dừng liền ạ.",
  },
  {
    question: "Khi nào vay được?",
    answer:
      "Dạ em nói thật là có thể mất thời gian ạ. Shop đăng khoản vay lên được rồi, nhưng nhà đầu tư xem hồ sơ xong mới quyết định, nên em chưa hẹn trước được ngày có vốn. Nền tảng hiện có 100 người dùng đăng ký. Nếu shop cần tiền gấp thì cứ nói em biết, để mình tính xem có kịp không nha.",
  },
  {
    question: "Có phải tín dụng đen không?",
    answer:
      "Dạ không đâu ạ, anh/chị hỏi kỹ vậy là đúng đó. Ở FundLok chi phí ghi rõ từ đầu, có hợp đồng điện tử và hoá đơn đầy đủ. Tiền đi thẳng từ nhà đầu tư vào tài khoản của shop, FundLok không giữ đồng nào ạ.",
  },
  {
    question: "Đắt hơn ngân hàng.",
    answer:
      "Dạ anh/chị nói đúng, có lúc ngân hàng rẻ hơn thật, nhất là khi mình có tài sản thế chấp và chờ được. FundLok hợp với lúc shop cần một khoản nhỏ, cần nhanh, mà không muốn đem tài sản đi thế chấp ạ.",
  },
  {
    question: "Cần 200–300 triệu.",
    answer:
      "Dạ hiện mỗi khoản ở FundLok tối đa 100 triệu thôi ạ. Em vẫn ghi lại nhu cầu {số tiền} của shop. Anh/chị tính thử giúp em, trước mắt 100 triệu có đủ cho một đợt nhập hàng hay một đợt khuyến mãi không ạ?",
  },
  {
    question: "Gửi giấy tờ qua Zalo nhé?",
    answer:
      "Dạ anh/chị đừng gửi qua Zalo nha, để giữ an toàn thông tin cho shop. Giấy tờ chỉ nộp trên nền tảng FundLok thôi, tới lúc đó em hướng dẫn từng bước ạ.",
  },
  {
    question: "Có giấy phép không?",
    answer:
      "Dạ câu này quan trọng, em xin phép nhờ người phụ trách bên FundLok trả lời anh/chị trực tiếp cho đầy đủ. Trong hôm nay hoặc ngày mai em phản hồi anh/chị nha.",
  },
  {
    question: "Đừng nhắn nữa.",
    answer:
      "Dạ em xin lỗi đã làm phiền anh/chị. Từ giờ FundLok không nhắn nữa ạ, chúc shop mình buôn may bán đắt nha.",
  },
  {
    question: "Câu hỏi khác",
    answer:
      "Dạ câu này em không muốn trả lời đại, để em hỏi lại cho đúng rồi nhắn anh/chị trong hôm nay hoặc ngày mai nha.",
  },
];
