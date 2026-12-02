import type { CalloutVariant } from './bookTypes.ts';

export interface CalloutThemeSpec {
  variant: CalloutVariant;
  labelFa: string;
  subtitleFa: string;
  /** Tailwind classes for BookPreview on-screen editorial frame */
  outerBorderClass: string;
  bodyBgClass: string;
  headerBgClass: string;
  headerBorderClass: string;
  iconBgClass: string;
  accentTextClass: string;
  kickerTextClass: string;
  /** Exact hex colors (without #) for Word (.docx) matching framed callouts */
  docxBorderHex: string;
  docxHeaderBgHex: string;
  docxBodyBgHex: string;
  docxAccentHex: string;
  docxDividerHex: string;
}

/**
 * Distinct, curated editorial color themes for each callout box type.
 * Shared across both BookPreview (HTML/Tailwind) and docxGenerator (Microsoft Word)
 * so every frame looks crisp, distinct, and publication-grade.
 */
export const CALLOUT_THEMES: Record<CalloutVariant, CalloutThemeSpec> = {
  warning: {
    variant: 'warning',
    labelFa: 'هشدار و قانون طلایی',
    subtitleFa: 'الزام ایمنی و نکته بحرانی',
    outerBorderClass: 'border-[#DFAFA4] dark:border-[#6B2F28]',
    bodyBgClass: 'bg-[#FFF9F7] dark:bg-[#241515]',
    headerBgClass: 'bg-[#FCEAE5] dark:bg-[#311A19]',
    headerBorderClass: 'border-[#ECC6BC] dark:border-[#5C2924]',
    iconBgClass: 'bg-[#F8D8CF] dark:bg-[#4A201D] text-[#9A2C14] dark:text-[#FCA5A5]',
    accentTextClass: 'text-[#8F240E] dark:text-[#FCA5A5]',
    kickerTextClass: 'text-[#A83820] dark:text-[#F87171]',
    docxBorderHex: 'DFAFA4',
    docxHeaderBgHex: 'FCEAE5',
    docxBodyBgHex: 'FFF9F7',
    docxAccentHex: '8F240E',
    docxDividerHex: 'ECC6BC',
  },
  engineering: {
    variant: 'engineering',
    labelFa: 'نکته مهندسی و کارگاهی',
    subtitleFa: 'تجربه عملی و استاندارد فنی',
    outerBorderClass: 'border-[#DFC690] dark:border-[#664D1E]',
    bodyBgClass: 'bg-[#FFFDF6] dark:bg-[#231C11]',
    headerBgClass: 'bg-[#FAF0D4] dark:bg-[#2E2414]',
    headerBorderClass: 'border-[#EBD5A3] dark:border-[#523E19]',
    iconBgClass: 'bg-[#F3E1B2] dark:bg-[#473515] text-[#7C4706] dark:text-[#FCD34D]',
    accentTextClass: 'text-[#744005] dark:text-[#FCD34D]',
    kickerTextClass: 'text-[#92580E] dark:text-[#FBBF24]',
    docxBorderHex: 'DFC690',
    docxHeaderBgHex: 'FAF0D4',
    docxBodyBgHex: 'FFFDF6',
    docxAccentHex: '744005',
    docxDividerHex: 'EBD5A3',
  },
  concept: {
    variant: 'concept',
    labelFa: 'مبانی علمی و پیش‌نیاز',
    subtitleFa: 'توضیح مفهومی و پایه علمی',
    outerBorderClass: 'border-[#B5CAE4] dark:border-[#2C476B]',
    bodyBgClass: 'bg-[#F8FBFF] dark:bg-[#131E2D]',
    headerBgClass: 'bg-[#E7F0FA] dark:bg-[#19293F]',
    headerBorderClass: 'border-[#CBDCF0] dark:border-[#263F5E]',
    iconBgClass: 'bg-[#D3E3F5] dark:bg-[#223957] text-[#1B3B66] dark:text-[#93C5FD]',
    accentTextClass: 'text-[#18355C] dark:text-[#93C5FD]',
    kickerTextClass: 'text-[#2B5284] dark:text-[#60A5FA]',
    docxBorderHex: 'B5CAE4',
    docxHeaderBgHex: 'E7F0FA',
    docxBodyBgHex: 'F8FBFF',
    docxAccentHex: '18355C',
    docxDividerHex: 'CBDCF0',
  },
  qa: {
    variant: 'qa',
    labelFa: 'پرسش و پاسخ کارگاهی',
    subtitleFa: 'پاسخ کاربردی به سوالات متداول',
    outerBorderClass: 'border-[#AED2BE] dark:border-[#1F5439]',
    bodyBgClass: 'bg-[#F6FCF8] dark:bg-[#102219]',
    headerBgClass: 'bg-[#E4F4EB] dark:bg-[#152E21]',
    headerBorderClass: 'border-[#C6E3D2] dark:border-[#1E4731]',
    iconBgClass: 'bg-[#CCE8D8] dark:bg-[#1A402C] text-[#124E32] dark:text-[#6EE7B7]',
    accentTextClass: 'text-[#10472D] dark:text-[#6EE7B7]',
    kickerTextClass: 'text-[#1F6A47] dark:text-[#34D399]',
    docxBorderHex: 'AED2BE',
    docxHeaderBgHex: 'E4F4EB',
    docxBodyBgHex: 'F6FCF8',
    docxAccentHex: '10472D',
    docxDividerHex: 'C6E3D2',
  },
  revision: {
    variant: 'revision',
    labelFa: 'اصلاحیه و تدقیق علمی',
    subtitleFa: 'به‌روزرسانی و رفع ابهام فنی',
    outerBorderClass: 'border-[#C8B7E4] dark:border-[#493275]',
    bodyBgClass: 'bg-[#FAF7FE] dark:bg-[#1C1629]',
    headerBgClass: 'bg-[#F0E8FA] dark:bg-[#251C38]',
    headerBorderClass: 'border-[#DCD0F0] dark:border-[#3E2A63]',
    iconBgClass: 'bg-[#E1D4F5] dark:bg-[#352457] text-[#521E9E] dark:text-[#C4B5FD]',
    accentTextClass: 'text-[#4C1A94] dark:text-[#C4B5FD]',
    kickerTextClass: 'text-[#6B33B8] dark:text-[#A78BFA]',
    docxBorderHex: 'C8B7E4',
    docxHeaderBgHex: 'F0E8FA',
    docxBodyBgHex: 'FAF7FE',
    docxAccentHex: '4C1A94',
    docxDividerHex: 'DCD0F0',
  },
  project: {
    variant: 'project',
    labelFa: 'نقشه راه و جمع‌بندی',
    subtitleFa: 'چک‌لیست اجرا و گام‌های عملی',
    outerBorderClass: 'border-[#A3CFD4] dark:border-[#1D5661]',
    bodyBgClass: 'bg-[#F5FCFC] dark:bg-[#102226]',
    headerBgClass: 'bg-[#E2F3F5] dark:bg-[#152E34]',
    headerBorderClass: 'border-[#C1E2E6] dark:border-[#1D4852]',
    iconBgClass: 'bg-[#C9E7EB] dark:bg-[#1B424B] text-[#0E525B] dark:text-[#67E8F9]',
    accentTextClass: 'text-[#0C4952] dark:text-[#67E8F9]',
    kickerTextClass: 'text-[#1B6A75] dark:text-[#22D3EE]',
    docxBorderHex: 'A3CFD4',
    docxHeaderBgHex: 'E2F3F5',
    docxBodyBgHex: 'F5FCFC',
    docxAccentHex: '0C4952',
    docxDividerHex: 'C1E2E6',
  },
  general: {
    variant: 'general',
    labelFa: 'یادداشت و نکته تکمیلی',
    subtitleFa: 'توضیح تکمیلی و نکته کلیدی',
    outerBorderClass: 'border-[#CFC7B8] dark:border-[#334155]',
    bodyBgClass: 'bg-[#FCFBF8] dark:bg-[#161D27]',
    headerBgClass: 'bg-[#F2EFE8] dark:bg-[#1C2532]',
    headerBorderClass: 'border-[#DFD8CA] dark:border-[#263142]',
    iconBgClass: 'bg-[#E5DFD2] dark:bg-[#253142] text-[#3F3A34] dark:text-[#CBD5E1]',
    accentTextClass: 'text-[#332E29] dark:text-[#E8ECF2]',
    kickerTextClass: 'text-[#615A52] dark:text-[#94A3B8]',
    docxBorderHex: 'CFC7B8',
    docxHeaderBgHex: 'F2EFE8',
    docxBodyBgHex: 'FCFBF8',
    docxAccentHex: '332E29',
    docxDividerHex: 'DFD8CA',
  },
};

