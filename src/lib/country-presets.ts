import { findCountryEntry, getCountryFormMeta } from "./countries";

export interface CountryTaxCodePreset {
  taxCategory: string;
  name: string;
  nameAr: string;
  rate: number;
  description: string;
}

export interface CountryPaymentMethodPreset {
  id: string;
  code: string;
  name: string;
  nameAr: string;
  feePercent: number;
  isDefault: boolean;
}

export interface CountryZonePreset {
  code: string;
  name: string;
  nameAr: string;
  currency: string;
  currencyName: string;
  currencySymbol: string;
  timezone: string;
  dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD" | "MM/DD/YYYY";
  fiscalYearStartMonth: number;
  defaultTaxRate: number;
  taxSystemName: string;
  taxSystemNameAr: string;
  taxIdLabel: string;
  taxIdLabelAr: string;
  crNumberLabel: string;
  crNumberLabelAr: string;
  defaultBankCountry: string;
  arabicEnabled: boolean;
  summaryEn: string;
  summaryAr: string;
  taxCodes: CountryTaxCodePreset[];
  paymentMethods: CountryPaymentMethodPreset[];
}

export const COUNTRY_ZONE_PRESETS: CountryZonePreset[] = [
  {
    code: "SA",
    name: "Saudi Arabia",
    nameAr: "المملكة العربية السعودية",
    currency: "SAR",
    currencyName: "Saudi Riyal",
    currencySymbol: "SAR",
    timezone: "Asia/Riyadh",
    dateFormat: "DD/MM/YYYY",
    fiscalYearStartMonth: 1,
    defaultTaxRate: 15,
    taxSystemName: "VAT (ZATCA)",
    taxSystemNameAr: "ضريبة القيمة المضافة (زاتكا)",
    taxIdLabel: "VAT #",
    taxIdLabelAr: "الرقم الضريبي",
    crNumberLabel: "CR #",
    crNumberLabelAr: "السجل التجاري",
    defaultBankCountry: "SA",
    arabicEnabled: true,
    summaryEn: "SAR · 15% VAT (ZATCA) · Mada / STC Pay / Bank Transfer · Jan–Dec FY · SAMA Bank Code",
    summaryAr: "ر.س · ضريبة 15% · مدى / STC Pay / تحويل بنكي · السنة من يناير",
    taxCodes: [
      { taxCategory: "S", name: "Standard VAT 15%", nameAr: "ضريبة القيمة المضافة 15%", rate: 15, description: "KSA standard rated supplies" },
      { taxCategory: "Z", name: "Zero Rated 0%", nameAr: "نسبة الصفر 0%", rate: 0, description: "Exports & zero-rated supplies" },
      { taxCategory: "E", name: "VAT Exempt 0%", nameAr: "معفى من الضريبة 0%", rate: 0, description: "Exempt supplies" },
    ],
    paymentMethods: [
      { id: "pm-cash", code: "CASH", name: "Cash", nameAr: "نقدي", feePercent: 0, isDefault: true },
      { id: "pm-bank", code: "BANK_TRANSFER", name: "Bank Transfer (SARIE)", nameAr: "تحويل بنكي (سريع)", feePercent: 0, isDefault: false },
      { id: "pm-card", code: "CARD", name: "Card / Mada / POS", nameAr: "بطاقة / مدى / نقطة بيع", feePercent: 1.75, isDefault: false },
      { id: "pm-stcpay", code: "STC_PAY", name: "STC Pay / Digital Wallet", nameAr: "STC Pay / محفظة رقمية", feePercent: 1.0, isDefault: false },
      { id: "pm-cheque", code: "CHEQUE", name: "Cheque", nameAr: "شيك", feePercent: 0, isDefault: false },
    ],
  },
  {
    code: "IN",
    name: "India",
    nameAr: "الهند",
    currency: "INR",
    currencyName: "Indian Rupee",
    currencySymbol: "₹",
    timezone: "Asia/Kolkata",
    dateFormat: "DD/MM/YYYY",
    fiscalYearStartMonth: 4,
    defaultTaxRate: 18,
    taxSystemName: "GST",
    taxSystemNameAr: "ضريبة السلع والخدمات (GST)",
    taxIdLabel: "GSTIN",
    taxIdLabelAr: "رقم GSTIN",
    crNumberLabel: "CIN / Udyam #",
    crNumberLabelAr: "رقم السجل (CIN / Udyam)",
    defaultBankCountry: "IN",
    arabicEnabled: false,
    summaryEn: "INR (₹) · 18% GST + 5%/12%/28% slabs · UPI / NEFT / RTGS / IMPS · Apr–Mar FY · IFSC Code",
    summaryAr: "روبية (INR) · ضريبة GST 18% · UPI / NEFT / RTGS · السنة من أبريل · رمز IFSC",
    taxCodes: [
      { taxCategory: "GST18", name: "GST 18% (Standard Goods & Services)", nameAr: "GST 18%", rate: 18, description: "Standard 18% GST slab (9% CGST + 9% SGST / 18% IGST)" },
      { taxCategory: "GST12", name: "GST 12%", nameAr: "GST 12%", rate: 12, description: "12% GST slab (6% CGST + 6% SGST / 12% IGST)" },
      { taxCategory: "GST5", name: "GST 5%", nameAr: "GST 5%", rate: 5, description: "5% GST slab (2.5% CGST + 2.5% SGST / 5% IGST)" },
      { taxCategory: "GST28", name: "GST 28%", nameAr: "GST 28%", rate: 28, description: "28% GST luxury/demerit slab" },
      { taxCategory: "Z", name: "GST 0% / Exempt", nameAr: "GST 0% معفى", rate: 0, description: "Exempt or zero-rated GST supply" },
    ],
    paymentMethods: [
      { id: "pm-cash", code: "CASH", name: "Cash", nameAr: "نقدي", feePercent: 0, isDefault: true },
      { id: "pm-upi", code: "UPI", name: "UPI / QR Pay (GPay / PhonePe / Paytm)", nameAr: "UPI / الدفع عبر QR", feePercent: 0, isDefault: false },
      { id: "pm-neft", code: "BANK_TRANSFER", name: "Bank Transfer (NEFT / RTGS / IMPS)", nameAr: "تحويل بنكي (NEFT / RTGS / IMPS)", feePercent: 0, isDefault: false },
      { id: "pm-card", code: "CARD", name: "Card / RuPay / POS", nameAr: "بطاقة / RuPay / POS", feePercent: 1.5, isDefault: false },
      { id: "pm-cheque", code: "CHEQUE", name: "Cheque", nameAr: "شيك", feePercent: 0, isDefault: false },
    ],
  },
  {
    code: "AE",
    name: "United Arab Emirates",
    nameAr: "الإمارات العربية المتحدة",
    currency: "AED",
    currencyName: "UAE Dirham",
    currencySymbol: "AED",
    timezone: "Asia/Dubai",
    dateFormat: "DD/MM/YYYY",
    fiscalYearStartMonth: 1,
    defaultTaxRate: 5,
    taxSystemName: "VAT (FTA)",
    taxSystemNameAr: "ضريبة القيمة المضافة (الإمارات)",
    taxIdLabel: "TRN / VAT #",
    taxIdLabelAr: "الرقم الضريبي (TRN)",
    crNumberLabel: "Trade License #",
    crNumberLabelAr: "رقم الرخصة التجارية",
    defaultBankCountry: "AE",
    arabicEnabled: true,
    summaryEn: "AED · 5% UAE VAT (FTA) · Bank Transfer / Card / Cash · Jan–Dec FY · UAE Routing",
    summaryAr: "درهم إماراتي · ضريبة 5% · تحويل بنكي / بطاقة · السنة من يناير",
    taxCodes: [
      { taxCategory: "S", name: "UAE Standard VAT 5%", nameAr: "ضريبة القيمة المضافة 5%", rate: 5, description: "UAE FTA standard 5% VAT" },
      { taxCategory: "Z", name: "Zero Rated 0%", nameAr: "نسبة الصفر 0%", rate: 0, description: "Zero-rated exports & healthcare/education" },
      { taxCategory: "E", name: "Exempt 0%", nameAr: "معفى 0%", rate: 0, description: "Exempt supplies" },
    ],
    paymentMethods: [
      { id: "pm-cash", code: "CASH", name: "Cash", nameAr: "نقدي", feePercent: 0, isDefault: true },
      { id: "pm-bank", code: "BANK_TRANSFER", name: "Bank Transfer", nameAr: "تحويل بنكي", feePercent: 0, isDefault: false },
      { id: "pm-card", code: "CARD", name: "Card / POS", nameAr: "بطاقة / نقطة بيع", feePercent: 1.8, isDefault: false },
      { id: "pm-cheque", code: "CHEQUE", name: "Cheque", nameAr: "شيك", feePercent: 0, isDefault: false },
    ],
  },
  {
    code: "BH",
    name: "Bahrain",
    nameAr: "مملكة البحرين",
    currency: "BHD",
    currencyName: "Bahraini Dinar",
    currencySymbol: "BHD",
    timezone: "Asia/Bahrain",
    dateFormat: "DD/MM/YYYY",
    fiscalYearStartMonth: 1,
    defaultTaxRate: 10,
    taxSystemName: "VAT (NBR)",
    taxSystemNameAr: "ضريبة القيمة المضافة 10%",
    taxIdLabel: "VAT #",
    taxIdLabelAr: "الرقم الضريبي",
    crNumberLabel: "CR #",
    crNumberLabelAr: "السجل التجاري",
    defaultBankCountry: "OTHER",
    arabicEnabled: true,
    summaryEn: "BHD · 10% Bahrain VAT · BenefitPay / Bank Transfer / Card · Jan–Dec FY",
    summaryAr: "دينار بحريني · ضريبة 10% · بنفت باي / تحويل بنكي · السنة من يناير",
    taxCodes: [
      { taxCategory: "S", name: "Standard VAT 10%", nameAr: "ضريبة 10%", rate: 10, description: "Bahrain standard 10% VAT" },
      { taxCategory: "Z", name: "Zero Rated 0%", nameAr: "نسبة الصفر 0%", rate: 0, description: "Zero-rated supplies" },
    ],
    paymentMethods: [
      { id: "pm-cash", code: "CASH", name: "Cash", nameAr: "نقدي", feePercent: 0, isDefault: true },
      { id: "pm-bank", code: "BANK_TRANSFER", name: "Bank Transfer / Fawri", nameAr: "تحويل بنكي / فوري", feePercent: 0, isDefault: false },
      { id: "pm-benefit", code: "BENEFIT_PAY", name: "BenefitPay", nameAr: "بنفت باي", feePercent: 0, isDefault: false },
      { id: "pm-card", code: "CARD", name: "Card / POS", nameAr: "بطاقة / نقطة بيع", feePercent: 1.5, isDefault: false },
      { id: "pm-cheque", code: "CHEQUE", name: "Cheque", nameAr: "شيك", feePercent: 0, isDefault: false },
    ],
  },
  {
    code: "OM",
    name: "Oman",
    nameAr: "سلطنة عُمان",
    currency: "OMR",
    currencyName: "Omani Rial",
    currencySymbol: "OMR",
    timezone: "Asia/Muscat",
    dateFormat: "DD/MM/YYYY",
    fiscalYearStartMonth: 1,
    defaultTaxRate: 5,
    taxSystemName: "VAT",
    taxSystemNameAr: "ضريبة القيمة المضافة 5%",
    taxIdLabel: "VATIN",
    taxIdLabelAr: "الرقم الضريبي",
    crNumberLabel: "CR #",
    crNumberLabelAr: "السجل التجاري",
    defaultBankCountry: "OTHER",
    arabicEnabled: true,
    summaryEn: "OMR · 5% Oman VAT · Bank Transfer / Card / Cash · Jan–Dec FY",
    summaryAr: "ريال عماني · ضريبة 5% · تحويل بنكي / بطاقة · السنة من يناير",
    taxCodes: [
      { taxCategory: "S", name: "Standard VAT 5%", nameAr: "ضريبة 5%", rate: 5, description: "Oman standard 5% VAT" },
      { taxCategory: "Z", name: "Zero Rated 0%", nameAr: "نسبة الصفر 0%", rate: 0, description: "Zero-rated supplies" },
    ],
    paymentMethods: [
      { id: "pm-cash", code: "CASH", name: "Cash", nameAr: "نقدي", feePercent: 0, isDefault: true },
      { id: "pm-bank", code: "BANK_TRANSFER", name: "Bank Transfer", nameAr: "تحويل بنكي", feePercent: 0, isDefault: false },
      { id: "pm-card", code: "CARD", name: "Card / POS", nameAr: "بطاقة / نقطة بيع", feePercent: 1.5, isDefault: false },
      { id: "pm-cheque", code: "CHEQUE", name: "Cheque", nameAr: "شيك", feePercent: 0, isDefault: false },
    ],
  },
  {
    code: "QA",
    name: "Qatar",
    nameAr: "دولة قطر",
    currency: "QAR",
    currencyName: "Qatari Riyal",
    currencySymbol: "QAR",
    timezone: "Asia/Qatar",
    dateFormat: "DD/MM/YYYY",
    fiscalYearStartMonth: 1,
    defaultTaxRate: 0,
    taxSystemName: "Tax",
    taxSystemNameAr: "الضريبة",
    taxIdLabel: "TIN #",
    taxIdLabelAr: "الرقم الضريبي",
    crNumberLabel: "CR #",
    crNumberLabelAr: "السجل التجاري",
    defaultBankCountry: "OTHER",
    arabicEnabled: true,
    summaryEn: "QAR · 0% Default Tax · Bank Transfer / Card / Cash · Jan–Dec FY",
    summaryAr: "ريال قطري · 0% ضريبة افتراضية · تحويل بنكي / بطاقة · السنة من يناير",
    taxCodes: [
      { taxCategory: "Z", name: "No Tax / 0%", nameAr: "بدون ضريبة 0%", rate: 0, description: "Zero tax" },
    ],
    paymentMethods: [
      { id: "pm-cash", code: "CASH", name: "Cash", nameAr: "نقدي", feePercent: 0, isDefault: true },
      { id: "pm-bank", code: "BANK_TRANSFER", name: "Bank Transfer", nameAr: "تحويل بنكي", feePercent: 0, isDefault: false },
      { id: "pm-card", code: "CARD", name: "Card / NAPS / POS", nameAr: "بطاقة / NAPS", feePercent: 1.5, isDefault: false },
      { id: "pm-cheque", code: "CHEQUE", name: "Cheque", nameAr: "شيك", feePercent: 0, isDefault: false },
    ],
  },
  {
    code: "KW",
    name: "Kuwait",
    nameAr: "دولة الكويت",
    currency: "KWD",
    currencyName: "Kuwaiti Dinar",
    currencySymbol: "KWD",
    timezone: "Asia/Kuwait",
    dateFormat: "DD/MM/YYYY",
    fiscalYearStartMonth: 1,
    defaultTaxRate: 0,
    taxSystemName: "Tax",
    taxSystemNameAr: "الضريبة",
    taxIdLabel: "Tax ID",
    taxIdLabelAr: "الرقم الضريبي",
    crNumberLabel: "License / CR #",
    crNumberLabelAr: "الترخيص / السجل",
    defaultBankCountry: "OTHER",
    arabicEnabled: true,
    summaryEn: "KWD · 0% Default Tax · KNET / Bank Transfer / Cash · Jan–Dec FY",
    summaryAr: "دينار كويتي · 0% ضريبة افتراضية · كي نت / تحويل بنكي · السنة من يناير",
    taxCodes: [
      { taxCategory: "Z", name: "No Tax / 0%", nameAr: "بدون ضريبة 0%", rate: 0, description: "Zero tax" },
    ],
    paymentMethods: [
      { id: "pm-cash", code: "CASH", name: "Cash", nameAr: "نقدي", feePercent: 0, isDefault: true },
      { id: "pm-knet", code: "KNET", name: "KNET / Card", nameAr: "كي نت / بطاقة", feePercent: 1.0, isDefault: false },
      { id: "pm-bank", code: "BANK_TRANSFER", name: "Bank Transfer", nameAr: "تحويل بنكي", feePercent: 0, isDefault: false },
      { id: "pm-cheque", code: "CHEQUE", name: "Cheque", nameAr: "شيك", feePercent: 0, isDefault: false },
    ],
  },
  {
    code: "GB",
    name: "United Kingdom",
    nameAr: "المملكة المتحدة",
    currency: "GBP",
    currencyName: "British Pound",
    currencySymbol: "£",
    timezone: "Europe/London",
    dateFormat: "DD/MM/YYYY",
    fiscalYearStartMonth: 4,
    defaultTaxRate: 20,
    taxSystemName: "VAT (UK)",
    taxSystemNameAr: "ضريبة القيمة المضافة 20%",
    taxIdLabel: "VAT Reg #",
    taxIdLabelAr: "رقم الضريبة (VAT)",
    crNumberLabel: "Company #",
    crNumberLabelAr: "رقم الشركة",
    defaultBankCountry: "OTHER",
    arabicEnabled: false,
    summaryEn: "GBP (£) · 20% UK VAT (+5% Reduced) · Faster Payments / BACS / Card · Apr–Mar FY",
    summaryAr: "جنيه إسترليني · ضريبة 20% · تحويل بنكي / بطاقة · السنة من أبريل",
    taxCodes: [
      { taxCategory: "S", name: "UK Standard VAT 20%", nameAr: "ضريبة 20%", rate: 20, description: "UK Standard VAT" },
      { taxCategory: "R", name: "UK Reduced VAT 5%", nameAr: "ضريبة مخفضة 5%", rate: 5, description: "UK Reduced rate VAT" },
      { taxCategory: "Z", name: "Zero Rated 0%", nameAr: "نسبة الصفر 0%", rate: 0, description: "Zero rated supplies" },
    ],
    paymentMethods: [
      { id: "pm-cash", code: "CASH", name: "Cash", nameAr: "نقدي", feePercent: 0, isDefault: true },
      { id: "pm-bank", code: "BANK_TRANSFER", name: "Bank Transfer (FPS / BACS)", nameAr: "تحويل بنكي", feePercent: 0, isDefault: false },
      { id: "pm-card", code: "CARD", name: "Debit / Credit Card", nameAr: "بطاقة بنكية", feePercent: 1.5, isDefault: false },
      { id: "pm-cheque", code: "CHEQUE", name: "Cheque", nameAr: "شيك", feePercent: 0, isDefault: false },
    ],
  },
  {
    code: "US",
    name: "United States",
    nameAr: "الولايات المتحدة",
    currency: "USD",
    currencyName: "US Dollar",
    currencySymbol: "$",
    timezone: "America/New_York",
    dateFormat: "MM/DD/YYYY",
    fiscalYearStartMonth: 1,
    defaultTaxRate: 0,
    taxSystemName: "Sales Tax",
    taxSystemNameAr: "ضريبة المبيعات",
    taxIdLabel: "EIN / Tax ID",
    taxIdLabelAr: "الرقم الضريبي (EIN)",
    crNumberLabel: "State Reg #",
    crNumberLabelAr: "رقم التسجيل",
    defaultBankCountry: "OTHER",
    arabicEnabled: false,
    summaryEn: "USD ($) · US Sales Tax · ACH / Wire / Card / Check · MM/DD/YYYY · Jan–Dec FY",
    summaryAr: "دولار أمريكي · ضريبة المبيعات · ACH / Wire / بطاقة",
    taxCodes: [
      { taxCategory: "Z", name: "Tax Exempt / 0%", nameAr: "معفى 0%", rate: 0, description: "Zero / Exempt" },
    ],
    paymentMethods: [
      { id: "pm-cash", code: "CASH", name: "Cash", nameAr: "نقدي", feePercent: 0, isDefault: true },
      { id: "pm-ach", code: "BANK_TRANSFER", name: "ACH / Wire Transfer", nameAr: "تحويل ACH / Wire", feePercent: 0, isDefault: false },
      { id: "pm-card", code: "CARD", name: "Credit / Debit Card", nameAr: "بطاقة ائتمان", feePercent: 2.5, isDefault: false },
      { id: "pm-cheque", code: "CHEQUE", name: "Check", nameAr: "شيك", feePercent: 0, isDefault: false },
    ],
  },
  {
    code: "EU",
    name: "Eurozone",
    nameAr: "منطقة اليورو",
    currency: "EUR",
    currencyName: "Euro",
    currencySymbol: "€",
    timezone: "Europe/Berlin",
    dateFormat: "DD/MM/YYYY",
    fiscalYearStartMonth: 1,
    defaultTaxRate: 20,
    taxSystemName: "VAT (EU)",
    taxSystemNameAr: "ضريبة القيمة المضافة الأوروبية",
    taxIdLabel: "EU VAT ID",
    taxIdLabelAr: "الرقم الضريبي الأوروبي",
    crNumberLabel: "Reg #",
    crNumberLabelAr: "رقم التسجيل",
    defaultBankCountry: "OTHER",
    arabicEnabled: false,
    summaryEn: "EUR (€) · 20% VAT · SEPA Transfer / Card / Cash · Jan–Dec FY",
    summaryAr: "يورو · ضريبة 20% · تحويل SEPA / بطاقة",
    taxCodes: [
      { taxCategory: "S", name: "Standard VAT 20%", nameAr: "ضريبة 20%", rate: 20, description: "Standard EU VAT" },
      { taxCategory: "R", name: "Reduced VAT 10%", nameAr: "ضريبة مخفضة 10%", rate: 10, description: "Reduced EU VAT" },
      { taxCategory: "Z", name: "Zero / Intra-EU 0%", nameAr: "نسبة الصفر 0%", rate: 0, description: "Zero rated / Reverse charge" },
    ],
    paymentMethods: [
      { id: "pm-cash", code: "CASH", name: "Cash", nameAr: "نقدي", feePercent: 0, isDefault: true },
      { id: "pm-sepa", code: "BANK_TRANSFER", name: "SEPA Bank Transfer", nameAr: "تحويل بنكي SEPA", feePercent: 0, isDefault: false },
      { id: "pm-card", code: "CARD", name: "Card / POS", nameAr: "بطاقة / POS", feePercent: 1.5, isDefault: false },
      { id: "pm-cheque", code: "CHEQUE", name: "Cheque", nameAr: "شيك", feePercent: 0, isDefault: false },
    ],
  },
];

