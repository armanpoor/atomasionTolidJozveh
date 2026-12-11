import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import http from 'node:http';
import express from 'express';
import {
  buildCollabLibrarySnapshotFromRecords,
  buildLibraryPayloadFromSnapshot,
  buildSingleChapterPayloadFromSnapshot,
} from './librarySnapshotService.ts';
import { createGzipApiMiddleware } from './compressionMiddleware.ts';
import type {
  MasterChapterRow,
  MasterKnowledgeUnitRow,
  MasterVolumeRow,
} from '../db/masterEncyclopediaRepository.ts';
import type { PlatformSettingsRecord } from '../lib/collaboration/platformTypes.ts';

function makeSettings(): PlatformSettingsRecord {
  return {
    id: 'default',
    accessLibrary: 'open_all',
    accessDrive: 'open_all',
    accessSheets: 'open_all',
    accessDocs: 'open_all',
    enableUserPersonalOutput: false,
    driveRootFolderId: null,
    driveRootFolderName: 'Test Root',
    sheetsSpreadsheetId: null,
    sheetsSpreadsheetUrl: null,
    sheetsTabName: 'گزارش مشارکت‌ها',
    volumeDocs: {},
    tokenLedger: {
      personalOutputTokens: 0,
      zeroTokenBlockedPersonalCalls: 0,
      audioTranscribeTokens: 0,
      referenceRefineTokens: 0,
      zeroTokenDuplicateSaves: 0,
      zeroTokenGatekeeperRejects: 0,
      totalAiCalls: 0,
      lastUpdatedAt: new Date().toISOString(),
    },
    updatedAt: new Date().toISOString(),
  };
}

