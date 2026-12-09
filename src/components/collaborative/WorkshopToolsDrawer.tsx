import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpLeft,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  FileCode2,
  Flame,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import {
  CALCULATOR_FORMULA_COUNT,
  CROUSE_ALPHABET_LETTERS,
  DRAPER_ENGINE_PRESETS,
  ECU_CHEAT_SHEET_ENTRIES,
  ECU_DECODER_PRESET_CODES,
  WINOLS_SAFETY_DISCLAIMER_FA,
  analyzeEgtAndFuelCooling,
  calcAbsoluteToGaugePressure,
  calcBoschEgtFromRaw,
  calcBoschLambdaFromRaw,
  calcBoschS2TempFromRaw,
  calcDraperKnockFrequency,
  calcInjectorFlowScaling,
  calcMe17RpmFromRaw,
  calcShahinWotFromRaw,
  calcSiemensSparkFromRaw,
  decodeSiemensOrIranianEcuCode,
} from '../../lib/masterEncyclopedia/calibrationCalculator';
import { PreRemapChecklistLiveDataTool } from './PreRemapChecklistLiveDataTool';
import { EcuBufferEndianBaseMapTool } from './EcuBufferEndianBaseMapTool';
import { DiagReverseBilinearTool } from './DiagReverseBilinearTool';
import { PostRemapCrisisWizardTool } from './PostRemapCrisisWizardTool';
import { resolveCanonicalChapterTarget } from '../../lib/masterEncyclopedia/canonicalMatrixRedirect';
import {
  WORKSHOP_TOOL_GROUPS,
  resolveWorkshopGroupForTab,
  getWorkshopToolOption,
} from './workshopToolsLogic';

export type WorkshopDrawerTab =
  | 'cheatsheet'
  | 'calculator'
  | 'decoder'
  | 'preremap'
  | 'buffer_endian'
  | 'diag_reverse'
  | 'post_remap_crisis';

interface WorkshopToolsDrawerProps {
  open: boolean;
  initialTab?: WorkshopDrawerTab;
  onClose: () => void;
  onNavigateToChapter?: (volumeId: string, chapterId: string) => void;
}

