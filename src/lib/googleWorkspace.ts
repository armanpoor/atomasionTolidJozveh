import {
  DEFAULT_DRIVE_AUTO_SYNC_SETTINGS,
  type AuditReportDto,
  type ConflictDto,
  type DriveAutoSyncSettings,
  type DriveAutoSyncTriggerEvent,
  type DriveSyncedFileRecord,
  type ParsedBook,
  type SourceFileFormat,
} from './bookTypes.ts';
import type { WinolsExtractionReport } from './winolsMapGuide.ts';

export const GOOGLE_WORKSPACE_SCOPES: readonly string[] = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/presentations',
];

export const GOOGLE_DOC_MIME = 'application/vnd.google-apps.document';
export const GOOGLE_SHEET_MIME = 'application/vnd.google-apps.spreadsheet';
export const GOOGLE_SLIDES_MIME = 'application/vnd.google-apps.presentation';
export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
export const DOCX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const MARKDOWN_MIME_TYPE = 'text/markdown;charset=utf-8';
const DRIVE_MULTIPART_MAX_BYTES = 1536 * 1024; // Switch to chunked resumable upload above 1.5MB
const DRIVE_RESUMABLE_CHUNK_BYTES = 1024 * 1024; // 1 MiB (4 * 256 KiB, Google Drive compliant chunk size)
const WORKSPACE_DEFAULT_TIMEOUT_MS = 45_000;

export type WorkspaceFetchImpl = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

export class WorkspaceAuthExpiredError extends Error {
  readonly code = 'WORKSPACE_AUTH_EXPIRED';
  constructor(
    message = 'نشست دسترسی Google Drive / Workspace منقضی شده یا معتبر نیست. لطفاً مجدداً به Google Workspace متصل شوید.'
  ) {
    super(message);
    this.name = 'WorkspaceAuthExpiredError';
  }
}

export class WorkspaceNetworkError extends Error {
  readonly code = 'WORKSPACE_NETWORK_ERROR';
  constructor(message: string) {
    super(message);
    this.name = 'WorkspaceNetworkError';
  }
}

export function isWorkspaceAuthExpiredError(err: unknown): boolean {
  if (err instanceof WorkspaceAuthExpiredError) return true;
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  if (e.code === 'WORKSPACE_AUTH_EXPIRED') return true;
  const msg = (e.message || '').toLowerCase();
  return (
    msg.includes('invalid authentication credentials') ||
    msg.includes('unauthenticated') ||
    msg.includes('insufficient authentication scopes') ||
    msg.includes('access_token_scope_insufficient') ||
    msg.includes('insufficientpermissions') ||
    msg.includes('منقضی شده')
  );
}

export function formatFirebaseWorkspaceAuthErrorFa(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const lowerMsg = rawMessage.toLowerCase();

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'پنجره اتصال به گوگل پیش از تکمیل ورود بسته شد. لطفاً دوباره روی دکمه اتصال کلیک کرده و فرآیند ورود را کامل کنید.';
  }
  if (code === 'auth/popup-blocked') {
    return 'مرورگر پنجره اتصال به گوگل را مسدود کرده است. لطفاً اجازه باز شدن پنجره‌ها (Pop-ups) را فعال کنید و در مرورگر Brave سپر Shields را موقتاً غیرفعال نمایید.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'دامنه فعلی';
    return `دامنه «${host}» در فهرست Authorized Domains پروژه Firebase Authentication ثبت نشده است. لطفاً اپلیکیشن را از دامنه مجاز باز کنید یا دامنه را در تنظیمات Firebase Auth اضافه نمایید.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'ارائه‌دهنده ورود Google در Firebase Authentication فعال نشده است. لطفاً از فعال بودن Google Provider اطمینان حاصل کنید.';
  }
  if (code === 'auth/network-request-failed' || isLikelyNetworkFetchError(err)) {
    return 'خطای ارتباط شبکه هنگام اتصال به گوگل. وضعیت اینترنت، VPN یا مسدودکننده تبلیغات/Shields را بررسی و دوباره تلاش کنید.';
  }
  if (
    lowerMsg.includes('invalid_scope') ||
    lowerMsg.includes('access_denied') ||
    lowerMsg.includes('insufficient')
  ) {
    return 'مجوز دسترسی کامل به Google Drive در پنجره تأیید گوگل اعطا نشد. لطفاً هنگام ورود همه تیک‌های دسترسی Google Drive، Docs و Sheets را فعال بگذارید.';
  }
  return rawMessage || 'اتصال به Google Drive / Workspace با خطا مواجه شد.';
}

export function isLikelyNetworkFetchError(err: unknown): boolean {
  if (!err) return false;
  const name = err instanceof Error ? err.name : '';
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    name === 'AbortError' ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('load failed') ||
    msg.includes('err_network') ||
    msg.includes('err_connection') ||
    msg.includes('fetch failed') ||
    msg.includes('network request failed') ||
    msg.includes('the user aborted a request')
  );
}

export function formatWorkspaceNetworkFailureMessage(contextLabelFa: string): string {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return `اتصال اینترنت دستگاه هنگام «${contextLabelFa}» قطع شده است. پس از برقراری اینترنت دوباره تلاش کنید.`;
  }
  return `اختلال ارتباط شبکه با سرورهای Google هنگام «${contextLabelFa}» رخ داد. در صورت فعال بودن VPN یا سپر Shields مرورگر Brave، پایداری VPN را بررسی کرده یا Shields را برای این صفحه موقتاً خاموش و مجدداً تلاش کنید.`;
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithWorkspaceRetry(
  url: string,
  init: RequestInit = {},
  options?: {
    contextLabelFa?: string;
    maxRetries?: number;
    timeoutMs?: number;
    fetchImpl?: WorkspaceFetchImpl;
  }
): Promise<Response> {
  const contextLabelFa = options?.contextLabelFa || 'ارتباط با Google Workspace';
  const maxRetries = options?.maxRetries ?? 3;
  const timeoutMs = options?.timeoutMs ?? WORKSPACE_DEFAULT_TIMEOUT_MS;
  const doFetch: WorkspaceFetchImpl = options?.fetchImpl ?? fetch;

  let lastNetworkError: unknown = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer =
      controller && timeoutMs > 0
        ? setTimeout(() => controller.abort(), timeoutMs)
        : null;

    try {
      const mergedInit: RequestInit = controller
        ? { ...init, signal: init.signal ?? controller.signal }
        : init;

      const res = await doFetch(url, mergedInit);
      if (timer) clearTimeout(timer);

      if (res.status === 401) {
        const msg = await parseGoogleErrorMessage(res).catch(() => '');
        throw new WorkspaceAuthExpiredError(
          msg && !msg.startsWith('HTTP ')
            ? `توکن اتصال Google Workspace منقضی یا نامعتبر شده است (${msg}). لطفاً دوباره متصل شوید.`
            : undefined
        );
      }

      if (res.status === 403) {
        const bodyPreview = await res
          .clone()
          .text()
          .catch(() => '');
        const lowerBody = bodyPreview.toLowerCase();
        if (
          lowerBody.includes('access_token_scope_insufficient') ||
          lowerBody.includes('insufficientpermissions') ||
          lowerBody.includes('insufficient authentication scopes')
        ) {
          throw new WorkspaceAuthExpiredError(
            'مجوزهای Google Drive روی توکن فعلی ناقص است. لطفاً دوباره به گوگل متصل شوید و تیک دسترسی Google Drive را تأیید کنید.'
          );
        }
      }

      const retryableStatus =
        res.status === 408 ||
        res.status === 429 ||
        res.status === 500 ||
        res.status === 502 ||
        res.status === 503 ||
        res.status === 504;

      if (retryableStatus && attempt < maxRetries) {
        await delayMs(500 * Math.pow(2, attempt) + Math.floor(Math.random() * 250));
        continue;
      }

      return res;
    } catch (err) {
      if (timer) clearTimeout(timer);
      if (err instanceof WorkspaceAuthExpiredError) {
        throw err;
      }
      lastNetworkError = err;
      if (isLikelyNetworkFetchError(err) && attempt < maxRetries) {
        await delayMs(500 * Math.pow(2, attempt) + Math.floor(Math.random() * 250));
        continue;
      }
      if (isLikelyNetworkFetchError(err)) {
        throw new WorkspaceNetworkError(formatWorkspaceNetworkFailureMessage(contextLabelFa));
      }
      throw err;
    }
  }

  throw new WorkspaceNetworkError(
    formatWorkspaceNetworkFailureMessage(
      lastNetworkError instanceof Error && lastNetworkError.message
        ? `${contextLabelFa}`
        : contextLabelFa
    )
  );
}

export async function verifyGoogleWorkspaceConnection(params: {
  accessToken: string;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<{ ok: true; email?: string; displayName?: string }> {
  const { accessToken, fetchImpl } = params;
  if (!accessToken?.trim()) {
    throw new WorkspaceAuthExpiredError();
  }
  const res = await fetchWithWorkspaceRetry(
    'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    {
      contextLabelFa: 'بررسی اعتبار اتصال Google Drive',
      maxRetries: 2,
      timeoutMs: 15_000,
      fetchImpl,
    }
  );
  if (!res.ok) {
    // If about endpoint returned 403, test fallback files endpoint with pageSize=1
    if (res.status === 403) {
      try {
        const fallbackRes = await fetchWithWorkspaceRetry(
          'https://www.googleapis.com/drive/v3/files?pageSize=1&fields=files(id)',
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          },
          {
            contextLabelFa: 'بررسی دسترسی به فایل‌های Google Drive',
            maxRetries: 1,
            timeoutMs: 10_000,
            fetchImpl,
          }
        );
        if (fallbackRes.ok) {
          return { ok: true };
        }
      } catch {
        // Continue to standard error reporting
      }
    }
    const msg = await parseGoogleErrorMessage(res);
    if (res.status === 401 || res.status === 403) {
      throw new WorkspaceAuthExpiredError(
        `دسترسی Google Drive معتبر نیست یا منقضی شده است: ${msg}`
      );
    }
    throw new Error(`خطا در بررسی اتصال Google Drive: ${msg}`);
  }
  const data = (await res.json().catch(() => ({}))) as {
    user?: { emailAddress?: string; displayName?: string };
  };
  return {
    ok: true,
    email: data.user?.emailAddress,
    displayName: data.user?.displayName,
  };
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  sizeBytes?: number;
  webViewLink?: string;
}

export interface SpreadsheetTabInfo {
  sheetId: number;
  title: string;
  rowCount?: number;
  columnCount?: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl?: string;
  tabs: SpreadsheetTabInfo[];
}

export interface ImportedWorkspaceDocument {
  name: string;
  format: SourceFileFormat;
  sizeBytes: number;
  presetText?: string;
  file?: File;
}

function escapeDriveQueryString(input: string): string {
  return input.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function parseGoogleErrorMessage(res: Response): Promise<string> {
  const raw = await res.text().catch(() => '');
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; status?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // non-json error body
  }
  return raw || `HTTP ${res.status}`;
}

export async function listDriveFiles(params: {
  accessToken: string;
  searchQuery?: string;
  onlySpreadsheets?: boolean;
  pageSize?: number;
}): Promise<DriveFileItem[]> {
  const { accessToken, searchQuery = '', onlySpreadsheets = false, pageSize = 25 } = params;

  const clauses: string[] = ['trashed = false'];
  if (onlySpreadsheets) {
    clauses.push(`mimeType = '${GOOGLE_SHEET_MIME}'`);
  } else {
    clauses.push(
      `(` +
        [
          `mimeType = '${GOOGLE_DOC_MIME}'`,
          `mimeType = '${GOOGLE_SHEET_MIME}'`,
          `mimeType = '${GOOGLE_SLIDES_MIME}'`,
          `mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'`,
          `mimeType = 'application/pdf'`,
          `mimeType = 'text/markdown'`,
          `mimeType = 'text/plain'`,
          `mimeType = 'text/csv'`,
          `mimeType = 'text/html'`,
          `mimeType = 'application/json'`,
          `name contains '.md'`,
          `name contains '.docx'`,
          `name contains '.pdf'`,
          `name contains '.txt'`,
        ].join(' or ') +
        `)`
    );
  }

  const trimmedSearch = searchQuery.trim();
  if (trimmedSearch) {
    clauses.push(`name contains '${escapeDriveQueryString(trimmedSearch)}'`);
  }

  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set('q', clauses.join(' and '));
  url.searchParams.set('pageSize', String(Math.min(50, Math.max(5, pageSize))));
  url.searchParams.set('orderBy', 'modifiedTime desc');
  url.searchParams.set(
    'fields',
    'files(id,name,mimeType,modifiedTime,size,webViewLink)'
  );

  const res = await fetchWithWorkspaceRetry(
    url.toString(),
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    { contextLabelFa: 'دریافت فهرست فایل‌های Google Drive' }
  );

  if (!res.ok) {
    const msg = await parseGoogleErrorMessage(res);
    throw new Error(`خطا در خواندن لیست فایل‌های Google Drive: ${msg}`);
  }

  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      modifiedTime?: string;
      size?: string;
      webViewLink?: string;
    }>;
  };

  return (data.files || []).map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    modifiedTime: f.modifiedTime,
    sizeBytes: f.size ? Number(f.size) || 0 : 0,
    webViewLink: f.webViewLink,
  }));
}

