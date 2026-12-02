import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatLatexMathToUnicode,
  isValidInlineMathCandidate,
  normalizeLatexForKatex,
  renderLatexToHtml,
} from './mathRenderer.ts';

describe('Math Renderer (KaTeX + Pandoc Normalization + DOCX Unicode Fallback)', () => {
  it('1. renders the nested Mach Index formula from Vol 10 Lesson 17 cleanly via KaTeX without raw \\frac', () => {
    const machFormula =
      'Z = \\left( \\frac{A_{\\text{piston}}}{A_{\\text{valve}}} \\right) \\cdot \\frac{U_{p}}{c_{s}} = \\left( \\frac{\\frac{\\pi}{4}B^{2}}{N_{v} \\cdot \\pi \\cdot D_{v} \\cdot L_{\\text{lift}}} \\right) \\cdot \\frac{S \\cdot \\text{RPM}}{30 \\cdot c_{s}}';

    const rendered = renderLatexToHtml(machFormula, true);
    assert.equal(rendered.ok, true);
    assert.ok(rendered.html.includes('katex-display'), 'Should render KaTeX display math HTML');
    assert.ok(rendered.html.includes('mfrac'), 'Should render stacked fraction elements');
    const visibleHtml = rendered.html.split('<span class="katex-html"')[1] || '';
    assert.equal(visibleHtml.includes('\\frac'), false, 'Visible KaTeX HTML must not leak raw \\frac');

    const unicodeFallback = formatLatexMathToUnicode(machFormula);
    assert.equal(unicodeFallback.includes('\\frac'), false, 'Unicode fallback must not leak \\frac');
    assert.equal(unicodeFallback.includes('\\cdot'), false, 'Unicode fallback must not leak \\cdot');
    assert.ok(unicodeFallback.includes('A_piston') && unicodeFallback.includes('A_valve'));
  });

  it('2. fixes Pandoc dropped-backslash artifacts, escaped underscores, and unbraced multi-letter subscripts', () => {
    const cases = [
      { raw: '$$Δheta=nimesf$$', expectSub: '\\Delta \\theta=n \\times f' },
      { raw: '$$N\\_{RPM}=10imesN\\_{axis}$$', expectSub: 'N_{RPM}=10 \\times N_{axis}' },
      { raw: '$$A_piston / A_valve$$', expectSub: 'A_{\\text{piston}}' },
      { raw: '$t_e = \\text{rk\\\\\\_w} \\times \\text{KRKTE}$', expectSub: '\\text{rk\\_w}' },
      { raw: '$(160 \\times 0.375) - 23.6 = \\mathbf{36.4^\\circ\\text{BTDC}}$', expectSub: '\\mathbf{36.4^\\circ\\text{BTDC}}' },
      { raw: 'CF\\_{\\text{SAE}} = 1.18 \\times \\left\\[ \\frac{990}{P_d} \\right\\]', expectSub: '\\left[' },
    ];

    for (const c of cases) {
      const norm = normalizeLatexForKatex(c.raw);
      assert.ok(norm.includes(c.expectSub), `Expected "${norm}" to include "${c.expectSub}"`);
      const res = renderLatexToHtml(c.raw, true);
      assert.equal(res.ok, true, `KaTeX failed on "${c.raw}" -> "${norm}"`);
      assert.equal(res.html.includes('katex-error'), false, `Unexpected KaTeX error on "${c.raw}"`);
    }
  });

  it('3. handles inline math candidates while rejecting currency dollar spans', () => {
    assert.equal(isValidInlineMathCandidate('A_{\\text{valve}}'), true);
    assert.equal(isValidInlineMathCandidate('c_{s} \\approx 345\\text{~m/s}'), true);
    assert.equal(isValidInlineMathCandidate('Z \\geq 0.55'), true);
    assert.equal(isValidInlineMathCandidate('150'), true);

    // Currency like "$0.10 / $0.50" or "$10 - $20"
    assert.equal(isValidInlineMathCandidate('0.10 / '), false);
    assert.equal(isValidInlineMathCandidate('0.10-'), false);
    assert.equal(isValidInlineMathCandidate(' spaced '), false);
  });
});
