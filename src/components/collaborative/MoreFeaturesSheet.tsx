import React, { useEffect } from 'react';
import {
  BookMarked,
  ChevronLeft,
  Cloud,
  Cpu,
  GitBranch,
  HardDrive,
  Layers,
  ShieldCheck,
  Table2,
  Trophy,
  X,
} from 'lucide-react';
import { ThemeToggleButton } from '../ThemeToggleButton';
import {
  buildMoreMenuSections,
  type CollabTabId,
  type HubBootstrapSummary,
  type MoreMenuItemAction,
} from './hubNavigation';

interface MoreFeaturesSheetProps {
  open: boolean;
  activeTab: CollabTabId;
  bootstrap: HubBootstrapSummary | null;
  workspaceAccessToken: string | null;
  workspaceError?: string | null;
  workspaceAccountEmail?: string | null;
  hasSkillStudioModal: boolean;
  hasAdvancedAdminAccess?: boolean;
  onClose: () => void;
  onSelectTab: (tab: CollabTabId) => void;
  onConnectWorkspace: () => Promise<string | null>;
  onOpenSkillStudioModal?: () => void;
  onSwitchToPersonalStudio: () => void;
  onOpenAdvancedAdminModal: () => void;
}

function getItemIcon(itemId: string): React.ReactNode {
  switch (itemId) {
    case 'drive':
      return <HardDrive className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />;
    case 'sheets':
      return <Table2 className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />;
    case 'community':
      return <Trophy className="h-4 w-4 text-[#854D0E] dark:text-[#FCD34D]" />;
    case 'workspace_connect':
      return <Cloud className="h-4 w-4 text-[#1F6B43] dark:text-[#6EE7B7]" />;
    case 'pipeline':
      return <GitBranch className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />;
    case 'skill_studio':
      return <Cpu className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />;
    case 'personal_studio':
      return <Layers className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />;
    case 'owner':
      return <ShieldCheck className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />;
    case 'advanced_admin':
      return <BookMarked className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />;
    default:
      return null;
  }
}

export const MoreFeaturesSheet: React.FC<MoreFeaturesSheetProps> = ({
  open,
  activeTab,
  bootstrap,
  workspaceAccessToken,
  workspaceError = null,
  workspaceAccountEmail = null,
  hasSkillStudioModal,
  hasAdvancedAdminAccess,
  onClose,
  onSelectTab,
  onConnectWorkspace,
  onOpenSkillStudioModal,
  onSwitchToPersonalStudio,
  onOpenAdvancedAdminModal,
}) => {
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('modal-open');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const sections = buildMoreMenuSections({
    bootstrap,
    hasSkillStudioModal,
    hasAdvancedAdminAccess,
  });

  const handleAction = (action: MoreMenuItemAction) => {
    switch (action.kind) {
      case 'tab':
        onSelectTab(action.tabId);
        onClose();
        break;
      case 'workspace_connect':
        void onConnectWorkspace();
        break;
      case 'skill_studio':
        onClose();
        onOpenSkillStudioModal?.();
        break;
      case 'personal_studio':
        onClose();
        onSwitchToPersonalStudio();
        break;
      case 'advanced_admin':
        onClose();
        onOpenAdvancedAdminModal();
        break;
      case 'theme_toggle':
        break;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-label="سایر امکانات"
      data-testid="more-features-sheet"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Mobile Bottom Sheet / Desktop Side Drawer (on left edge in RTL) */}
      <div className="w-full max-h-[86vh] md:max-h-screen md:h-full md:w-[390px] flex flex-col overflow-hidden rounded-t-2xl md:rounded-none md:rounded-r-2xl border-t md:border-t-0 md:border-r border-[#D8D2C5] dark:border-[#2B3749] bg-[#FCFBF8] dark:bg-[#131922] shadow-2xl pb-safe">
        {/* Mobile drag handle indicator */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-[#D8D2C5] dark:bg-[#334155]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] px-5 py-3.5">
          <div>
            <h2 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
              سایر امکانات
            </h2>
            <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
              ابزارهای تیمی، خط‌لوله تولید محتوا و تنظیمات workspace
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن منوی سایر امکانات"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2DDD3] dark:border-[#2B3749] text-[#57534E] dark:text-[#A8B3C5] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Categorized Sections */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {workspaceError && (
            <div
              role="alert"
              className="rounded-xl border border-[#F2B8B5] dark:border-[#5C2626] bg-[#FEF3F2] dark:bg-[#2D1616] px-3.5 py-2.5 text-[11px] leading-5 text-[#9A2E1A] dark:text-[#FCA5A5]"
            >
              {workspaceError}
            </div>
          )}
          {sections
            .filter((section) => section.visible)
            .map((section) => (
              <section key={section.id} className="space-y-2">
                <h3 className="px-1 text-xs font-bold text-[#6B645B] dark:text-[#8E9BB0]">
                  {section.title}
                </h3>
                <div className="space-y-1.5">
                  {section.items
                    .filter((item) => item.visible)
                    .map((item) => {
                      if (item.action.kind === 'theme_toggle') {
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                                {item.label}
                              </p>
                              <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                                {item.description}
                              </p>
                            </div>
                            <ThemeToggleButton variant="segmented" />
                          </div>
                        );
                      }

                      const isActive =
                        item.action.kind === 'tab' && activeTab === item.action.tabId;
                      const isWorkspaceRow = item.action.kind === 'workspace_connect';

                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={item.testId}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => handleAction(item.action)}
                          className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-right transition-colors cursor-pointer ${
                            isActive
                              ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#EEF3F8] dark:bg-[#1B2A3F]'
                              : isWorkspaceRow && workspaceAccessToken
                                ? 'border-[#C5DEC9] dark:border-[#244B34] bg-[#EFF8F1] dark:bg-[#13291D] hover:bg-[#E4F4E7] dark:hover:bg-[#183525]'
                                : 'border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] hover:border-[#1E3A5F]/50 dark:hover:border-[#4F8FEA]/60 hover:bg-[#FAF9F6] dark:hover:bg-[#1D2635]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="mt-0.5 shrink-0">{getItemIcon(item.id)}</span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                                  {isWorkspaceRow
                                    ? workspaceAccessToken
                                      ? `Google Workspace متصل است${workspaceAccountEmail ? ` (${workspaceAccountEmail})` : ''}`
                                      : 'اتصال Google Workspace'
                                    : item.label}
                                </span>
                                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                                  <span className="inline-flex min-w-[20px] items-center justify-center rounded-md bg-[#1E3A5F] dark:bg-[#2B5B9E] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                                    {item.badgeCount}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] leading-5 text-[#6B645B] dark:text-[#8E9BB0]">
                                {item.description}
                              </p>
                            </div>
                          </div>
                          <ChevronLeft className="h-4 w-4 shrink-0 text-[#8C8375] dark:text-[#7D8A9E]" />
                        </button>
                      );
                    })}
                </div>
              </section>
            ))}
        </div>
      </div>
    </div>
  );
};