export async function listSpreadsheetTabs(params: {
  accessToken: string;
  spreadsheetId: string;
}): Promise<SpreadsheetMetadata> {
  const { accessToken, spreadsheetId } = params;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=properties.title,spreadsheetUrl,sheets.properties`;

  const res = await fetchWithWorkspaceRetry(
    url,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    { contextLabelFa: 'خواندن ساختار Google Sheet' }
  );

  if (!res.ok) {
    const msg = await parseGoogleErrorMessage(res);
    throw new Error(`خطا در خواندن ساختار Google Sheet: ${msg}`);
  }

  const data = (await res.json()) as {
    properties?: { title?: string };
    spreadsheetUrl?: string;
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  };

  return {
    spreadsheetId,
    title: data.properties?.title || 'Google Spreadsheet',
    spreadsheetUrl: data.spreadsheetUrl,
    tabs: (data.sheets || [])
      .map((s) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title || '',
        rowCount: s.properties?.gridProperties?.rowCount,
        columnCount: s.properties?.gridProperties?.columnCount,
      }))
      .filter((t) => Boolean(t.title)),
  };
}

export async function readSpreadsheetTabValues(params: {
  accessToken: string;
  spreadsheetId: string;
  sheetTitle: string;
  maxRange?: string;
}): Promise<string[][]> {
  const { accessToken, spreadsheetId, sheetTitle, maxRange } = params;
  const safeTab = sheetTitle.replace(/'/g, "''");
  // Query full sheet grid by default so large ECU/calibration tables (>500 rows or >26 cols) are never silently truncated
  const rangeExpr = maxRange?.trim() ? `'${safeTab}'!${maxRange.trim()}` : `'${safeTab}'`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(rangeExpr)}`;

  const res = await fetchWithWorkspaceRetry(
    url,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    { contextLabelFa: `خواندن داده‌های تب «${sheetTitle}»` }
  );

  if (!res.ok) {
    const msg = await parseGoogleErrorMessage(res);
    throw new Error(`خطا در خواندن داده‌های تب «${sheetTitle}»: ${msg}`);
  }

  const data = (await res.json()) as { values?: unknown[][] };
  return (data.values || []).map((row) =>
    (Array.isArray(row) ? row : []).map((cell) => String(cell ?? '').trim())
  );
}

export function convertSheetValuesToMarkdown(params: {
  spreadsheetTitle: string;
  sheetTitle: string;
  values: string[][];
}): string {
  const { spreadsheetTitle, sheetTitle, values } = params;
  const nonEmptyRows = values.filter((row) => row.some((c) => c.trim().length > 0));
  if (nonEmptyRows.length === 0) {
    return `# ${spreadsheetTitle} — ${sheetTitle}\n\n(جدول خالی است)`;
  }

  const maxCols = Math.max(1, ...nonEmptyRows.map((r) => r.length));
  const normalizeRow = (row: string[]) =>
    Array.from({ length: maxCols }, (_, idx) =>
      (row[idx] ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim()
    );

  const header = normalizeRow(nonEmptyRows[0]);
  const separator = Array.from({ length: maxCols }, () => '---');
  const body = nonEmptyRows.slice(1).map(normalizeRow);

  const lines = [
    `# ${spreadsheetTitle} — ${sheetTitle}`,
    '',
    `| ${header.join(' | ')} |`,
    `| ${separator.join(' | ')} |`,
    ...body.map((r) => `| ${r.join(' | ')} |`),
  ];
  return lines.join('\n');
}

function inferFormatFromFileName(name: string, mimeType: string): SourceFileFormat {
  const lower = name.toLowerCase();
  if (lower.endsWith('.docx') || mimeType.includes('wordprocessingml')) return 'docx';
  if (lower.endsWith('.pdf') || mimeType === 'application/pdf') return 'pdf';
  if (lower.endsWith('.csv') || mimeType === 'text/csv') return 'csv';
  if (lower.endsWith('.json') || mimeType === 'application/json') return 'json';
  if (lower.endsWith('.html') || lower.endsWith('.htm') || mimeType === 'text/html') return 'html';
  if (lower.endsWith('.txt') || mimeType === 'text/plain') return 'txt';
  return 'md';
}

export async function downloadDriveFileForImport(params: {
  accessToken: string;
  file: DriveFileItem;
  selectedSheetTabs?: string[];
}): Promise<ImportedWorkspaceDocument> {
  const { accessToken, file, selectedSheetTabs } = params;

  if (file.mimeType === GOOGLE_DOC_MIME) {
    let res = await fetchWithWorkspaceRetry(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        file.id
      )}/export?mimeType=text/markdown`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      { contextLabelFa: `دریافت متن «${file.name}» از Google Docs` }
    );
    if (!res.ok) {
      res = await fetchWithWorkspaceRetry(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
          file.id
        )}/export?mimeType=text/plain`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
        { contextLabelFa: `دریافت متن ساده «${file.name}» از Google Docs` }
      );
    }
    if (!res.ok) {
      const msg = await parseGoogleErrorMessage(res);
      throw new Error(`خطا در خروجی گرفتن از Google Doc «${file.name}»: ${msg}`);
    }
    const text = await res.text();
    const outName = file.name.endsWith('.md') ? file.name : `${file.name}.md`;
    return {
      name: outName,
      format: 'md',
      sizeBytes: new Blob([text]).size,
      presetText: text,
    };
  }

  if (file.mimeType === GOOGLE_SHEET_MIME) {
    const meta = await listSpreadsheetTabs({
      accessToken,
      spreadsheetId: file.id,
    });
    const tabsToRead =
      selectedSheetTabs && selectedSheetTabs.length > 0
        ? meta.tabs.filter((t) => selectedSheetTabs.includes(t.title))
        : meta.tabs;

    if (tabsToRead.length === 0) {
      throw new Error(`هیچ تب قابل خواندنی در فایل «${file.name}» یافت نشد.`);
    }

    const mdSections: string[] = [];
    for (const tab of tabsToRead) {
      const values = await readSpreadsheetTabValues({
        accessToken,
        spreadsheetId: file.id,
        sheetTitle: tab.title,
      });
      mdSections.push(
        convertSheetValuesToMarkdown({
          spreadsheetTitle: meta.title || file.name,
          sheetTitle: tab.title,
          values,
        })
      );
    }

    const combinedText = mdSections.join('\n\n---\n\n');
    const outName = file.name.endsWith('.md') ? file.name : `${file.name}.md`;
    return {
      name: outName,
      format: 'md',
      sizeBytes: new Blob([combinedText]).size,
      presetText: combinedText,
    };
  }

  if (file.mimeType === GOOGLE_SLIDES_MIME) {
    const res = await fetchWithWorkspaceRetry(
      `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(file.id)}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      { contextLabelFa: `خواندن اسلایدهای «${file.name}»` }
    );
    if (!res.ok) {
      const msg = await parseGoogleErrorMessage(res);
      throw new Error(`خطا در خواندن اسلایدهای Google Slides «${file.name}»: ${msg}`);
    }
    const presentation = (await res.json()) as GoogleSlidesPresentationPayload;
    const markdown = extractPresentationTextToMarkdown(presentation, file.name);
    const outName = file.name.endsWith('.md') ? file.name : `${file.name}.md`;
    return {
      name: outName,
      format: 'md',
      sizeBytes: new Blob([markdown]).size,
      presetText: markdown,
    };
  }

  const res = await fetchWithWorkspaceRetry(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
    { contextLabelFa: `دانلود فایل «${file.name}» از Google Drive` }
  );
  if (!res.ok) {
    const msg = await parseGoogleErrorMessage(res);
    throw new Error(`خطا در دریافت فایل «${file.name}» از Google Drive: ${msg}`);
  }

  const format = inferFormatFromFileName(file.name, file.mimeType);
  if (format === 'docx' || format === 'pdf') {
    const blob = await res.blob();
    const fileObj = new File([blob], file.name, {
      type: file.mimeType || blob.type || 'application/octet-stream',
    });
    return {
      name: file.name,
      format,
      sizeBytes: fileObj.size,
      file: fileObj,
    };
  }

  const text = await res.text();
  return {
    name: file.name,
    format,
    sizeBytes: new Blob([text]).size,
    presetText: text,
  };
}

export type FinalExportFormat = 'docx' | 'md';

export interface DriveUploadResult {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  webViewLink?: string;
  updated: boolean;
}

export function normalizeDriveExportFileName(
  fileName: string,
  format: FinalExportFormat
): string {
  const cleaned = String(fileName || '')
    .replace(/[\u0000-\u001F\u007F/\\:*?"<>|]/g, '_')
    .trim();
  const ext = format === 'docx' ? '.docx' : '.md';
  const base = cleaned || (format === 'docx' ? 'book_export' : 'book_export');
  const lower = base.toLowerCase();
  if (lower.endsWith(ext)) return base;
  const strippedOther = base.replace(/\.(docx|md|markdown)$/i, '');
  return `${strippedOther || 'book_export'}${ext}`;
}

export function buildMultipartRelatedUploadPayload(params: {
  metadata: Record<string, unknown>;
  contentBytes: Uint8Array;
  mimeType: string;
  boundary?: string;
}): { contentType: string; bytes: Uint8Array } {
  const { metadata, contentBytes, mimeType } = params;
  const boundary =
    params.boundary || `drive_upload_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const encoder = new TextEncoder();

  const metaPart = encoder.encode(
    `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`
  );
  const closing = encoder.encode(`\r\n--${boundary}--`);

  const combined = new Uint8Array(metaPart.byteLength + contentBytes.byteLength + closing.byteLength);
  combined.set(metaPart, 0);
  combined.set(contentBytes, metaPart.byteLength);
  combined.set(closing, metaPart.byteLength + contentBytes.byteLength);

  return {
    contentType: `multipart/related; boundary=${boundary}`,
    bytes: combined,
  };
}

export async function listDriveExportFiles(params: {
  accessToken: string;
  formatFilter?: 'all' | FinalExportFormat;
  searchQuery?: string;
  folderId?: string;
  pageSize?: number;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<DriveFileItem[]> {
  const {
    accessToken,
    formatFilter = 'all',
    searchQuery = '',
    folderId,
    pageSize = 30,
    fetchImpl,
  } = params;

  const clauses: string[] = ['trashed = false'];
  if (formatFilter === 'docx') {
    clauses.push(`(mimeType = '${DOCX_MIME_TYPE}' or name contains '.docx')`);
  } else if (formatFilter === 'md') {
    clauses.push(`(mimeType = 'text/markdown' or name contains '.md')`);
  } else {
    clauses.push(
      `(mimeType = '${DOCX_MIME_TYPE}' or mimeType = 'text/markdown' or name contains '.docx' or name contains '.md')`
    );
  }

  if (folderId?.trim()) {
    clauses.push(`'${escapeDriveQueryString(folderId.trim())}' in parents`);
  }

  const trimmedSearch = searchQuery.trim();
  if (trimmedSearch) {
    clauses.push(`name contains '${escapeDriveQueryString(trimmedSearch)}'`);
  }

  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set('q', clauses.join(' and '));
  url.searchParams.set('pageSize', String(Math.min(100, Math.max(1, pageSize))));
  url.searchParams.set('orderBy', 'modifiedTime desc');
  url.searchParams.set(
    'fields',
    'files(id,name,mimeType,modifiedTime,size,webViewLink)'
  );

  const res = await fetchWithWorkspaceRetry(
    url.toString(),
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    { contextLabelFa: 'دریافت فهرست فایل‌های .docx و .md از Google Drive', fetchImpl }
  );

  if (!res.ok) {
    const msg = await parseGoogleErrorMessage(res);
    throw new Error(`خطا در خواندن فهرست فایل‌های .docx و .md در Google Drive: ${msg}`);
  }

  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      modifiedTime?: string;
      size?: string;
      webViewLink?: string;
    }>;
  };

  return (data.files || []).map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    modifiedTime: f.modifiedTime,
    sizeBytes: f.size ? Number(f.size) || 0 : 0,
    webViewLink: f.webViewLink,
  }));
}