export interface SpecialFrameThemeSpec {
  id: 'web_enrichment' | 'conflict_note' | 'equation' | 'figure' | 'chapter_meta' | 'suggestions';
  labelFa: string;
  outerBorderClass: string;
  bodyBgClass: string;
  headerBgClass: string;
  headerBorderClass: string;
  iconBgClass: string;
  accentTextClass: string;
  docxBorderHex: string;
  docxHeaderBgHex: string;
  docxBodyBgHex: string;
  docxAccentHex: string;
}

export const SPECIAL_FRAME_THEMES: Record<SpecialFrameThemeSpec['id'], SpecialFrameThemeSpec> = {
  web_enrichment: {
    id: 'web_enrichment',
    labelFa: 'تکمیل‌شده از وب (جستجوی گوگل)',
    outerBorderClass: 'border-[#C2B7E8] dark:border-[#433878]',
    bodyBgClass: 'bg-[#F9F7FE] dark:bg-[#1A162B]',
    headerBgClass: 'bg-[#ECE7FA] dark:bg-[#231D3B]',
    headerBorderClass: 'border-[#D7CEF2] dark:border-[#372D61]',
    iconBgClass: 'bg-[#DDD4F7] dark:bg-[#312659] text-[#4338CA] dark:text-[#A5B4FC]',
    accentTextClass: 'text-[#3730A3] dark:text-[#C7D2FE]',
    docxBorderHex: 'C2B7E8',
    docxHeaderBgHex: 'ECE7FA',
    docxBodyBgHex: 'F9F7FE',
    docxAccentHex: '3730A3',
  },
  conflict_note: {
    id: 'conflict_note',
    labelFa: 'مقایسه دو روایت منبع (تناقض حفظ‌شده)',
    outerBorderClass: 'border-[#E2B4AA] dark:border-[#6B2F28]',
    bodyBgClass: 'bg-[#FFF8F6] dark:bg-[#241515]',
    headerBgClass: 'bg-[#FCE7E2] dark:bg-[#311A19]',
    headerBorderClass: 'border-[#EEC6BC] dark:border-[#5C2924]',
    iconBgClass: 'bg-[#F8D4CB] dark:bg-[#4A201D] text-[#9A3412] dark:text-[#FCA5A5]',
    accentTextClass: 'text-[#9A3412] dark:text-[#FCA5A5]',
    docxBorderHex: 'E2B4AA',
    docxHeaderBgHex: 'FCE7E2',
    docxBodyBgHex: 'FFF8F6',
    docxAccentHex: '9A3412',
  },
  equation: {
    id: 'equation',
    labelFa: 'رابطه و فرمول فنی',
    outerBorderClass: 'border-[#C7D0DC] dark:border-[#2C3E55]',
    bodyBgClass: 'bg-[#F8FAFC] dark:bg-[#141C27]',
    headerBgClass: 'bg-[#EDF2F7] dark:bg-[#1B2636]',
    headerBorderClass: 'border-[#D6DFE9] dark:border-[#28384D]',
    iconBgClass: 'bg-[#DCE5F0] dark:bg-[#23344A] text-[#1E3A5F] dark:text-[#7EB3F5]',
    accentTextClass: 'text-[#1E3A5F] dark:text-[#7EB3F5]',
    docxBorderHex: 'C7D0DC',
    docxHeaderBgHex: 'EDF2F7',
    docxBodyBgHex: 'F8FAFC',
    docxAccentHex: '1E3A5F',
  },
  figure: {
    id: 'figure',
    labelFa: 'پیشنهاد تصویر یا نمودار',
    outerBorderClass: 'border-[#B9CCE0] dark:border-[#2B4362]',
    bodyBgClass: 'bg-[#F7FAFD] dark:bg-[#131D2B]',
    headerBgClass: 'bg-[#E9F1F9] dark:bg-[#19283B]',
    headerBorderClass: 'border-[#D0DFEE] dark:border-[#263C57]',
    iconBgClass: 'bg-[#D6E5F4] dark:bg-[#213651] text-[#1E3A5F] dark:text-[#93C5FD]',
    accentTextClass: 'text-[#1E3A5F] dark:text-[#93C5FD]',
    docxBorderHex: 'B9CCE0',
    docxHeaderBgHex: 'E9F1F9',
    docxBodyBgHex: 'F7FAFD',
    docxAccentHex: '1E3A5F',
  },
  chapter_meta: {
    id: 'chapter_meta',
    labelFa: 'شناسنامه فصل',
    outerBorderClass: 'border-[#D7CFC0] dark:border-[#2D3A4D]',
    bodyBgClass: 'bg-[#FDFBF7] dark:bg-[#161D27]',
    headerBgClass: 'bg-[#F3EFE6] dark:bg-[#1C2532]',
    headerBorderClass: 'border-[#E2DACB] dark:border-[#263142]',
    iconBgClass: 'bg-[#E7E0D2] dark:bg-[#253245] text-[#1E3A5F] dark:text-[#7EB3F5]',
    accentTextClass: 'text-[#1E3A5F] dark:text-[#7EB3F5]',
    docxBorderHex: 'D7CFC0',
    docxHeaderBgHex: 'F3EFE6',
    docxBodyBgHex: 'FDFBF7',
    docxAccentHex: '1E3A5F',
  },
  suggestions: {
    id: 'suggestions',
    labelFa: 'پیشنهادهای جدول و تصویر آموزشی فصل',
    outerBorderClass: 'border-[#B8CFE0] dark:border-[#274663]',
    bodyBgClass: 'bg-[#F6FAFD] dark:bg-[#121E2B]',
    headerBgClass: 'bg-[#E6F1F8] dark:bg-[#18293B]',
    headerBorderClass: 'border-[#CADFEA] dark:border-[#243E57]',
    iconBgClass: 'bg-[#D3E6F3] dark:bg-[#1F3850] text-[#154A6B] dark:text-[#7DD3FC]',
    accentTextClass: 'text-[#154A6B] dark:text-[#7DD3FC]',
    docxBorderHex: 'B8CFE0',
    docxHeaderBgHex: 'E6F1F8',
    docxBodyBgHex: 'F6FAFD',
    docxAccentHex: '154A6B',
  },
};

export function getCalloutTheme(variant: CalloutVariant): CalloutThemeSpec {
  return CALLOUT_THEMES[variant] || CALLOUT_THEMES.concept;
}
