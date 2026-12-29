import { ALL_COUNTRIES } from "./countries";

export type Locale = "en" | "ar";

export const SUPPORTED_CURRENCIES = [
  { code: "SAR", symbolEn: "SAR", symbolAr: "ر.س", nameEn: "Saudi Riyal (SAR)", nameAr: "ريال سعودي (SAR)" },
  { code: "USD", symbolEn: "$", symbolAr: "$", nameEn: "US Dollar (USD)", nameAr: "دولار أمريكي (USD)" },
  { code: "AED", symbolEn: "AED", symbolAr: "د.إ", nameEn: "UAE Dirham (AED)", nameAr: "درهم إماراتي (AED)" },
  { code: "EUR", symbolEn: "€", symbolAr: "€", nameEn: "Euro (EUR)", nameAr: "يورو (EUR)" },
  { code: "GBP", symbolEn: "£", symbolAr: "£", nameEn: "British Pound (GBP)", nameAr: "جنيه إسترليني (GBP)" },
] as const;

export const SUPPORTED_COUNTRIES = ALL_COUNTRIES;

export function formatCurrency(
  amount: number | string,
  currency = "SAR",
  locale: Locale = "en"
): string {
  const num = Number(amount);
  const safeNum = Number.isFinite(num) ? num : 0;

  try {
    return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-SA", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeNum);
  } catch {
    return `${currency} ${safeNum.toFixed(2)}`;
  }
}

export function formatDate(
  dateInput: string | Date,
  locale: Locale = "en"
): string {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-nu-latn" : "en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(date);
}

export function toDateInputValue(dateInput: Date | string): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}
