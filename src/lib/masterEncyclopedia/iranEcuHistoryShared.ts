/**
 * Browser-safe shared types, Persian/digit search normalization, disambiguation-note separation,
 * and filter helpers for the 14-Lesson Iran ECU/TCU/EV History Reference (1371–1405).
 *
 * Strictly zero Node.js built-ins so both server ingestors and React UI components can import it.
 */

export type RemovedArtifactCategory =
  | 'lesson_chat_footer'
  | 'external_toc'
  | 'orphan_toc_entry';

export interface RemovedArtifactEntry {
  id: string;
  sourceFile: string;
  sourceFileRole: 'file1_structured_base' | 'file2_metadata_aligned';
  lineNumber: number; // 1-indexed exact line number in original file
  rawLine: string;
  category: RemovedArtifactCategory;
  reasonFa: string;
}

export type DeterministicSensorName =
  | 'ContentConservationSensor'
  | 'TableAndFormulaAstSensor'
  | 'ArtifactQuarantineSensor'
  | 'CrossRefSymmetrySensor';

export interface DeterministicSensorResult {
  name: DeterministicSensorName;
  titleFa: string;
  status: 'PASS' | 'FAIL';
  summaryFa: string;
  metrics: Record<string, string | number | boolean>;
}

export interface SourceFileMetadataSummary {
  fileName: string;
  displayLabelFa: string;
  titleLine: string;
  sha256: string;
  totalLines: number;
  wordCount: number;
  lessonsDetected: number;
  subsectionsDetected: number;
  tablesDetected: number;
  nonSeparatorTableRows: number;
  dataRowsCount: number;
}

export interface RecoveredLineDiffItem {
  lessonNumber: number;
  sourceFileRole: 'file1_structured_base' | 'file2_metadata_aligned';
  sourceFileName: string;
  lineNumber: number;
  sectionHint: string;
  excerpt: string;
}

export interface SourceProvenanceRecord {
  ownerEmail: string;
  ownerDisplayName: string;
  submittedByRole: 'owner';
  file1Title: string;
  file1Path: string;
  file1Sha256: string;
  file2Title: string;
  file2Path: string;
  file2Sha256: string;
  file2HeaderMeta: {
    exportDateFa: string;
    chatsCount: number | null;
    sectionsCount: number | null;
    claimedWordCount: number | null;
    claimedCoveragePercent: string | null;
    rawQuoteLine: string;
  };
  mergedSha256: string;
  lessonsCount: number;
  tablesCount: number;
  nonSeparatorTableRows: number;
  dataRowsCount: number;
}

export interface UnionMergeDiffScorecard {
  generatedDeterministicVersion: string;
  zeroLossVerified: boolean;
  deduplicationVerified: boolean;
  contentDropPercent: number;
  overlapRatePercent: number;
  lessonsMatched: number;
  subsectionsMatched: number;
  tablesMatched: number;
  nonSeparatorTableRows: number;
  dataRowsCount: number;
  deduplicatedLinesCount: number;
  deduplicatedTableCellsCount: number;
  exclusiveLinesRecoveredFromFile1: number;
  exclusiveLinesRecoveredFromFile2: number;
  recoveredDiffs: RecoveredLineDiffItem[];
  file1: SourceFileMetadataSummary;
  file2: SourceFileMetadataSummary;
  mergedSha256: string;
  mergedWordCount: number;
  sourceProvenance: SourceProvenanceRecord;
  removedArtifactsLedger: RemovedArtifactEntry[];
  sensors: DeterministicSensorResult[];
  allSensorsPassed: boolean;
}

export type IranEcuMatrixCategory =
  | 'gasoline_cng'
  | 'at_cvt'
  | 'dct'
  | 'hev_ev';

export type IranEcuHistoricalEra =
  | '1371-1382'
  | '1382-1393'
  | '1393-1399'
  | '1400-1405';

export type IranEcuProtocolTag =
  | 'ic_programmer'
  | 'aldl'
  | 'obd'
  | 'boot'
  | 'bench'
  | 'jtag_bdm'
  | 'canfd_doip';

export type IranEcuRiskLevel =
  | 'low'
  | 'medium'
  | 'high'
  | 'redline_hv';

export interface IranEcuMatrixCrossRef {
  targetVolumeId: string;
  targetChapterId: string;
  targetAnchorId?: string;
  labelFa: string;
  relationFa: string;
}

export interface IranEcuMatrixEntry {
  id: string;
  canonicalAnchorId: string;
  lessonNumber: number;
  lessonTitle: string;
  rowIndexInLesson: number; // 1-indexed within its lesson table
  targetVolumeId: string;
  targetChapterId: string;
  ecuModel: string;
  ecuModelNote: string | null;
  vehiclesClean: string;
  vehicleList: string[];
  disambiguationNote: string | null;
  identificationMethod: string;
  protocolRaw: string;
  riskRaw: string;
  goldenTip: string;
  hwSwCodes: string[];
  mcuTags: string[];
  category: IranEcuMatrixCategory;
  era: IranEcuHistoricalEra;
  protocols: IranEcuProtocolTag[];
  riskLevel: IranEcuRiskLevel;
  relatedCrossRefs: IranEcuMatrixCrossRef[];
}

