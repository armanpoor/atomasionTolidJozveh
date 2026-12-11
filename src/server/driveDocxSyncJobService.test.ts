import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createDriveDocxSyncJobManager,
  sanitizeGoogleWorkspaceToken,
} from './driveDocxSyncJobService.ts';
import type { DriveDocxSyncJobRecord } from '../lib/collaboration/platformTypes.ts';

function makeTempStateFile(prefix: string): { dir: string; filePath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  return { dir, filePath: path.join(dir, 'drive-docx-sync-jobs.json') };
}

function createMockDriveFetch(options?: {
  fail401OnUploadFileName?: string;
}) {
  let uploadCounter = 0;
  let folderCounter = 0;
  const foldersByName = new Map<string, { id: string; name: string }>();
  const uploadedFiles: string[] = [];

  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method || 'GET').toUpperCase();

    if (urlStr.includes('/drive/v3/about')) {
      return new Response(
        JSON.stringify({ user: { emailAddress: 'engineer@example.com', displayName: 'Engineer' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (urlStr.includes('/upload/drive/v3/files')) {
      const bodyObj = init?.body;
      let decoded = '';
      if (bodyObj instanceof Blob) {
        decoded = await bodyObj.text();
      } else if (typeof bodyObj === 'string') {
        decoded = bodyObj;
      }
      if (options?.fail401OnUploadFileName && decoded.includes(options.fail401OnUploadFileName)) {
        return new Response(
          JSON.stringify({
            error: { code: 401, message: 'Invalid Credentials', status: 'UNAUTHENTICATED' },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }

      uploadCounter += 1;
      const nameMatch = /"name":"([^"]+)"/.exec(decoded);
      const fileName = nameMatch?.[1] || `file-${uploadCounter}.docx`;
      uploadedFiles.push(fileName);
      const id = `drive-file-${uploadCounter}`;
      return new Response(
        JSON.stringify({
          id,
          name: fileName,
          webViewLink: `https://drive.google.com/file/d/${id}/view`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (urlStr.includes('/drive/v3/files?') && method === 'GET') {
      const u = new URL(urlStr);
      const q = u.searchParams.get('q') || '';
      if (q.includes("mimeType = 'application/vnd.google-apps.folder'")) {
        const nameMatch = /name = '([^']+)'/.exec(q);
        const name = nameMatch?.[1];
        const hit = name ? foldersByName.get(name) : null;
        return new Response(JSON.stringify({ files: hit ? [hit] : [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ files: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (urlStr.includes('/drive/v3/files?') && method === 'POST') {
      const parsed = JSON.parse(String(init?.body || '{}')) as { name?: string };
      folderCounter += 1;
      const folder = { id: `folder-${folderCounter}`, name: parsed.name || `folder-${folderCounter}` };
      foldersByName.set(folder.name, folder);
      return new Response(JSON.stringify(folder), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (urlStr.includes('/drive/v3/files/') && method === 'GET') {
      return new Response(
        JSON.stringify({ id: 'root-folder-1', name: 'دیتابیس مرجع تخصصی خودرو', trashed: false }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ files: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  return { fetchImpl, uploadedFiles };
}

test('sanitizeGoogleWorkspaceToken accepts clean OAuth tokens and rejects malformed strings', () => {
  assert.equal(sanitizeGoogleWorkspaceToken('  ya29.valid_token_12345  '), 'ya29.valid_token_12345');
  assert.equal(sanitizeGoogleWorkspaceToken('short'), null);
  assert.equal(sanitizeGoogleWorkspaceToken('ya29.token with space'), null);
  assert.equal(sanitizeGoogleWorkspaceToken('ya29.token\ninjection'), null);
  assert.equal(sanitizeGoogleWorkspaceToken(null), null);
});

test('startJob returns immediately while background execution completes all volumes without storing OAuth token on disk', async () => {
  const { dir, filePath } = makeTempStateFile('docx-sync-ok-');
  const mockDrive = createMockDriveFetch();
  const builtVolumes: string[] = [];

  try {
    const manager = createDriveDocxSyncJobManager({
      stateFilePath: filePath,
      fetchImpl: mockDrive.fetchImpl,
      loadSyncContext: async () => ({
        rootFolderId: null,
        rootFolderName: 'دیتابیس مرجع تخصصی خودرو',
        volumes: [
          { volumeId: 'vol-1', volumeNumber: 1, title: 'جلد ۱', docxFileName: 'vol-01.docx', googleDocId: null },
          { volumeId: 'vol-2', volumeNumber: 2, title: 'جلد ۲', docxFileName: 'vol-02.docx', googleDocId: null },
          { volumeId: 'vol-3', volumeNumber: 3, title: 'جلد ۳', docxFileName: 'vol-03.docx', googleDocId: null },
        ],
      }),
      buildVolumeDocx: async (volumeId) => {
        builtVolumes.push(volumeId);
        return {
          bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
          fileName: `${volumeId}.docx`,
        };
      },
      updateSettingsRootFolder: async () => undefined,
    });

    const secretToken = 'ya29.super_secret_oauth_token_never_on_disk';
    const started = await manager.startJob({
      actorUid: 'owner-uid',
      actorEmail: 'owner@example.com',
      isOwnerJob: true,
      accessToken: secretToken,
    });

    assert.equal(started.startedNew, true);
    assert.equal(started.job.status, 'queued');
    assert.equal(started.job.volumes.length, 3);

    // Deduplicate concurrent start while active
    const dup = await manager.startJob({
      actorUid: 'owner-uid',
      actorEmail: 'owner@example.com',
      isOwnerJob: true,
      accessToken: secretToken,
    });
    assert.equal(dup.startedNew, false);
    assert.equal(dup.job.id, started.job.id);

    await manager.waitForIdleForTests();

    const completed = manager.getLatestJobForUser({ actorUid: 'owner-uid', isOwner: true });
    assert.ok(completed);
    assert.equal(completed.status, 'completed');
    assert.equal(completed.volumes.every((v) => v.status === 'completed'), true);
    assert.equal(completed.result?.docxSynced.length, 3);
    assert.deepEqual(builtVolumes, ['vol-1', 'vol-2', 'vol-3']);

    // Verify disk snapshot NEVER persists OAuth token
    const rawDisk = fs.readFileSync(filePath, 'utf8');
    assert.equal(rawDisk.includes(secretToken), false);
    assert.equal(rawDisk.includes('accessToken'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('job pauses gracefully on 401 token expiry and resumes from remaining volumes without rebuilding completed ones', async () => {
  const { dir, filePath } = makeTempStateFile('docx-sync-resume-');
  const firstRunDrive = createMockDriveFetch({ fail401OnUploadFileName: 'vol-2.docx' });
  const builtFirstRun: string[] = [];

  try {
    const context = {
      rootFolderId: null,
      rootFolderName: 'دیتابیس مرجع تخصصی خودرو',
      volumes: [
        { volumeId: 'vol-1', volumeNumber: 1, title: 'جلد ۱', docxFileName: 'vol-1.docx', googleDocId: null },
        { volumeId: 'vol-2', volumeNumber: 2, title: 'جلد ۲', docxFileName: 'vol-2.docx', googleDocId: null },
        { volumeId: 'vol-3', volumeNumber: 3, title: 'جلد ۳', docxFileName: 'vol-3.docx', googleDocId: null },
      ],
    };

    const manager1 = createDriveDocxSyncJobManager({
      stateFilePath: filePath,
      fetchImpl: firstRunDrive.fetchImpl,
      loadSyncContext: async () => context,
      buildVolumeDocx: async (volumeId) => {
        builtFirstRun.push(volumeId);
        return {
          bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
          fileName: `${volumeId}.docx`,
        };
      },
      updateSettingsRootFolder: async () => undefined,
    });

    const started = await manager1.startJob({
      actorUid: 'user-1',
      actorEmail: 'user1@example.com',
      isOwnerJob: false,
      accessToken: 'ya29.expiring_token_12345',
    });
    await manager1.waitForIdleForTests();

    const paused = manager1.getJobByIdForUser({
      jobId: started.job.id,
      actorUid: 'user-1',
      isOwner: false,
    });
    assert.ok(paused);
    assert.equal(paused.status, 'paused_needs_reauth');
    assert.equal(paused.volumes[0].status, 'completed');
    assert.equal(paused.volumes[1].status, 'pending');
    assert.equal(paused.volumes[2].status, 'pending');
    assert.deepEqual(builtFirstRun, ['vol-1', 'vol-2']);

    // Simulate another non-owner user attempting to resume or read the job
    assert.equal(
      manager1.getJobByIdForUser({ jobId: started.job.id, actorUid: 'other-user', isOwner: false }),
      null
    );
    await assert.rejects(
      () =>
        manager1.resumeJob({
          jobId: started.job.id,
          actorUid: 'other-user',
          isOwner: false,
          accessToken: 'ya29.fresh_token_67890',
        }),
      /اجازه دسترسی/
    );

    // Reload from disk on a new manager instance & resume with fresh token
    const secondRunDrive = createMockDriveFetch();
    const builtOnResume: string[] = [];
    const manager2 = createDriveDocxSyncJobManager({
      stateFilePath: filePath,
      fetchImpl: secondRunDrive.fetchImpl,
      loadSyncContext: async () => context,
      buildVolumeDocx: async (volumeId) => {
        builtOnResume.push(volumeId);
        return {
          bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
          fileName: `${volumeId}.docx`,
        };
      },
      updateSettingsRootFolder: async () => undefined,
    });

    const resumed = await manager2.resumeJob({
      jobId: started.job.id,
      actorUid: 'user-1',
      isOwner: false,
      accessToken: 'ya29.fresh_token_67890',
    });
    assert.equal(resumed.resumed, true);

    await manager2.waitForIdleForTests();

    const finished = manager2.getLatestJobForUser({ actorUid: 'user-1', isOwner: false });
    assert.ok(finished);
    assert.equal(finished.status, 'completed');
    assert.deepEqual(builtOnResume, ['vol-2', 'vol-3']);
    assert.equal(finished.result?.docxSynced.length, 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('cold-start reload automatically normalizes leftover running job on disk to paused_needs_reauth', () => {
  const { dir, filePath } = makeTempStateFile('docx-sync-cold-');
  try {
    const staleJob: DriveDocxSyncJobRecord = {
      id: 'drive-sync-stale123',
      actorUid: 'owner-uid',
      actorEmail: 'owner@example.com',
      isOwnerJob: true,
      status: 'running',
      phase: 'syncing_volumes',
      messageFa: 'در حال اجرا...',
      step: 5,
      totalSteps: 13,
      rootFolderId: 'root-1',
      rootFolderName: 'دیتابیس مرجع تخصصی خودرو',
      foldersReady: null,
      folderPrepDone: true,
      filesMovedCount: 0,
      movedFiles: [],
      googleDocsMovedCount: 0,
      duplicatesFound: [],
      totalFilesScannedBeforeSync: 0,
      existingDocxByName: {},
      volumes: [
        {
          volumeId: 'vol-1',
          volumeNumber: 1,
          title: 'جلد ۱',
          docxFileName: 'vol-1.docx',
          googleDocId: null,
          status: 'completed',
          fileId: 'f1',
          webViewLink: 'https://drive.google.com/file/d/f1/view',
          sizeBytes: 100,
          updated: false,
        },
        {
          volumeId: 'vol-2',
          volumeNumber: 2,
          title: 'جلد ۲',
          docxFileName: 'vol-2.docx',
          googleDocId: null,
          status: 'uploading_drive',
        },
      ],
      result: null,
      errorMessage: null,
      createdAt: '2026-12-11T10:00:00.000Z',
      updatedAt: '2026-12-11T10:01:00.000Z',
      finishedAt: null,
    };

    fs.writeFileSync(filePath, JSON.stringify({ jobs: [staleJob] }), 'utf8');

    const manager = createDriveDocxSyncJobManager({ stateFilePath: filePath });
    const recovered = manager.getLatestJobForUser({ actorUid: 'owner-uid', isOwner: true });
    assert.ok(recovered);
    assert.equal(recovered.status, 'paused_needs_reauth');
    assert.equal(recovered.volumes[0].status, 'completed');
    assert.equal(recovered.volumes[1].status, 'pending');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
