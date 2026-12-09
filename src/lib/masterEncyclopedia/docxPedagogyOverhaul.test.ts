import { describe, it, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  clearInMemoryMasterEncyclopediaStore,
  listMasterChapters,
  listMasterKnowledgeUnits,
  listMasterVolumes,
  setForceInMemoryMasterEncyclopedia,
} from '../../db/masterEncyclopediaRepository.ts';
import {
  ensureStarterReferenceVolumes,
  resetCollaborationStoreForTests,
} from '../../db/collaborationRepository.ts';
import {
  ensureStarterRichContentIngested,
  resetStarterRichIngestorCacheForTests,
} from './starterVolumesRichIngestor.ts';
import { ensureOfficialDynoEncyclopediaIngested } from './dynoEncyclopediaIngestor.ts';
import { ensureRemapAndProgrammersEncyclopediaIngested } from './remapAndProgrammersIngestor.ts';
import {
  auditAllEncyclopediaVolumesStructure,
  buildParsedBookForEncyclopedia,
  compileEncyclopediaToDocxBuffer,
} from './masterExporters.ts';
import type { ContentBlock } from '../bookTypes.ts';

function collectTextFromBlock(block: ContentBlock): string[] {
  const raw: Array<string | undefined> = (() => {
    switch (block.type) {
      case 'paragraph':
        return [block.text];
      case 'list':
        return block.items;
      case 'callout':
        return [block.title, ...block.paragraphs];
      case 'table':
        return [block.caption, ...block.headers, ...block.rows.flat()];
      case 'figure':
        return [block.caption, block.description, block.searchQuery];
      case 'image':
        return [block.caption];
      default:
        return [];
    }
  })();
  return raw.filter((s): s is string => typeof s === 'string');
}

