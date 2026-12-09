import { SESSION4_QUICK_SEARCH_CHIPS } from '../../lib/masterEncyclopedia/notebook6ChatsSession4Shared';
import { SESSION5A_QUICK_SEARCH_CHIPS } from '../../lib/masterEncyclopedia/notebook20LessonsPart1Shared';
import { SESSION5B_QUICK_SEARCH_CHIPS } from '../../lib/masterEncyclopedia/notebook20LessonsPart2Shared';

export const TOP_QUICK_SEARCH_TERMS: readonly string[] = [
  'KFZW',
  'ME7.4.4',
  'B59233',
  'DFCO',
  'Immo Off',
  'P0171',
];

export const GENERAL_QUICK_SEARCH_TERMS: readonly string[] = [
  'B59233',
  '30639',
  'SAK-TC1724N',
  'CGD',
  'KESENS',
  'CIM1',
  'KFPED',
  'KFZW',
  'KFLBTS',
  'DFCO',
  'Immo Off',
  'ME17.9.71',
  'X4CI1P08',
  'J34',
  'LZNF',
];

export type SessionKeywordCategoryId = 'all' | 'general' | 's4' | 's5a' | 's5b';

export interface KeywordGroup {
  id: Exclude<SessionKeywordCategoryId, 'all'>;
  labelFa: string;
  terms: readonly string[];
  ltrChips: boolean;
}

export function getAllSessionKeywordGroups(): KeywordGroup[] {
  return [
    {
      id: 'general',
      labelFa: 'کدهای پرکاربرد ECU و جداول پایه',
      terms: GENERAL_QUICK_SEARCH_TERMS,
      ltrChips: true,
    },
    {
      id: 's4',
      labelFa: 'کلیدواژه‌های تخصصی سشن ۴',
      terms: SESSION4_QUICK_SEARCH_CHIPS,
      ltrChips: true,
    },
    {
      id: 's5a',
      labelFa: 'کلیدواژه‌های تخصصی سشن ۵A (دروس ۱ تا ۱۰)',
      terms: SESSION5A_QUICK_SEARCH_CHIPS,
      ltrChips: false,
    },
    {
      id: 's5b',
      labelFa: 'کلیدواژه‌های تخصصی سشن ۵B (دروس ۱۱ تا ۲۰)',
      terms: SESSION5B_QUICK_SEARCH_CHIPS,
      ltrChips: false,
    },
  ];
}

export function getTotalSessionKeywordCount(): number {
  return getAllSessionKeywordGroups().reduce((acc, g) => acc + g.terms.length, 0);
}

export type SearchResultFilterTab =
  | 'all'
  | 'books'
  | 'matrix'
  | 'traps'
  | 'files'
  | 'contributions';

export interface SearchFilterCounts {
  all: number;
  books: number;
  matrix: number;
  traps: number;
  files: number;
  contributions: number;
}

export function computeSearchFilterCounts(input: {
  bookCount: number;
  matrixCount: number;
  trapCount: number;
  assetCount: number;
  liveDriveCount: number;
  contributionCount: number;
}): SearchFilterCounts {
  const files = Math.max(0, input.assetCount) + Math.max(0, input.liveDriveCount);
  const books = Math.max(0, input.bookCount);
  const matrix = Math.max(0, input.matrixCount);
  const traps = Math.max(0, input.trapCount);
  const contributions = Math.max(0, input.contributionCount);
  return {
    all: books + matrix + traps + files + contributions,
    books,
    matrix,
    traps,
    files,
    contributions,
  };
}

export function buildSearchFilterTabItems(counts: SearchFilterCounts): Array<{
  id: SearchResultFilterTab;
  labelFa: string;
  count: number;
}> {
  return [
    { id: 'all', labelFa: 'همه', count: counts.all },
    { id: 'books', labelFa: 'متن کتاب‌ها', count: counts.books },
    { id: 'matrix', labelFa: 'ماتریس ECU', count: counts.matrix },
    { id: 'traps', labelFa: 'هشدارهای ضدبریک', count: counts.traps },
    { id: 'files', labelFa: 'فایل‌های WinOLS/PDF/Drive', count: counts.files },
    { id: 'contributions', labelFa: 'سوابق مشارکت', count: counts.contributions },
  ];
}

export function shouldRenderSearchSection(
  activeFilter: SearchResultFilterTab,
  section: Exclude<SearchResultFilterTab, 'all'>
): boolean {
  return activeFilter === 'all' || activeFilter === section;
}
