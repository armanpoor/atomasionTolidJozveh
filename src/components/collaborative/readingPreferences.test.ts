import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_READER_PREFERENCES,
  extractChapterHeadings,
  getAdjacentChapters,
  getReaderCanvasSurfaceClasses,
  getReaderTypographyVars,
  loadReaderPreferences,
  saveReaderPreferences,
} from './readingPreferences';

test('reader preferences persist to and load from storage with sanitization', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  assert.deepEqual(loadReaderPreferences(mockStorage), DEFAULT_READER_PREFERENCES);

  saveReaderPreferences(
    {
      fontSize: 'xl',
      lineHeight: 'relaxed',
      lightPaper: 'sepia',
      darkPaper: 'soft_dark',
    },
    mockStorage
  );

  const loaded = loadReaderPreferences(mockStorage);
  assert.deepEqual(loaded, {
    fontSize: 'xl',
    lineHeight: 'relaxed',
    lightPaper: 'sepia',
    darkPaper: 'soft_dark',
  });

  mem.set('ecu_ref_reader_prefs_v1', JSON.stringify({ fontSize: 'bogus', lightPaper: 'sepia' }));
  const sanitized = loadReaderPreferences(mockStorage);
  assert.equal(sanitized.fontSize, 'md');
  assert.equal(sanitized.lightPaper, 'sepia');
});

test('reader typography vars and paper classes reflect sepia and soft dark modes', () => {
  const vars = getReaderTypographyVars({
    fontSize: 'lg',
    lineHeight: 'relaxed',
    lightPaper: 'sepia',
    darkPaper: 'soft_dark',
  });
  assert.equal(vars['--reader-font-size'], '17px');
  assert.equal(vars['--reader-line-height'], '2.1');

  const classes = getReaderCanvasSurfaceClasses({
    fontSize: 'lg',
    lineHeight: 'relaxed',
    lightPaper: 'sepia',
    darkPaper: 'soft_dark',
  });
  assert.ok(classes.paperClass.includes('bg-[#F7F1E3]'));
  assert.ok(classes.paperClass.includes('dark:bg-[#191B1F]'));
});

test('extractChapterHeadings extracts markdown headings while ignoring fenced code blocks and preserves canonical anchors', () => {
  const headings = extractChapterHeadings([
    {
      id: 'u1',
      cleanText: [
        '# ساختار کلی **بوش**',
        '```c',
        '# define IGNORED_MACRO 1',
        '```',
        '## خانواده اول `ME7.4.4`',
        '### جزئیات پایه ولتاژ',
        '## خط قرمز و قلق‌های تجربی',
      ].join('\n'),
      technicalMetadataJson: {
        anchorIds: ['nb5:bosch:p01'],
        redLinesAnchorId: 'nb5:bosch:redlines',
      },
    },
  ]);

  assert.equal(headings.length, 4);
  assert.equal(headings[0].level, 2);
  assert.equal(headings[0].text, 'ساختار کلی بوش');
  assert.equal(headings[0].id, 'toc-u1-1');
  assert.equal(headings[1].level, 3);
  assert.equal(headings[1].id, 'nb5:bosch:p01');
  assert.equal(headings[2].level, 4);
  assert.equal(headings[2].id, 'toc-u1-3');
  assert.equal(headings[3].id, 'nb5:bosch:redlines');
});

test('getAdjacentChapters navigates seamlessly within and across volumes', () => {
  const volumes = [
    {
      id: 'v1',
      title: 'جلد ۱',
      chapters: [
        { id: 'c1', title: 'فصل ۱' },
        { id: 'c2', title: 'فصل ۲' },
      ],
    },
    {
      id: 'v2',
      title: 'جلد ۲',
      chapters: [{ id: 'c3', title: 'فصل ۳' }],
    },
  ];

  const first = getAdjacentChapters(volumes, 'v1', 'c1');
  assert.equal(first.prev, null);
  assert.equal(first.next?.chapterId, 'c2');
  assert.equal(first.next?.isCrossVolume, false);

  const boundary = getAdjacentChapters(volumes, 'v1', 'c2');
  assert.equal(boundary.prev?.chapterId, 'c1');
  assert.equal(boundary.next?.chapterId, 'c3');
  assert.equal(boundary.next?.isCrossVolume, true);

  const last = getAdjacentChapters(volumes, 'v2', 'c3');
  assert.equal(last.prev?.chapterId, 'c2');
  assert.equal(last.prev?.isCrossVolume, true);
  assert.equal(last.next, null);
});
