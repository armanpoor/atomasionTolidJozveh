import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface ThemeToggleButtonProps {
  variant?: 'segmented' | 'compact';
  className?: string;
}

export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({
  variant = 'compact',
  className = '',
}) => {
  const { theme, isDark, setTheme, toggleTheme } = useTheme();

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label="انتخاب حالت روز یا شب"
        data-testid="theme-segmented-toggle"
        className={`inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-[#D8D2C5] dark:border-[#263142] bg-[#F2EFE8] dark:bg-[#161D27] p-1 ${className}`}
      >
        <button
          type="button"
          onClick={() => setTheme('light')}
          aria-pressed={!isDark}
          data-testid="theme-mode-light"
          title="حالت روز (تم روشن)"
          className={`inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
            !isDark
              ? 'bg-white text-[#1E3A5F] shadow-xs'
              : 'text-[#A8B3C5] hover:text-[#E8ECF2]'
          }`}
        >
          <Sun className="h-3.5 w-3.5 shrink-0 text-[#D97706]" />
          <span>روز</span>
        </button>
        <button
          type="button"
          onClick={() => setTheme('dark')}
          aria-pressed={isDark}
          data-testid="theme-mode-dark"
          title="حالت شب (تم دارک)"
          className={`inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
            isDark
              ? 'bg-[#253245] text-[#E8ECF2] shadow-xs'
              : 'text-[#57534E] hover:text-[#1A1816]'
          }`}
        >
          <Moon className="h-3.5 w-3.5 shrink-0 text-[#7EB3F5]" />
          <span>شب</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      data-testid="theme-toggle-button"
      data-theme={theme}
      aria-pressed={isDark}
      aria-label={isDark ? 'تغییر به حالت روز (روشن)' : 'تغییر به حالت شب (دارک)'}
      title={isDark ? 'تغییر به حالت روز' : 'تغییر به حالت شب (دارک)'}
      className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8D2C5] dark:border-[#2C3A4E] bg-white dark:bg-[#1A2332] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] transition-colors hover:bg-[#F5F2EB] dark:hover:bg-[#233044] cursor-pointer ${className}`}
    >
      {isDark ? (
        <>
          <Sun className="h-4 w-4 shrink-0 text-[#FBBF24]" />
          <span className="hidden sm:inline">حالت روز</span>
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 shrink-0 text-[#1E3A5F]" />
          <span className="hidden sm:inline">حالت شب</span>
        </>
      )}
    </button>
  );
};