export function getCountryPreset(countryCode?: string | null): CountryZonePreset {
  const code = (countryCode || "SA").trim().toUpperCase();
  const curated = COUNTRY_ZONE_PRESETS.find((c) => c.code === code);
  if (curated) return curated;

  const entry = findCountryEntry(code);
  if (entry) {
    const meta = getCountryFormMeta(entry.code);
    const cur = entry.currency || "USD";
    return {
      code: entry.code,
      name: entry.nameEn,
      nameAr: entry.nameAr,
      currency: cur,
      currencyName: cur,
      currencySymbol: cur,
      timezone: "UTC",
      dateFormat: entry.code === "US" ? "MM/DD/YYYY" : "DD/MM/YYYY",
      fiscalYearStartMonth: 1,
      defaultTaxRate: 0,
      taxSystemName: meta.taxIdLabel,
      taxSystemNameAr: meta.taxIdLabelAr,
      taxIdLabel: meta.taxIdLabel,
      taxIdLabelAr: meta.taxIdLabelAr,
      crNumberLabel: meta.regLabel,
      crNumberLabelAr: meta.regLabelAr,
      defaultBankCountry: entry.code,
      arabicEnabled: Boolean(entry.arabicEnabled),
      summaryEn: `${cur} · ${meta.taxIdLabel} · Bank Transfer / Card / Cash · ${meta.bank.routingLabelEn}`,
      summaryAr: `${cur} · ${meta.taxIdLabelAr} · تحويل بنكي / بطاقة / نقدي`,
      taxCodes: [
        {
          taxCategory: "S",
          name: "Standard Tax",
          nameAr: "الضريبة الأساسية",
          rate: 0,
          description: `${entry.nameEn} standard tax rate`,
        },
        {
          taxCategory: "Z",
          name: "Zero / Exempt 0%",
          nameAr: "معفى 0%",
          rate: 0,
          description: "Zero-rated or tax-exempt supply",
        },
      ],
      paymentMethods: [
        { id: "pm-cash", code: "CASH", name: "Cash", nameAr: "نقدي", feePercent: 0, isDefault: true },
        { id: "pm-bank", code: "BANK_TRANSFER", name: "Bank Transfer", nameAr: "تحويل بنكي", feePercent: 0, isDefault: false },
        { id: "pm-card", code: "CARD", name: "Card / POS", nameAr: "بطاقة / POS", feePercent: 1.5, isDefault: false },
        { id: "pm-cheque", code: "CHEQUE", name: "Cheque", nameAr: "شيك", feePercent: 0, isDefault: false },
      ],
    };
  }

  return COUNTRY_ZONE_PRESETS[0];
}

