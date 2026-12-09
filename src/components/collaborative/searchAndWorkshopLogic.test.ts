import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSearchFilterTabItems,
  computeSearchFilterCounts,
  GENERAL_QUICK_SEARCH_TERMS,
  getAllSessionKeywordGroups,
  getTotalSessionKeywordCount,
  shouldRenderSearchSection,
  TOP_QUICK_SEARCH_TERMS,
} from './searchWorkspaceLogic';
import {
  getWorkshopToolOption,
  resolveWorkshopGroupForTab,
  WORKSHOP_TOOL_GROUPS,
} from './workshopToolsLogic';

test('search quick keywords limit default visible strip to 6 while preserving all session keywords', () => {
  assert.equal(TOP_QUICK_SEARCH_TERMS.length, 6);
  const groups = getAllSessionKeywordGroups();
  assert.equal(groups.length, 4);
  assert.equal(groups[0].terms.length, GENERAL_QUICK_SEARCH_TERMS.length);
  assert.ok(getTotalSessionKeywordCount() >= 40);
});

test('search result filter counts and section visibility compute accurately', () => {
  const counts = computeSearchFilterCounts({
    bookCount: 4,
    matrixCount: 2,
    trapCount: 1,
    assetCount: 3,
    liveDriveCount: 2,
    contributionCount: 5,
  });
  assert.equal(counts.files, 5);
  assert.equal(counts.all, 17);

  const tabs = buildSearchFilterTabItems(counts);
  assert.equal(tabs.length, 6);
  assert.deepEqual(
    tabs.map((t) => t.id),
    ['all', 'books', 'matrix', 'traps', 'files', 'contributions']
  );

  assert.equal(shouldRenderSearchSection('all', 'matrix'), true);
  assert.equal(shouldRenderSearchSection('matrix', 'matrix'), true);
  assert.equal(shouldRenderSearchSection('matrix', 'books'), false);
});

test('workshop tool drawer 3-group hierarchy maps all 7 tools cleanly without omissions', () => {
  assert.equal(WORKSHOP_TOOL_GROUPS.length, 3);
  const allToolIds = WORKSHOP_TOOL_GROUPS.flatMap((g) => g.tools.map((t) => t.id));
  assert.deepEqual(allToolIds, [
    'cheatsheet',
    'decoder',
    'calculator',
    'buffer_endian',
    'diag_reverse',
    'preremap',
    'post_remap_crisis',
  ]);

  assert.equal(resolveWorkshopGroupForTab('cheatsheet'), 'reference_decoder');
  assert.equal(resolveWorkshopGroupForTab('decoder'), 'reference_decoder');
  assert.equal(resolveWorkshopGroupForTab('calculator'), 'calculators_math');
  assert.equal(resolveWorkshopGroupForTab('buffer_endian'), 'calculators_math');
  assert.equal(resolveWorkshopGroupForTab('diag_reverse'), 'calculators_math');
  assert.equal(resolveWorkshopGroupForTab('preremap'), 'safety_triage');
  assert.equal(resolveWorkshopGroupForTab('post_remap_crisis'), 'safety_triage');

  assert.equal(getWorkshopToolOption('diag_reverse').groupId, 'calculators_math');
});