export const IRAN_ECU_CATEGORY_OPTIONS: Array<{
  id: IranEcuMatrixCategory | 'all';
  labelFa: string;
}> = [
  { id: 'all', labelFa: 'همه دسته‌ها' },
  { id: 'gasoline_cng', labelFa: 'ECU بنزینی / CNG' },
  { id: 'at_cvt', labelFa: 'AT و CVT' },
  { id: 'dct', labelFa: 'DCT خشک و تر' },
  { id: 'hev_ev', labelFa: 'هیبرید و برقی (EV)' },
];

export const IRAN_ECU_ERA_OPTIONS: Array<{
  id: IranEcuHistoricalEra | 'all';
  labelFa: string;
}> = [
  { id: 'all', labelFa: 'همه دوره‌ها' },
  { id: '1371-1382', labelFa: '۱۳۷۱–۱۳۸۲' },
  { id: '1382-1393', labelFa: '۱۳۸۲–۱۳۹۳' },
  { id: '1393-1399', labelFa: '۱۳۹۳–۱۳۹۹' },
  { id: '1400-1405', labelFa: '۱۴۰۰–۱۴۰۵' },
];

export const IRAN_ECU_PROTOCOL_OPTIONS: Array<{
  id: IranEcuProtocolTag | 'all';
  labelFa: string;
}> = [
  { id: 'all', labelFa: 'همه پروتکل‌ها' },
  { id: 'ic_programmer', labelFa: 'پروگرمر IC' },
  { id: 'aldl', labelFa: 'ALDL' },
  { id: 'obd', labelFa: 'OBD' },
  { id: 'boot', labelFa: 'Boot' },
  { id: 'bench', labelFa: 'Bench' },
  { id: 'jtag_bdm', labelFa: 'JTAG / BDM' },
  { id: 'canfd_doip', labelFa: 'CAN-FD / DoIP' },
];

export const IRAN_ECU_RISK_OPTIONS: Array<{
  id: IranEcuRiskLevel | 'all';
  labelFa: string;
}> = [
  { id: 'all', labelFa: 'همه سطوح ریسک' },
  { id: 'low', labelFa: 'پایین' },
  { id: 'medium', labelFa: 'متوسط' },
  { id: 'high', labelFa: 'بالا' },
  { id: 'redline_hv', labelFa: 'خط قرمز / ولتاژ بالا (HV)' },
];