function makeFixtureSnapshot() {
  const now = new Date('2026-01-01T00:00:00Z');
  const volumes: MasterVolumeRow[] = [
    {
      id: 'vol-1',
      volumeNumber: 1,
      title: 'جلد ۱: مکانیک موتور',
      automotiveDomain: 'engine_mechanics',
      wordCount: 0,
      estimatedPages: 10,
      splitThresholdPages: 300,
      splitThresholdWords: 90000,
      status: 'published',
      description: 'شرح جلد ۱',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'vol-2',
      volumeNumber: 2,
      title: 'جلد ۲: برق خودرو',
      automotiveDomain: 'electrical_wiring',
      wordCount: 0,
      estimatedPages: 10,
      splitThresholdPages: 300,
      splitThresholdWords: 90000,
      status: 'published',
      description: 'شرح جلد ۲',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const chapters: MasterChapterRow[] = [
    {
      id: 'ch-1-1',
      volumeId: 'vol-1',
      level: 1,
      parentId: null,
      orderIndex: 1,
      pedagogicalRank: 1,
      title: 'فصل ۱: سرسیلندر',
      shortSummary: 'خلاصه فصل ۱',
      wordCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ch-1-2',
      volumeId: 'vol-1',
      level: 1,
      parentId: null,
      orderIndex: 2,
      pedagogicalRank: 2,
      title: 'فصل ۲: سوپاپ‌بندی',
      shortSummary: 'خلاصه فصل ۲',
      wordCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ch-2-1',
      volumeId: 'vol-2',
      level: 1,
      parentId: null,
      orderIndex: 1,
      pedagogicalRank: 1,
      title: 'فصل ۱: مالتی‌متر',
      shortSummary: 'خلاصه برق',
      wordCount: 0,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const units: MasterKnowledgeUnitRow[] = [
    {
      id: 'u-1',
      volumeId: 'vol-1',
      chapterId: 'ch-1-1',
      blockType: 'reference_section',
      cleanText: 'محتوای تخصصی سرسیلندر و واشر سرسیلندر موتور TU5 با گشتاور بستن دقیق.',
      normalizedHash: 'h-1',
      distinctSourceHashesJson: ['h-1'],
      domainTag: 'engine_mechanics',
      canonicalEntityId: null,
      evidenceTier: 'tier_1_oem_reference',
      verificationStatus: 'verified',
      lifecycleStatus: 'active',
      corroborationCount: 2,
      wordCount: 12,
      ingestBatchId: 'batch-1',
      sourceUploadHash: 'src-1',
      supersedesUnitId: null,
      technicalMetadataJson: {
        contributorEmail: 'engineer@example.com',
        contributorDisplayName: 'مهندس آزمون',
        sourceOriginIds: ['legacy-head-ch'],
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'u-2',
      volumeId: 'vol-1',
      chapterId: 'ch-1-2',
      blockType: 'reference_section',
      cleanText: 'فیلرگیری سوپاپ دود و هوا و تنظیم تایمینگ تسمه تایم.',
      normalizedHash: 'h-2',
      distinctSourceHashesJson: ['h-2'],
      domainTag: 'engine_mechanics',
      canonicalEntityId: null,
      evidenceTier: 'tier_1_oem_reference',
      verificationStatus: 'verified',
      lifecycleStatus: 'active',
      corroborationCount: 1,
      wordCount: 10,
      ingestBatchId: 'batch-1',
      sourceUploadHash: 'src-1',
      supersedesUnitId: null,
      technicalMetadataJson: {
        contributorEmail: 'valve@example.com',
        contributorDisplayName: 'تکنیسین سوپاپ',
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'u-3',
      volumeId: 'vol-2',
      chapterId: 'ch-2-1',
      blockType: 'reference_section',
      cleanText: 'تست افت ولتاژ روی سیم‌کشی استارت و آلترناتور با مالتی‌متر.',
      normalizedHash: 'h-3',
      distinctSourceHashesJson: ['h-3'],
      domainTag: 'electrical_wiring',
      canonicalEntityId: null,
      evidenceTier: 'tier_1_oem_reference',
      verificationStatus: 'verified',
      lifecycleStatus: 'active',
      corroborationCount: 1,
      wordCount: 10,
      ingestBatchId: 'batch-2',
      sourceUploadHash: 'src-2',
      supersedesUnitId: null,
      technicalMetadataJson: {
        contributorEmail: 'elec@example.com',
        contributorDisplayName: 'مهندس برق',
      },
      createdAt: now,
      updatedAt: now,
    },
  ];

  return buildCollabLibrarySnapshotFromRecords({
    volumes,
    chapters,
    units,
    assets: [],
    totalContributions: 3,
  });
}

test('buildLibraryPayloadFromSnapshot index mode hydrates only active chapter while preserving TOC counts', () => {
  const snapshot = makeFixtureSnapshot();
  const payload = buildLibraryPayloadFromSnapshot(snapshot, {
    isOwner: false,
    isGuestViewer: true,
    canUseDocs: false,
    settings: makeSettings(),
    mode: 'index',
    volumeId: 'vol-1',
    chapterId: 'ch-1-2',
  });

  assert.equal(payload.indexMode, true);
  assert.equal(payload.activeChapterId, 'ch-1-2');
  assert.equal(payload.volumes.length, 2);

  const ch1 = payload.volumes[0].chapters[0];
  const ch2 = payload.volumes[0].chapters[1];
  const ch3 = payload.volumes[1].chapters[0];

  assert.equal(ch1.unitsLoaded, false);
  assert.equal(ch1.units.length, 0);
  assert.equal(ch1.unitsCount, 1);
  assert.ok(ch1.wordCount >= 12);

  assert.equal(ch2.unitsLoaded, true);
  assert.equal(ch2.units.length, 1);
  assert.equal(ch2.units[0].id, 'u-2');
  assert.notEqual(
    (ch2.units[0].technicalMetadataJson as Record<string, unknown>).contributorEmail,
    'valve@example.com'
  );

  assert.equal(ch3.unitsLoaded, false);
  assert.equal(ch3.units.length, 0);
  assert.equal(ch3.unitsCount, 1);
});

test('buildLibraryPayloadFromSnapshot full mode includes all chapter units for backwards compatibility', () => {
  const snapshot = makeFixtureSnapshot();
  const payload = buildLibraryPayloadFromSnapshot(snapshot, {
    isOwner: true,
    isGuestViewer: false,
    canUseDocs: true,
    settings: makeSettings(),
    mode: 'full',
  });

  assert.equal(payload.indexMode, false);
  for (const vol of payload.volumes) {
    for (const ch of vol.chapters) {
      assert.equal(ch.unitsLoaded, true);
      assert.equal(ch.units.length, ch.unitsCount);
    }
  }
});

test('buildSingleChapterPayloadFromSnapshot resolves canonical and sourceOriginIds and masks guest emails', () => {
  const snapshot = makeFixtureSnapshot();

  const direct = buildSingleChapterPayloadFromSnapshot(snapshot, {
    chapterId: 'ch-1-1',
    isGuestViewer: true,
  });
  assert.ok(direct);
  assert.equal(direct.chapterId, 'ch-1-1');
  assert.equal(direct.unitsLoaded, true);
  assert.equal(direct.units.length, 1);
  assert.notEqual(direct.contributors[0].email, 'engineer@example.com');

  const viaOrigin = buildSingleChapterPayloadFromSnapshot(snapshot, {
    chapterId: 'legacy-head-ch',
    isGuestViewer: false,
  });
  assert.ok(viaOrigin);
  assert.equal(viaOrigin.chapterId, 'ch-1-1');
  assert.equal(viaOrigin.contributors[0].email, 'engineer@example.com');

  const missing = buildSingleChapterPayloadFromSnapshot(snapshot, {
    chapterId: 'does-not-exist',
    isGuestViewer: false,
  });
  assert.equal(missing, null);
});

test('createGzipApiMiddleware compresses large JSON responses and skips small payloads', async () => {
  const app = express();
  app.use(createGzipApiMiddleware());
  app.get('/large', (_req, res) => {
    res.json({ ok: true, payload: 'متن فنی تکراری '.repeat(200) });
  });
  app.get('/small', (_req, res) => {
    res.json({ ok: true });
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const port = address.port;

  try {
    const fetchRaw = (urlPath: string, acceptEncoding: string) =>
      new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }>(
        (resolve, reject) => {
          const req = http.get(
            {
              host: '127.0.0.1',
              port,
              path: urlPath,
              headers: { 'Accept-Encoding': acceptEncoding },
            },
            (res) => {
              const chunks: Buffer[] = [];
              res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
              res.on('end', () =>
                resolve({
                  status: res.statusCode || 0,
                  headers: res.headers,
                  body: Buffer.concat(chunks),
                })
              );
            }
          );
          req.on('error', reject);
        }
      );

    const largeRes = await fetchRaw('/large', 'gzip, deflate');
    assert.equal(largeRes.status, 200);
    assert.equal(largeRes.headers['content-encoding'], 'gzip');
    const unzipped = JSON.parse(zlib.gunzipSync(largeRes.body).toString('utf8')) as {
      ok: boolean;
      payload: string;
    };
    assert.equal(unzipped.ok, true);
    assert.ok(unzipped.payload.includes('متن فنی تکراری'));

    const smallRes = await fetchRaw('/small', 'gzip');
    assert.equal(smallRes.status, 200);
    assert.equal(smallRes.headers['content-encoding'], undefined);
    const parsedSmall = JSON.parse(smallRes.body.toString('utf8')) as { ok: boolean };
    assert.equal(parsedSmall.ok, true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