export async function findOrCreateDriveFolder(params: {
  accessToken: string;
  folderName: string;
  parentId?: string;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<{ id: string; name: string }> {
  const { accessToken, folderName, parentId, fetchImpl } = params;
  const safeName = folderName.trim() || 'Persian Book Studio Exports';

  const clauses = [
    'trashed = false',
    `mimeType = '${DRIVE_FOLDER_MIME}'`,
    `name = '${escapeDriveQueryString(safeName)}'`,
  ];
  if (parentId?.trim()) {
    clauses.push(`'${escapeDriveQueryString(parentId.trim())}' in parents`);
  }

  const listUrl = new URL('https://www.googleapis.com/drive/v3/files');
  listUrl.searchParams.set('q', clauses.join(' and '));
  listUrl.searchParams.set('pageSize', '1');
  listUrl.searchParams.set('fields', 'files(id,name)');

  const searchRes = await fetchWithWorkspaceRetry(
    listUrl.toString(),
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    { contextLabelFa: `جستجوی پوشه «${safeName}» در Google Drive`, fetchImpl }
  );
  if (searchRes.ok) {
    const found = (await searchRes.json()) as { files?: Array<{ id: string; name: string }> };
    if (found.files && found.files.length > 0) {
      return found.files[0];
    }
  } else if (searchRes.status === 403) {
    const msg = await parseGoogleErrorMessage(searchRes);
    throw new Error(`عدم دسترسی به Google Drive هنگام جستجوی پوشه «${safeName}»: ${msg}`);
  }

  const createBody: Record<string, unknown> = {
    name: safeName,
    mimeType: DRIVE_FOLDER_MIME,
  };
  if (parentId?.trim()) {
    createBody.parents = [parentId.trim()];
  }

  const createRes = await fetchWithWorkspaceRetry(
    'https://www.googleapis.com/drive/v3/files?fields=id,name',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(createBody),
    },
    { contextLabelFa: `ایجاد پوشه «${safeName}» در Google Drive`, fetchImpl }
  );
  if (!createRes.ok) {
    const msg = await parseGoogleErrorMessage(createRes);
    throw new Error(`خطا در ایجاد پوشه «${safeName}» در Google Drive: ${msg}`);
  }
  return (await createRes.json()) as { id: string; name: string };
}

export async function findDriveFileByNameInFolder(params: {
  accessToken: string;
  fileName: string;
  folderId: string;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<{ id: string; name: string; webViewLink?: string } | null> {
  const { accessToken, fileName, folderId, fetchImpl } = params;
  const safeName = fileName.trim();
  if (!safeName || !folderId.trim()) return null;

  const clauses = [
    'trashed = false',
    `mimeType != '${DRIVE_FOLDER_MIME}'`,
    `name = '${escapeDriveQueryString(safeName)}'`,
    `'${escapeDriveQueryString(folderId.trim())}' in parents`,
  ];

  const listUrl = new URL('https://www.googleapis.com/drive/v3/files');
  listUrl.searchParams.set('q', clauses.join(' and '));
  listUrl.searchParams.set('pageSize', '1');
  listUrl.searchParams.set('orderBy', 'modifiedTime desc');
  listUrl.searchParams.set('fields', 'files(id,name,webViewLink)');

  const res = await fetchWithWorkspaceRetry(
    listUrl.toString(),
    { headers: { Authorization: `Bearer ${accessToken}` } },
    { contextLabelFa: `بررسی وجود فایل «${safeName}» در پوشه درایو`, maxRetries: 2, fetchImpl }
  );
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as {
    files?: Array<{ id: string; name: string; webViewLink?: string }>;
  } | null;
  return data?.files?.[0] || null;
}

export interface DedicatedDriveWorkspaceStructure {
  rootFolder: { id: string; name: string };
  subFolders: {
    documents: { id: string; name: string };
    calibration: { id: string; name: string };
    dyno: { id: string; name: string };
    audits: { id: string; name: string };
  };
}

export async function setupDedicatedDriveWorkspace(params: {
  accessToken: string;
  rootFolderName?: string;
}): Promise<DedicatedDriveWorkspaceStructure> {
  const rootName =
    params.rootFolderName ||
    'کتاب مرجع و دایرةالمعارف کالیبراسیون خودرو و ریمپ — Hossein Roosta';
  const root = await findOrCreateDriveFolder({
    accessToken: params.accessToken,
    folderName: rootName,
  });

  const docs = await findOrCreateDriveFolder({
    accessToken: params.accessToken,
    folderName: '۰۱_فصول_و_مستندات_Word_و_Markdown',
    parentId: root.id,
  });
  const calib = await findOrCreateDriveFolder({
    accessToken: params.accessToken,
    folderName: '۰۲_جداول_کالیبراسیون_و_WinOLS_2.24',
    parentId: root.id,
  });
  const dyno = await findOrCreateDriveFolder({
    accessToken: params.accessToken,
    folderName: '۰۳_گراف‌ها_و_آنالیزهای_داینو',
    parentId: root.id,
  });
  const audits = await findOrCreateDriveFolder({
    accessToken: params.accessToken,
    folderName: '۰۴_کارنامه_ممیزی_و_گزارش‌های_کیفیت',
    parentId: root.id,
  });

  return {
    rootFolder: root,
    subFolders: {
      documents: docs,
      calibration: calib,
      dyno,
      audits,
    },
  };
}

export async function moveDriveFileToFolder(params: {
  accessToken: string;
  fileId: string;
  folderId: string;
  removeParentIds?: string[];
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<boolean> {
  const { accessToken, fileId, folderId, removeParentIds, fetchImpl } = params;
  try {
    let parentsToRemove = removeParentIds ? [...removeParentIds] : [];
    if (!removeParentIds) {
      const metaRes = await fetchWithWorkspaceRetry(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=parents`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
        { contextLabelFa: 'بررسی والد پوشه فایل درایو', maxRetries: 2, fetchImpl }
      );
      if (metaRes.ok) {
        const metaJson = (await metaRes.json()) as { parents?: string[] };
        parentsToRemove = metaJson.parents || [];
      }
    }

    const cleanedRemove = parentsToRemove.filter((p) => p && p !== folderId);
    const qs = new URLSearchParams({
      addParents: folderId,
      fields: 'id,parents',
    });
    if (cleanedRemove.length > 0) {
      qs.set('removeParents', cleanedRemove.join(','));
    }

    const res = await fetchWithWorkspaceRetry(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${qs.toString()}`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
      { contextLabelFa: 'انتقال فایل به پوشه مقصد در Google Drive', maxRetries: 2, fetchImpl }
    );
    if (!res.ok) {
      const msg = await parseGoogleErrorMessage(res);
      console.warn(`Could not move file ${fileId} into folder ${folderId}: ${msg}`);
      return false;
    }
    return true;
  } catch (err) {
    if (err instanceof WorkspaceAuthExpiredError) {
      throw err;
    }
    console.warn(`Error moving file ${fileId} into folder ${folderId}:`, err);
    return false;
  }
}

async function uploadResumableChunksToDrive(params: {
  accessToken: string;
  fileName: string;
  mimeType: string;
  contentBytes: Uint8Array;
  existingFileId?: string | null;
  metadata: Record<string, unknown>;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<{ id: string; name: string; webViewLink?: string }> {
  const { accessToken, fileName, mimeType, contentBytes, existingFileId, metadata, fetchImpl } =
    params;

  const initEndpoint = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
        existingFileId
      )}?uploadType=resumable&fields=id,name,webViewLink`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink';

  const initRes = await fetchWithWorkspaceRetry(
    initEndpoint,
    {
      method: existingFileId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': mimeType,
        'X-Upload-Content-Length': String(contentBytes.byteLength),
      },
      body: JSON.stringify(metadata),
    },
    { contextLabelFa: `شروع آپلود قطعه‌بندی‌شده فایل «${fileName}»`, maxRetries: 3, fetchImpl }
  );

  if (!initRes.ok) {
    const msg = await parseGoogleErrorMessage(initRes);
    throw new Error(`خطا در آغاز آپلود فایل «${fileName}» در Google Drive: ${msg}`);
  }

  const uploadUrl = initRes.headers.get('Location') || initRes.headers.get('location');
  if (!uploadUrl) {
    throw new Error(`آدرس جلسه آپلود (Resumable Session URL) برای «${fileName}» دریافت نشد.`);
  }

  const totalBytes = contentBytes.byteLength;
  const chunkSize = DRIVE_RESUMABLE_CHUNK_BYTES;
  let offset = 0;

  while (offset < totalBytes) {
    const endExclusive = Math.min(totalBytes, offset + chunkSize);
    const slice = contentBytes.subarray(offset, endExclusive);
    const rangeHeader = `bytes ${offset}-${endExclusive - 1}/${totalBytes}`;
    const chunkBlob = new Blob([slice.slice()], { type: mimeType });

    const putRes = await fetchWithWorkspaceRetry(
      uploadUrl,
      {
        method: 'PUT',
        headers: {
          'Content-Type': mimeType,
          'Content-Range': rangeHeader,
        },
        body: chunkBlob,
      },
      {
        contextLabelFa: `ارسال بخش ${Math.floor(offset / chunkSize) + 1} از «${fileName}»`,
        maxRetries: 3,
        timeoutMs: 60_000,
        fetchImpl,
      }
    );

    if (putRes.status === 200 || putRes.status === 201) {
      return (await putRes.json()) as { id: string; name: string; webViewLink?: string };
    }

    if (putRes.status === 308) {
      const committedRange = putRes.headers.get('Range') || putRes.headers.get('range');
      if (committedRange) {
        const match = /bytes=0-(\d+)/i.exec(committedRange);
        if (match) {
          offset = Number(match[1]) + 1;
          continue;
        }
      }
      offset = endExclusive;
      continue;
    }

    const msg = await parseGoogleErrorMessage(putRes);
    throw new Error(`خطا در ارسال محتوای فایل «${fileName}» به Google Drive: ${msg}`);
  }

  throw new Error(`آپلود فایل «${fileName}» تکمیل نشد (پاسخ نهایی از Google Drive دریافت نشد).`);
}

async function uploadMultipartToDrive(params: {
  accessToken: string;
  fileName: string;
  mimeType: string;
  contentBytes: Uint8Array;
  existingFileId?: string | null;
  metadata: Record<string, unknown>;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<{ id: string; name: string; webViewLink?: string }> {
  const { accessToken, fileName, mimeType, contentBytes, existingFileId, metadata, fetchImpl } =
    params;
  const multipart = buildMultipartRelatedUploadPayload({
    metadata,
    contentBytes,
    mimeType,
  });

  const endpoint = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
        existingFileId
      )}?uploadType=multipart&fields=id,name,webViewLink`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink';

  const res = await fetchWithWorkspaceRetry(
    endpoint,
    {
      method: existingFileId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': multipart.contentType,
      },
      body: new Blob([multipart.bytes.slice()], { type: multipart.contentType }),
    },
    { contextLabelFa: `ذخیره فایل «${fileName}» در Google Drive`, maxRetries: 3, timeoutMs: 60_000, fetchImpl }
  );

  if (!res.ok) {
    const msg = await parseGoogleErrorMessage(res);
    throw new Error(`خطا در ذخیره فایل «${fileName}» در Google Drive: ${msg}`);
  }

  return (await res.json()) as { id: string; name: string; webViewLink?: string };
}

export async function uploadFileToDrive(params: {
  accessToken: string;
  fileName: string;
  mimeType: string;
  data: Blob | string | Uint8Array;
  existingFileId?: string | null;
  folderId?: string | null;
  description?: string;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<{ id: string; name: string; webViewLink?: string }> {
  const { accessToken, fileName, mimeType, data, existingFileId, folderId, description, fetchImpl } =
    params;
  const contentBytes =
    data instanceof Uint8Array
      ? data
      : typeof data === 'string'
        ? new TextEncoder().encode(data)
        : new Uint8Array(await data.arrayBuffer());

  const runUpload = async (targetExistingId: string | null | undefined) => {
    const metadata: Record<string, unknown> = targetExistingId
      ? { name: fileName }
      : { name: fileName, mimeType };
    if (description) {
      metadata.description = description.slice(0, 500);
    }
    if (!targetExistingId && folderId?.trim()) {
      metadata.parents = [folderId.trim()];
    }

    if (contentBytes.byteLength > DRIVE_MULTIPART_MAX_BYTES) {
      try {
        return await uploadResumableChunksToDrive({
          accessToken,
          fileName,
          mimeType,
          contentBytes,
          existingFileId: targetExistingId,
          metadata,
          fetchImpl,
        });
      } catch (err) {
        // Fallback to multipart once for medium payloads (<= 8 MiB) if CORS/proxy blocked PUT to resumable session URL
        if (err instanceof WorkspaceNetworkError && contentBytes.byteLength <= 8 * 1024 * 1024) {
          return await uploadMultipartToDrive({
            accessToken,
            fileName,
            mimeType,
            contentBytes,
            existingFileId: targetExistingId,
            metadata,
            fetchImpl,
          });
        }
        throw err;
      }
    }

    return await uploadMultipartToDrive({
      accessToken,
      fileName,
      mimeType,
      contentBytes,
      existingFileId: targetExistingId,
      metadata,
      fetchImpl,
    });
  };

  try {
    return await runUpload(existingFileId);
  } catch (err) {
    // If existingFileId was deleted or inaccessible (404), create fresh file cleanly inside folderId
    if (
      existingFileId &&
      err instanceof Error &&
      (err.message.includes('404') || err.message.toLowerCase().includes('file not found'))
    ) {
      return await runUpload(null);
    }
    throw err;
  }
}

export async function uploadFinalDocumentToDrive(params: {
  accessToken: string;
  fileName: string;
  format: FinalExportFormat;
  data: Blob | string | Uint8Array;
  existingFileId?: string | null;
  folderId?: string | null;
  description?: string;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<DriveUploadResult> {
  const { accessToken, format, data, existingFileId, folderId, description, fetchImpl } = params;
  const normalizedName = normalizeDriveExportFileName(params.fileName, format);
  const mimeType = format === 'docx' ? DOCX_MIME_TYPE : MARKDOWN_MIME_TYPE;
  const sizeBytes =
    data instanceof Uint8Array
      ? data.byteLength
      : typeof data === 'string'
        ? new TextEncoder().encode(data).byteLength
        : data.size;

  const uploaded = await uploadFileToDrive({
    accessToken,
    fileName: normalizedName,
    mimeType,
    data,
    existingFileId,
    folderId,
    description,
    fetchImpl,
  });

  return {
    id: uploaded.id,
    name: uploaded.name || normalizedName,
    mimeType,
    sizeBytes,
    webViewLink:
      uploaded.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(uploaded.id)}/view`,
    updated: Boolean(existingFileId),
  };
}

export function createGoogleDriveService(accessToken: string) {
  return {
    listFiles: (options?: {
      searchQuery?: string;
      onlySpreadsheets?: boolean;
      pageSize?: number;
    }) => listDriveFiles({ accessToken, ...options }),

    listExportFiles: (options?: {
      formatFilter?: 'all' | FinalExportFormat;
      searchQuery?: string;
      folderId?: string;
      pageSize?: number;
    }) => listDriveExportFiles({ accessToken, ...options }),

    findOrCreateFolder: (folderName: string, parentId?: string) =>
      findOrCreateDriveFolder({ accessToken, folderName, parentId }),

    uploadFile: (options: {
      fileName: string;
      mimeType: string;
      data: Blob | string | Uint8Array;
      existingFileId?: string | null;
      folderId?: string | null;
      description?: string;
    }) => uploadFileToDrive({ accessToken, ...options }),

    uploadFinalDocument: (options: {
      fileName: string;
      format: FinalExportFormat;
      data: Blob | string | Uint8Array;
      existingFileId?: string | null;
      folderId?: string | null;
      description?: string;
    }) => uploadFinalDocumentToDrive({ accessToken, ...options }),
  };
}

export interface BookSpreadsheetTabData {
  tabTitle: string;
  rows: string[][];
}

export function buildBookSpreadsheetReportPayload(params: {
  book: ParsedBook;
  auditReport?: AuditReportDto | null;
  conflicts?: ConflictDto[];
  winolsReport?: WinolsExtractionReport | null;
}): BookSpreadsheetTabData[] {
  const { book, auditReport = null, conflicts = [], winolsReport = null } = params;

  const totalSections = book.chapters.reduce((s, c) => s + c.sections.length, 0);
  const openConflicts = conflicts.filter((c) => c.status === 'open').length;

  const summaryRows: string[][] = [
    ['شاخص کیفیت و ممیزی', 'مقدار ثبت‌شده'],
    ['عنوان کتاب', book.title],
    ['زیرعنوان', book.subtitle || '-'],
    ['تعداد فصل‌ها', String(book.chapters.length)],
    ['تعداد کل زیربخش‌ها', String(totalSections)],
    ['درصد پوشش بدون افت (٪)', String(auditReport?.coveragePercent ?? 100)],
    ['تعداد واحدهای متنی یکتا', String(auditReport?.uniqueUnitsPreserved ?? 0)],
    ['تعداد موارد ادغام‌شده', String(auditReport?.duplicatesMerged ?? 0)],
    ['تناقض‌های باز', String(openConflicts)],
    ['نقشه‌های WinOLS شناسایی‌شده', String(winolsReport?.mapsDetected ?? 0)],
    ['تعداد مدخل واژه‌نامه', String(book.glossary?.length ?? 0)],
    ['تعداد پاورقی‌ها', String(book.footnotes?.length ?? 0)],
  ];

  const chapterRows: string[][] = [
    ['شماره فصل', 'عنوان فصل', 'تعداد زیربخش', 'تعداد کادر موضوعی', 'تعداد جدول', 'منبع اصلی'],
    ...book.chapters.map((ch) => {
      const callouts = ch.sections.reduce(
        (s, sec) => s + sec.blocks.filter((b) => b.type === 'callout').length,
        0
      );
      const tables = ch.sections.reduce(
        (s, sec) => s + sec.blocks.filter((b) => b.type === 'table').length,
        0
      );
      return [
        String(ch.chapterNumber),
        ch.title,
        String(ch.sections.length),
        String(callouts),
        String(tables),
        ch.sourceFileName || '-',
      ];
    }),
  ];

  const winolsRows: string[][] = [
    [
      'کد نقشه',
      'نام فارسی',
      'دسته',
      'مدل‌های ECU',
      'آدرس‌های هگز',
      'ابعاد',
      'محدوده RPM / بار',
      'ضریب (Factor)',
      'تغییر پیشنهادی',
      'نکته ایمنی',
    ],
    ...(winolsReport?.entries || []).map((entry) => [
      entry.mapCode,
      entry.mapNameFa,
      entry.categoryLabelFa,
      entry.ecuModels.join(', ') || '-',
      entry.hexAddresses.join(', ') || '-',
      entry.dimensions,
      entry.targetZoneLabelFa || '-',
      entry.damosMeta?.factor !== undefined ? String(entry.damosMeta.factor) : '-',
      entry.recommendedDeltaLabel || '-',
      entry.safetyChecklistFa || '-',
    ]),
  ];

  return [
    { tabTitle: 'خلاصه_ممیزی', rows: summaryRows },
    { tabTitle: 'فهرست_فصل‌ها', rows: chapterRows },
    { tabTitle: 'نقشه‌های_WinOLS', rows: winolsRows },
  ];
}

export async function createBookSpreadsheet(params: {
  accessToken: string;
  title: string;
  book: ParsedBook;
  auditReport?: AuditReportDto | null;
  conflicts?: ConflictDto[];
  winolsReport?: WinolsExtractionReport | null;
}): Promise<{ spreadsheetId: string; spreadsheetUrl: string; title: string }> {
  const { accessToken, title, book, auditReport, conflicts, winolsReport } = params;
  const tabs = buildBookSpreadsheetReportPayload({
    book,
    auditReport,
    conflicts,
    winolsReport,
  });

  const createRes = await fetchWithWorkspaceRetry(
    'https://sheets.googleapis.com/v4/spreadsheets',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: { title },
        sheets: tabs.map((t) => ({
          properties: {
            title: t.tabTitle,
            rightToLeft: true,
          },
        })),
      }),
    },
    { contextLabelFa: 'ساخت فایل Google Sheet کتاب' }
  );

  if (!createRes.ok) {
    const msg = await parseGoogleErrorMessage(createRes);
    throw new Error(`خطا در ایجاد Google Sheet: ${msg}`);
  }

  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
  };

  const batchRes = await fetchWithWorkspaceRetry(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      created.spreadsheetId
    )}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        // RAW prevents spreadsheet formula injection / accidental evaluation of technical strings starting with =, +, -, @
        valueInputOption: 'RAW',
        data: tabs.map((t) => ({
          range: `'${t.tabTitle.replace(/'/g, "''")}'!A1`,
          values: t.rows,
        })),
      }),
    },
    { contextLabelFa: 'درج داده‌های گزارش در Google Sheet' }
  );

  if (!batchRes.ok) {
    const msg = await parseGoogleErrorMessage(batchRes);
    throw new Error(`فایل Google Sheet ساخته شد اما درج داده‌ها خطا داد: ${msg}`);
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(created.spreadsheetId)}/edit`,
    title: created.properties?.title || title,
  };
}

export async function updateExistingSpreadsheetTab(params: {
  accessToken: string;
  spreadsheetId: string;
  sheetTitle: string;
  rows: string[][];
}): Promise<{ updatedRows: number }> {
  const { accessToken, spreadsheetId, sheetTitle, rows } = params;
  const safeTab = sheetTitle.replace(/'/g, "''");
  const fullTabRange = `'${safeTab}'`;
  const rangeExpr = `'${safeTab}'!A1`;

  // Clear existing grid values first so shorter updates never leave stale trailing rows from prior exports
  const clearRes = await fetchWithWorkspaceRetry(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(fullTabRange)}:clear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    },
    { contextLabelFa: `پاک‌سازی تب «${sheetTitle}» در Google Sheets` }
  );
  if (!clearRes.ok) {
    const msg = await parseGoogleErrorMessage(clearRes);
    throw new Error(`خطا در پاک‌سازی تب «${sheetTitle}» پیش از به‌روزرسانی Google Sheets: ${msg}`);
  }

  const res = await fetchWithWorkspaceRetry(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(rangeExpr)}?valueInputOption=RAW`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: rangeExpr,
        majorDimension: 'ROWS',
        values: rows,
      }),
    },
    { contextLabelFa: `به‌روزرسانی تب «${sheetTitle}» در Google Sheets` }
  );

  if (!res.ok) {
    const msg = await parseGoogleErrorMessage(res);
    throw new Error(`خطا در به‌روزرسانی تب «${sheetTitle}» در Google Sheets: ${msg}`);
  }

  const data = (await res.json()) as { updatedRows?: number };
  return { updatedRows: data.updatedRows ?? rows.length };
}