const PERSIAN_DIGIT_MAP: Record<string, string> = {
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

/**
 * Normalizes Persian/Arabic letters (ي/ى -> ی, ك -> ک, ة -> ه, آ/أ/إ -> ا),
 * Persian & Arabic-Indic digits (۲۰۶ -> 206), ZWNJ (\u200c), Arabic diacritics,
 * and excess whitespace for deterministic, fault-tolerant Persian/technical search.
 */
export function normalizePersianSearchText(input: string): string {
  if (!input) return '';
  return String(input)
    .replace(/[۰-۹٠-٩]/g, (ch) => PERSIAN_DIGIT_MAP[ch] ?? ch)
    .replace(/[يیىئ]/g, 'ی')
    .replace(/[كک]/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Arabic diacritics & tatweel
    .replace(/[\u200C\u200D\u200E\u200F\u2066-\u2069]/g, ' ') // ZWNJ & BiDi isolates -> space
    .replace(/[*_`~]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Compact variant removing spaces/hyphens for flexible matching of words with/without ZWNJ or spaces
 * (e.g. "سازه پویش" vs "سازه‌پویش", "ایزی یو" vs "ایزی‌یو", "کوییک" vs "كوييك").
 */
export function normalizeCompactSearchText(input: string): string {
  return normalizePersianSearchText(input).replace(/[\s\-ـ]+/g, '');
}

/**
 * Strips inline Markdown bold/italic syntax while preserving all technical tokens (e.g. EC5_AT).
 */
export function stripMarkdownInlineFormatting(text: string): string {
  return String(text || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(?<![A-Za-z0-9_])\*([^*\n]+)\*(?![A-Za-z0-9_])/g, '$1')
    .replace(/(?<![A-Za-z0-9_])_([^_\n]+)_(?![A-Za-z0-9_])/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * CRITICAL anti-false-match parser:
 * Separates parenthetical disambiguation notes in the Vehicles column (e.g., `*(فیدلیتی DCT است)*`,
 * `_(نه لیفان ۸۲۰)_`, `*(شفاف‌سازی: جک S5 کلاچ تر است)*`, `*(UNI-K: 8AT)*`, `*(VX: 8AT؛ ...)*`)
 * into a dedicated `disambiguationNote` field so they NEVER pollute vehicle matching!
 */
export function extractVehiclesAndDisambiguation(rawVehiclesCell: string): {
  vehiclesClean: string;
  vehicleList: string[];
  disambiguationNote: string | null;
} {
  const notes: string[] = [];
  let working = String(rawVehiclesCell || '').trim();

  // 1. Extract italic parenthetical clarifications: *(...)* or _(...)_
  working = working.replace(/(?:\*\(([^)]+)\)\*|_\(([^)]+)\)_)/g, (_m, g1, g2) => {
    const inner = String(g1 ?? g2 ?? '').trim();
    if (inner) notes.push(inner);
    return ' ';
  });

  // 2. Also guard against non-italic explicit disambiguation parentheses starting with نه / شفاف‌سازی / فیدلیتی DCT است
  working = working.replace(
    /\(([^)]*(?:شفاف‌سازی|شفاف سازي|نه\s+|DCT\s+است|کلاچ\s+تر\s+است|8AT|6AT)[^)]*)\)/g,
    (_m, inner: string) => {
      const cleanInner = inner.trim();
      if (cleanInner) notes.push(cleanInner);
      return ' ';
    }
  );

  const vehiclesClean = stripMarkdownInlineFormatting(working)
    .replace(/\s+([،,])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const vehicleList = vehiclesClean
    .split(/[،,؛;\/+]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  return {
    vehiclesClean,
    vehicleList,
    disambiguationNote: notes.length > 0 ? notes.join(' · ') : null,
  };
}

export interface IranEcuMatrixFilterState {
  query?: string;
  category?: IranEcuMatrixCategory | 'all';
  era?: IranEcuHistoricalEra | 'all';
  protocol?: IranEcuProtocolTag | 'all';
  riskLevel?: IranEcuRiskLevel | 'all';
  scopePreset?: 'all' | 'vol4_ecu' | 'vol6_tcu_ev' | 'vol8_ev';
}

/**
 * Deterministic multi-facet filter for the 81-row Iran ECU/TCU/EV historical matrix.
 * Explicitly EXCLUDES `disambiguationNote` from text search so disambiguation clarifications
 * (e.g. `فیدلیتی DCT است` on Wanliyang CVT) never produce false-positive vehicle matches.
 */
export function filterIranEcuMatrixEntries(
  entries: IranEcuMatrixEntry[],
  filters: IranEcuMatrixFilterState
): IranEcuMatrixEntry[] {
  const normQuery = normalizePersianSearchText(filters.query || '');
  const compactQuery = normalizeCompactSearchText(filters.query || '');
  const queryTokens = normQuery ? normQuery.split(' ').filter(Boolean) : [];

  return entries.filter((entry) => {
    // Scope preset (used for smart default in Vol 4 vs Vol 6 vs Vol 8 when user hasn't explicitly switched to "همه")
    if (filters.scopePreset === 'vol4_ecu' && entry.category !== 'gasoline_cng') {
      return false;
    }
    if (
      filters.scopePreset === 'vol6_tcu_ev' &&
      entry.category !== 'at_cvt' &&
      entry.category !== 'dct'
    ) {
      return false;
    }
    if (filters.scopePreset === 'vol8_ev' && entry.category !== 'hev_ev') {
      return false;
    }

    if (filters.category && filters.category !== 'all' && entry.category !== filters.category) {
      return false;
    }
    if (filters.era && filters.era !== 'all' && entry.era !== filters.era) {
      return false;
    }
    if (
      filters.protocol &&
      filters.protocol !== 'all' &&
      !entry.protocols.includes(filters.protocol)
    ) {
      return false;
    }
    if (
      filters.riskLevel &&
      filters.riskLevel !== 'all' &&
      entry.riskLevel !== filters.riskLevel
    ) {
      return false;
    }

    if (queryTokens.length > 0) {
      // Build searchable text strictly EXCLUDING disambiguationNote!
      const rawHaystack = [
        entry.ecuModel,
        entry.ecuModelNote || '',
        entry.vehiclesClean,
        entry.identificationMethod,
        entry.protocolRaw,
        entry.riskRaw,
        entry.goldenTip,
        entry.lessonTitle,
        entry.hwSwCodes.join(' '),
        entry.mcuTags.join(' '),
      ].join(' ');

      const normHaystack = normalizePersianSearchText(rawHaystack);
      const compactHaystack = normalizeCompactSearchText(rawHaystack);

      const allTokensMatch = queryTokens.every((tok) => {
        const compactTok = tok.replace(/[\s\-ـ]+/g, '');
        return normHaystack.includes(tok) || (compactTok.length >= 2 && compactHaystack.includes(compactTok));
      });
      if (!allTokensMatch && !(compactQuery.length >= 2 && compactHaystack.includes(compactQuery))) {
        return false;
      }
    }

    return true;
  });
}
