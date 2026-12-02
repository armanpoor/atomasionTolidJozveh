import React, { useMemo, useState } from 'react';
import { ArrowUpLeft, BookOpen, Search } from 'lucide-react';
import {
  parseGlossaryEntriesFromMarkdown,
} from '../../lib/masterEncyclopedia/calibrationCalculator';
import {
  CORE_COMBUSTION_KNOCK_NETWORK_GLOSSARY,
} from '../../lib/masterEncyclopedia/coreCombustionGlossary';

interface GlossarySearchPanelProps {
  markdownSource: string;
  onNavigateToChapter?: (volumeId: string, chapterId: string) => void;
}

interface UnifiedGlossaryEntry {
  id: string;
  term: string;
  faEquivalents: string[];
  definition: string;
  forbiddenVariants: string[];
  targetVolumeId: string;
  targetChapterId: string | null;
  volumeLabelFa: string;
  chapterLabelFa: string;
  scopeKey: string;
  scopeOptionLabelFa: string;
}

function normalizeTermKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '')
    .trim();
}

export const GlossarySearchPanel: React.FC<GlossarySearchPanelProps> = ({
  markdownSource,
  onNavigateToChapter,
}) => {
  const [query, setQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<string>('ALL');

  const entries: UnifiedGlossaryEntry[] = useMemo(() => {
    const coreEntries: UnifiedGlossaryEntry[] = CORE_COMBUSTION_KNOCK_NETWORK_GLOSSARY.map((seed) => ({
      id: seed.id,
      term: seed.canonicalTerm,
      faEquivalents: [...seed.faEquivalents],
      definition: seed.definitionFa ?? '',
      forbiddenVariants: [...seed.forbiddenVariants],
      targetVolumeId: seed.targetVolumeId,
      targetChapterId: seed.targetChapterId,
      volumeLabelFa: seed.targetVolumeLabelFa,
      chapterLabelFa: seed.targetChapterLabelFa,
      scopeKey: `${seed.targetVolumeId}::${seed.targetChapterId}`,
      scopeOptionLabelFa: `${seed.targetVolumeLabelFa} — ${seed.targetChapterLabelFa}`,
    }));

    const seenKeys = new Set<string>(coreEntries.map((item) => normalizeTermKey(item.term)));

    const parsedFromMd = parseGlossaryEntriesFromMarkdown(markdownSource);
    const mdEntries: UnifiedGlossaryEntry[] = [];

    for (const item of parsedFromMd) {
      const key = normalizeTermKey(item.term);
      if (key && seenKeys.has(key)) continue;
      if (key) seenKeys.add(key);

      const chapterId =
        item.chapterNumber !== null
          ? `ch-remap-${String(item.chapterNumber).padStart(2, '0')}`
          : null;
      const chapterLabelFa =
        item.chapterNumber !== null
          ? `فصل ${item.chapterNumberFa}`
          : 'پیوست واژه‌نامه';

      mdEntries.push({
        id: item.id,
        term: item.term,
        faEquivalents: [],
        definition: item.definition,
        forbiddenVariants: [],
        targetVolumeId: 'vol-master-10-remap-tuning-winols',
        targetChapterId: chapterId,
        volumeLabelFa: 'جلد ۱۰: ریمپ و WinOLS',
        chapterLabelFa,
        scopeKey: chapterId
          ? `vol-master-10-remap-tuning-winols::${chapterId}`
          : 'vol-master-10-remap-tuning-winols::appendix',
        scopeOptionLabelFa: `جلد ۱۰ — ${chapterLabelFa}`,
      });
    }

    return [...coreEntries, ...mdEntries];
  }, [markdownSource]);

  const scopeOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of entries) {
      if (!map.has(entry.scopeKey)) {
        map.set(entry.scopeKey, entry.scopeOptionLabelFa);
      }
    }
    return Array.from(map.entries()).map(([key, labelFa]) => ({ key, labelFa }));
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (scopeFilter !== 'ALL' && entry.scopeKey !== scopeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        entry.definition.toLowerCase().includes(q) ||
        entry.chapterLabelFa.toLowerCase().includes(q) ||
        entry.volumeLabelFa.toLowerCase().includes(q) ||
        entry.faEquivalents.some((eq) => eq.toLowerCase().includes(q))
      );
    });
  }, [entries, query, scopeFilter]);

  if (entries.length === 0) return null;

  return (
    <div
      data-testid="glossary-search-panel"
      className="my-4 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DDD3] dark:border-[#263142] pb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
          <h4 className="text-sm font-bold text-[#1C1917] dark:text-[#E8ECF2]">
            واژه‌نامه تعاملی و دوزبانه اصطلاحات مهندسی ({entries.length.toLocaleString('fa-IR')} مدخل)
          </h4>
        </div>
        <span className="text-xs tabular-nums text-[#57534E] dark:text-[#A8B3C5]">
          نمایش {filtered.length.toLocaleString('fa-IR')} از {entries.length.toLocaleString('fa-IR')}
        </span>
      </div>

      {/* Filter Bar */}
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C] dark:text-[#8E9BB0]" />
          <input
            type="text"
            data-testid="glossary-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی اصطلاح انگلیسی یا فارسی (مثلاً AFR، LSPI، Draper، K-Line، BTS، WinOLS)..."
            className="w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] py-2 pr-9 pl-3 text-xs text-[#1C1917] dark:text-[#E8ECF2] placeholder:text-[#78716C] dark:placeholder:text-[#8E9BB0] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
          />
        </div>
        <select
          data-testid="glossary-scope-select"
          value={scopeFilter}
          onChange={(e) => setScopeFilter(e.target.value)}
          aria-label="فیلتر بر اساس جلد و فصل مرجع"
          className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
        >
          <option value="ALL">
            همه جلدها و فصل‌ها ({entries.length.toLocaleString('fa-IR')} مدخل)
          </option>
          {scopeOptions.map((opt) => (
            <option key={opt.key} value={opt.key}>
              {opt.labelFa}
            </option>
          ))}
        </select>
      </div>

      {/* Term List */}
      <div className="max-h-[540px] space-y-2 overflow-y-auto pl-1">
        {filtered.map((entry) => (
          <div
            key={entry.id}
            data-testid={`glossary-entry-${entry.id}`}
            className="flex flex-col justify-between gap-2 rounded-lg border border-[#E6E0D5] dark:border-[#263142] bg-white dark:bg-[#161D27] px-3.5 py-2.5 sm:flex-row sm:items-start"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  dir="ltr"
                  className="font-mono text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]"
                >
                  {entry.term}
                </span>
                {entry.faEquivalents.length > 0 && (
                  <span className="text-[11px] font-medium text-[#57534E] dark:text-[#A8B3C5]">
                    · {entry.faEquivalents[0]}
                  </span>
                )}
              </div>
              <p dir="auto" className="text-xs leading-6 text-[#292524] dark:text-[#DCE3EE]">
                {entry.definition}
              </p>
              {entry.forbiddenVariants.length > 0 && (
                <p className="text-[11px] leading-5 text-[#9A3412] dark:text-[#FCA5A5]">
                  <strong>خطای رایج ممنوعه:</strong> {entry.forbiddenVariants[0]}
                </p>
              )}
            </div>
            {entry.targetChapterId && onNavigateToChapter && (
              <button
                type="button"
                data-testid={`glossary-nav-${entry.id}`}
                onClick={() =>
                  onNavigateToChapter(entry.targetVolumeId, entry.targetChapterId!)
                }
                className="inline-flex shrink-0 items-center gap-1 self-start whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer"
              >
                <span>{entry.volumeLabelFa.split(':')[0]} · {entry.chapterLabelFa}</span>
                <ArrowUpLeft className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}

        {filtered.length === 0 && (
          <p className="rounded-lg border border-dashed border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] p-5 text-center text-xs text-[#78716C] dark:text-[#8E9BB0]">
            اصطلاحی با این عبارت در واژه‌نامه یافت نشد.
          </p>
        )}
      </div>
    </div>
  );
};