export interface GoogleSlidesTextElement {
  textRun?: { content?: string };
}

export interface GoogleSlidesPageElement {
  shape?: {
    text?: { textElements?: GoogleSlidesTextElement[] };
  };
  table?: {
    tableRows?: Array<{
      tableCells?: Array<{
        text?: { textElements?: GoogleSlidesTextElement[] };
      }>;
    }>;
  };
}

export interface GoogleSlidesPresentationPayload {
  title?: string;
  slides?: Array<{
    objectId?: string;
    pageElements?: GoogleSlidesPageElement[];
    slideProperties?: {
      notesPage?: {
        pageElements?: GoogleSlidesPageElement[];
      };
    };
  }>;
}

function collectSlideTextElements(elements?: GoogleSlidesTextElement[]): string {
  if (!Array.isArray(elements)) return '';
  return elements
    .map((el) => el.textRun?.content || '')
    .join('')
    .replace(/\r/g, '')
    .trim();
}

export function extractPresentationTextToMarkdown(
  presentation: GoogleSlidesPresentationPayload,
  fallbackTitle = 'Google Slides'
): string {
  const title = (presentation.title || fallbackTitle).trim();
  const slides = Array.isArray(presentation.slides) ? presentation.slides : [];
  if (slides.length === 0) {
    return `# ${title}\n\n(ارائه بدون اسلاید است)`;
  }

  const parts: string[] = [`# ${title}`];
  slides.forEach((slide, idx) => {
    const slideBlocks: string[] = [];
    for (const el of slide.pageElements || []) {
      const shapeText = collectSlideTextElements(el.shape?.text?.textElements);
      if (shapeText) {
        slideBlocks.push(shapeText);
      }
      if (el.table?.tableRows && el.table.tableRows.length > 0) {
        const rows = el.table.tableRows.map((row) =>
          (row.tableCells || []).map((cell) =>
            collectSlideTextElements(cell.text?.textElements)
              .replace(/\|/g, '\\|')
              .replace(/\n+/g, ' ')
          )
        );
        const maxCols = Math.max(1, ...rows.map((r) => r.length));
        const padRow = (r: string[]) =>
          Array.from({ length: maxCols }, (_, i) => r[i] ?? '');
        const header = padRow(rows[0] || []);
        const sep = Array.from({ length: maxCols }, () => '---');
        const body = rows.slice(1).map(padRow);
        slideBlocks.push(
          [
            `| ${header.join(' | ')} |`,
            `| ${sep.join(' | ')} |`,
            ...body.map((r) => `| ${r.join(' | ')} |`),
          ].join('\n')
        );
      }
    }

    const notesTexts = (slide.slideProperties?.notesPage?.pageElements || [])
      .map((el) => collectSlideTextElements(el.shape?.text?.textElements))
      .filter((t) => t.length > 0);

    parts.push(`## اسلاید ${idx + 1}`);
    if (slideBlocks.length > 0) {
      parts.push(slideBlocks.join('\n\n'));
    } else {
      parts.push('(بدون متن)');
    }
    if (notesTexts.length > 0) {
      parts.push(`> یادداشت ارائه‌دهنده: ${notesTexts.join(' ')}`);
    }
  });

  return parts.join('\n\n');
}