export function inferCountryFromCurrency(currency?: string | null): CountryZonePreset {
  const cur = (currency || "SAR").trim().toUpperCase();
  return (
    COUNTRY_ZONE_PRESETS.find((c) => c.currency === cur) ?? COUNTRY_ZONE_PRESETS[0]
  );
}

export function readWorkspaceCountryProfile(
  rawSystem: unknown,
  fallbackCurrency?: string | null
): CountryZonePreset {
  const root =
    rawSystem && typeof rawSystem === "object" && !Array.isArray(rawSystem)
      ? (rawSystem as Record<string, unknown>)
      : {};
  const bd =
    root.businessDetails && typeof root.businessDetails === "object"
      ? (root.businessDetails as Record<string, unknown>)
      : {};
  const sub =
    root.subscription && typeof root.subscription === "object"
      ? (root.subscription as Record<string, unknown>)
      : {};
  const cp =
    root.countryProfile && typeof root.countryProfile === "object"
      ? (root.countryProfile as Record<string, unknown>)
      : {};

  const explicitCode =
    (typeof cp.countryCode === "string" && cp.countryCode.trim()) ||
    (typeof bd.country === "string" && bd.country.trim()) ||
    (typeof sub.countryCode === "string" && sub.countryCode.trim()) ||
    "";

  if (explicitCode) {
    if (
      !cp.countryCode &&
      !bd.country &&
      fallbackCurrency &&
      fallbackCurrency.trim().toUpperCase() === "INR"
    ) {
      return getCountryPreset("IN");
    }
    return getCountryPreset(explicitCode);
  }

  if (fallbackCurrency) {
    return inferCountryFromCurrency(fallbackCurrency);
  }

  return getCountryPreset("SA");
}
