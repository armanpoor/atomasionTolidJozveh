import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  ExternalLink,
  FolderSync,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  DriveAutoSyncSettings,
  DriveSyncStatusSnapshot,
} from '../lib/bookTypes';
import { formatRevisionTimestampFa } from '../lib/changeLogUtils';
import { toPersianDigits } from '../lib/formatParsers';
import { normalizeDriveAutoSyncSettings } from '../lib/googleWorkspace';

interface DriveSyncStatusCardProps {
  connected: boolean;
  connecting?: boolean;
  status: DriveSyncStatusSnapshot;
  autoSyncSettings?: DriveAutoSyncSettings;
  checkingStatus?: boolean;
  syncingNow?: boolean;
  hasActiveBook: boolean;
  syncedFilesCount?: number;
  onRefreshStatus: () => Promise<void> | void;
  onSyncNow: () => Promise<void> | void;
  onConnect: () => Promise<unknown> | void;
  onOpenSettings: () => void;
}

export const DriveSyncStatusCard: React.FC<DriveSyncStatusCardProps> = ({
  connected,
  connecting = false,
  status,
  autoSyncSettings,
  checkingStatus = false,
  syncingNow = false,
  hasActiveBook,
  syncedFilesCount = 0,
  onRefreshStatus,
  onSyncNow,
  onConnect,
  onOpenSettings,
}) => {
  const normalizedSettings = normalizeDriveAutoSyncSettings(autoSyncSettings);
  const isBusy = syncingNow || checkingStatus || status.state === 'syncing';

  const effectiveState = !connected
    ? 'disconnected'
    : isBusy
      ? 'syncing'
      : status.state === 'error'
        ? 'error'
        : status.lastSyncedAt || status.state === 'synced'
          ? 'synced'
          : 'idle';

  const badgeConfig: Record<
    typeof effectiveState,
    { label: string; badgeClass: string; Icon: React.ComponentType<{ className?: string }> }
  > = {
    synced: {
      label: 'همگام‌سازی‌شده',
      badgeClass: 'border-[#BBF7D0] dark:border-[#1E4D36] bg-[#F0FDF4] dark:bg-[#112A1E] text-[#14532D] dark:text-[#6EE7B7]',
      Icon: CheckCircle2,
    },
    syncing: {
      label: syncingNow ? 'در حال آپلود...' : 'در حال بررسی...',
      badgeClass: 'border-[#BFDBFE] bg-[#EFF6FF] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5]',
      Icon: Loader2,
    },
    error: {
      label: 'خطا در همگام‌سازی',
      badgeClass: 'border-[#F2B8B5] dark:border-[#5C2626] bg-[#FEF3F2] dark:bg-[#2D1616] text-[#9A3412] dark:text-[#FCA5A5]',
      Icon: AlertCircle,
    },
    idle: {
      label: 'متصل و آماده',
      badgeClass: 'border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#1E3A5F] dark:text-[#7EB3F5]',
      Icon: Cloud,
    },
    disconnected: {
      label: 'متصل نیست',
      badgeClass: 'border-[#E5E0D6] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#78716C] dark:text-[#8E9BB0]',
      Icon: CloudOff,
    },
  };

  const badge = badgeConfig[effectiveState];
  const BadgeIcon = badge.Icon;

  const activeTriggerCount = Object.values(normalizedSettings.triggerEvents).filter(Boolean).length;
  const scheduleSummaryFa = !normalizedSettings.enabled
    ? 'آپلود خودکار غیرفعال'
    : normalizedSettings.scheduleMode === 'interval'
      ? `خودکار (${toPersianDigits(activeTriggerCount)} رویداد · هر ${toPersianDigits(normalizedSettings.scheduleIntervalMinutes)} دقیقه)`
      : `خودکار (${toPersianDigits(activeTriggerCount)} رویداد فعال)`;

  return (
    <section
      aria-label="نشانگر وضعیت همگام‌سازی پروژه با Google Drive"
      data-testid="sidebar-drive-sync-card"
      className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3.5 space-y-2.5"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 text-[11.5px] font-bold text-[#1A1816] dark:text-[#E8ECF2]">
          <FolderSync className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5] shrink-0" />
          <span className="truncate">همگام‌سازی Google Drive</span>
        </div>

        <span
          data-testid="sidebar-drive-sync-badge"
          className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${badge.badgeClass}`}
        >
          <BadgeIcon className={`h-3 w-3 shrink-0 ${effectiveState === 'syncing' ? 'animate-spin' : ''}`} />
          <span>{badge.label}</span>
        </span>
      </div>

      {/* Account & Remote Count Row */}
      <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-[#57534E] dark:text-[#A8B3C5] tabular-nums">
        {connected ? (
          <span className="truncate max-w-[205px]" title={status.accountEmail || undefined}>
            حساب:{' '}
            <strong className="font-semibold text-[#1A1816] dark:text-[#E8ECF2]" dir="ltr">
              {status.accountEmail || status.accountName || 'Google Workspace'}
            </strong>
          </span>
        ) : (
          <span className="text-[#78716C] dark:text-[#8E9BB0]">
            برای پشتیبان‌گیری خودکار خروجی‌ها به Google Drive متصل شوید.
          </span>
        )}

        {(typeof status.remoteFilesCount === 'number' || syncedFilesCount > 0) && (
          <span className="rounded bg-[#F5F3EE] dark:bg-[#1C2532] px-1.5 py-0.5 text-[10px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
            {syncedFilesCount > 0
              ? `${toPersianDigits(syncedFilesCount)} فایل پروژه`
              : `${toPersianDigits(status.remoteFilesCount ?? 0)} فایل درایو`}
          </span>
        )}
      </div>

      {/* Latest Sync Status / File Box */}
      {status.state === 'error' && status.lastError ? (
        <div
          data-testid="sidebar-drive-sync-error"
          className="rounded-lg border border-[#F2B8B5] dark:border-[#5C2626] bg-[#FEF3F2] dark:bg-[#2D1616] px-2.5 py-2 text-[10.5px] leading-5 text-[#9A3412] dark:text-[#FCA5A5]"
        >
          {status.lastError}
        </div>
      ) : status.lastSyncedFileName ? (
        <div
          data-testid="sidebar-drive-sync-latest"
          className="rounded-lg border border-[#EAE5DA] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-2 space-y-1 text-[10.5px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#78716C] dark:text-[#8E9BB0] shrink-0">آخرین فایل:</span>
            {status.lastSyncedFileUrl ? (
              <a
                href={status.lastSyncedFileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-w-0 items-center gap-1 font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline"
                title={status.lastSyncedFileName}
              >
                <span className="truncate" dir="auto">
                  {status.lastSyncedFileName}
                </span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            ) : (
              <span className="truncate font-bold text-[#1A1816] dark:text-[#E8ECF2]" dir="auto">
                {status.lastSyncedFileName}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-[#78716C] dark:text-[#8E9BB0] tabular-nums">
            <span className="truncate max-w-[175px]" title={status.lastFolderPath || undefined}>
              {status.lastFolderPath ? `مسیر: ${status.lastFolderPath}` : status.lastMessageFa || 'ذخیره در درایو'}
            </span>
            {status.lastSyncedAt && (
              <time dateTime={status.lastSyncedAt}>
                {formatRevisionTimestampFa(status.lastSyncedAt)}
              </time>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1.5 text-[10.5px] leading-5 text-[#57534E] dark:text-[#A8B3C5]">
          {connected
            ? status.lastMessageFa ||
              'اتصال با Google Drive برقرار است. پس از تکمیل مرحله ۴ یا ذخیره دستی، وضعیت فایل اینجا نمایش داده می‌شود.'
            : 'پس از اتصال به Google Drive، فایل‌های نهایی پروژه به‌طور خودکار در پوشه اختصاصی همگام می‌شوند.'}
        </div>
      )}

      {/* Auto-sync schedule summary & quick actions */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#EFECE4] dark:border-[#222D3D] pt-2 text-[10.5px]">
        <span className="text-[#57534E] dark:text-[#A8B3C5] font-medium truncate">{scheduleSummaryFa}</span>
        {status.lastCheckedAt && connected && (
          <span className="text-[10px] text-[#8C857B] dark:text-[#7D8A9E] tabular-nums">
            بررسی: {formatRevisionTimestampFa(status.lastCheckedAt)}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {connected ? (
          <>
            <button
              type="button"
              data-testid="sidebar-drive-refresh-btn"
              onClick={() => void onRefreshStatus()}
              disabled={isBusy}
              className="inline-flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2 py-1 text-[10.5px] font-bold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`h-3 w-3 shrink-0 ${checkingStatus ? 'animate-spin' : ''}`} />
              <span>بررسی وضعیت</span>
            </button>

            <button
              type="button"
              data-testid="sidebar-drive-sync-now-btn"
              onClick={() => void onSyncNow()}
              disabled={!hasActiveBook || isBusy}
              title={
                hasActiveBook
                  ? 'آپلود و همگام‌سازی فوری فایل نهایی پروژه در Google Drive'
                  : 'برای همگام‌سازی فوری ابتدا مرحله ۴ را تکمیل کنید'
              }
              className="inline-flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-md border border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#1E3A5F] dark:bg-[#2B5B9E] px-2 py-1 text-[10.5px] font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              {syncingNow ? (
                <Loader2 className="h-3 w-3 animate-spin shrink-0" />
              ) : (
                <FolderSync className="h-3 w-3 shrink-0" />
              )}
              <span>همگام‌سازی اکنون</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            data-testid="sidebar-drive-connect-btn"
            onClick={() => void onConnect()}
            disabled={connecting}
            className="inline-flex min-h-[30px] flex-1 items-center justify-center gap-1.5 rounded-md border border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#EEF3F8] dark:bg-[#172436] px-2.5 py-1 text-[10.5px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#DFE9F4] dark:hover:bg-[#1F314A] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {connecting ? (
              <Loader2 className="h-3 w-3 animate-spin shrink-0" />
            ) : (
              <Cloud className="h-3 w-3 shrink-0" />
            )}
            <span>اتصال به Google Drive</span>
          </button>
        )}

        <button
          type="button"
          data-testid="sidebar-drive-settings-btn"
          onClick={onOpenSettings}
          title="تنظیمات زمان‌بندی و رویدادهای آپلود خودکار در Google Drive"
          className="inline-flex min-h-[30px] items-center justify-center gap-1 rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2 py-1 text-[10.5px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#1F314A] cursor-pointer whitespace-nowrap"
        >
          <SlidersHorizontal className="h-3 w-3 shrink-0" />
          <span>تنظیمات</span>
        </button>
      </div>
    </section>
  );
};