export interface GoogleDocBatchSegment {
  text: string;
  namedStyleType: 'TITLE' | 'SUBTITLE' | 'HEADING_1' | 'HEADING_2' | 'NORMAL_TEXT';
}

export function buildGoogleDocSegmentsFromBook(book: ParsedBook): GoogleDocBatchSegment[] {
  const segments: GoogleDocBatchSegment[] = [];
  segments.push({ text: `${book.title}\n`, namedStyleType: 'TITLE' });
  if (book.subtitle?.trim()) {
    segments.push({ text: `${book.subtitle.trim()}\n`, namedStyleType: 'SUBTITLE' });
  }

  for (const ch of book.chapters) {
    segments.push({ text: `${ch.title}\n`, namedStyleType: 'HEADING_1' });
    for (const block of ch.introBlocks) {
      if (block.type === 'paragraph' && block.text.trim()) {
        segments.push({ text: `${block.text.trim()}\n`, namedStyleType: 'NORMAL_TEXT' });
      }
    }
    for (const sec of ch.sections) {
      const heading = sec.numberLabel ? `${sec.numberLabel}. ${sec.title}` : sec.title;
      segments.push({ text: `${heading}\n`, namedStyleType: 'HEADING_2' });
      for (const b of sec.blocks) {
        if (b.type === 'paragraph' && b.text.trim()) {
          segments.push({ text: `${b.text.trim()}\n`, namedStyleType: 'NORMAL_TEXT' });
        } else if (b.type === 'subheading' && b.text.trim()) {
          segments.push({ text: `${b.text.trim()}\n`, namedStyleType: 'HEADING_2' });
        } else if (b.type === 'list' && b.items.length > 0) {
          const listText = b.items
            .map((it, idx) => (b.ordered ? `${idx + 1}. ${it}` : `• ${it}`))
            .join('\n');
          segments.push({ text: `${listText}\n`, namedStyleType: 'NORMAL_TEXT' });
        } else if (b.type === 'callout') {
          const body = b.paragraphs.join('\n');
          segments.push({
            text: `【${b.title}】\n${body}\n`,
            namedStyleType: 'NORMAL_TEXT',
          });
        } else if (b.type === 'table') {
          const captionLine = b.caption ? `${b.caption}\n` : '';
          const headerLine = b.headers.join(' | ');
          const rowLines = b.rows.map((r) => r.join(' | ')).join('\n');
          segments.push({
            text: `${captionLine}${headerLine}\n${rowLines}\n`,
            namedStyleType: 'NORMAL_TEXT',
          });
        } else if (b.type === 'equation' && b.readable.trim()) {
          segments.push({ text: `${b.readable.trim()}\n`, namedStyleType: 'NORMAL_TEXT' });
        } else if (b.type === 'conflict_note') {
          segments.push({
            text: `تناقض (${b.topic}): روایت ۱ (${b.fileAName}): ${b.excerptA} | روایت ۲ (${b.fileBName}): ${b.excerptB}\n`,
            namedStyleType: 'NORMAL_TEXT',
          });
        }
      }
    }
  }

  return segments;
}

export async function createBookGoogleDoc(params: {
  accessToken: string;
  title: string;
  book: ParsedBook;
}): Promise<{ documentId: string; documentUrl: string; title: string }> {
  const { accessToken, title, book } = params;

  const createRes = await fetchWithWorkspaceRetry(
    'https://docs.googleapis.com/v1/documents',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title }),
    },
    { contextLabelFa: 'ساخت سند Google Doc کتاب' }
  );

  if (!createRes.ok) {
    const msg = await parseGoogleErrorMessage(createRes);
    throw new Error(`خطا در ایجاد Google Doc: ${msg}`);
  }

  const created = (await createRes.json()) as {
    documentId: string;
    title?: string;
  };

  const segments = buildGoogleDocSegmentsFromBook(book);
  const fullText = segments.map((s) => s.text).join('');
  if (fullText.length > 0) {
    const requests: Array<Record<string, unknown>> = [
      {
        insertText: {
          location: { index: 1 },
          text: fullText,
        },
      },
    ];

    let cursor = 1;
    for (const seg of segments) {
      const startIndex = cursor;
      const endIndex = cursor + seg.text.length;
      requests.push({
        updateParagraphStyle: {
          range: { startIndex, endIndex },
          paragraphStyle: {
            namedStyleType: seg.namedStyleType,
            direction: 'RIGHT_TO_LEFT',
          },
          fields: 'namedStyleType,direction',
        },
      });
      cursor = endIndex;
    }

    const batchRes = await fetchWithWorkspaceRetry(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(
        created.documentId
      )}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests }),
      },
      { contextLabelFa: 'درج متن در سند Google Doc کتاب' }
    );

    if (!batchRes.ok) {
      const msg = await parseGoogleErrorMessage(batchRes);
      throw new Error(`سند Google Doc ساخته شد اما درج محتوا خطا داد: ${msg}`);
    }
  }

  return {
    documentId: created.documentId,
    documentUrl: `https://docs.google.com/document/d/${encodeURIComponent(created.documentId)}/edit`,
    title: created.title || title,
  };
}

export interface BookSlidePlanItem {
  slideId: string;
  titleId: string;
  bodyId: string;
  title: string;
  body: string;
}

export function buildBookSlidesPlan(params: {
  book: ParsedBook;
  winolsReport?: WinolsExtractionReport | null;
  maxChapterSlides?: number;
}): BookSlidePlanItem[] {
  const { book, winolsReport = null, maxChapterSlides = 16 } = params;
  const plan: BookSlidePlanItem[] = [];

  plan.push({
    slideId: 'slide_cover',
    titleId: 'slide_cover_title',
    bodyId: 'slide_cover_body',
    title: book.title,
    body: [
      book.subtitle || 'ارائه ساختاریافته کتاب فنی',
      `تعداد فصل‌ها: ${book.chapters.length}`,
      `نقشه‌های WinOLS شناسایی‌شده: ${winolsReport?.mapsDetected ?? 0}`,
      `مداخل واژه‌نامه: ${book.glossary?.length ?? 0}`,
    ].join('\n'),
  });

  book.chapters.slice(0, maxChapterSlides).forEach((ch, idx) => {
    const bulletLines = ch.sections
      .slice(0, 8)
      .map((sec) => `• ${sec.numberLabel ? `${sec.numberLabel}. ` : ''}${sec.title}`);
    if (ch.sections.length > 8) {
      bulletLines.push(`• و ${ch.sections.length - 8} زیربخش دیگر...`);
    }
    plan.push({
      slideId: `slide_ch_${idx + 1}`,
      titleId: `slide_ch_${idx + 1}_title`,
      bodyId: `slide_ch_${idx + 1}_body`,
      title: ch.title,
      body: bulletLines.join('\n') || 'خلاصه مباحث کلیدی فصل',
    });
  });

  if (winolsReport && winolsReport.entries.length > 0) {
    const mapLines = winolsReport.entries
      .slice(0, 10)
      .map(
        (m) =>
          `• ${m.mapCode} (${m.mapNameFa}) — ${m.dimensions}${m.hexAddresses.length > 0 ? ` · ${m.hexAddresses[0]}` : ''}`
      );
    plan.push({
      slideId: 'slide_winols_summary',
      titleId: 'slide_winols_summary_title',
      bodyId: 'slide_winols_summary_body',
      title: 'خلاصه نقشه‌های کلیدی WinOLS و کالیبراسیون',
      body: mapLines.join('\n'),
    });
  }

  return plan;
}

export async function createBookPresentation(params: {
  accessToken: string;
  title: string;
  book: ParsedBook;
  winolsReport?: WinolsExtractionReport | null;
}): Promise<{ presentationId: string; presentationUrl: string; title: string; slideCount: number }> {
  const { accessToken, title, book, winolsReport = null } = params;

  const createRes = await fetchWithWorkspaceRetry(
    'https://slides.googleapis.com/v1/presentations',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title }),
    },
    { contextLabelFa: 'ساخت فایل Google Slides کتاب' }
  );

  if (!createRes.ok) {
    const msg = await parseGoogleErrorMessage(createRes);
    throw new Error(`خطا در ایجاد Google Slides: ${msg}`);
  }

  const created = (await createRes.json()) as {
    presentationId: string;
    title?: string;
    slides?: Array<{ objectId?: string }>;
  };

  const slidesPlan = buildBookSlidesPlan({ book, winolsReport });
  const requests: Array<Record<string, unknown>> = [];

  for (const item of slidesPlan) {
    requests.push(
      {
        createSlide: {
          objectId: item.slideId,
          slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
          placeholderIdMappings: [
            {
              layoutPlaceholder: { type: 'TITLE', index: 0 },
              objectId: item.titleId,
            },
            {
              layoutPlaceholder: { type: 'BODY', index: 0 },
              objectId: item.bodyId,
            },
          ],
        },
      },
      {
        insertText: {
          objectId: item.titleId,
          insertionIndex: 0,
          text: item.title,
        },
      },
      {
        insertText: {
          objectId: item.bodyId,
          insertionIndex: 0,
          text: item.body,
        },
      },
      {
        updateParagraphStyle: {
          objectId: item.titleId,
          textRange: { type: 'ALL' },
          style: { direction: 'RIGHT_TO_LEFT', alignment: 'START' },
          fields: 'direction,alignment',
        },
      },
      {
        updateParagraphStyle: {
          objectId: item.bodyId,
          textRange: { type: 'ALL' },
          style: { direction: 'RIGHT_TO_LEFT', alignment: 'START' },
          fields: 'direction,alignment',
        },
      }
    );
  }

  // Remove the default blank initial slide so presentation starts cleanly at cover slide
  const initialSlideId = created.slides?.[0]?.objectId;
  if (initialSlideId && slidesPlan.length > 0) {
    requests.push({ deleteObject: { objectId: initialSlideId } });
  }

  const batchRes = await fetchWithWorkspaceRetry(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(
      created.presentationId
    )}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    },
    { contextLabelFa: 'درج اسلایدها در Google Slides' }
  );

  if (!batchRes.ok) {
    const msg = await parseGoogleErrorMessage(batchRes);
    throw new Error(`فایل Google Slides ساخته شد اما تولید اسلایدها خطا داد: ${msg}`);
  }

  return {
    presentationId: created.presentationId,
    presentationUrl: `https://docs.google.com/presentation/d/${created.presentationId}/edit`,
    title: created.title || title,
    slideCount: slidesPlan.length,
  };
}

// ============================================================================
// COLLABORATIVE AUTOMOTIVE KNOWLEDGE PLATFORM — DRIVE / SHEETS / DOCS HELPERS
// ============================================================================

export interface CategorizedDriveUploadResult {
  id: string;
  name: string;
  webViewLink: string;
  folderId: string;
  folderPath: string;
}

/**
 * Uploads any automotive team asset (.ols, .kp, .pdf, .docx, audio, etc.) into a structured
 * Google Drive folder hierarchy: RootFolder -> CategoryFolder -> SubFolder.
 */
