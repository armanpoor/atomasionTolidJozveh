import React, { useMemo } from 'react';
import { formatLatexMathToUnicode, renderLatexToHtml } from '../lib/mathRenderer';

interface MathFormulaProps {
  expr: string;
  displayMode?: boolean;
  className?: string;
}

export const MathFormula: React.FC<MathFormulaProps> = ({
  expr,
  displayMode = false,
  className = '',
}) => {
  const rendered = useMemo(() => renderLatexToHtml(expr, displayMode), [expr, displayMode]);

  if (displayMode) {
    if (!rendered.ok) {
      return (
        <span
          dir="ltr"
          className={`block my-3.5 overflow-x-auto rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF8F4] dark:bg-[#0F141C] px-4 py-3 text-center font-mono text-[13px] font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5] [unicode-bidi:isolate] ${className}`}
        >
          {formatLatexMathToUnicode(expr)}
        </span>
      );
    }

    return (
      <span
        dir="ltr"
        className={`block my-3.5 overflow-x-auto rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF8F4] dark:bg-[#0F141C] px-4 py-3 text-center text-[#1E3A5F] dark:text-[#7EB3F5] [unicode-bidi:isolate] ${className}`}
        // Safe: katex.renderToString runs with trust:false and generates deterministic math HTML only
        dangerouslySetInnerHTML={{ __html: rendered.html }}
      />
    );
  }

  if (!rendered.ok) {
    return (
      <span
        dir="ltr"
        className={`mx-0.5 inline-block rounded border border-[#E6E0D5] dark:border-[#263142] bg-[#F7F4EE] dark:bg-[#1C2532] px-1.5 py-0.5 font-mono text-[12px] font-semibold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5] [unicode-bidi:isolate] ${className}`}
      >
        {formatLatexMathToUnicode(expr)}
      </span>
    );
  }

  return (
    <span
      dir="ltr"
      className={`mx-0.5 inline-block align-baseline text-[1.03em] text-[#1E3A5F] dark:text-[#7EB3F5] [unicode-bidi:isolate] ${className}`}
      // Safe: katex.renderToString runs with trust:false and generates deterministic math HTML only
      dangerouslySetInnerHTML={{ __html: rendered.html }}
    />
  );
};
