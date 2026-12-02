import katex from 'katex';

/**
 * Balanced-brace argument replacer for LaTeX commands like \frac{a}{b}, \sqrt{x}, \text{...}.
 * Handles arbitrarily nested `{...}` braces cleanly so expressions like
 * `\frac{\frac{\pi}{4}B^{2}}{N_{v} \cdot \pi \cdot D_{v} \cdot L_{\text{lift}}}` never break.
 */
function replaceLatexCommand2Args(
  input: string,
  command: string,
  formatter: (arg1: string, arg2: string) => string
): string {
  let out = input;
  let guard = 0;
  while (guard < 24) {
    const idx = out.indexOf(command);
    if (idx === -1) break;
    // Ensure command boundary (not a prefix of a longer command like \fracx)
    const afterCmd = idx + command.length;
    if (afterCmd < out.length && /[A-Za-z]/.test(out[afterCmd])) {
      // Skip past this occurrence by breaking into prefix + rest
      const head = out.slice(0, afterCmd);
      const tail = replaceLatexCommand2Args(out.slice(afterCmd), command, formatter);
      return head + tail;
    }

    let pos = afterCmd;
    while (pos < out.length && /\s/.test(out[pos])) pos += 1;
    if (out[pos] !== '{') {
      const head = out.slice(0, afterCmd);
      const tail = replaceLatexCommand2Args(out.slice(afterCmd), command, formatter);
      return head + tail;
    }

    const arg1Start = pos + 1;
    let depth = 1;
    pos += 1;
    while (pos < out.length && depth > 0) {
      if (out[pos] === '{' && out[pos - 1] !== '\\') depth += 1;
      else if (out[pos] === '}' && out[pos - 1] !== '\\') depth -= 1;
      pos += 1;
    }
    if (depth !== 0) break;
    const arg1 = out.slice(arg1Start, pos - 1);

    while (pos < out.length && /\s/.test(out[pos])) pos += 1;
    if (out[pos] !== '{') break;
    const arg2Start = pos + 1;
    depth = 1;
    pos += 1;
    while (pos < out.length && depth > 0) {
      if (out[pos] === '{' && out[pos - 1] !== '\\') depth += 1;
      else if (out[pos] === '}' && out[pos - 1] !== '\\') depth -= 1;
      pos += 1;
    }
    if (depth !== 0) break;
    const arg2 = out.slice(arg2Start, pos - 1);

    out = out.slice(0, idx) + formatter(arg1, arg2) + out.slice(pos);
    guard += 1;
  }
  return out;
}

function replaceLatexCommand1Arg(
  input: string,
  command: string,
  formatter: (arg1: string) => string
): string {
  let out = input;
  let guard = 0;
  while (guard < 40) {
    const idx = out.indexOf(command);
    if (idx === -1) break;
    const afterCmd = idx + command.length;
    if (afterCmd < out.length && /[A-Za-z]/.test(out[afterCmd])) {
      const head = out.slice(0, afterCmd);
      const tail = replaceLatexCommand1Arg(out.slice(afterCmd), command, formatter);
      return head + tail;
    }

    let pos = afterCmd;
    while (pos < out.length && /\s/.test(out[pos])) pos += 1;
    if (out[pos] !== '{') {
      const head = out.slice(0, afterCmd);
      const tail = replaceLatexCommand1Arg(out.slice(afterCmd), command, formatter);
      return head + tail;
    }

    const argStart = pos + 1;
    let depth = 1;
    pos += 1;
    while (pos < out.length && depth > 0) {
      if (out[pos] === '{' && out[pos - 1] !== '\\') depth += 1;
      else if (out[pos] === '}' && out[pos - 1] !== '\\') depth -= 1;
      pos += 1;
    }
    if (depth !== 0) break;
    const arg = out.slice(argStart, pos - 1);

    out = out.slice(0, idx) + formatter(arg) + out.slice(pos);
    guard += 1;
  }
  return out;
}

/**
 * Strips outer math delimiters ($$...$$, $...$, \[...\], \(...\), $`...`$).
 */