export async function uploadAutomotiveAssetToCategorizedDriveFolder(params: {
  accessToken: string;
  rootFolderId?: string | null;
  rootFolderName?: string;
  categoryFolder: string;
  subFolder: string;
  fileName: string;
  mimeType: string;
  contentBytes: Uint8Array;
  description?: string;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<CategorizedDriveUploadResult> {
  const {
    accessToken,
    rootFolderId,
    rootFolderName = 'دیتابیس مرجع تخصصی خودرو',
    categoryFolder,
    subFolder,
    fileName,
    mimeType,
    contentBytes,
    description,
    fetchImpl,
  } = params;

  const rootId = rootFolderId?.trim()
    ? rootFolderId.trim()
    : (
        await findOrCreateDriveFolder({
          accessToken,
          folderName: rootFolderName,
          fetchImpl,
        })
      ).id;

  const catFolder = await findOrCreateDriveFolder({
    accessToken,
    folderName: categoryFolder || 'اسناد-مرجع',
    parentId: rootId,
    fetchImpl,
  });

  const leafFolder = await findOrCreateDriveFolder({
    accessToken,
    folderName: subFolder || 'عمومی',
    parentId: catFolder.id,
    fetchImpl,
  });

  const safeFileName = fileName.replace(/[\u0000-\u001F\u007F/\\]+/g, '_').trim() || 'automotive-file';
  const safeMime = mimeType?.trim() || 'application/octet-stream';

  const existing = await findDriveFileByNameInFolder({
    accessToken,
    fileName: safeFileName,
    folderId: leafFolder.id,
    fetchImpl,
  });

  const uploaded = await uploadFileToDrive({
    accessToken,
    fileName: safeFileName,
    mimeType: safeMime,
    data: contentBytes,
    existingFileId: existing?.id || null,
    folderId: leafFolder.id,
    description,
    fetchImpl,
  });

  return {
    id: uploaded.id,
    name: uploaded.name || safeFileName,
    webViewLink:
      uploaded.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(uploaded.id)}/view`,
    folderId: leafFolder.id,
    folderPath: `${rootFolderName}/${catFolder.name}/${leafFolder.name}`,
  };
}

export interface LiveDriveBrowserEntry {
  id: string;
  name: string;
  mimeType: string;
  isFolder: boolean;
  modifiedTime?: string;
  sizeBytes: number;
  webViewLink: string;
  extension: string;
}

/**
 * Lists live Google Drive files & folders for the internal Google Drive browser.
 */
export async function listDriveFolderContents(params: {
  accessToken: string;
  folderId?: string | null;
  searchQuery?: string;
  extensionFilter?: string;
  pageSize?: number;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<LiveDriveBrowserEntry[]> {
  const {
    accessToken,
    folderId,
    searchQuery = '',
    extensionFilter = 'all',
    pageSize = 60,
    fetchImpl,
  } = params;

  const clauses: string[] = ['trashed = false'];
  if (folderId?.trim()) {
    clauses.push(`'${escapeDriveQueryString(folderId.trim())}' in parents`);
  }
  if (searchQuery.trim()) {
    clauses.push(`name contains '${escapeDriveQueryString(searchQuery.trim())}'`);
  }
  if (extensionFilter && extensionFilter !== 'all') {
    const cleanExt = extensionFilter.replace(/^\./, '').toLowerCase();
    if (cleanExt === 'ols' || cleanExt === 'kp' || cleanExt === 'pdf' || cleanExt === 'docx') {
      clauses.push(`name contains '.${escapeDriveQueryString(cleanExt)}'`);
    }
  }

  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set('q', clauses.join(' and '));
  url.searchParams.set('pageSize', String(Math.min(100, Math.max(1, pageSize))));
  url.searchParams.set('orderBy', 'folder,modifiedTime desc');
  url.searchParams.set(
    'fields',
    'files(id,name,mimeType,modifiedTime,size,webViewLink)'
  );

  const res = await fetchWithWorkspaceRetry(
    url.toString(),
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    { contextLabelFa: 'خواندن محتویات پوشه Google Drive', fetchImpl }
  );
  if (!res.ok) {
    const msg = await parseGoogleErrorMessage(res);
    throw new Error(`خطا در خواندن محتویات Google Drive: ${msg}`);
  }

  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      modifiedTime?: string;
      size?: string;
      webViewLink?: string;
    }>;
  };

  return (data.files || []).map((f) => {
    const isFolder = f.mimeType === DRIVE_FOLDER_MIME;
    const ext = !isFolder && f.name.includes('.') ? (f.name.split('.').pop() || '').toLowerCase() : '';
    return {
      id: f.id,
      name: f.name,
      mimeType: f.mimeType,
      isFolder,
      modifiedTime: f.modifiedTime,
      sizeBytes: f.size ? Number(f.size) || 0 : 0,
      webViewLink:
        f.webViewLink ||
        (isFolder
          ? `https://drive.google.com/drive/folders/${encodeURIComponent(f.id)}`
          : `https://drive.google.com/file/d/${encodeURIComponent(f.id)}/view`),
      extension: ext,
    };
  });
}

/**
 * Ensures the 13-column RTL Google Sheets Contribution Log exists inside the Drive root folder.
 */
export async function ensureContributionLogSpreadsheet(params: {
  accessToken: string;
  existingSpreadsheetId?: string | null;
  parentFolderId?: string | null;
  title?: string;
  tabName?: string;
  headers: readonly string[];
}): Promise<{ spreadsheetId: string; spreadsheetUrl: string; tabName: string; created: boolean }> {
  const {
    accessToken,
    existingSpreadsheetId,
    parentFolderId,
    title = 'گزارش مشارکت‌های دیتابیس مرجع خودرو',
    tabName = 'گزارش مشارکت‌ها',
    headers,
  } = params;

  if (existingSpreadsheetId?.trim()) {
    const checkRes = await fetchWithWorkspaceRetry(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(existingSpreadsheetId.trim())}?fields=spreadsheetId,spreadsheetUrl,sheets(properties(title))`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      { contextLabelFa: 'بررسی شیت گزارش مشارکت‌ها' }
    );
    if (checkRes.ok) {
      const existing = (await checkRes.json()) as {
        spreadsheetId: string;
        spreadsheetUrl?: string;
        sheets?: Array<{ properties?: { title?: string } }>;
      };
      const resolvedTab = existing.sheets?.[0]?.properties?.title || tabName;
      return {
        spreadsheetId: existing.spreadsheetId,
        spreadsheetUrl:
          existing.spreadsheetUrl ||
          `https://docs.google.com/spreadsheets/d/${encodeURIComponent(existing.spreadsheetId)}/edit`,
        tabName: resolvedTab,
        created: false,
      };
    }
  }

  const createRes = await fetchWithWorkspaceRetry(
    'https://sheets.googleapis.com/v4/spreadsheets',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: {
          title,
          locale: 'fa_IR',
        },
        sheets: [
          {
            properties: {
              title: tabName,
              rightToLeft: true,
              gridProperties: {
                frozenRowCount: 1,
              },
            },
          },
        ],
      }),
    },
    { contextLabelFa: 'ساخت شیت گزارش مشارکت‌ها در Google Sheets' }
  );

  if (!createRes.ok) {
    const msg = await parseGoogleErrorMessage(createRes);
    throw new Error(`خطا در ایجاد شیت گزارش مشارکت‌ها در Google Sheets: ${msg}`);
  }

  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
  };

  // Write the 13 Persian header columns to Row 1
  const headerRange = encodeURIComponent(`'${tabName}'!A1:M1`);
  await fetchWithWorkspaceRetry(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      created.spreadsheetId
    )}/values/${headerRange}?valueInputOption=RAW`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: `'${tabName}'!A1:M1`,
        majorDimension: 'ROWS',
        values: [[...headers]],
      }),
    },
    { contextLabelFa: 'ثبت سرستون‌های گزارش در Google Sheets' }
  );

  // Optionally place the spreadsheet inside the configured Drive root folder
  if (parentFolderId?.trim()) {
    await fetchWithWorkspaceRetry(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        created.spreadsheetId
      )}?addParents=${encodeURIComponent(parentFolderId.trim())}&fields=id`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
      { contextLabelFa: 'قرار دادن شیت در پوشه پروژه', maxRetries: 1 }
    ).catch(() => undefined);
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(created.spreadsheetId)}/edit`,
    tabName,
    created: true,
  };
}

/**
 * Appends one or more 13-column contribution rows to Google Sheets (values:append).
 */
export async function appendContributionRowsToSheet(params: {
  accessToken: string;
  spreadsheetId: string;
  tabName?: string;
  rows: string[][];
}): Promise<{ updatedRows: number }> {
  const { accessToken, spreadsheetId, tabName = 'گزارش مشارکت‌ها', rows } = params;
  if (rows.length === 0) return { updatedRows: 0 };

  const range = encodeURIComponent(`'${tabName}'!A:M`);
  const res = await fetchWithWorkspaceRetry(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        majorDimension: 'ROWS',
        values: rows,
      }),
    },
    { contextLabelFa: 'ثبت ردیف گزارش در Google Sheets' }
  );

  if (!res.ok) {
    const msg = await parseGoogleErrorMessage(res);
    throw new Error(`خطا در افزودن ردیف به Google Sheets: ${msg}`);
  }

  const data = (await res.json()) as {
    updates?: { updatedRows?: number };
  };
  return { updatedRows: data.updates?.updatedRows ?? rows.length };
}

/**
 * Creates or updates a Google Doc synchronized with a Reference Automotive Volume (RTL).
 */
export async function syncReferenceVolumeToGoogleDoc(params: {
  accessToken: string;
  volumeTitle: string;
  markdownContent: string;
  existingDocId?: string | null;
  parentFolderId?: string | null;
}): Promise<{ documentId: string; documentUrl: string; updated: boolean }> {
  const { accessToken, volumeTitle, markdownContent, existingDocId, parentFolderId } = params;
  const cleanText = `${volumeTitle}\n\n${markdownContent.trim()}\n`;

  let documentId = existingDocId?.trim() || '';
  let updated = false;

  if (documentId) {
    // Read current doc endIndex so we can cleanly replace its body with latest synced reference content
    const getRes = await fetchWithWorkspaceRetry(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}?fields=documentId,body(content(endIndex))`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      { contextLabelFa: `خواندن سند Google Docs برای «${volumeTitle}»` }
    );
    if (getRes.ok) {
      const docJson = (await getRes.json()) as {
        body?: { content?: Array<{ endIndex?: number }> };
      };
      const contentArr = docJson.body?.content || [];
      const lastEnd = contentArr[contentArr.length - 1]?.endIndex || 1;
      const requests: Array<Record<string, unknown>> = [];
      if (lastEnd > 2) {
        requests.push({
          deleteContentRange: {
            range: { startIndex: 1, endIndex: lastEnd - 1 },
          },
        });
      }
      requests.push(
        { insertText: { location: { index: 1 }, text: cleanText } },
        {
          updateParagraphStyle: {
            range: { startIndex: 1, endIndex: Math.max(2, cleanText.length) },
            paragraphStyle: { direction: 'RIGHT_TO_LEFT' },
            fields: 'direction',
          },
        }
      );

      const batchRes = await fetchWithWorkspaceRetry(
        `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ requests }),
        },
        { contextLabelFa: `به‌روزرسانی محتوای Google Docs برای «${volumeTitle}»` }
      );
      if (batchRes.ok) {
        updated = true;
      } else {
        documentId = '';
      }
    } else {
      documentId = '';
    }
  }

  if (!documentId) {
    const createRes = await fetchWithWorkspaceRetry(
      'https://docs.googleapis.com/v1/documents',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title: volumeTitle }),
      },
      { contextLabelFa: `ساخت سند Google Docs برای «${volumeTitle}»` }
    );
    if (!createRes.ok) {
      const msg = await parseGoogleErrorMessage(createRes);
      throw new Error(`خطا در ساخت سند Google Docs برای «${volumeTitle}»: ${msg}`);
    }
    const created = (await createRes.json()) as { documentId: string };
    documentId = created.documentId;

    await fetchWithWorkspaceRetry(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            { insertText: { location: { index: 1 }, text: cleanText } },
            {
              updateParagraphStyle: {
                range: { startIndex: 1, endIndex: Math.max(2, cleanText.length) },
                paragraphStyle: { direction: 'RIGHT_TO_LEFT' },
                fields: 'direction',
              },
            },
          ],
        }),
      },
      { contextLabelFa: `درج محتوای Google Docs برای «${volumeTitle}»` }
    );

    if (parentFolderId?.trim()) {
      await fetchWithWorkspaceRetry(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
          documentId
        )}?addParents=${encodeURIComponent(parentFolderId.trim())}&fields=id`,
        {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
        { contextLabelFa: 'قرار دادن سند Google Docs در پوشه پروژه', maxRetries: 1 }
      ).catch(() => undefined);
    }
  }

  return {
    documentId,
    documentUrl: `https://docs.google.com/document/d/${encodeURIComponent(documentId)}/edit`,
    updated,
  };
}

/**
 * Pulls latest edited plain text / markdown from a linked Google Doc so team edits can be merged
 * into the reference book with revision history.
 */
export async function pullGoogleDocContentAsMarkdown(params: {
  accessToken: string;
  documentId: string;
}): Promise<string> {
  const { accessToken, documentId } = params;
  const res = await fetchWithWorkspaceRetry(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      documentId
    )}/export?mimeType=${encodeURIComponent('text/plain')}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
    { contextLabelFa: 'دریافت آخرین ویرایش از Google Docs' }
  );
  if (!res.ok) {
    const msg = await parseGoogleErrorMessage(res);
    throw new Error(`خطا در دریافت آخرین ویرایش از Google Docs: ${msg}`);
  }
  return (await res.text()).trim();
}

