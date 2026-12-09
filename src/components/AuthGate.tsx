import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  Loader2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ThemeToggleButton } from './ThemeToggleButton';

export const AuthGate: React.FC = () => {
  const { signInWithGoogle, enterGuestMode, signingIn, enteringGuest, authError } = useAuth();
  const [rulesOpen, setRulesOpen] = useState(false);
  const busy = signingIn || enteringGuest;

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#FAF9F6] dark:bg-[#0D1117] text-[#1A1816] dark:text-[#E8ECF2] flex flex-col justify-between px-4 py-6 sm:px-8"
    >
      {/* Minimal Header */}
      <header className="max-w-3xl w-full mx-auto flex items-center justify-between gap-4 border-b border-[#E5E2DC] dark:border-[#263142] pb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 shrink-0 rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </div>
          <h1 className="truncate text-sm sm:text-base font-extrabold text-[#1A1816] dark:text-[#E8ECF2] whitespace-nowrap">
            مراجع تخصصی خودرو
          </h1>
        </div>
        <ThemeToggleButton variant="segmented" />
      </header>

      {/* Calm, Centered Entry Card */}
      <main className="max-w-lg w-full mx-auto my-auto py-10">
        <div className="bg-white dark:bg-[#161D27] border border-[#D8D2C5] dark:border-[#2B3749] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-3 text-center">
            <p className="text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
              پایگاه دانش فنی خودرو · ECU · دیاگ · WinOLS 2.24
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1816] dark:text-[#E8ECF2] leading-snug text-balance">
              مطالعه مراجع تخصصی خودرو و افزودن دانش جدید
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A8B3C5] leading-7">
              وارد محیط تمیز مطالعه کتاب‌های مرجع شوید یا جزوات، PDF، فایل صوتی و نقشه‌های WinOLS
              خود را به دیتابیس تیمی بیفزایید.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FDF2F0] dark:bg-[#2D1616] border border-[#F5C6CB] dark:border-[#5C2626] text-[#9A3412] dark:text-[#FCA5A5] text-xs leading-6"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {/* 2 Clear Entry Actions */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={busy}
              className="w-full min-h-[48px] flex items-center justify-center gap-3 px-5 py-3 rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] hover:bg-[#162C49] dark:hover:bg-[#356CB8] text-white font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {signingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>در حال اتصال به حساب گوگل...</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 bg-white rounded-full p-0.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  <span>ورود با حساب گوگل</span>
                </>
              )}
            </button>

            <div className="relative flex items-center py-0.5">
              <div className="flex-1 border-t border-[#E5E2DC] dark:border-[#263142]" />
              <span className="px-3 text-[11px] text-[#78716C] dark:text-[#8E9BB0]">یا</span>
              <div className="flex-1 border-t border-[#E5E2DC] dark:border-[#263142]" />
            </div>

            <button
              type="button"
              onClick={() => void enterGuestMode()}
              disabled={busy}
              className="w-full min-h-[46px] flex items-center justify-center gap-2.5 px-5 py-2.5 rounded-xl border border-[#1E3A5F]/30 dark:border-[#7EB3F5]/35 bg-[#F5F8FC] dark:bg-[#152030] hover:bg-[#E8F0F8] dark:hover:bg-[#1F314A] text-[#1E3A5F] dark:text-[#7EB3F5] font-bold text-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {enteringGuest ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>در حال ورود به محیط مطالعه...</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span>ورود سریع به‌عنوان مهمان</span>
                </>
              )}
            </button>
          </div>

          {/* Collapsible Privacy & Automotive Rules Accordion */}
          <div className="border-t border-[#E5E2DC] dark:border-[#263142] pt-4">
            <button
              type="button"
              aria-expanded={rulesOpen}
              aria-controls="authgate-privacy-rules"
              data-testid="authgate-privacy-accordion-trigger"
              onClick={() => setRulesOpen((prev) => !prev)}
              className="w-full min-h-[40px] flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-xs font-semibold text-[#4A453F] dark:text-[#CBD5E1] hover:bg-[#FAF8F3] dark:hover:bg-[#1D2635] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                <span>جزئیات حریم خصوصی و قوانین فایل‌های خودرو</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 text-[#78716C] dark:text-[#8E9BB0] transition-transform duration-200 ${
                  rulesOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {rulesOpen && (
              <div
                id="authgate-privacy-rules"
                data-testid="authgate-automotive-notice"
                className="mt-2.5 rounded-xl border border-[#E5E2DC] dark:border-[#263142] bg-[#FAF8F3] dark:bg-[#131922] p-3.5 text-right"
              >
                <ul className="space-y-2 text-[11px] leading-5 text-[#57534E] dark:text-[#A8B3C5]">
                  <li>
                    <strong className="text-[#1A1816] dark:text-[#E8ECF2]">۱. صرفاً اسناد خودرو:</strong>{' '}
                    پلتفرم ویژه حوزه‌های تخصصی خودرو (مکانیک، برق، مالتی‌پلکس، دیاگ، ECU، ریمپ و
                    خودروهای هیبریدی/برقی) است.
                  </li>
                  <li>
                    <strong className="text-[#1A1816] dark:text-[#E8ECF2]">۲. غنی‌سازی ناشناس دانش فنی:</strong>{' '}
                    داده‌های فنی پس از حذف اطلاعات شخصی، تماس، پلاک و شماره شاسی به کتاب‌های مرجع
                    افزوده می‌شوند.
                  </li>
                  <li>
                    <strong className="text-[#1A1816] dark:text-[#E8ECF2]">۳. امنیت فایل‌های WinOLS و ECU:</strong>{' '}
                    فایل‌های <span className="font-mono">.ols / .kp</span> با متادیتای خودرو در
                    Google Drive دسته‌بندی می‌شوند و باینری‌های خام{' '}
                    <span className="font-mono">.bin / .ori / .mod</span> صرفاً در حافظه تحلیل و
                    پاک‌سازی می‌گردند.
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="max-w-3xl w-full mx-auto border-t border-[#E5E2DC] dark:border-[#263142] pt-4 text-center text-xs text-[#78716C] dark:text-[#8E9BB0]">
        پلتفرم مشارکتی دانش و مراجع تخصصی خودرو · همگام با Google Drive، Docs و Sheets
      </footer>
    </div>
  );
};