export function unwrapMathDelimiters(rawExpr: string): string {
  let expr = (rawExpr || '').trim();
  if (expr.startsWith('$$') && expr.endsWith('$$') && expr.length >= 4) {
    expr = expr.slice(2, -2).trim();
  } else if (expr.startsWith('$`') && expr.endsWith('`$') && expr.length >= 4) {
    expr = expr.slice(2, -2).trim();
  } else if (expr.startsWith('$') && expr.endsWith('$') && expr.length >= 2) {
    expr = expr.slice(1, -1).trim();
  } else if (expr.startsWith('\\[') && expr.endsWith('\\]') && expr.length >= 4) {
    expr = expr.slice(2, -2).trim();
  } else if (expr.startsWith('\\(') && expr.endsWith('\\)') && expr.length >= 4) {
    expr = expr.slice(2, -2).trim();
  }
  return expr;
}

/**
 * Normalizes Pandoc / DOCX / Markdown math artifacts into clean, valid LaTeX for KaTeX.
 */
export function normalizeLatexForKatex(rawExpr: string): string {
  let expr = unwrapMathDelimiters(rawExpr);
  if (!expr) return '';

  // Clean invisible directional & non-breaking space artifacts from Pandoc/Word
  expr = expr
    .replace(/[\u200b\u200e\u200f\ufeff]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\u200c/g, '');

  // Fix Pandoc DOCX-to-Markdown dropped-backslash-\t artifacts (\theta -> heta, \times -> imes)
  expr = expr
    .replace(/Δheta\b/g, '\\Delta \\theta')
    .replace(/\\Delta\s*heta\b/g, '\\Delta \\theta')
    .replace(/\bheta\b/g, '\\theta')
    .replace(/(?<!\\)([A-Za-z0-9)\]}])\s*imes\s*([A-Za-z0-9(\[{])/g, '$1 \\times $2');

  // Fix Pandoc-escaped subscript underscores (e.g. A\_{valve}, rk\\\_w -> rk_w)
  expr = expr
    .replace(/\\+_/g, '_')
    .replace(/\\left\\\[/g, '\\left[')
    .replace(/\\right\\\]/g, '\\right]');

  // Normalize \overset{˙}{X} or \overset{.}{X} -> \dot{X}
  expr = expr.replace(/\\overset\{[˙.]\}\{([A-Za-z])\}/g, '\\dot{$1}');

  // Ensure standard math operators like min/max/log/ln use TeX upright form when followed by \left( or (
  expr = expr.replace(/(?<![\\A-Za-z])(min|max|sin|cos|tan|log|ln)(?=\s*(?:\\left)?\()/g, '\\$1');

  // Protect \text{...}, \mathrm{...}, \mathbf{...} segments so Unicode symbol conversion
  // does not inject math-mode commands like ^\circ inside text mode, and escape bare _ inside \text{...}
  const textTokens: string[] = [];
  const protectTextCmd = (cmd: string) => {
    expr = replaceLatexCommand1Arg(expr, cmd, (arg) => {
      const safeArg =
        cmd === '\\text' || cmd === '\\textbf'
          ? arg.replace(/\\*_/g, '\\_').replace(/~/g, ' ')
          : arg;
      const token = `@@TEXT_TOK_${textTokens.length}@@`;
      textTokens.push(`${cmd}{${safeArg}}`);
      return token;
    });
  };
  protectTextCmd('\\text');
  protectTextCmd('\\textbf');
  protectTextCmd('\\mathrm');
  protectTextCmd('\\mathbf');

  // Fix unbraced multi-letter subscripts like A_piston or A_valve -> A_{\text{piston}}
  expr = expr.replace(/(?<![\\A-Za-z])([A-Za-z0-9])_([A-Za-z]{2,})(?![A-Za-z{])/g, '$1_{\\text{$2}}');

  // Convert Unicode operators & Greek letters in math mode into clean KaTeX LaTeX
  expr = expr
    .replace(/\^\s*°/g, '^\\circ')
    .replace(/°/g, '^\\circ')
    .replace(/×/g, ' \\times ')
    .replace(/÷/g, ' \\div ')
    .replace(/·/g, ' \\cdot ')
    .replace(/≈/g, ' \\approx ')
    .replace(/≤/g, ' \\le ')
    .replace(/≥/g, ' \\ge ')
    .replace(/≠/g, ' \\ne ')
    .replace(/±/g, ' \\pm ')
    .replace(/→/g, ' \\to ')
    .replace(/←/g, ' \\leftarrow ')
    .replace(/⟹/g, ' \\Longrightarrow ')
    .replace(/⇒/g, ' \\implies ')
    .replace(/Δ/g, '\\Delta ')
    .replace(/θ/g, '\\theta ')
    .replace(/ω/g, '\\omega ')
    .replace(/α/g, '\\alpha ')
    .replace(/γ/g, '\\gamma ')
    .replace(/φ/g, '\\phi ')
    .replace(/τ/g, '\\tau ')
    .replace(/λ/g, '\\lambda ')
    .replace(/π/g, '\\pi ')
    .replace(/μ/g, '\\mu ')
    .replace(/η/g, '\\eta ')
    .replace(/ρ/g, '\\rho ')
    .replace(/δ/g, '\\delta ')
    .replace(/Ω/g, '\\Omega ');

  // Restore protected \text / \mathrm / \mathbf tokens in reverse order (handles nested \mathbf{...\text{...}})
  for (let idx = textTokens.length - 1; idx >= 0; idx--) {
    expr = expr.replace(`@@TEXT_TOK_${idx}@@`, () => textTokens[idx]);
  }

  return expr.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Renders a LaTeX expression to HTML using KaTeX.
 * Always tries strict parsing first, then permissive mode, and reports `ok: false` only if unrenderable.
 */
export function renderLatexToHtml(
  rawExpr: string,
  displayMode: boolean
): { html: string; ok: boolean; normalizedLatex: string } {
  const normalized = normalizeLatexForKatex(rawExpr);
  if (!normalized) {
    return { html: '', ok: false, normalizedLatex: '' };
  }

  try {
    const html = katex.renderToString(normalized, {
      displayMode,
      throwOnError: true,
      strict: false,
      trust: false,
      output: 'htmlAndMathml',
    });
    return { html, ok: true, normalizedLatex: normalized };
  } catch {
    try {
      const html = katex.renderToString(normalized, {
        displayMode,
        throwOnError: false,
        strict: false,
        trust: false,
        output: 'htmlAndMathml',
      });
      return { html, ok: true, normalizedLatex: normalized };
    } catch {
      return { html: '', ok: false, normalizedLatex: normalized };
    }
  }
}

/**
 * Determines whether a `$...$` capture is genuinely inline LaTeX math (vs. currency like `$0.10 / $0.50` or `Mode $06`).
 */
export function isValidInlineMathCandidate(inner: string): boolean {
  if (!inner || inner.length > 260) return false;
  // Standard LaTeX inline math does not start or end with whitespace
  if (/^\s|\s$/.test(inner)) return false;
  // Reject currency ranges or fragments ending with arithmetic operator (e.g. "$0.10 / $0.50" or "$10-$20")
  if (/^\d[\d.,]*\s*[\/\-+]\s*$/.test(inner)) return false;
  // Reject lone currency digits with comma/dot and nothing else math-like? No, "$150$" in dyno2 IS valid inline math!
  // Reject hex/currency like "$06" ONLY if preceded by "Mode " — handled by regex / tokenizer boundary.
  return true;
}

/**
 * Normalizes LaTeX / Pandoc math expressions into clean, readable Unicode mathematical typography
 * for plain-text / Word (.docx) contexts and graceful non-HTML fallback.
 * Uses balanced-brace parsing so nested `\frac{\frac{\pi}{4}B^2}{...}` never leaves raw `\frac`.
 */
export function formatLatexMathToUnicode(rawExpr: string): string {
  let expr = unwrapMathDelimiters(rawExpr);
  if (!expr) return '';

  expr = expr
    .replace(/[\u200b\u200e\u200f\ufeff]/g, '')
    .replace(/\u00a0/g, ' ');

  // Fix Pandoc DOCX-to-Markdown dropped-backslash-\t artifacts (\theta -> heta, \times -> imes)
  expr = expr
    .replace(/Δheta\b/g, 'Δθ')
    .replace(/\\Delta\s*heta\b/g, 'Δθ')
    .replace(/\bheta\b/g, 'θ')
    .replace(/(?<!\\)([A-Za-z0-9)\]}])\s*imes\s*([A-Za-z0-9(\[{])/g, '$1 × $2');

  // Unescape \_ before parsing _{...} subscripts
  expr = expr.replace(/\\_/g, '_');

  // Strip LaTeX \left and \right sizing delimiters & dot derivatives
  expr = expr
    .replace(/\\left([(\[|])/g, '$1')
    .replace(/\\right([)\]|])/g, '$1')
    .replace(/\\overset\{[˙.]\}\{([A-Za-z])\}/g, '$1̇')
    .replace(/\\dot\{([A-Za-z])\}/g, '$1̇');

  // Expand \text{...}, \textbf{...}, \mathrm{...}, \mathbf{...} FIRST so nested \frac arguments become clean
  expr = replaceLatexCommand1Arg(expr, '\\text', (arg) => arg.replace(/~/g, ' '));
  expr = replaceLatexCommand1Arg(expr, '\\textbf', (arg) => arg.replace(/~/g, ' '));
  expr = replaceLatexCommand1Arg(expr, '\\mathrm', (arg) => arg);
  expr = replaceLatexCommand1Arg(expr, '\\mathbf', (arg) => arg);

  // Expand \sqrt{...} and nested \frac{...}{...} using balanced-brace parser
  expr = replaceLatexCommand1Arg(expr, '\\sqrt', (arg) => `√(${arg})`);
  expr = replaceLatexCommand2Args(expr, '\\frac', (num, den) => {
    const cleanNum = num.trim();
    const cleanDen = den.trim();
    const fmtNum = /[+\-×·/\s]/.test(cleanNum) ? `(${cleanNum})` : cleanNum;
    const fmtDen = /[+\-×·/\s]/.test(cleanDen) ? `(${cleanDen})` : cleanDen;
    return `${fmtNum} / ${fmtDen}`;
  });

  // Convert common LaTeX commands to crisp mathematical Unicode
  expr = expr
    .replace(/\\times/g, ' × ')
    .replace(/×/g, ' × ')
    .replace(/\\div/g, ' ÷ ')
    .replace(/\\cdot/g, ' · ')
    .replace(/\\approx/g, ' ≈ ')
    .replace(/\\leq|\\le\b/g, ' ≤ ')
    .replace(/\\geq|\\ge\b/g, ' ≥ ')
    .replace(/\\neq|\\ne\b/g, ' ≠ ')
    .replace(/\\pm/g, ' ± ')
    .replace(/\\Longrightarrow/g, ' ⟹ ')
    .replace(/\\implies/g, ' ⇒ ')
    .replace(/\\rightarrow|\\to\b/g, ' → ')
    .replace(/\\leftarrow/g, ' ← ')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\delta/g, 'δ')
    .replace(/\\theta/g, 'θ')
    .replace(/\\omega/g, 'ω')
    .replace(/\\alpha/g, 'α')
    .replace(/\\gamma/g, 'γ')
    .replace(/\\varphi|\\phi/g, 'φ')
    .replace(/\\tau/g, 'τ')
    .replace(/\\lambda/gi, 'λ')
    .replace(/\\pi/g, 'π')
    .replace(/\\mu/g, 'μ')
    .replace(/\\eta/g, 'η')
    .replace(/\\rho/g, 'ρ')
    .replace(/\\Omega/g, 'Ω')
    .replace(/\^\{\\circ\}/g, '°')
    .replace(/\\circ/g, '°')
    .replace(/\\,/g, ' ')
    .replace(/\\quad/g, '  ')
    .replace(/\\([%$#&{}])/g, '$1')
    .replace(/_\{([^{}]+)\}/g, '_$1')
    .replace(/\^\{([^{}]+)\}/g, '^$1')
    .replace(/~/g, ' ')
    .replace(/,(\S)/g, ', $1')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return expr;
}