// ============================================================================
// SCOPED PROJECT GOOGLE DRIVE INSPECTOR, TIDYING PLANNER & BATCH DOCX SYNC
// ============================================================================

export type CanonicalDriveBucketKey =
  | 'wordDocx'
  | 'googleDocs'
  | 'winols'
  | 'pdfs'
  | 'reportsAndMedia';

export const CANONICAL_PROJECT_DRIVE_FOLDERS: Record<CanonicalDriveBucketKey, string> = {
  wordDocx: '۰۱_جزوات_و_کتاب‌های_مرجع_Word (.docx)',
  googleDocs: '۰۲_اسناد_زنده_Google_Docs',
  winols: '۰۳_پروژه‌های_WinOLS_و_کالیبراسیون (.ols / .kp)',
  pdfs: '۰۴_منابع_PDF_و_مستندات_تکمیلی',
  reportsAndMedia: '۰۵_گراف‌ها_تصاویر_و_گزارش‌های_ممیزی',
};

export interface ScopedDriveEntryItem {
  id: string;
  name: string;
  mimeType: string;
  isFolder: boolean;
  parentId: string;
  parentFolderName: string;
  sizeBytes: number;
  webViewLink: string;
  extension: string;
}

export interface DriveTidyingMovePlan {
  fileId: string;
  fileName: string;
  currentParentId: string;
  currentParentName: string;
  targetBucket: CanonicalDriveBucketKey;
  targetFolderName: string;
  reasonFa: string;
}

export interface DriveTidyingPlan {
  rootFolderId: string;
  rootFolderName: string;
  totalItemsScanned: number;
  totalFilesScanned: number;
  totalFoldersScanned: number;
  canonicalFoldersPresent: Record<CanonicalDriveBucketKey, { id: string; name: string } | null>;
  movesNeeded: DriveTidyingMovePlan[];
  duplicatesFound: Array<{ name: string; count: number; fileIds: string[] }>;
  existingDocxByName: Record<string, { id: string; name: string; webViewLink: string; parentId: string }>;
  bucketCounts: Record<CanonicalDriveBucketKey, number>;
}

export interface DriveOrganizationSyncResult {
  rootFolder: { id: string; name: string };
  foldersReady: Record<CanonicalDriveBucketKey, { id: string; name: string }>;
  filesMovedCount: number;
  movedFiles: DriveTidyingMovePlan[];
  docxSynced: Array<{
    volumeId: string;
    volumeNumber: number;
    volumeTitle: string;
    fileName: string;
    fileId: string;
    webViewLink: string;
    sizeBytes: number;
    updated: boolean;
  }>;
  googleDocsMovedCount: number;
  duplicatesFound: Array<{ name: string; count: number; fileIds: string[] }>;
  totalFilesInsideProjectRootAfterSync: number;
}

export function classifyDriveItemToCanonicalBucket(item: {
  name: string;
  mimeType: string;
  extension?: string;
}): CanonicalDriveBucketKey {
  const lowerName = (item.name || '').trim().toLowerCase();
  const ext = (
    item.extension ||
    (lowerName.includes('.') ? lowerName.split('.').pop() || '' : '')
  ).toLowerCase();
  const mime = (item.mimeType || '').toLowerCase();

  if (mime === GOOGLE_DOC_MIME) {
    return 'googleDocs';
  }
  if (ext === 'docx' || mime === DOCX_MIME_TYPE || mime.includes('wordprocessingml')) {
    return 'wordDocx';
  }
  if (
    ['ols', 'kp', 'a2l', 'xdf', 'dam', 'damos', 'bin', 'ori', 'mod', 'hex', 'mpc', 'fls', 'epr'].includes(
      ext
    )
  ) {
    return 'winols';
  }
  if (['pdf', 'md', 'markdown', 'txt', 'doc', 'rtf'].includes(ext) || mime === 'application/pdf') {
    return 'pdfs';
  }
  if (
    mime === GOOGLE_SHEET_MIME ||
    mime === GOOGLE_SLIDES_MIME ||
    ['csv', 'json', 'xlsx', 'xls', 'png', 'jpg', 'jpeg', 'webp', 'svg', 'html'].includes(ext) ||
    mime.startsWith('image/')
  ) {
    return 'reportsAndMedia';
  }
  return 'pdfs';
}

/**
 * Pure, unit-testable planner that evaluates items strictly inside `rootFolderId`
 * and plans canonical folder placement, duplicate detection, and `.docx` overwrite targets.
 */
export function planDriveWorkspaceTidying(params: {
  rootFolderId: string;
  rootFolderName: string;
  items: ScopedDriveEntryItem[];
  volumeDocxTargets?: Array<{ volumeId: string; docxFileName: string }>;
}): DriveTidyingPlan {
  const { rootFolderId, rootFolderName, items } = params;
  const canonicalKeys = Object.keys(CANONICAL_PROJECT_DRIVE_FOLDERS) as CanonicalDriveBucketKey[];

  const canonicalFoldersPresent: Record<CanonicalDriveBucketKey, { id: string; name: string } | null> = {
    wordDocx: null,
    googleDocs: null,
    winols: null,
    pdfs: null,
    reportsAndMedia: null,
  };

  for (const item of items) {
    if (!item.isFolder || item.parentId !== rootFolderId) continue;
    for (const key of canonicalKeys) {
      if (item.name.trim() === CANONICAL_PROJECT_DRIVE_FOLDERS[key]) {
        canonicalFoldersPresent[key] = { id: item.id, name: item.name };
      }
    }
  }

  const bucketCounts: Record<CanonicalDriveBucketKey, number> = {
    wordDocx: 0,
    googleDocs: 0,
    winols: 0,
    pdfs: 0,
    reportsAndMedia: 0,
  };
  const movesNeeded: DriveTidyingMovePlan[] = [];
  const existingDocxByName: Record<
    string,
    { id: string; name: string; webViewLink: string; parentId: string }
  > = {};
  const byNormalizedName = new Map<string, string[]>();

  let totalFilesScanned = 0;
  let totalFoldersScanned = 0;

  for (const item of items) {
    if (item.isFolder) {
      totalFoldersScanned += 1;
      continue;
    }
    totalFilesScanned += 1;

    const bucket = classifyDriveItemToCanonicalBucket(item);
    bucketCounts[bucket] += 1;

    const normKey = item.name.trim().toLowerCase();
    const list = byNormalizedName.get(normKey) || [];
    list.push(item.id);
    byNormalizedName.set(normKey, list);

    if (bucket === 'wordDocx') {
      const prev = existingDocxByName[item.name.trim()];
      // Prefer an entry already inside the canonical wordDocx folder if duplicates exist
      const preferredParentId = canonicalFoldersPresent.wordDocx?.id;
      if (!prev || (preferredParentId && item.parentId === preferredParentId)) {
        existingDocxByName[item.name.trim()] = {
          id: item.id,
          name: item.name.trim(),
          webViewLink: item.webViewLink,
          parentId: item.parentId,
        };
      }
    }

    const expectedFolder = canonicalFoldersPresent[bucket];
    const expectedFolderName = CANONICAL_PROJECT_DRIVE_FOLDERS[bucket];
    const alreadyInCanonicalBucket =
      (expectedFolder && item.parentId === expectedFolder.id) ||
      item.parentFolderName.trim() === expectedFolderName;

    if (!alreadyInCanonicalBucket) {
      movesNeeded.push({
        fileId: item.id,
        fileName: item.name,
        currentParentId: item.parentId,
        currentParentName: item.parentFolderName,
        targetBucket: bucket,
        targetFolderName: expectedFolderName,
        reasonFa: `انتقال از «${item.parentFolderName || rootFolderName}» به پوشه استاندارد «${expectedFolderName}»`,
      });
    }
  }

  const duplicatesFound: Array<{ name: string; count: number; fileIds: string[] }> = [];
  for (const [, fileIds] of byNormalizedName.entries()) {
    if (fileIds.length > 1) {
      const sample = items.find((i) => i.id === fileIds[0]);
      duplicatesFound.push({
        name: sample?.name || 'فایل تکراری',
        count: fileIds.length,
        fileIds,
      });
    }
  }

  return {
    rootFolderId,
    rootFolderName,
    totalItemsScanned: items.length,
    totalFilesScanned,
    totalFoldersScanned,
    canonicalFoldersPresent,
    movesNeeded,
    duplicatesFound,
    existingDocxByName,
    bucketCounts,
  };
}

/**
 * Strictly Scoped BFS inspection of ONLY the project root folder (`rootFolderId`) and its subfolders.
 * Never lists or accesses files outside `rootFolderId`.
 */