describe('Zero-Loss Line-by-Line Word (.docx) Pedagogical Overhaul Across All 10 Volumes', () => {
  beforeEach(() => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCollaborationStoreForTests();
    resetStarterRichIngestorCacheForTests();
  });

  after(() => {
    setForceInMemoryMasterEncyclopedia(false);
  });

  it('audits zero outline-only chapters and verifies every single chapter across all 10 volumes has interactive pedagogy, visuals, tables, and zero Pandoc/mega-paragraph defects', async () => {
    await ensureStarterReferenceVolumes();
    await ensureStarterRichContentIngested();
    await ensureOfficialDynoEncyclopediaIngested();
    await ensureRemapAndProgrammersEncyclopediaIngested();

    const [volumes, chapters, units] = await Promise.all([
      listMasterVolumes(),
      listMasterChapters(),
      listMasterKnowledgeUnits(),
    ]);

    const audit = auditAllEncyclopediaVolumesStructure({ volumes, chapters, units });
    assert.equal(audit.totalVolumes, 10);
    assert.deepEqual(audit.missingVolumeNumbers, []);
    assert.equal(audit.outlineOnlyChapters, 0);
    for (const v of audit.volumes) {
      assert.equal(
        v.outlineOnlyChaptersCount,
        0,
        `Volume ${v.volumeNumber} (${v.title}) still has outline-only chapters`
      );
    }

    const combinedBookCorpus: string[] = [];

    for (const vol of volumes.sort((a, b) => a.volumeNumber - b.volumeNumber)) {
      const parsed = buildParsedBookForEncyclopedia({
        volumes,
        chapters,
        units,
        volumeId: vol.id,
      });

      assert.ok(parsed.chapters.length >= 1, `Volume ${vol.volumeNumber} should have >=1 chapters`);

      for (const ch of parsed.chapters) {
        assert.ok(
          ch.sections.length > 0,
          `Vol ${vol.volumeNumber} / ${ch.id} (${ch.title}) must have >=1 Heading 2 section`
        );

        const allBlocks = [...ch.introBlocks, ...ch.sections.flatMap((s) => s.blocks)];

        const hasTable = allBlocks.some((b) => b.type === 'table');
        const hasVisual = allBlocks.some(
          (b) =>
            b.type === 'image' ||
            b.type === 'figure' ||
            b.type === 'adaptive_visual' ||
            b.type === 'diagram'
        );
        const hasQa = allBlocks.some(
          (b) => b.type === 'callout' && (b.variant === 'qa' || /❓|پرسش و پاسخ/.test(b.title))
        );
        const hasChecklist = allBlocks.some(
          (b) =>
            (b.type === 'callout' &&
              (b.variant === 'engineering' || /⚙️|چک‌لیست|اصول ایمن/.test(b.title))) ||
            (b.type === 'list' && b.items.length >= 3)
        );
        const hasScenario = allBlocks.some(
          (b) =>
            b.type === 'callout' &&
            /💡|سناریوی واقعی|مثال عملی|مثال کارگاهی/.test(b.title)
        );
        const hasSummary = allBlocks.some(
          (b) =>
            b.type === 'callout' &&
            (b.variant === 'project' || /📘|جمع‌بندی/.test(b.title))
        );

        assert.ok(hasTable, `Vol ${vol.volumeNumber} / ${ch.id} missing TableBlock`);
        assert.ok(hasVisual, `Vol ${vol.volumeNumber} / ${ch.id} missing visual asset/figure`);
        assert.ok(hasQa, `Vol ${vol.volumeNumber} / ${ch.id} missing Q&A callout`);
        assert.ok(hasChecklist, `Vol ${vol.volumeNumber} / ${ch.id} missing actionable checklist`);
        assert.ok(hasScenario, `Vol ${vol.volumeNumber} / ${ch.id} missing real workshop scenario`);
        assert.ok(hasSummary, `Vol ${vol.volumeNumber} / ${ch.id} missing summary callout`);

        // Verify every embedded image is followed immediately by a contextual inspection guide
        const verifyBlockArrays = [ch.introBlocks, ...ch.sections.map((s) => s.blocks)];
        for (const arr of verifyBlockArrays) {
          for (let i = 0; i < arr.length; i++) {
            const blk = arr[i];
            if (blk.type === 'image') {
              const next = arr[i + 1];
              assert.ok(
                next &&
                  next.type === 'callout' &&
                  /راهنمای بررسی تصویر و پیوند با متن/.test(next.title),
                `Vol ${vol.volumeNumber} / ${ch.id}: Embedded image "${blk.caption}" must be followed by contextual inspection guide callout`
              );
            }
            if (blk.type === 'paragraph') {
              assert.ok(
                blk.text.length <= 480,
                `Vol ${vol.volumeNumber} / ${ch.id} has oversized prose block (${blk.text.length} chars): ${blk.text.slice(0, 80)}`
              );
              assert.ok(
                !/^>\s*/.test(blk.text),
                `Vol ${vol.volumeNumber} / ${ch.id} still has raw markdown blockquote marker`
              );
            }
            const texts = collectTextFromBlock(blk);
            for (const t of texts) {
              assert.ok(
                !/<span[^>]*dir=/i.test(t) && !/<!--/.test(t),
                `Vol ${vol.volumeNumber} / ${ch.id} leaked raw HTML/Pandoc comment: ${t.slice(0, 80)}`
              );
              assert.ok(
                !/(?<!\$)\$F\$(?!\$)/.test(t) && !/\\frac\{/.test(t),
                `Vol ${vol.volumeNumber} / ${ch.id} leaked raw LaTeX marker: ${t.slice(0, 80)}`
              );
              combinedBookCorpus.push(t);
            }
          }
        }
      }
    }

    const megaCorpus = combinedBookCorpus.join('\n');
    for (const requiredToken of [
      'TU5JP4',
      '60 Ω',
      '500 Ω/V',
      'P0171',
      'ME17.9.71',
      'WinOLS',
      '5252',
      'Valeo J34',
      'SIM2K',
      '5WP4.11',
      '9B00',
    ]) {
      assert.ok(
        megaCorpus.includes(requiredToken),
        `Zero-Loss check failed: missing technical token "${requiredToken}"`
      );
    }
  });

  it('compiles all 10 individual Word (.docx) booklets with RTL XML, BiDi marks, and embedded raster media', async () => {
    await ensureStarterReferenceVolumes();
    await ensureStarterRichContentIngested();
    await ensureOfficialDynoEncyclopediaIngested();
    await ensureRemapAndProgrammersEncyclopediaIngested();

    const [volumes, chapters, units] = await Promise.all([
      listMasterVolumes(),
      listMasterChapters(),
      listMasterKnowledgeUnits(),
    ]);

    for (const vol of volumes.sort((a, b) => a.volumeNumber - b.volumeNumber)) {
      const docxBytes = await compileEncyclopediaToDocxBuffer({
        volumes,
        chapters,
        units,
        volumeId: vol.id,
      });
      assert.ok(
        docxBytes.byteLength > 20_000,
        `Compiled .docx for Volume ${vol.volumeNumber} is too small (${docxBytes.byteLength} bytes)`
      );

      const zip = await JSZip.loadAsync(docxBytes);
      const docXml = await zip.file('word/document.xml')?.async('string');
      assert.ok(docXml, `Volume ${vol.volumeNumber} missing word/document.xml`);
      assert.ok(docXml.includes('<w:bidi/>'), `Volume ${vol.volumeNumber} missing RTL <w:bidi/>`);
      assert.ok(
        docXml.includes('<w:rtl w:val="0"/>'),
        `Volume ${vol.volumeNumber} missing BiDi <w:rtl w:val="0"/> run isolation`
      );

      const mediaFiles = Object.keys(zip.files).filter((f) => f.startsWith('word/media/'));
      assert.ok(
        mediaFiles.length >= 1,
        `Volume ${vol.volumeNumber} expected at least 1 embedded raster image in word/media/, got ${mediaFiles.length}`
      );
    }
  });
});
