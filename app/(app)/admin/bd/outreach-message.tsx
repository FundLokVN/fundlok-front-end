import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser } from "@/hooks/use-authentication";
import { useToast } from "@/hooks/use-toast";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { card, control, useLabels } from "./shared";

// Sent to Vietnamese shops as is, so it stays Vietnamese in both UI languages.
const TEMPLATE = `Chào shop {Tên thương hiệu} ạ, em là {Tên}, {chức vụ} của FundLok (www.fundlok.com). FundLok là nền tảng cho vay ngang hàng (P2P lending), vừa mới ra mắt ạ.
Em có xem {tín hiệu cụ thể} của shop, thấy rất hợp với FundLok, nên em muốn mời {Tên thương hiệu} làm một trong những đối tác đầu tiên trên nền tảng. Shop đăng khoản vay trên FundLok thì:

* FundLok làm branding và marketing cho shop trên trang của FundLok
* Shop có cơ hội gọi vốn 20–100 triệu từ nhà đầu tư cá nhân, trả dần trong 1–6 tháng, không cần tài sản thế chấp
* Tiền vào thẳng tài khoản công ty

Ví dụ shop vay 50 triệu trong 3 tháng, lãi suất tham khảo 15–16%/năm (tối đa 20%/năm) tính trên số tiền vay ban đầu, thì tiền lãi khoảng 1,9–2 triệu, cộng phí kích hoạt 1,5 triệu + VAT.
Hiện FundLok nhận công ty TNHH hoặc cổ phần, có doanh thu từ 24 tháng và có xuất hoá đơn điện tử ạ.
Khi hồ sơ đạt và khoản vay lên sàn, FundLok bắt tay vào làm marketing cho shop liền, có cả chạy quảng cáo để nhiều người biết đến shop hơn, shop không cần đợi có vốn đâu ạ. Còn góp vốn hay không là do nhà đầu tư quyết định, nên có thể cần chút thời gian và em xin phép chưa hẹn trước ngày. Có tin gì mới em sẽ báo shop ngay nha.
Shop thấy sao ạ? Nếu anh chị cần thêm thông tin thì cứ nhắn lại trực tiếp cho em ạ, em sẽ tư vấn thêm những bước tiếp theo.`;

const TITLE_KEY = "bd-outreach-job-title";
function savedTitle() {
  try {
    const saved = window.localStorage.getItem(TITLE_KEY);
    if (saved !== null) return saved;
  } catch {
    // Storage blocked: use the default.
  }
  return "Chăm sóc khách hàng";
}
// How the job title appears in the message; an empty field leaves the blank.
const titlePart = (title: string) =>
  `, ${title.trim() || "{chức vụ}"} của FundLok`;

export function OutreachMessage({ brand }: { brand: string }) {
  const { label } = useLabels();
  const { toast } = useToast();
  const { data: user } = useCurrentUser();
  // Rendered only after a lead is opened, so never on the server.
  const [title, setTitle] = useState(savedTitle);
  const [draft, setDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const text =
    draft ??
    TEMPLATE.replace(titlePart(""), () => titlePart(title))
      .replaceAll("{Tên thương hiệu}", () => brand)
      .replace("{Tên}", (blank) => user?.full_name || blank);

  function changeTitle(next: string) {
    // Keep manual edits: swap only the job title inside them.
    if (draft !== null)
      setDraft(draft.replace(titlePart(title), () => titlePart(next)));
    setTitle(next);
    setCopied(false);
    try {
      window.localStorage.setItem(TITLE_KEY, next);
    } catch {
      // Storage blocked: the title just isn't remembered.
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ variant: "destructive", title: label("copyFailed") });
    }
  }

  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-medium">{label("messageTemplate")}</h3>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className={CONTROL_HOVER}
          onClick={() => void copy()}
        >
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {label(copied ? "copied" : "copyMessage")}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{label("messageHint")}</p>
      <label className="grid gap-1 text-sm">
        {label("jobTitle")}
        <input
          className={control}
          maxLength={100}
          value={title}
          onChange={(e) => changeTitle(e.target.value)}
        />
      </label>
      <Textarea
        lang="vi"
        className="field-sizing-fixed"
        rows={12}
        aria-label={label("messageTemplate")}
        value={text}
        onChange={(e) => {
          setDraft(e.target.value);
          setCopied(false);
        }}
      />
    </section>
  );
}
