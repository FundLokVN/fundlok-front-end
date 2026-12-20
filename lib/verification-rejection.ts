import { backendText } from "./api-error-message";

// Fixed local reasons in app/gverify/local_check.py. Never translate arbitrary
// vendor text as a local rejection or infer the source from missing OCR alone.
const fields = {
  "Upload a clear photo of the front of your ID card.": "front",
  "Upload a clear photo of the back of your ID card.": "back",
  "Retake your portrait with one clearly visible face looking at the camera.":
    "portrait",
  "Retake your portrait.": "portrait",
  "Upload a readable registration certificate of the selected type.":
    "certificate",
  "Check the tax code against your certificate.": "taxCode",
} as const;

export function localField(reason: string | null) {
  return reason && Object.hasOwn(fields, reason)
    ? fields[reason as keyof typeof fields]
    : null;
}

export function rejectionHint(
  reason: string | null,
  locale: string,
  t: (key: string) => string,
) {
  const field = localField(reason);
  return field
    ? t(`kyc.localCheck.${field}`)
    : backendText(reason, locale, t("kyc.declinedHint"));
}
