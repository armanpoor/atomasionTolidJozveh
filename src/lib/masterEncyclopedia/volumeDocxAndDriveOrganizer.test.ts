import { describe, it, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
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
  buildSafeVolumeDocxFileName,
  compileEncyclopediaToDocxBuffer,
} from './masterExporters.ts';
import {
  CANONICAL_PROJECT_DRIVE_FOLDERS,
  planDriveWorkspaceTidying,
} from '../googleWorkspace.ts';
import { createCollaborationRouter } from '../../server/collaborationRoutes.ts';
import { issueGuestSession } from '../../server/guestSession.ts';

describe('Encyclopedia Deep Structure Audit, Polished Per-Volume Word (.docx) & Scoped Drive Organizer', () => {
  beforeEach(() => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCollaborationStoreForTests();
    resetStarterRichIngestorCacheForTests();
  });

  after(() => {
    setForceInMemoryMasterEncyclopedia(false);
  });

  it('builds clean deterministic Persian/ASCII Word (.docx) filenames for volumes', () => {
    assert.equal(
      buildSafeVolumeDocxFileName({
        volumeNumber: 4,
        title: 'جلد ۴: مفاهیم پایه ریمپ و ساختار ECU',
      }),
      'جلد_04_مفاهیم_پایه_ریمپ_و_ساختار_ECU.docx'
    );
    assert.equal(
      buildSafeVolumeDocxFileName({
        volumeNumber: 10,
        title: 'جلد ۱۰: ریمپ پیشرفته و WinOLS',
      }),
      'جلد_10_ریمپ_پیشرفته_و_WinOLS.docx'
    );
  });

  it('audits all seeded encyclopedia volumes with zero empty outlines and compiles polished RTL .docx with rich visuals', async () => {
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
    assert.equal(audit.totalVolumes, 8);
    assert.deepEqual(audit.missingVolumeNumbers, [7, 8]);
    assert.ok(audit.populatedChapters >= 75);
    assert.equal(audit.outlineOnlyChapters, 0, 'Every seeded chapter across all 8 volumes must be populated');
    assert.ok(audit.totalImages >= 22); // Vol 1,2,3,5,6 diagrams (6) + Vol 4 PCB photos (6) + Vol 9/10 dyno/WinOLS + 10 Valeo J34 PNGs
    assert.ok(audit.totalVisualPayloads >= 1);

    const vol10Audit = audit.volumes.find((v) => v.volumeNumber === 10);
    assert.ok(vol10Audit, 'Volume 10 should exist in audit');
    assert.ok(vol10Audit.imagesCount >= 10, 'Volume 10 should account for all 10 Valeo J34 PNGs');
    assert.ok(vol10Audit.visualPayloadsCount >= 1, 'Volume 10 should include visual payloads');

    // 1. Richly populated Starter Volume 1 must compile into a structured RTL DOCX with embedded diagram & tables
    const vol1Docx = await compileEncyclopediaToDocxBuffer({
      volumes,
      chapters,
      units,
      volumeId: 'vol-ref-01-engine-mechanics',
    });
    assert.ok(vol1Docx.byteLength > 25_000, 'Rich Volume 1 DOCX should embed mechanical timing image');
    const vol1Zip = await JSZip.loadAsync(vol1Docx);
    const vol1Xml = await vol1Zip.file('word/document.xml')?.async('string');
    assert.ok(vol1Xml && vol1Xml.includes('<w:bidi/>'));
    assert.ok(vol1Xml.includes('TOC1') || vol1Xml.includes('فهرست'));
    assert.ok(vol1Xml.includes('TU5JP4'));
    assert.ok(vol1Xml.includes('Valve Overlap'));
    const vol1Media = Object.keys(vol1Zip.files).filter((f) => f.startsWith('word/media/'));
    assert.ok(vol1Media.length >= 1, 'Volume 1 DOCX should contain embedded engineering diagram in word/media/');

    // 2. Rich Volume 10 (Valeo J34 10 real PNGs + Siemens 20-year 18-family table)
    const vol10Docx = await compileEncyclopediaToDocxBuffer({
      volumes,
      chapters,
      units,
      volumeId: 'vol-master-10-remap-tuning-winols',
    });
    assert.ok(vol10Docx.byteLength > 100_000, 'Volume 10 DOCX should embed real PNG assets');
    const vol10Zip = await JSZip.loadAsync(vol10Docx);
    const vol10Xml = await vol1ZipOrLoad(vol10Zip);
    assert.ok(vol10Xml.includes('<w:rtl w:val="0"/>'));
    assert.ok(vol10Xml.includes('<w:bidi/>'));
    assert.ok(vol10Xml.includes('Valeo J34'));
    assert.ok(vol10Xml.includes('SIM2K'));
    assert.ok(vol10Xml.includes('LZNF'));
    const mediaFiles = Object.keys(vol10Zip.files).filter((f) => f.startsWith('word/media/'));
    assert.ok(mediaFiles.length >= 10, `Expected >=10 embedded media files, got ${mediaFiles.length}`);
  });

  it('plans strictly scoped Google Drive tidying across 5 canonical folders without duplicate churn', () => {
    const rootId = 'proj-root-1';
    const rootName = 'دیتابیس مرجع تخصصی خودرو';
    const wordFolderId = 'fld-word';

    const plan = planDriveWorkspaceTidying({
      rootFolderId: rootId,
      rootFolderName: rootName,
      items: [
        {
          id: wordFolderId,
          name: CANONICAL_PROJECT_DRIVE_FOLDERS.wordDocx,
          mimeType: 'application/vnd.google-apps.folder',
          isFolder: true,
          parentId: rootId,
          parentFolderName: rootName,
          sizeBytes: 0,
          webViewLink: '',
          extension: '',
        },
        // Already neatly placed .docx inside canonical wordDocx folder -> should NOT be moved, SHOULD be indexed
        {
          id: 'doc-10',
          name: 'جلد_10_ریمپ_پیشرفته_و_WinOLS.docx',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          isFolder: false,
          parentId: wordFolderId,
          parentFolderName: CANONICAL_PROJECT_DRIVE_FOLDERS.wordDocx,
          sizeBytes: 420000,
          webViewLink: 'https://drive.google.com/file/d/doc-10/view',
          extension: 'docx',
        },
        // Loose files sitting directly in project root -> should be queued for clean bucket moves
        {
          id: 'loose-docx',
          name: 'جلد_04_مفاهیم_پایه_ریمپ_و_ساختار_ECU.docx',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          isFolder: false,
          parentId: rootId,
          parentFolderName: rootName,
          sizeBytes: 120000,
          webViewLink: '',
          extension: 'docx',
        },
        {
          id: 'loose-ols',
          name: '206_ME744_Stage1.ols',
          mimeType: 'application/octet-stream',
          isFolder: false,
          parentId: rootId,
          parentFolderName: rootName,
          sizeBytes: 65000,
          webViewLink: '',
          extension: 'ols',
        },
        {
          id: 'loose-gdoc',
          name: 'جلد ۴: مفاهیم پایه',
          mimeType: 'application/vnd.google-apps.document',
          isFolder: false,
          parentId: rootId,
          parentFolderName: rootName,
          sizeBytes: 0,
          webViewLink: '',
          extension: '',
        },
        {
          id: 'loose-pdf',
          name: 'BOSCH_MED17_MANUAL.pdf',
          mimeType: 'application/pdf',
          isFolder: false,
          parentId: rootId,
          parentFolderName: rootName,
          sizeBytes: 980000,
          webViewLink: '',
          extension: 'pdf',
        },
        // Duplicate filename check
        {
          id: 'dup-ols',
          name: '206_ME744_Stage1.ols',
          mimeType: 'application/octet-stream',
          isFolder: false,
          parentId: 'legacy-sub',
          parentFolderName: 'قدیمی',
          sizeBytes: 65000,
          webViewLink: '',
          extension: 'ols',
        },
      ],
    });

    assert.equal(plan.totalFilesScanned, 6);
    assert.ok(plan.existingDocxByName['جلد_10_ریمپ_پیشرفته_و_WinOLS.docx']);
    assert.equal(plan.existingDocxByName['جلد_10_ریمپ_پیشرفته_و_WinOLS.docx'].id, 'doc-10');

    // doc-10 is already inside wordDocx so only 5 loose/legacy files need moving
    assert.equal(plan.movesNeeded.length, 5);
    assert.equal(
      plan.movesNeeded.find((m) => m.fileId === 'loose-docx')?.targetBucket,
      'wordDocx'
    );
    assert.equal(
      plan.movesNeeded.find((m) => m.fileId === 'loose-ols')?.targetBucket,
      'winols'
    );
    assert.equal(
      plan.movesNeeded.find((m) => m.fileId === 'loose-gdoc')?.targetBucket,
      'googleDocs'
    );
    assert.equal(
      plan.movesNeeded.find((m) => m.fileId === 'loose-pdf')?.targetBucket,
      'pdfs'
    );
    assert.equal(plan.duplicatesFound.length, 1);
    assert.equal(plan.duplicatesFound[0].count, 2);
  });

  it('exposes /api/collab/library/structure-audit and /api/collab/library/volumes/:volumeId/docx HTTP endpoints cleanly', async () => {
    const app = express();
    app.use(express.json({ limit: '5mb' }));
    app.use('/api/collab', createCollaborationRouter());

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const guest = issueGuestSession();
      const headers = { Authorization: `Bearer ${guest.token}` };

      const auditRes = await fetch(`${baseUrl}/api/collab/library/structure-audit`, { headers });
      assert.equal(auditRes.status, 200);
      const auditJson = (await auditRes.json()) as {
        audit: { totalVolumes: number; volumes: Array<{ id: string; docxFileName: string }> };
      };
      assert.equal(auditJson.audit.totalVolumes, 8);
      assert.ok(auditJson.audit.volumes.every((v) => v.docxFileName.endsWith('.docx')));

      const docxRes = await fetch(
        `${baseUrl}/api/collab/library/volumes/vol-ref-01-engine-mechanics/docx`,
        { headers }
      );
      assert.equal(docxRes.status, 200);
      assert.equal(
        docxRes.headers.get('content-type'),
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      const suggested = decodeURIComponent(docxRes.headers.get('x-suggested-filename') || '');
      assert.ok(suggested.endsWith('.docx'));
      const buf = new Uint8Array(await docxRes.arrayBuffer());
      assert.ok(buf.byteLength > 8000);

      const missingRes = await fetch(`${baseUrl}/api/collab/library/volumes/non-existent-vol/docx`, {
        headers,
      });
      assert.equal(missingRes.status, 404);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

async function vol1ZipOrLoad(zip: JSZip): Promise<string> {
  const xml = await zip.file('word/document.xml')?.async('string');
  assert.ok(xml, 'Expected word/document.xml inside generated .docx');
  return xml;
}