export async function inspectScopedDriveWorkspace(params: {
  accessToken: string;
  rootFolderId: string;
  rootFolderName: string;
  maxDepth?: number;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<ScopedDriveEntryItem[]> {
  const { accessToken, rootFolderId, rootFolderName, maxDepth = 5, fetchImpl } = params;
  if (!rootFolderId?.trim()) {
    throw new Error('شناسه پوشه ریشه پروژه در Google Drive مشخص نشده است.');
  }

  const collected: ScopedDriveEntryItem[] = [];
  const visitedFolders = new Set<string>();
  const queue: Array<{ id: string; name: string; depth: number }> = [
    { id: rootFolderId.trim(), name: rootFolderName, depth: 0 },
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visitedFolders.has(current.id) || current.depth > maxDepth) continue;
    visitedFolders.add(current.id);

    const children = await listDriveFolderContents({
      accessToken,
      folderId: current.id,
      pageSize: 100,
      fetchImpl,
    });

    for (const child of children) {
      collected.push({
        id: child.id,
        name: child.name,
        mimeType: child.mimeType,
        isFolder: child.isFolder,
        parentId: current.id,
        parentFolderName: current.name,
        sizeBytes: child.sizeBytes,
        webViewLink: child.webViewLink,
        extension: child.extension,
      });

      if (child.isFolder && current.depth + 1 <= maxDepth) {
        queue.push({ id: child.id, name: child.name, depth: current.depth + 1 });
      }
    }
  }

  return collected;
}

/**
 * Organizes the strictly-scoped project root folder inside Google Drive:
 * 1. Creates/verifies the 5 canonical numbered subfolders under `rootFolderId`.
 * 2. Scans existing files strictly inside `rootFolderId` & tidies misplaced files cleanly.
 * 3. Generates & uploads/updates polished `.docx` Word files for EVERY Encyclopedia Volume.
 * 4. Ensures any linked Google Docs sit neatly inside `۰۲_اسناد_زنده_Google_Docs`.
 */
/**
 * Unified pre-completion automatic Google Drive sync helper:
 * Whenever ANY workspace document (.docx, .md, .ols, .pdf, export, or build) finishes generating
 * or updating, immediately stores/overwrites it neatly inside the scoped project bucket folder.
 */
export interface AutoDriveSyncResult {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  webViewLink: string;
  folderId: string;
  folderPath: string;
  updated: boolean;
}

export async function autoSyncWorkspaceFileToDrive(params: {
  accessToken: string;
  rootFolderId?: string | null;
  rootFolderName?: string;
  bucket?: CanonicalDriveBucketKey;
  subFolderName?: string | null;
  fileName: string;
  mimeType: string;
  data: Blob | string | Uint8Array;
  existingFileId?: string | null;
  description?: string;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<AutoDriveSyncResult> {
  const {
    accessToken,
    rootFolderId,
    rootFolderName = 'دیتابیس مرجع تخصصی خودرو',
    bucket,
    subFolderName,
    fileName,
    mimeType,
    data,
    existingFileId,
    description,
    fetchImpl,
  } = params;

  const safeFileName =
    String(fileName || '')
      .replace(/[\u0000-\u001F\u007F/\\:*?"<>|]/g, '_')
      .trim() || 'automotive_document';

  const resolvedBucket =
    bucket ||
    classifyDriveItemToCanonicalBucket({
      name: safeFileName,
      mimeType,
    });
  const bucketFolderName = CANONICAL_PROJECT_DRIVE_FOLDERS[resolvedBucket];

  const rootFolder = rootFolderId?.trim()
    ? { id: rootFolderId.trim(), name: rootFolderName }
    : await findOrCreateDriveFolder({
        accessToken,
        folderName: rootFolderName,
        fetchImpl,
      });

  const bucketFolder = await findOrCreateDriveFolder({
    accessToken,
    folderName: bucketFolderName,
    parentId: rootFolder.id,
    fetchImpl,
  });

  let targetFolder = bucketFolder;
  let folderPath = `${rootFolder.name}/${bucketFolder.name}`;
  if (subFolderName?.trim()) {
    targetFolder = await findOrCreateDriveFolder({
      accessToken,
      folderName: subFolderName.trim(),
      parentId: bucketFolder.id,
      fetchImpl,
    });
    folderPath = `${folderPath}/${targetFolder.name}`;
  }

  let matchedExistingId = existingFileId || null;
  if (!matchedExistingId) {
    const existing = await findDriveFileByNameInFolder({
      accessToken,
      fileName: safeFileName,
      folderId: targetFolder.id,
      fetchImpl,
    });
    matchedExistingId = existing?.id || null;
  }

  const sizeBytes =
    data instanceof Uint8Array
      ? data.byteLength
      : typeof data === 'string'
        ? new TextEncoder().encode(data).byteLength
        : data.size;

  const uploaded = await uploadFileToDrive({
    accessToken,
    fileName: safeFileName,
    mimeType,
    data,
    existingFileId: matchedExistingId,
    folderId: targetFolder.id,
    description,
    fetchImpl,
  });

  return {
    id: uploaded.id,
    name: uploaded.name || safeFileName,
    mimeType,
    sizeBytes,
    webViewLink:
      uploaded.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(uploaded.id)}/view`,
    folderId: targetFolder.id,
    folderPath,
    updated: Boolean(matchedExistingId),
  };
}

export async function executeDriveOrganizationAndDocxSync(params: {
  accessToken: string;
  rootFolderId?: string | null;
  rootFolderName?: string;
  volumes: Array<{
    id: string;
    volumeNumber: number;
    title: string;
    docxFileName: string;
    googleDocId?: string | null;
  }>;
  fetchVolumeDocx: (volumeId: string) => Promise<{ bytes: Uint8Array; fileName: string }>;
  onProgress?: (messageFa: string, step: number, totalSteps: number) => void;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<DriveOrganizationSyncResult> {
  const { accessToken, volumes, fetchVolumeDocx, onProgress, fetchImpl } = params;
  const resolvedRootName = params.rootFolderName?.trim() || 'دیتابیس مرجع تخصصی خودرو';
  const totalSteps = 3 + volumes.length;

  onProgress?.('در حال بررسی اعتبار اتصال و پوشه ریشه اختصاصی پروژه در Google Drive...', 1, totalSteps);
  await verifyGoogleWorkspaceConnection({ accessToken, fetchImpl });

  const rootFolder = params.rootFolderId?.trim()
    ? { id: params.rootFolderId.trim(), name: resolvedRootName }
    : await findOrCreateDriveFolder({
        accessToken,
        folderName: resolvedRootName,
        fetchImpl,
      });

  onProgress?.('در حال ساخت و استانداردسازی ۵ پوشه مرجع در Google Drive...', 2, totalSteps);
  // Create canonical buckets sequentially to prevent mobile/VPN connection congestion
  const wordDocx = await findOrCreateDriveFolder({
    accessToken,
    folderName: CANONICAL_PROJECT_DRIVE_FOLDERS.wordDocx,
    parentId: rootFolder.id,
    fetchImpl,
  });
  const googleDocs = await findOrCreateDriveFolder({
    accessToken,
    folderName: CANONICAL_PROJECT_DRIVE_FOLDERS.googleDocs,
    parentId: rootFolder.id,
    fetchImpl,
  });
  const winols = await findOrCreateDriveFolder({
    accessToken,
    folderName: CANONICAL_PROJECT_DRIVE_FOLDERS.winols,
    parentId: rootFolder.id,
    fetchImpl,
  });
  const pdfs = await findOrCreateDriveFolder({
    accessToken,
    folderName: CANONICAL_PROJECT_DRIVE_FOLDERS.pdfs,
    parentId: rootFolder.id,
    fetchImpl,
  });
  const reportsAndMedia = await findOrCreateDriveFolder({
    accessToken,
    folderName: CANONICAL_PROJECT_DRIVE_FOLDERS.reportsAndMedia,
    parentId: rootFolder.id,
    fetchImpl,
  });

  const foldersReady: Record<CanonicalDriveBucketKey, { id: string; name: string }> = {
    wordDocx,
    googleDocs,
    winols,
    pdfs,
    reportsAndMedia,
  };

  onProgress?.('در حال اسکن عمیق و مرتب‌سازی فایل‌های موجود درون پوشه پروژه...', 3, totalSteps);
  const scannedItems = await inspectScopedDriveWorkspace({
    accessToken,
    rootFolderId: rootFolder.id,
    rootFolderName: rootFolder.name,
    fetchImpl,
  });

  const plan = planDriveWorkspaceTidying({
    rootFolderId: rootFolder.id,
    rootFolderName: rootFolder.name,
    items: scannedItems,
    volumeDocxTargets: volumes.map((v) => ({ volumeId: v.id, docxFileName: v.docxFileName })),
  });

  const movedFiles: DriveTidyingMovePlan[] = [];
  for (const mv of plan.movesNeeded) {
    const destFolder = foldersReady[mv.targetBucket];
    if (!destFolder) continue;
    const moved = await moveDriveFileToFolder({
      accessToken,
      fileId: mv.fileId,
      folderId: destFolder.id,
      removeParentIds: [mv.currentParentId],
      fetchImpl,
    });
    if (moved) movedFiles.push(mv);
  }

  // Ensure linked Google Docs live cleanly inside canonical Google Docs folder
  let googleDocsMovedCount = 0;
  for (const vol of volumes) {
    if (!vol.googleDocId) continue;
    const matchedItem = scannedItems.find((i) => i.id === vol.googleDocId);
    if (matchedItem && matchedItem.parentId === googleDocs.id) continue;
    const moved = await moveDriveFileToFolder({
      accessToken,
      fileId: vol.googleDocId,
      folderId: googleDocs.id,
      fetchImpl,
    });
    if (moved) googleDocsMovedCount += 1;
  }

  // Generate & upload/update crisp RTL Word (.docx) for EVERY Volume
  const docxSynced: DriveOrganizationSyncResult['docxSynced'] = [];
  for (let i = 0; i < volumes.length; i++) {
    const vol = volumes[i];
    onProgress?.(
      `در حال ساخت و آپلود نسخه Word جلد ${vol.volumeNumber}: «${vol.title}» (${i + 1}/${volumes.length})...`,
      4 + i,
      totalSteps
    );

    const { bytes, fileName } = await fetchVolumeDocx(vol.id);
    const targetFileName = fileName || vol.docxFileName;
    const existing = plan.existingDocxByName[targetFileName];

    const uploadRes = await uploadFinalDocumentToDrive({
      accessToken,
      fileName: targetFileName,
      format: 'docx',
      data: bytes,
      existingFileId: existing?.id || null,
      folderId: wordDocx.id,
      description: `نسخه رسمی و صفحه‌آرایی‌شده Word (.docx) — ${vol.title}`,
      fetchImpl,
    });

    if (existing && existing.parentId !== wordDocx.id) {
      await moveDriveFileToFolder({
        accessToken,
        fileId: uploadRes.id,
        folderId: wordDocx.id,
        removeParentIds: [existing.parentId],
        fetchImpl,
      });
    }

    docxSynced.push({
      volumeId: vol.id,
      volumeNumber: vol.volumeNumber,
      volumeTitle: vol.title,
      fileName: uploadRes.name,
      fileId: uploadRes.id,
      webViewLink:
        uploadRes.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(uploadRes.id)}/view`,
      sizeBytes: uploadRes.sizeBytes,
      updated: uploadRes.updated,
    });
  }

  return {
    rootFolder,
    foldersReady,
    filesMovedCount: movedFiles.length,
    movedFiles,
    docxSynced,
    googleDocsMovedCount,
    duplicatesFound: plan.duplicatesFound,
    totalFilesInsideProjectRootAfterSync:
      plan.totalFilesScanned + docxSynced.filter((d) => !d.updated).length,
  };
}

// ============================================================================
// DRIVE AUTO-SYNC SETTINGS & STATUS SUMMARY HELPERS
// ============================================================================

const VALID_DRIVE_SYNC_INTERVALS = new Set([15, 30, 60, 120]);

export function normalizeDriveAutoSyncSettings(
  raw?: Partial<DriveAutoSyncSettings> | null
): DriveAutoSyncSettings {
  const base = DEFAULT_DRIVE_AUTO_SYNC_SETTINGS;
  if (!raw || typeof raw !== 'object') {
    return {
      ...base,
      triggerEvents: { ...base.triggerEvents },
      formats: { ...base.formats },
    };
  }
  const intervalRaw = Number(raw.scheduleIntervalMinutes);
  const scheduleIntervalMinutes = VALID_DRIVE_SYNC_INTERVALS.has(intervalRaw)
    ? (intervalRaw as 15 | 30 | 60 | 120)
    : base.scheduleIntervalMinutes;

  const rawFormats = raw.formats || base.formats;
  const docx = typeof rawFormats.docx === 'boolean' ? rawFormats.docx : base.formats.docx;
  const markdown =
    typeof rawFormats.markdown === 'boolean' ? rawFormats.markdown : base.formats.markdown;

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : base.enabled,
    triggerEvents: {
      stage4Finalize:
        typeof raw.triggerEvents?.stage4Finalize === 'boolean'
          ? raw.triggerEvents.stage4Finalize
          : base.triggerEvents.stage4Finalize,
      deepAiReview:
        typeof raw.triggerEvents?.deepAiReview === 'boolean'
          ? raw.triggerEvents.deepAiReview
          : base.triggerEvents.deepAiReview,
      webGrounding:
        typeof raw.triggerEvents?.webGrounding === 'boolean'
          ? raw.triggerEvents.webGrounding
          : base.triggerEvents.webGrounding,
      aiProposal:
        typeof raw.triggerEvents?.aiProposal === 'boolean'
          ? raw.triggerEvents.aiProposal
          : base.triggerEvents.aiProposal,
      manualExport:
        typeof raw.triggerEvents?.manualExport === 'boolean'
          ? raw.triggerEvents.manualExport
          : base.triggerEvents.manualExport,
    },
    scheduleMode: raw.scheduleMode === 'interval' ? 'interval' : 'event_only',
    scheduleIntervalMinutes,
    formats: {
      docx: !docx && !markdown ? true : docx,
      markdown,
    },
    customRootFolderName:
      typeof raw.customRootFolderName === 'string'
        ? raw.customRootFolderName.trim().slice(0, 120)
        : base.customRootFolderName,
  };
}

export function shouldAutoSyncOnEvent(
  settings: Partial<DriveAutoSyncSettings> | undefined | null,
  event: DriveAutoSyncTriggerEvent
): boolean {
  const normalized = normalizeDriveAutoSyncSettings(settings);
  if (!normalized.enabled) return false;
  switch (event) {
    case 'stage4_finalize':
      return normalized.triggerEvents.stage4Finalize;
    case 'deep_ai_review':
      return normalized.triggerEvents.deepAiReview;
    case 'web_grounding':
      return normalized.triggerEvents.webGrounding;
    case 'ai_proposal':
      return normalized.triggerEvents.aiProposal;
    case 'manual_export':
      return normalized.triggerEvents.manualExport;
    default:
      return false;
  }
}

export function mergeDriveSyncedFileRecords(
  existing: DriveSyncedFileRecord[],
  incoming: DriveSyncedFileRecord,
  maxItems = 50
): DriveSyncedFileRecord[] {
  const byKey = new Map<string, DriveSyncedFileRecord>();
  const keyFor = (rec: DriveSyncedFileRecord) =>
    rec.fileId?.trim() || `${rec.fileName}::${rec.format}`;

  for (const item of existing) {
    if (!item || !item.fileName || !item.webViewLink) continue;
    byKey.set(keyFor(item), item);
  }
  if (incoming && incoming.fileName && incoming.webViewLink) {
    byKey.set(keyFor(incoming), incoming);
  }

  return Array.from(byKey.values())
    .sort((a, b) => {
      const ta = new Date(a.syncedAt).getTime();
      const tb = new Date(b.syncedAt).getTime();
      return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
    })
    .slice(0, maxItems);
}

export interface DriveSyncSummaryResult {
  email?: string;
  displayName?: string;
  remoteFilesCount: number;
  latestRemoteFile: DriveFileItem | null;
  checkedAt: string;
}

export async function fetchProjectDriveSyncSummary(params: {
  accessToken: string;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<DriveSyncSummaryResult> {
  const { accessToken, fetchImpl } = params;
  const account = await verifyGoogleWorkspaceConnection({ accessToken, fetchImpl });
  const files = await listDriveExportFiles({
    accessToken,
    formatFilter: 'all',
    pageSize: 15,
    fetchImpl,
  });
  return {
    email: account.email,
    displayName: account.displayName,
    remoteFilesCount: files.length,
    latestRemoteFile: files.length > 0 ? files[0] : null,
    checkedAt: new Date().toISOString(),
  };
}