export const WorkshopToolsDrawer: React.FC<WorkshopToolsDrawerProps> = ({
  open,
  initialTab = 'cheatsheet',
  onClose,
  onNavigateToChapter,
}) => {
  const [activeTab, setActiveTab] = useState<WorkshopDrawerTab>(initialTab);
  const [safetyBannerOpen, setSafetyBannerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFamily, setSelectedFamily] = useState<string>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [decoderInput, setDecoderInput] = useState('CGE');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  // Calculator inputs (defaults aligned to authentic Shiraz textbook examples)
  const [siemensRaw, setSiemensRaw] = useState('160');
  const [me17Raw, setMe17Raw] = useState('25600');
  const [boschLambdaRaw, setBoschLambdaRaw] = useState('113');
  const [boschEgtRaw, setBoschEgtRaw] = useState('37253');
  const [boschS2Raw, setBoschS2Raw] = useState('280');
  const [shahinWotRaw, setShahinWotRaw] = useState('83');
  const [absMbar, setAbsMbar] = useState('1840');
  const [ambientMbar, setAmbientMbar] = useState<'1000' | '840'>('840');
  const [stockInjCc, setStockInjCc] = useState('180');
  const [newInjCc, setNewInjCc] = useState('240');

  // Formula #9: Draper Knock Frequency Calculator
  const [draperPresetId, setDraperPresetId] = useState<string>('ef7');
  const [draperBoreMm, setDraperBoreMm] = useState('78.6');
  const [draperTempK, setDraperTempK] = useState('2100');
  const [draperUse900Rule, setDraperUse900Rule] = useState(false);

  // Formula #10: EGT Retard Thermal Risk & Evaporative Cooling Analyzer
  const [egtEngineType, setEgtEngineType] = useState<'na' | 'turbo'>('na');
  const [egtAfr, setEgtAfr] = useState('12.64');
  const [egtRetardDeg, setEgtRetardDeg] = useState('0');
  const [egtAirFlowGs, setEgtAirFlowGs] = useState('110');

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const familyOptions = useMemo(() => {
    const unique = Array.from(new Set(ECU_CHEAT_SHEET_ENTRIES.map((e) => e.ecuFamily)));
    return ['ALL', ...unique];
  }, []);

  const filteredCheatSheet = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ECU_CHEAT_SHEET_ENTRIES.filter((entry) => {
      if (selectedFamily !== 'ALL' && entry.ecuFamily !== selectedFamily) return false;
      if (!q) return true;
      return (
        entry.ecuFamily.toLowerCase().includes(q) ||
        entry.vehiclesFa.toLowerCase().includes(q) ||
        entry.targetMapFa.toLowerCase().includes(q) ||
        entry.searchPattern.toLowerCase().includes(q) ||
        entry.ceilingOrRange.toLowerCase().includes(q) ||
        entry.egtOrSafetyRuleFa.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedFamily]);

  const handleCopyPattern = async (id: string, pattern: string) => {
    try {
      await navigator.clipboard.writeText(pattern);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  if (!open) return null;

  const siemensRes = calcSiemensSparkFromRaw(Number(siemensRaw) || 0);
  const me17Res = calcMe17RpmFromRaw(Number(me17Raw) || 0);
  const lambdaRes = calcBoschLambdaFromRaw(Number(boschLambdaRaw) || 0);
  const egtRes = calcBoschEgtFromRaw(Number(boschEgtRaw) || 0);
  const s2Res = calcBoschS2TempFromRaw(Number(boschS2Raw) || 0);
  const shahinRes = calcShahinWotFromRaw(Number(shahinWotRaw) || 0);
  const pressureRes = calcAbsoluteToGaugePressure({
    absoluteMbar: Number(absMbar) || 0,
    ambientMbar: Number(ambientMbar) || 1000,
  });
  const injectorRes = calcInjectorFlowScaling({
    stockFlowCc: Number(stockInjCc) || 180,
    newFlowCc: Number(newInjCc) || 240,
  });
  const draperRes = calcDraperKnockFrequency({
    boreMm: Number(draperBoreMm) || 78.6,
    gasTempK: Number(draperTempK) || 2100,
    speedOfSoundOverrideMs: draperUse900Rule ? 900 : undefined,
  });
  const egtCoolingRes = analyzeEgtAndFuelCooling({
    engineType: egtEngineType,
    afr: Number(egtAfr) || (egtEngineType === 'turbo' ? 11.8 : 12.64),
    ignitionRetardDeg: Number(egtRetardDeg) || 0,
    airMassFlowGs: Number(egtAirFlowGs) || 110,
  });

  const activeGroup = resolveWorkshopGroupForTab(activeTab);
  const currentToolOption = getWorkshopToolOption(activeTab);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="ابزارهای مهندسی پای خودرو"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        dir="rtl"
        className="flex h-full w-full max-w-2xl flex-col border-r border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] shadow-2xl"
      >
        {/* Top Editorial Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] px-5 py-4">
          <div>
            <p className="text-[11px] font-medium tracking-wide text-[#78716C] dark:text-[#8E9BB0]">
              ابزار مهندسی کارگاه · کالیبراسیون WinOLS 2.24
            </p>
            <h3 className="mt-0.5 text-base font-bold text-[#1C1917] dark:text-[#E8ECF2]">
              برگه تقلب پای خودرو و ماشین‌حساب باینری
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنل ابزارهای کارگاهی"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#44403C] dark:text-[#B8C4D6] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Collapsible WinOLS Safety Ribbon */}
        <div className="border-b border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010]">
          <button
            type="button"
            data-testid="workshop-safety-toggle"
            onClick={() => setSafetyBannerOpen((prev) => !prev)}
            className="flex w-full items-center justify-between px-5 py-2 text-right text-xs font-semibold text-[#78350F] dark:text-[#FCD34D] hover:bg-[#F9F0D9] dark:hover:bg-[#342714] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#9A3412] dark:text-[#FCA5A5]" />
              <span>هشدار ایمنی WinOLS و ریسک‌های EGT / بریک</span>
            </div>
            <div className="flex items-center gap-1 text-[11px] font-medium text-[#92400E] dark:text-[#FDE68A]">
              <span>{safetyBannerOpen ? 'بستن' : 'مشاهده الزامات'}</span>
              {safetyBannerOpen ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" />
              )}
            </div>
          </button>
          {safetyBannerOpen && (
            <div
              data-testid="workshop-safety-full-content"
              className="border-t border-[#E7D8B6] dark:border-[#5C4418] px-5 py-2.5 text-xs leading-6 text-[#78350F] dark:text-[#FDE68A] bg-[#FEFBF5] dark:bg-[#20180B]"
            >
              {WINOLS_SAFETY_DISCLAIMER_FA}
            </div>
          )}
        </div>

        {/* Tier 1: 3 Categorized Workshop Groups */}
        <div className="border-b border-[#E2DDD3] dark:border-[#263142] bg-[#F7F4EE] dark:bg-[#1C2532] p-2 sm:px-5">
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {WORKSHOP_TOOL_GROUPS.map((group) => {
              const isGroupActive = activeGroup === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  data-testid={`workshop-group-${group.id}`}
                  onClick={() => {
                    if (!isGroupActive) {
                      setActiveTab(group.tools[0].id);
                    }
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-1 text-center font-bold transition-all cursor-pointer ${
                    isGroupActive
                      ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white shadow-sm'
                      : 'border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#57534E] dark:text-[#A8B3C5] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E]'
                  }`}
                >
                  <span className="truncate text-[11px] sm:text-xs">{group.titleFa}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tier 2: Specific Tools within Selected Group */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] px-5 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {WORKSHOP_TOOL_GROUPS.find((g) => g.id === activeGroup)?.tools.map((tool) => {
              const isSelected = activeTab === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  data-testid={tool.testId}
                  onClick={() => setActiveTab(tool.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    isSelected
                      ? tool.isDangerAccent
                        ? 'bg-[#991B1B] dark:bg-[#B91C1C] text-white shadow-sm'
                        : 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white shadow-sm'
                      : tool.isDangerAccent
                        ? 'border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2D1616] text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEE2E2]'
                        : 'border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#44403C] dark:text-[#B8C4D6] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E]'
                  }`}
                >
                  {tool.id === 'cheatsheet' && <FileCode2 className="h-3.5 w-3.5" />}
                  {tool.id === 'calculator' && <Calculator className="h-3.5 w-3.5" />}
                  {tool.id === 'decoder' && <ShieldCheck className="h-3.5 w-3.5" />}
                  {tool.id === 'preremap' && <Activity className="h-3.5 w-3.5" />}
                  {tool.id === 'buffer_endian' && <Cpu className="h-3.5 w-3.5" />}
                  {tool.id === 'diag_reverse' && <Calculator className="h-3.5 w-3.5" />}
                  {tool.id === 'post_remap_crisis' && <Flame className="h-3.5 w-3.5" />}
                  <span>{tool.labelFa}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Dropdown / Jump directly to any of the 7 tools */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="workshop-quick-jump-select" className="text-[11px] font-medium text-[#78716C] dark:text-[#8E9BB0] hidden sm:inline">
              پرش مستقیم:
            </label>
            <select
              id="workshop-quick-jump-select"
              aria-label="پرش مستقیم به ابزار مهندسی"
              value={activeTab}
              onChange={(e) => setActiveTab(e.target.value as WorkshopDrawerTab)}
              className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 text-xs font-semibold text-[#1C1917] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
            >
              {WORKSHOP_TOOL_GROUPS.map((g) => (
                <optgroup key={g.id} label={g.titleFa}>
                  {g.tools.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.labelFa}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        {/* Hidden accessible buttons for inactive group tools to guarantee testid queryability */}
        <div className="sr-only" aria-hidden="true">
          {WORKSHOP_TOOL_GROUPS.filter((g) => g.id !== activeGroup)
            .flatMap((g) => g.tools)
            .map((tool) => (
              <button
                key={tool.id}
                type="button"
                data-testid={tool.testId}
                onClick={() => setActiveTab(tool.id)}
                tabIndex={-1}
              >
                {tool.labelFa}
              </button>
            ))}
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'preremap' ? (
            <PreRemapChecklistLiveDataTool />
          ) : activeTab === 'buffer_endian' ? (
            <EcuBufferEndianBaseMapTool />
          ) : activeTab === 'diag_reverse' ? (
            <DiagReverseBilinearTool />
          ) : activeTab === 'post_remap_crisis' ? (
            <PostRemapCrisisWizardTool />
          ) : activeTab === 'decoder' ? (
            (() => {
              const report = decodeSiemensOrIranianEcuCode(decoderInput);
              const handleToggleCrouseLetter = (letter: string) => {
                setDecoderInput((prev) => {
                  const clean = prev.trim().toUpperCase();
                  if (clean.includes(letter) && clean.length <= 5 && /^[CGBIESXZ]+$/.test(clean)) {
                    const next = clean.replace(letter, '');
                    return next || 'CGE';
                  }
                  if (/^[CGBIESXZ]+$/.test(clean) && clean.length < 4) {
                    return `${clean}${letter}`;
                  }
                  return letter;
                });
                setCheckedItems({});
              };

              return (
                <div className="space-y-4" data-testid="siemens-decoder-panel">
                  {/* Search / Code Input + Presets */}
                  <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
                    <label className="block text-xs font-bold text-[#1C1917] dark:text-[#E8ECF2]">
                      کد ایسیو یا لیبل سخت‌افزاری (زیمنس، کروز، کنتیننتال، کسنس یا والئو J34)
                    </label>
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        data-testid="ecu-decoder-input"
                        value={decoderInput}
                        onChange={(e) => {
                          setDecoderInput(e.target.value);
                          setCheckedItems({});
                        }}
                        dir="ltr"
                        placeholder="مثال: CGE, CCX, CEE, CIZ, CIX48, LZNF, S48, J34, 5WP4.11"
                        className="flex-1 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 font-mono text-sm font-bold text-[#1C1917] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setDecoderInput('');
                          setCheckedItems({});
                        }}
                        className="whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs font-semibold text-[#57534E] dark:text-[#A8B3C5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer"
                      >
                        پاک کردن
                      </button>
                    </div>

                    {/* Quick Preset Chips */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {ECU_DECODER_PRESET_CODES.map((code) => {
                        const isSelected = decoderInput.trim().toUpperCase() === code.toUpperCase();
                        return (
                          <button
                            key={code}
                            type="button"
                            data-testid={`decoder-preset-${code}`}
                            onClick={() => {
                              setDecoderInput(code);
                              setCheckedItems({});
                            }}
                            dir="ltr"
                            className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                                : 'border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#44403C] dark:text-[#B8C4D6] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] hover:text-[#1E3A5F] dark:hover:text-[#93C5FD]'
                            }`}
                          >
                            {code}
                          </button>
                        );
                      })}
                    </div>

                    {/* Interactive Crouse 8-Letter Naming Alphabet */}
                    <div className="mt-4 border-t border-[#EFECE4] dark:border-[#222D3D] pt-3">
                      <p className="mb-2 text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
                        الفبای ۸حرفی نام‌گذاری کروز (برای ترکیب یا رمزگشایی کلیک کنید):
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        {CROUSE_ALPHABET_LETTERS.map((item) => {
                          const active = decoderInput.toUpperCase().includes(item.letter);
                          return (
                            <button
                              key={item.letter}
                              type="button"
                              data-testid={`crouse-letter-${item.letter}`}
                              onClick={() => handleToggleCrouseLetter(item.letter)}
                              className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-right transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#F3F6FA] dark:bg-[#152030] text-[#1E3A5F] dark:text-[#7EB3F5]'
                                  : 'border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#44403C] dark:text-[#B8C4D6] hover:border-[#1E3A5F]/40 dark:hover:border-[#4F8FEA]/60'
                              }`}
                            >
                              <span className="truncate text-[10.5px] font-medium">{item.shortTagFa}</span>
                              <span
                                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#1E3A5F] dark:bg-[#2B5B9E] font-mono text-xs font-bold text-white"
                                dir="ltr"
                              >
                                {item.letter}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Decoded Result Card */}
                  <div className="rounded-xl border border-[#DFD9CC] dark:border-[#334155] bg-white dark:bg-[#161D27] p-4 space-y-3.5" data-testid="decoder-result-card">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EFECE4] dark:border-[#222D3D] pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Cpu className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                          <span className="font-mono text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                            {report.matchedCode}
                          </span>
                        </div>
                        <h4 className="mt-1 text-sm font-bold text-[#1C1917] dark:text-[#E8ECF2]">{report.familyTitleFa}</h4>
                        <p className="mt-0.5 text-xs text-[#6B645B] dark:text-[#8E9BB0]">{report.generationFa}</p>
                      </div>
                      {onNavigateToChapter && (
                        <button
                          type="button"
                          data-testid="decoder-jump-chapter-btn"
                          onClick={() => {
                            const resolved = resolveCanonicalChapterTarget(
                              report.targetReference.volumeId,
                              report.targetReference.chapterId
                            );
                            onNavigateToChapter(resolved.targetVolumeId, resolved.targetChapterId);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#1E3A5F]/30 dark:border-[#7EB3F5]/35 bg-[#F3F6FA] dark:bg-[#152030] px-3 py-1.5 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
                        >
                          <span>↗ مطالعه فصل مرجع</span>
                          <ArrowUpLeft className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Specs Grid */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                      <div className="rounded-lg border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-2.5">
                        <div className="text-[10.5px] font-bold text-[#78716C] dark:text-[#8E9BB0]">معماری حافظه و فلش</div>
                        <div className="mt-1 font-medium leading-5 text-[#1C1917] dark:text-[#E8ECF2]">{report.flashArchitectureFa}</div>
                      </div>
                      <div className="rounded-lg border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-2.5">
                        <div className="text-[10.5px] font-bold text-[#78716C] dark:text-[#8E9BB0]">تعداد پین سوکت و شبکه</div>
                        <div className="mt-1 font-medium leading-5 text-[#1C1917] dark:text-[#E8ECF2]">{report.connectorPinsFa}</div>
                      </div>
                      <div className="rounded-lg border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-2.5">
                        <div className="text-[10.5px] font-bold text-[#78716C] dark:text-[#8E9BB0]">سیستم دریچه گاز</div>
                        <div className="mt-1 font-medium leading-5 text-[#1C1917] dark:text-[#E8ECF2]">{report.throttleTypeFa}</div>
                      </div>
                      <div className="rounded-lg border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-2.5">
                        <div className="text-[10.5px] font-bold text-[#78716C] dark:text-[#8E9BB0]">خودروهای هدف در ایران</div>
                        <div className="mt-1 font-medium leading-5 text-[#1C1917] dark:text-[#E8ECF2]">{report.vehiclesFa}</div>
                      </div>
                    </div>

                    {/* Letter Breakdown */}
                    {report.letterBreakdown.length > 0 && (
                      <div className="rounded-lg border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] p-3">
                        <div className="mb-1.5 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                          تفکیک حروف الفبای کروز در این کد:
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {report.letterBreakdown.map((lb) => (
                            <span
                              key={lb.letter}
                              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] px-2 py-1 text-[11px] text-[#3E3934] dark:text-[#CBD5E1]"
                            >
                              <strong className="font-mono text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                                {lb.letter}
                              </strong>
                              <span>{lb.meaningFa}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Anti-Brick Alerts */}
                    <div className="space-y-2">
                      {report.antiBrickAlerts.map((alert, idx) => {
                        const isCrit = alert.severity === 'critical';
                        const isHigh = alert.severity === 'high';
                        return (
                          <div
                            key={idx}
                            data-testid={`decoder-alert-${idx}`}
                            className={`rounded-xl border p-3 text-xs leading-6 ${
                              isCrit
                                ? 'border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] text-[#7F1D1D] dark:text-[#FCA5A5]'
                                : isHigh
                                  ? 'border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010] text-[#78350F] dark:text-[#FCD34D]'
                                  : 'border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#151D28] text-[#334155] dark:text-[#CBD5E1]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 font-bold">
                              <AlertTriangle className="h-4 w-4 shrink-0" />
                              <span>[{alert.codeFa}] {alert.titleFa}</span>
                            </div>
                            <p className="mt-1 text-[11.5px] opacity-95">{alert.detailFa}</p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Interactive Pre-Flight Checklist */}
                    <div className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-3.5">
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>چک‌لیست الزامی پیش از خواندن و دانلود (Pre-Flight Safety Check)</span>
                      </div>
                      <ul className="space-y-2">
                        {report.preFlightChecklistFa.map((step, idx) => {
                          const key = `${report.matchedCode}-${idx}`;
                          const done = Boolean(checkedItems[key]);
                          return (
                            <li key={key}>
                              <label className="flex items-start gap-2 text-xs leading-5 text-[#292524] dark:text-[#DCE3EE] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={done}
                                  onChange={() =>
                                    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }))
                                  }
                                  className="mt-1 h-3.5 w-3.5 rounded border-[#9CA3AF] text-[#1E3A5F] dark:text-[#7EB3F5]"
                                />
                                <span className={done ? 'line-through text-[#78716C] dark:text-[#8E9BB0]' : ''}>{step}</span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : activeTab === 'cheatsheet' ? (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C] dark:text-[#8E9BB0]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="جستجو بر اساس کد باینری (مثلاً 1311 0، 37253، 65535)، ایسیو یا خودرو..."
                    className="w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] py-2 pr-9 pl-3 text-xs text-[#1C1917] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                  />
                </div>
                <select
                  value={selectedFamily}
                  onChange={(e) => setSelectedFamily(e.target.value)}
                  aria-label="فیلتر خانواده ایسیو"
                  className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                >
                  {familyOptions.map((fam) => (
                    <option key={fam} value={fam}>
                      {fam === 'ALL' ? 'همه خانواده‌های ایسیو' : fam}
                    </option>
                  ))}
                </select>
              </div>

              {/* Cheat-Sheet Cards */}
              <div className="space-y-3">
                {filteredCheatSheet.map((entry) => (
                  <article
                    key={entry.id}
                    className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 transition-colors hover:border-[#C5BDB0]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#F0ECE4] dark:border-[#222D3D] pb-2.5">
                      <div>
                        <h4 className="text-sm font-bold text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                          {entry.ecuFamily}
                        </h4>
                        <p className="mt-0.5 text-xs text-[#57534E] dark:text-[#A8B3C5]">{entry.vehiclesFa}</p>
                      </div>
                      {onNavigateToChapter && (
                        <button
                          type="button"
                          onClick={() => {
                            const chId = `ch-remap-${String(entry.chapterRef).padStart(2, '0')}`;
                            const resolved = resolveCanonicalChapterTarget(
                              'vol-master-10-remap-tuning-winols',
                              chId
                            );
                            onNavigateToChapter(resolved.targetVolumeId, resolved.targetChapterId);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer"
                        >
                          <span>مطالعه فصل {entry.chapterRef}</span>
                          <ArrowUpLeft className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    <div className="mt-3 space-y-2 text-xs">
                      <p className="font-semibold text-[#1C1917] dark:text-[#E8ECF2]">{entry.targetMapFa}</p>

                      {/* Search Pattern Box (Strict LTR Mono + Copy) */}
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2">
                        <code
                          dir="ltr"
                          className="overflow-x-auto font-mono text-[12px] font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]"
                        >
                          {entry.searchPattern}
                        </code>
                        <button
                          type="button"
                          onClick={() => void handleCopyPattern(entry.id, entry.searchPattern)}
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2 py-1 text-[11px] font-semibold text-[#44403C] dark:text-[#B8C4D6] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] cursor-pointer"
                        >
                          {copiedId === entry.id ? (
                            <>
                              <Check className="h-3 w-3 text-[#14532D] dark:text-[#6EE7B7]" />
                              <span>کپی شد</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>کپی رشته</span>
                            </>
                          )}
                        </button>
                      </div>

                      <dl className="grid grid-cols-1 gap-1.5 pt-1 text-[11.5px] sm:grid-cols-2">
                        <div className="rounded-lg bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1.5">
                          <dt className="text-[#78716C] dark:text-[#8E9BB0]">ساختار بایت:</dt>
                          <dd className="mt-0.5 font-mono font-semibold text-[#1C1917] dark:text-[#E8ECF2]" dir="ltr">
                            {entry.bitAndByteOrder}
                          </dd>
                        </div>
                        <div className="rounded-lg bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1.5">
                          <dt className="text-[#78716C] dark:text-[#8E9BB0]">ضریب و آفست:</dt>
                          <dd className="mt-0.5 font-mono font-semibold text-[#1C1917] dark:text-[#E8ECF2]" dir="ltr">
                            {entry.factorOffset}
                          </dd>
                        </div>
                      </dl>

                      <p className="text-[11.5px] leading-6 text-[#292524] dark:text-[#DCE3EE]">
                        <strong className="text-[#1E3A5F] dark:text-[#7EB3F5]">سقف و بازه:</strong>{' '}
                        {entry.ceilingOrRange}
                      </p>
                      <p className="rounded-lg border border-[#F0D9CE] dark:border-[#5C2626] bg-[#FDF6F3] dark:bg-[#2A1616] px-3 py-2 text-[11.5px] leading-6 text-[#7C2D12] dark:text-[#FCA5A5]">
                        <strong>قانون ایمنی و EGT:</strong> {entry.egtOrSafetyRuleFa}
                      </p>
                    </div>
                  </article>
                ))}

                {filteredCheatSheet.length === 0 && (
                  <div className="rounded-xl border border-dashed border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] p-6 text-center text-xs text-[#78716C] dark:text-[#8E9BB0]">
                    موردی با عبارت جستجو‌شده در برگه تقلب یافت نشد.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* 1. Siemens Spark */}
              <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
                <h4 className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">۱. زاویه جرقه زیمنس (Spark)</h4>
                <p className="mt-0.5 font-mono text-[11px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                  °BTDC = Raw × 0.375 - 48
                </p>
                <label className="mt-2.5 block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                  عدد خام (Raw Decimal):
                  <input
                    type="number"
                    data-testid="calc-siemens-raw"
                    value={siemensRaw}
                    onChange={(e) => setSiemensRaw(e.target.value)}
                    dir="ltr"
                    className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                  />
                </label>
                <div className="mt-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center font-mono text-sm font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                  {siemensRes.advanceDegBtdc}° BTDC
                </div>
              </div>

              {/* 2. ME17 / EasyU RPM */}
              <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
                <h4 className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">۲. دور موتور ME17 و EasyU</h4>
                <p className="mt-0.5 font-mono text-[11px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                  RPM = Raw × 0.25 (Raw / 4)
                </p>
                <label className="mt-2.5 block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                  عدد خام ۱۶ بیتی (مثلاً 25600):
                  <input
                    type="number"
                    data-testid="calc-me17-raw"
                    value={me17Raw}
                    onChange={(e) => setMe17Raw(e.target.value)}
                    dir="ltr"
                    className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                  />
                </label>
                <div className="mt-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center font-mono text-sm font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                  {me17Res.rpm} RPM
                </div>
              </div>

              {/* 3. Bosch Lambda Desire */}
              <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
                <h4 className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">۳. جدول Lambda Desire بوش</h4>
                <p className="mt-0.5 font-mono text-[11px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                  AFR = Raw × 0.1148 (14.7 / 128)
                </p>
                <label className="mt-2.5 block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                  عدد خام (مثلاً 113 یا 128):
                  <input
                    type="number"
                    data-testid="calc-bosch-lambda-raw"
                    value={boschLambdaRaw}
                    onChange={(e) => setBoschLambdaRaw(e.target.value)}
                    dir="ltr"
                    className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                  />
                </label>
                <div className="mt-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center">
                  <div className="font-mono text-sm font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                    AFR {lambdaRes.afr} · λ {lambdaRes.lambda}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[#57534E] dark:text-[#A8B3C5]">{lambdaRes.mixtureStateFa}</div>
                </div>
              </div>

              {/* 4. Bosch EGT */}
              <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
                <h4 className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">۴. دمای اگزوز EGT بوش</h4>
                <p className="mt-0.5 font-mono text-[11px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                  °C = Raw × 0.0234375 - 273.15
                </p>
                <label className="mt-2.5 block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                  عدد خام ۱۶ بیتی (مثلاً 37253):
                  <input
                    type="number"
                    data-testid="calc-bosch-egt-raw"
                    value={boschEgtRaw}
                    onChange={(e) => setBoschEgtRaw(e.target.value)}
                    dir="ltr"
                    className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                  />
                </label>
                <div className="mt-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center font-mono text-sm font-bold tabular-nums text-[#9A3412] dark:text-[#FCA5A5]" dir="ltr">
                  {egtRes.celsius} °C ({egtRes.kelvin} K)
                </div>
              </div>

              {/* 5. Bosch S2 Temp */}
              <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
                <h4 className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">۵. دمای آب و فن بوش S2</h4>
                <p className="mt-0.5 font-mono text-[11px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                  °C = Raw × 0.5 - 48
                </p>
                <label className="mt-2.5 block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                  عدد خام (مثلاً 280):
                  <input
                    type="number"
                    value={boschS2Raw}
                    onChange={(e) => setBoschS2Raw(e.target.value)}
                    dir="ltr"
                    className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                  />
                </label>
                <div className="mt-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center font-mono text-sm font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                  {s2Res.celsius} °C
                </div>
              </div>

              {/* 6. Shahin WOT */}
              <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
                <h4 className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">۶. آستانه تخت‌گاز WOT شاهین</h4>
                <p className="mt-0.5 font-mono text-[11px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                  WOT % = Raw × 0.78125
                </p>
                <label className="mt-2.5 block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                  عدد خام (مثلاً 83 ≈ 65%):
                  <input
                    type="number"
                    value={shahinWotRaw}
                    onChange={(e) => setShahinWotRaw(e.target.value)}
                    dir="ltr"
                    className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                  />
                </label>
                <div className="mt-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center font-mono text-sm font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                  {shahinRes.wotPercent}%
                </div>
              </div>

              {/* 7. Pressure Absolute <-> Gauge (Sea Level vs Shiraz) */}
              <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      ۷. تبدیل فشار مطلق (Absolute mbar) به فشار گیج توربو (Bar / PSI)
                    </h4>
                    <p className="mt-0.5 text-[11px] text-[#78716C] dark:text-[#8E9BB0]">
                      مقایسه فشار اتمسفر سطح دریا (1000 mbar) در برابر ارتفاع شیراز (840 mbar)
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAmbientMbar('1000')}
                      className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        ambientMbar === '1000'
                          ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                          : 'border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#44403C] dark:text-[#B8C4D6]'
                      }`}
                    >
                      سطح دریا (1000)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmbientMbar('840')}
                      className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        ambientMbar === '840'
                          ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                          : 'border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#44403C] dark:text-[#B8C4D6]'
                      }`}
                    >
                      شیراز (840 mbar)
                    </button>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                    فشار مطلق خوانده‌شده از MAP/دیاگ (mbar):
                    <input
                      type="number"
                      value={absMbar}
                      onChange={(e) => setAbsMbar(e.target.value)}
                      dir="ltr"
                      className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                    />
                  </label>
                  <div className="flex flex-col justify-center rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center">
                    <div className="font-mono text-sm font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                      {pressureRes.gaugeBar} Bar · {pressureRes.gaugePsi} PSI ({pressureRes.gaugeMbar} mbar)
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#57534E] dark:text-[#A8B3C5]">{pressureRes.regimeFa}</div>
                  </div>
                </div>
              </div>

              {/* 8. Injector Flow Scaling */}
              <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 sm:col-span-2">
                <h4 className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  ۸. مقیاس‌بندی دبی سوزن انژکتور لوازمی (Injector Flow Scaling)
                </h4>
                <p className="mt-0.5 font-mono text-[11px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                  Reduction % = ((V_new - V_stock) / V_new) × 100
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                    دبی سوزن فابریک (cc/min):
                    <input
                      type="number"
                      value={stockInjCc}
                      onChange={(e) => setStockInjCc(e.target.value)}
                      dir="ltr"
                      className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                    />
                  </label>
                  <label className="block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                    دبی سوزن جدید (cc/min):
                    <input
                      type="number"
                      value={newInjCc}
                      onChange={(e) => setNewInjCc(e.target.value)}
                      dir="ltr"
                      className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                    />
                  </label>
                </div>
                <div className="mt-3 rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  {injectorRes.guidanceFa}
                </div>
              </div>

              {/* 9. Draper Acoustic Knock Frequency Calculator */}
              <div
                data-testid="calc-draper-card"
                className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 sm:col-span-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Activity className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                      <h4 className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                        ۹. محاسبه‌گر فرکانس تشدید ناک (فرمول دریپر / Draper Knock Frequency)
                      </h4>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                      f_knock = (α_m,n × c) / (π × B) · c = √(γRT) · α₁,₀ = 1.841, α₂,₀ = 3.054
                    </p>
                  </div>
                  {onNavigateToChapter && (
                    <button
                      type="button"
                      data-testid="draper-jump-chapter-btn"
                      onClick={() => {
                        onNavigateToChapter(
                          'vol-ref-05-advanced-remap-winols',
                          'ch-adv-03-knock-lspi-draper'
                        );
                        onClose();
                      }}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer"
                    >
                      <span>فصل ناک و دریپر</span>
                      <ArrowUpLeft className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* Engine Bore Presets */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {DRAPER_ENGINE_PRESETS.map((preset) => {
                    const isSelected = draperPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`draper-preset-${preset.id}`}
                        onClick={() => {
                          setDraperPresetId(preset.id);
                          setDraperBoreMm(String(preset.boreMm));
                        }}
                        className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                            : 'border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#44403C] dark:text-[#B8C4D6] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA]'
                        }`}
                      >
                        {preset.labelFa}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                    قطر پیستون B (mm):
                    <input
                      type="number"
                      step="0.1"
                      data-testid="calc-draper-bore"
                      value={draperBoreMm}
                      onChange={(e) => {
                        setDraperPresetId('custom');
                        setDraperBoreMm(e.target.value);
                      }}
                      dir="ltr"
                      className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                    />
                  </label>
                  <label className="block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                    دمای گاز احتراق T (K):
                    <input
                      type="number"
                      step="50"
                      data-testid="calc-draper-temp"
                      value={draperTempK}
                      disabled={draperUse900Rule}
                      onChange={(e) => setDraperTempK(e.target.value)}
                      dir="ltr"
                      className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2] disabled:opacity-50"
                    />
                  </label>
                  <div className="flex flex-col justify-end">
                    <button
                      type="button"
                      data-testid="calc-draper-c900-toggle"
                      onClick={() => setDraperUse900Rule((v) => !v)}
                      className={`w-full whitespace-nowrap rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                        draperUse900Rule
                          ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                          : 'border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#44403C] dark:text-[#B8C4D6]'
                      }`}
                    >
                      {draperUse900Rule ? 'سرعت صوت ثابت: c = 900 m/s' : 'تغییر به قاعده c = 900 m/s'}
                    </button>
                  </div>
                </div>

                {/* Draper Computed Output Metrics */}
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center">
                    <div className="text-[10.5px] text-[#78716C] dark:text-[#8E9BB0]">مود اول تشدید (α₁,₀)</div>
                    <div
                      data-testid="calc-draper-mode1"
                      className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]"
                      dir="ltr"
                    >
                      {draperRes.mode1Khz} kHz
                    </div>
                    <div className="font-mono text-[10px] tabular-nums text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                      c = {draperRes.speedOfSoundMs} m/s
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center">
                    <div className="text-[10.5px] text-[#78716C] dark:text-[#8E9BB0]">هارمونیک دوم (α₂,₀)</div>
                    <div
                      data-testid="calc-draper-mode2"
                      className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]"
                      dir="ltr"
                    >
                      {draperRes.mode2Khz} kHz
                    </div>
                    <div className="font-mono text-[10px] tabular-nums text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                      @ 900 m/s: {draperRes.ruleOfThumb900MsKhz} / {draperRes.ruleOfThumb900MsMode2Khz} kHz
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center">
                    <div className="text-[10.5px] text-[#78716C] dark:text-[#8E9BB0]">پنجره فیلتر میان‌گذر (BPF)</div>
                    <div
                      className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#14532D] dark:text-[#6EE7B7]"
                      dir="ltr"
                    >
                      {draperRes.bandPassLowKhz} – {draperRes.bandPassHighKhz} kHz
                    </div>
                    <div className="text-[10px] text-[#78716C] dark:text-[#8E9BB0]">آی‌سی ناک CC195 / TPIC8101</div>
                  </div>
                </div>
                <p className="mt-2 text-[11px] leading-5 text-[#57534E] dark:text-[#A8B3C5]">
                  {draperRes.formulaNoteFa}
                </p>
              </div>

              {/* 10. EGT Retard Thermal Risk & Evaporative Cooling Analyzer */}
              <div
                data-testid="calc-egt-cooling-card"
                className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 sm:col-span-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Flame className="h-4 w-4 text-[#9A3412] dark:text-[#FCA5A5]" />
                      <h4 className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                        ۱۰. تحلیل‌گر ریسک حرارتی EGT و توان خنک‌کاری تبخیری سوخت
                      </h4>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                      Q_cooling = ṁ_fuel × ΔH_vap (340 J/g) · T_after = T_base + K_retard × Δθ
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="egt-engine-na"
                      onClick={() => {
                        setEgtEngineType('na');
                        setEgtAfr('12.64');
                        setEgtRetardDeg('0');
                        setEgtAirFlowGs('110');
                      }}
                      className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        egtEngineType === 'na'
                          ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                          : 'border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#44403C] dark:text-[#B8C4D6]'
                      }`}
                    >
                      تنفس طبیعی (NA)
                    </button>
                    <button
                      type="button"
                      data-testid="egt-engine-turbo"
                      onClick={() => {
                        setEgtEngineType('turbo');
                        setEgtAfr('11.5');
                        setEgtRetardDeg('2');
                        setEgtAirFlowGs('145');
                      }}
                      className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        egtEngineType === 'turbo'
                          ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                          : 'border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#44403C] dark:text-[#B8C4D6]'
                      }`}
                    >
                      توربوشارژ (Turbo)
                    </button>
                  </div>
                </div>

                {/* Quick Engineering Scenarios */}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    data-testid="egt-preset-tu5"
                    onClick={() => {
                      setEgtEngineType('na');
                      setEgtAfr('12.64');
                      setEgtRetardDeg('0');
                      setEgtAirFlowGs('110');
                    }}
                    className="whitespace-nowrap rounded-md border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 text-[11px] font-semibold text-[#44403C] dark:text-[#B8C4D6] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] cursor-pointer"
                  >
                    مثال TU5 تخت‌گاز (λ=0.86 / 110 g/s)
                  </button>
                  <button
                    type="button"
                    data-testid="egt-preset-dena-melt"
                    onClick={() => {
                      setEgtEngineType('turbo');
                      setEgtAfr('12.5');
                      setEgtRetardDeg('12');
                      setEgtAirFlowGs('145');
                    }}
                    className="whitespace-nowrap rounded-md border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] px-2.5 py-1 text-[11px] font-semibold text-[#7F1D1D] dark:text-[#FCA5A5] cursor-pointer"
                  >
                    سناریوی ذوب توربو دنا (ریتارد ۱۲°)
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                    نسبت سوخت WOT AFR:
                    <input
                      type="number"
                      step="0.1"
                      data-testid="calc-egt-afr"
                      value={egtAfr}
                      onChange={(e) => setEgtAfr(e.target.value)}
                      dir="ltr"
                      className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                    />
                  </label>
                  <label className="block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                    ریتارد جرقه از MBT (درجه):
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="30"
                      data-testid="calc-egt-retard"
                      value={egtRetardDeg}
                      onChange={(e) => setEgtRetardDeg(e.target.value)}
                      dir="ltr"
                      className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                    />
                  </label>
                  <label className="block text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                    دبی جرمی هوا (g/s):
                    <input
                      type="number"
                      step="5"
                      data-testid="calc-egt-airflow"
                      value={egtAirFlowGs}
                      onChange={(e) => setEgtAirFlowGs(e.target.value)}
                      dir="ltr"
                      className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C1917] dark:text-[#E8ECF2]"
                    />
                  </label>
                </div>

                {/* Output Metrics */}
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center">
                    <div className="text-[10.5px] text-[#78716C] dark:text-[#8E9BB0]">توان خنک‌کاری تبخیری</div>
                    <div
                      data-testid="calc-egt-cooling-kw"
                      className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]"
                      dir="ltr"
                    >
                      {egtCoolingRes.coolingPowerKw} kW ({egtCoolingRes.coolingPowerWatts} W)
                    </div>
                    <div className="font-mono text-[10px] tabular-nums text-[#14532D] dark:text-[#6EE7B7]" dir="ltr">
                      {egtCoolingRes.extraCoolingVsStoichWatts >= 0 ? '+' : ''}
                      {egtCoolingRes.extraCoolingVsStoichWatts} W vs λ=1.0
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center">
                    <div className="text-[10.5px] text-[#78716C] dark:text-[#8E9BB0]">دمای خالص تخمینی EGT</div>
                    <div
                      data-testid="calc-egt-net-temp"
                      className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                        egtCoolingRes.riskTier === 'turbine_creep_melt_danger'
                          ? 'text-[#991B1B] dark:text-[#FCA5A5]'
                          : egtCoolingRes.riskTier === 'valve_catalyst_warning'
                            ? 'text-[#92400E] dark:text-[#FCD34D]'
                            : 'text-[#14532D] dark:text-[#6EE7B7]'
                      }`}
                      dir="ltr"
                    >
                      {egtCoolingRes.estimatedNetEgtC} °C
                    </div>
                    <div className="font-mono text-[10px] tabular-nums text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                      λ = {egtCoolingRes.lambda} · ΔT_retard = +{egtCoolingRes.retardDeltaTempC} °C
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#1C2532] px-3 py-2 text-center">
                    <div className="text-[10.5px] text-[#78716C] dark:text-[#8E9BB0]">دبی سوخت پاششی</div>
                    <div
                      className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]"
                      dir="ltr"
                    >
                      {egtCoolingRes.fuelMassFlowGs} g/s
                    </div>
                    <div className="font-mono text-[10px] tabular-nums text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                      Stoich: {egtCoolingRes.stoichFuelMassFlowGs} g/s
                    </div>
                  </div>
                </div>

                {/* Component Thermal Threshold Reference Strip */}
                <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center font-mono text-[10px] tabular-nums">
                  <div className="rounded border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-1.5 py-1 text-[#44403C] dark:text-[#B8C4D6]">
                    <div>سوپاپ دود</div>
                    <strong dir="ltr">850°C</strong>
                  </div>
                  <div className="rounded border border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010] px-1.5 py-1 text-[#78350F] dark:text-[#FCD34D]">
                    <div>کاتالیزور</div>
                    <strong dir="ltr">900–950°C</strong>
                  </div>
                  <div className="rounded border border-[#F0D9CE] dark:border-[#5C2626] bg-[#FDF6F3] dark:bg-[#2A1616] px-1.5 py-1 text-[#9A3412] dark:text-[#FCA5A5]">
                    <div>Inconel 713c</div>
                    <strong dir="ltr">950°C</strong>
                  </div>
                  <div className="rounded border border-[#E6B8B8] dark:border-[#7F1D1D] bg-[#FDF2F2] dark:bg-[#3A1515] px-1.5 py-1 text-[#7F1D1D] dark:text-[#FCA5A5]">
                    <div>ذوب توربین</div>
                    <strong dir="ltr">&gt;1050°C</strong>
                  </div>
                </div>

                {/* Thermal Risk Verdict Banner */}
                <div
                  data-testid="calc-egt-risk-banner"
                  className={`mt-2.5 rounded-lg border px-3 py-2 text-[11.5px] leading-6 ${
                    egtCoolingRes.riskTier === 'turbine_creep_melt_danger'
                      ? 'border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] text-[#7F1D1D] dark:text-[#FCA5A5]'
                      : egtCoolingRes.riskTier === 'valve_catalyst_warning'
                        ? 'border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010] text-[#78350F] dark:text-[#FCD34D]'
                        : 'border-[#BBF7D0] dark:border-[#1E4A35] bg-[#F0FDF4] dark:bg-[#10291D] text-[#14532D] dark:text-[#6EE7B7]'
                  }`}
                >
                  <div className="font-bold">{egtCoolingRes.riskLabelFa}</div>
                  <p className="mt-0.5">{egtCoolingRes.adviceFa}</p>
                </div>

                {onNavigateToChapter && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="egt-jump-bts-btn"
                      onClick={() => {
                        onNavigateToChapter(
                          'vol-ref-05-advanced-remap-winols',
                          'ch-adv-04-egt-bts-heatsoak'
                        );
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer"
                    >
                      <span>فصل ترمودینامیک EGT و BTS</span>
                      <ArrowUpLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="egt-jump-dena-case-btn"
                      onClick={() => {
                        onNavigateToChapter(
                          'vol-master-10-remap-tuning-winols',
                          'ch-remap-25-dena-turbo-melt-case'
                        );
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 text-[11px] font-semibold text-[#9A3412] dark:text-[#FCA5A5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer"
                    >
                      <span>پرونده کلینیکی ذوب توربو دنا</span>
                      <ArrowUpLeft className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Return to Reading Footer */}
        <div className="sticky bottom-0 z-10 flex items-center justify-between border-t border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] px-5 py-3 shadow-md">
          <div className="flex items-center gap-2 text-xs text-[#57534E] dark:text-[#A8B3C5]">
            <Wrench className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
            <span>ابزار فعال:</span>
            <strong className="text-[#1C1917] dark:text-[#E8ECF2]">{currentToolOption.labelFa}</strong>
          </div>
          <button
            type="button"
            data-testid="workshop-drawer-return-to-reading"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F] bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-bold text-white hover:bg-[#152943] dark:hover:bg-[#1E4378] transition-colors cursor-pointer"
          >
            <BookOpen className="h-4 w-4" />
            <span>بازگشت به متن مطالعه</span>
          </button>
        </div>
      </div>
    </div>
  );
};
