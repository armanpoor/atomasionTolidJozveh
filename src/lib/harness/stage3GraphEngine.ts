/**
 * Stage 3 Hierarchical Knowledge Graph, Spiral Curriculum & Latent Prerequisites Engine:
 * - Layered educational graph (prerequisites + complexity 1..10 + topic clusters + correlations)
 * - Spiral Curriculum cycle resolution (splits cyclic mutual dependencies into Introductory Intuitive vs Formal Scientific instead of blindly deleting edges)
 * - Locality-Aware Topological Sort (strict prerequisite ordering + cluster/level cohesion so final book reads seamlessly)
 * - Latent Prerequisite Discovery (scans for technical terms/symbols/formulas/acronyms lacking an in-source definition and generates Bridge Modules right before first usage)
 * - Compiles ordered MasterBlueprint + HITL Gate artifacts
 */

import { auditMasterBlueprint } from './chunkingAndBlueprint.ts';
import {
  extractNumericInvariantLedger,
  mergeNumericInvariantLedgers,
} from './stage2ExtractionEngine.ts';
import type {
  BlueprintSection,
  BridgeModule,
  HarnessSourceChunk,
  KnowledgeUnit,
  LockedFigureAsset,
  LockedTableAsset,
  MasterBlueprint,
  PedagogicalGraphNode,
  SourceSpan,
  Stage1To3Artifacts,
  ValidationDomain,
  VisualDiffDiscrepancy,
} from './types.ts';

/**
 * Groups KnowledgeUnits by cluster + complexity tier into initial PedagogicalGraphNodes
 * and derives node-to-node prerequisite & correlation edges from unit prerequisites.
 */
export function buildPedagogicalGraphNodesFromUnits(
  units: KnowledgeUnit[]
): PedagogicalGraphNode[] {
  if (units.length === 0) return [];

  // Group units by (clusterId, complexityBucket 1..2 / 3..4 / 5..6 / 7..8 / 9..10)
  // so small chapters aren't fragmented into 1-sentence sections while complexity order is preserved
  const bucketMap = new Map<string, KnowledgeUnit[]>();
  for (const u of units) {
    const bucket = Math.ceil(Math.max(1, Math.min(10, u.complexityLevel || 5)) / 2);
    const cId = (u.clusterId || 'core').trim();
    const key = `${cId}__L${bucket}`;
    const list = bucketMap.get(key) || [];
    list.push(u);
    bucketMap.set(key, list);
  }

  const nodes: PedagogicalGraphNode[] = [];
  const unitToNodeId = new Map<string, string>();
  const termToDefiningNodeId = new Map<string, string>();

  let nodeIdx = 1;
  for (const [, groupUnits] of bucketMap.entries()) {
    const nodeId = `GN_${String(nodeIdx++).padStart(3, '0')}`;
    const avgComplexity = Math.round(
      groupUnits.reduce((s, u) => s + (u.complexityLevel || 5), 0) / groupUnits.length
    );
    const clusterTitleFa = groupUnits[0].clusterTitleFa || groupUnits[0].subjectPrefix || 'مبانی علمی';
    const clusterId = groupUnits[0].clusterId || 'core';
    const labelFa =
      groupUnits.length === 1
        ? groupUnits[0].titleFa
        : `${clusterTitleFa} — ${groupUnits[0].titleFa}`;

    for (const u of groupUnits) {
      unitToNodeId.set(u.id, nodeId);
      const normTitle = u.titleFa.trim().toLowerCase();
      if (normTitle) termToDefiningNodeId.set(normTitle, nodeId);
      termToDefiningNodeId.set(u.subjectPrefix.trim().toLowerCase(), nodeId);
    }

    nodes.push({
      nodeId,
      labelFa,
      clusterId,
      clusterTitleFa,
      complexityLevel: Math.max(1, Math.min(10, avgComplexity)),
      knowledgeUnitIds: groupUnits.map((u) => u.id),
      prerequisiteNodeIds: [],
      relatedNodeIds: [],
    });
  }

  const nodeById = new Map(nodes.map((n) => [n.nodeId, n]));
  const unitMap = new Map(units.map((u) => [u.id, u]));

  for (const node of nodes) {
    const prereqSet = new Set<string>();
    const relatedSet = new Set<string>();

    for (const uid of node.knowledgeUnitIds) {
      const unit = unitMap.get(uid);
      if (!unit) continue;

      for (const prereq of unit.prerequisites || []) {
        const directNode = unitToNodeId.get(prereq);
        const termNode = termToDefiningNodeId.get(prereq.trim().toLowerCase());
        const target = directNode || termNode;
        if (target && target !== node.nodeId) {
          prereqSet.add(target);
        }
      }

      for (const rel of unit.relatedTerms || []) {
        const relNode = termToDefiningNodeId.get(rel.trim().toLowerCase());
        if (relNode && relNode !== node.nodeId && !prereqSet.has(relNode)) {
          relatedSet.add(relNode);
        }
      }
    }

    // Intra-cluster complexity progression: higher complexity bucket naturally depends on lower bucket in same cluster
    const sameClusterLower = nodes.filter(
      (other) =>
        other.nodeId !== node.nodeId &&
        other.clusterId === node.clusterId &&
        other.complexityLevel < node.complexityLevel
    );
    if (sameClusterLower.length > 0) {
      sameClusterLower.sort((a, b) => b.complexityLevel - a.complexityLevel);
      prereqSet.add(sameClusterLower[0].nodeId);
    }

    node.prerequisiteNodeIds = Array.from(prereqSet);
    node.relatedNodeIds = Array.from(relatedSet);
    nodeById.set(node.nodeId, node);
  }

  return nodes;
}

/**
 * Breaks prerequisite cycles using Spiral Curriculum pedagogy:
 * Never blindly deletes edges; splits a mutually dependent node X into:
 * 1) `X__intro` (`معرفی شهودی مقدماتی <labelFa>`) BEFORE partner
 * 2) `X__formal` (`تعریف علمی و فرمول‌بندی رسمی <labelFa>`) AFTER partner
 * Returns a guaranteed DAG plus count of spiral splits performed.
 */
export function detectAndSplitCyclesSpiralCurriculum(
  inputNodes: PedagogicalGraphNode[]
): { nodes: PedagogicalGraphNode[]; spiralSplitsCount: number } {
  const working: PedagogicalGraphNode[] = inputNodes.map((n) => ({
    ...n,
    prerequisiteNodeIds: [...n.prerequisiteNodeIds],
    relatedNodeIds: [...n.relatedNodeIds],
    knowledgeUnitIds: [...n.knowledgeUnitIds],
  }));

  let spiralSplitsCount = 0;
  const maxIterations = Math.max(4, working.length * 2);

  for (let iter = 0; iter < maxIterations; iter++) {
    const nodeMap = new Map(working.map((n) => [n.nodeId, n]));
    // State: 0 = unvisited, 1 = visiting (on stack), 2 = visited
    const state = new Map<string, number>();
    const stack: string[] = [];
    let foundCycle: string[] = [];

    // Edge direction: prereq -> dependent node
    const dependents = new Map<string, string[]>();
    for (const n of working) dependents.set(n.nodeId, []);
    for (const n of working) {
      for (const p of n.prerequisiteNodeIds) {
        if (nodeMap.has(p) && p !== n.nodeId) {
          dependents.get(p)!.push(n.nodeId);
        }
      }
    }

    const dfs = (id: string): boolean => {
      state.set(id, 1);
      stack.push(id);
      for (const next of dependents.get(id) || []) {
        const st = state.get(next) || 0;
        if (st === 1) {
          const idx = stack.indexOf(next);
          foundCycle = stack.slice(idx);
          return true;
        }
        if (st === 0 && dfs(next)) {
          return true;
        }
      }
      stack.pop();
      state.set(id, 2);
      return false;
    };

    for (const n of working) {
      if ((state.get(n.nodeId) || 0) === 0) {
        if (dfs(n.nodeId)) break;
      }
    }

    if (foundCycle.length === 0) {
      break;
    }

    // Choose pivot node in cycle with lowest complexityLevel (or first non-already-split node)
    const cycleNodes = foundCycle
      .map((id) => nodeMap.get(id)!)
      .filter(Boolean);
    const pivot =
      cycleNodes.find((n) => !n.isSpiralSplit) ||
      cycleNodes[0];
    if (!pivot) break;

    const pivotIdx = working.findIndex((n) => n.nodeId === pivot.nodeId);
    const introId = `${pivot.nodeId}__intro`;
    const formalId = `${pivot.nodeId}__formal`;

    // External prerequisites (outside the cycle) remain prerequisites of intro,
    // while cycle prerequisites move onto formal so partner comes AFTER intro and BEFORE formal!
    const cycleSet = new Set(foundCycle);
    const externalPrereqs = pivot.prerequisiteNodeIds.filter((p) => !cycleSet.has(p));
    const inCyclePrereqs = pivot.prerequisiteNodeIds.filter((p) => cycleSet.has(p) && p !== pivot.nodeId);

    const halfIdx = Math.ceil(pivot.knowledgeUnitIds.length / 2);
    const introUnits = pivot.knowledgeUnitIds.slice(0, halfIdx);
    const formalUnits =
      pivot.knowledgeUnitIds.length > 1
        ? pivot.knowledgeUnitIds.slice(halfIdx)
        : [...pivot.knowledgeUnitIds];

    const introNode: PedagogicalGraphNode = {
      nodeId: introId,
      labelFa: `معرفی شهودی مقدماتی: ${pivot.labelFa}`,
      clusterId: pivot.clusterId,
      clusterTitleFa: pivot.clusterTitleFa,
      complexityLevel: Math.max(1, pivot.complexityLevel - 3),
      knowledgeUnitIds: introUnits,
      isSpiralSplit: true,
      spiralPhase: 'introductory_intuitive',
      spiralPartnerId: formalId,
      prerequisiteNodeIds: externalPrereqs,
      relatedNodeIds: [formalId],
    };

    const formalNode: PedagogicalGraphNode = {
      nodeId: formalId,
      labelFa: `تعریف علمی و فرمول‌بندی رسمی: ${pivot.labelFa}`,
      clusterId: pivot.clusterId,
      clusterTitleFa: pivot.clusterTitleFa,
      complexityLevel: Math.min(10, Math.max(pivot.complexityLevel, 6)),
      knowledgeUnitIds: formalUnits,
      isSpiralSplit: true,
      spiralPhase: 'formal_scientific',
      spiralPartnerId: introId,
      prerequisiteNodeIds: Array.from(new Set([introId, ...inCyclePrereqs, ...externalPrereqs])),
      relatedNodeIds: [introId],
    };

    working.splice(pivotIdx, 1, introNode, formalNode);

    // Rewire any node that depended on `pivot.nodeId`:
    // - If the dependent was IN the cycle, it depends on `introId` (breaking the cycle while keeping intuitive prerequisite!)
    // - If external, it depends on `formalId` (ensuring full rigor is taught first!)
    for (const n of working) {
      if (n.nodeId === introId || n.nodeId === formalId) continue;
      if (n.prerequisiteNodeIds.includes(pivot.nodeId)) {
        const replacement = cycleSet.has(n.nodeId) ? introId : formalId;
        n.prerequisiteNodeIds = Array.from(
          new Set(
            n.prerequisiteNodeIds.map((p) => (p === pivot.nodeId ? replacement : p))
          )
        );
      }
      if (n.relatedNodeIds.includes(pivot.nodeId)) {
        n.relatedNodeIds = Array.from(
          new Set(n.relatedNodeIds.map((r) => (r === pivot.nodeId ? formalId : r)))
        );
      }
    }

    spiralSplitsCount++;
  }

  // Final defensive scrub of any degenerate self-loop
  for (const n of working) {
    n.prerequisiteNodeIds = n.prerequisiteNodeIds.filter((p) => p !== n.nodeId);
  }

  return {
    nodes: working,
    spiralSplitsCount,
  };
}

/**
 * Locality-Aware Topological Sort:
 * Preserves 100% of strict `prerequisiteNodeIds` edges while choosing the next ready node
 * that maximizes topic/cluster continuity and smooth ascending complexity (`1 -> 10`).
 */
export function localityAwareTopologicalSort(
  nodes: PedagogicalGraphNode[]
): PedagogicalGraphNode[] {
  if (nodes.length <= 1) return [...nodes];

  const nodeMap = new Map(nodes.map((n) => [n.nodeId, n]));
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const n of nodes) {
    const validPrereqs = Array.from(
      new Set(n.prerequisiteNodeIds.filter((p) => nodeMap.has(p) && p !== n.nodeId))
    );
    inDegree.set(n.nodeId, validPrereqs.length);
    dependents.set(n.nodeId, []);
  }

  for (const n of nodes) {
    const validPrereqs = Array.from(
      new Set(n.prerequisiteNodeIds.filter((p) => nodeMap.has(p) && p !== n.nodeId))
    );
    for (const p of validPrereqs) {
      dependents.get(p)!.push(n.nodeId);
    }
  }

  const ready: PedagogicalGraphNode[] = [];
  for (const n of nodes) {
    if ((inDegree.get(n.nodeId) || 0) === 0) {
      ready.push(n);
    }
  }

  const ordered: PedagogicalGraphNode[] = [];
  let prevNode: PedagogicalGraphNode | null = null;

  while (ready.length > 0) {
    ready.sort((a, b) => {
      const score = (cand: PedagogicalGraphNode): number => {
        let s = 0;
        if (prevNode) {
          // Strong locality preference: finish current cluster before jumping chapters
          if (cand.clusterId === prevNode.clusterId) s += 10_000;
          // Prefer nodes closely related to previous node
          if (prevNode.relatedNodeIds.includes(cand.nodeId)) s += 1_500;
          // Prefer gentle complexity ramp
          s -= Math.abs(cand.complexityLevel - prevNode.complexityLevel) * 20;
        }
        // Global pedagogical flow: lower complexity first
        s -= cand.complexityLevel * 60;
        // Intro spiral nodes early when available
        if (cand.spiralPhase === 'introductory_intuitive') s += 400;
        return s;
      };

      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      return a.nodeId.localeCompare(b.nodeId);
    });

    const chosen = ready.shift()!;
    ordered.push(chosen);
    prevNode = chosen;

    for (const depId of dependents.get(chosen.nodeId) || []) {
      const nextDeg = (inDegree.get(depId) || 0) - 1;
      inDegree.set(depId, nextDeg);
      if (nextDeg === 0) {
        const depNode = nodeMap.get(depId);
        if (depNode) ready.push(depNode);
      }
    }
  }

  // Defensive safety if any node remained due to unexpected malformed input
  if (ordered.length < nodes.length) {
    const seen = new Set(ordered.map((n) => n.nodeId));
    for (const n of nodes) {
      if (!seen.has(n.nodeId)) ordered.push(n);
    }
  }

  return ordered;
}

const KNOWN_BUILTIN_COMMON_ACRONYMS = new Set([
  'PDF',
  'DOCX',
  'HTML',
  'HTTP',
  'HTTPS',
  'JSON',
  'XML',
  'CSV',
  'MD',
  'TXT',
  'ZIP',
  'PNG',
  'JPG',
  'JPEG',
  'SVG',
  'WEBP',
  'FIG',
  'TBL',
  'HEX',
  'DTC',
  'SCALE',
  'URL',
  'API',
  'ID',
  'OK',
  'UI',
  'UX',
  'VLM',
  'AI',
  'LLM',
  'AST',
  'DOM',
  'RTL',
  'LTR',
  'TOC',
  'QA',
  'HITL',
  'IR',
  'SROM',
  'TURN',
  'USER',
  'MODEL',
  'SYSTEM',
  'GEMINI',
  'CLI',
  'SSH',
  'OS',
  'PC',
  'USB',
  'SW',
  'HW',
  'IO',
  'DB',
  'SQL',
  'TS',
  'JS',
  'CSS',
  'OEM',
  // Standard physical units & generic English uppercase abbreviations (not latent concepts)
  'RPM',
  'KM',
  'CC',
  'KW',
  'HP',
  'NM',
  'MS',
  'HZ',
  'KHZ',
  'MHZ',
  'VOL',
  'CH',
  'NO',
  'OR',
  'AND',
  'FOR',
  'NOT',
  'IN',
  'ON',
  'OF',
  'TO',
  'BY',
  'AT',
  'AS',
  'IS',
  'IT',
  'IF',
  'VS',
  'EX',
  'EG',
  'IE',
  'ETC',
  'MAX',
  'MIN',
  'AVG',
  'STD',
  'REF',
  'NEW',
  'OLD',
  'LED',
  'LCD',
  'PIN',
  'MCU',
  'CPU',
  'RAM',
  'ROM',
  'FLASH',
  'TX',
  'RX',
  // Common 2-char hex byte tokens
  'FF',
  'FE',
  'FD',
  'FC',
  'FB',
  'FA',
  'EF',
  'EE',
  'ED',
  'EC',
  'EB',
  'EA',
  'DF',
  'DE',
  'DD',
  'DB',
  'DA',
  'CF',
  'CE',
  'CD',
  'CB',
  'CA',
  'BF',
  'BE',
  'BD',
  'BC',
  'BB',
  'BA',
  'AF',
  'AE',
  'AD',
  'AB',
  'AA',
]);

const BUILTIN_BRIDGE_HINTS: Record<
  string,
  { category: BridgeModule['category']; explanationFa: string; exampleFa: string }
> = {
  ECU: {
    category: 'acronym',
    explanationFa:
      'واحد کنترل الکترونیکی (ECU) رایانهٔ مرکزی سامانه است که سیگنال سنسورها را می‌خواند و دستور خروجی به عملگرها می‌فرستد.',
    exampleFa: 'مانند زمانی که سنسور دما تغییر می‌کند و ECU زمان پاشش یا پالس کنترل را تنظیم می‌کند.',
  },
  PID: {
    category: 'acronym',
    explanationFa:
      'کنترل‌کنندهٔ تناسبی-انتگرال-مشتق‌گیر (PID) یک حلقهٔ بازخورد است که خطای فعلی (P)، خطای انباشته (I) و سرعت تغییر خطا (D) را ترکیب می‌کند تا خروجی بدون نوسان به مقدار هدف برسد.',
    exampleFa: 'در کروز کنترل خودرو، حلقهٔ PID اجازه نمی‌دهد سرعت به‌طور ناگهانی نوسان کند.',
  },
  PWM: {
    category: 'acronym',
    explanationFa:
      'مدولاسیون پهنای پالس (PWM) روشی برای کنترل پیوستهٔ توان یا موقعیت با تغییر نسبت زمان روشن به کل دورهٔ تناوب سیگنال دیجیتال (Duty Cycle) است.',
    exampleFa: 'هرچه عرض پالس روشن در هر چرخه بزرگ‌تر شود، توان یا دبی عبوری عملگر افزایش می‌یابد.',
  },
  CAN: {
    category: 'acronym',
    explanationFa:
      'گذرگاه شبکهٔ کنترلر (CAN Bus) یک پروتکل ارتباطی تفاضلی دوسیمه و مقاوم در برابر نویز برای تبادل بستهٔ داده بین ماژول‌های الکترونیکی خودرو است.',
    exampleFa: 'در خودرو از طریق دو سیم CAN-H و CAN-L چندین کنترلر بدون تداخل برخط گفتگو می‌کنند.',
  },
  FFT: {
    category: 'acronym',
    explanationFa:
      'تبدیل فوریهٔ سریع (FFT) الگوریتمی است که یک سیگنال زمانی را به مؤلفه‌های فرکانسی سازنده‌اش تجزیه می‌کند.',
    exampleFa: 'برای تفکیک فرکانس تشدید ناک از نویزهای مکانیکی موتور، تحلیل طیفی با FFT انجام می‌شود.',
  },
  AFR: {
    category: 'acronym',
    explanationFa:
      'نسبت هوا به سوخت (AFR) عبارت است از جرم هوای ورودی تقسیم بر جرم سوخت تزریق‌شده در محفظهٔ احتراق.',
    exampleFa: 'کاهش AFR به معنای مخلوط غنی‌تر و افزایش آن به معنای مخلوط رقیق‌تر است.',
  },
  TDC: {
    category: 'acronym',
    explanationFa:
      'نقطهٔ مرگ بالا (TDC) بالاترین موقعیت حرکت پیستون در سیلندر است که مبنای سنجش زوایای جرقه و تایمینگ سوپاپ به شمار می‌رود.',
    exampleFa: 'آوانس جرقه مشخص می‌کند شمع چند درجه پیش از رسیدن پیستون به TDC جرقه بزند.',
  },
  BDC: {
    category: 'acronym',
    explanationFa:
      'نقطهٔ مرگ پایین (BDC) پایین‌ترین موقعیت پیستون در انتهای کورس مکش یا انبساط در سیلندر است.',
    exampleFa: 'فاصلهٔ حرکت بین TDC و BDC همان کورس پیستون و مبنای حجم جابه‌جایی سیلندر است.',
  },
  MAP: {
    category: 'acronym',
    explanationFa:
      'سنسور فشار مطلق منیفولد (MAP) فشار هوای داخل مانیفولد ورودی را اندازه می‌گیرد تا ECU بار واقعی موتور و جرم هوای ورودی را برآورد کند.',
    exampleFa: 'در دور آرام و دریچهٔ بسته خلأ بالایی در منیفولد وجود دارد و با باز شدن دریچه فشار به فشار محیط نزدیک می‌شود.',
  },
  MAF: {
    category: 'acronym',
    explanationFa:
      'سنسور جرم هوای ورودی (MAF) جرم لحظه‌ای هوای عبوری به موتور را مستقیماً اندازه‌گیری کرده و مبنای اصلی محاسبهٔ سوخت در ECUهای جرمی است.',
    exampleFa: 'هرگونه نشتی هوا پس از سنسور MAF باعث می‌شود سوخت‌رسانی کمتر از هوای واقعی شود.',
  },
  VVT: {
    category: 'acronym',
    explanationFa:
      'زمان‌بندی متغیر سوپاپ (VVT) زاویهٔ میل‌سوپاپ را نسبت به میل‌لنگ جابه‌جا می‌کند تا موتور هم در دور پایین و هم در دور بالا راندمان حجمی مطلوبی داشته باشد.',
    exampleFa: 'با چرخش فیدر هیدرولیکی میل‌سوپاپ تحت فرمان شیر برقی OCV، هم‌پوشانی سوپاپ‌ها تغییر می‌کند.',
  },
  STFT: {
    category: 'acronym',
    explanationFa:
      'اصلاح کوتاه‌مدت سوخت (STFT) واکنش لحظه‌ای حلقهٔ بستهٔ ECU به ولتاژ سنسور اکسیژن برای تنظیم فوری زمان پاشش است.',
    exampleFa: 'اگر سنسور اکسیژن مخلوط رقیق گزارش دهد، STFT بلافاصله در سمت مثبت افزایش می‌یابد.',
  },
  LTFT: {
    category: 'acronym',
    explanationFa:
      'اصلاح بلندمدت سوخت (LTFT) میانگین آموخته‌شده و حافظه‌دار اصلاح سوخت است که انحراف پایدار سخت‌افزاری یا کالیبراسیون را نشان می‌دهد.',
    exampleFa: 'حتی پس از خاموش شدن خودرو، مقدار LTFT در حافظه باقی می‌ماند تا موتور هنگام استارت بعدی پایدار باشد.',
  },
  OBD: {
    category: 'acronym',
    explanationFa:
      'سیستم عیب‌یابی آنبرد (OBD) پروتکل استاندارد دسترسی به داده‌های زنده، کدهای خطای ذخیره‌شده و وضعیت پایش آلایندگی خودرو است.',
    exampleFa: 'دستگاه دیاگ از طریق سوکت عیب‌یابی استاندارد وارد پارامترهای زنده و حافظهٔ خطای ECU می‌شود.',
  },
  UDS: {
    category: 'acronym',
    explanationFa:
      'خدمات عیب‌یابی یکپارچه (UDS) پروتکل استاندارد صنعتی برای تشخیص پیشرفته، خواندن و نوشتن حافظه، احراز هویت امنیتی و فلش کردن ECU است.',
    exampleFa: 'به‌روزرسانی نرم‌افزار یا ورود به سرویس‌های کارخانه‌ای ECUهای جدید از بستر پیام‌های UDS انجام می‌شود.',
  },
  GDI: {
    category: 'acronym',
    explanationFa:
      'پاشش مستقیم بنزین (GDI) سامانه‌ای است که سوخت با فشار بالا مستقیماً به داخل محفظهٔ احتراق سیلندر تزریق می‌شود.',
    exampleFa: 'در موتورهای GDI کنترل دقیق زمان پاشش و پیشگیری از خودسوزی مخرب اهمیت دوچندان دارد.',
  },
  PFI: {
    category: 'acronym',
    explanationFa:
      'پاشش چندنقطه‌ای در پورت ورودی (PFI) روشی است که انژکتور سوخت را پشت سوپاپ هوا در منیفولد ورودی می‌پاشد.',
    exampleFa: 'در خودروهای رایج تنفس طبیعی، پاشش PFI پیش از ورود مخلوط به سیلندر انجام می‌شود.',
  },
  MBT: {
    category: 'acronym',
    explanationFa:
      'کمینه آوانس برای بیشینه گشتاور (MBT) نقطهٔ بهینهٔ زاویهٔ جرقه است که اوج فشار احتراق را بدون ایجاد ضربهٔ ناک در بهترین زاویهٔ اهرم میل‌لنگ قرار می‌دهد.',
    exampleFa: 'جلوتر بردن جرقه از نقطهٔ MBT نه تنها گشتاور نمی‌افزاید بلکه ریسک ناک و افت راندمان ایجاد می‌کند.',
  },
  EGT: {
    category: 'acronym',
    explanationFa:
      'دمای گازهای خروجی اگزوز (EGT) شاخص مستقیم بار حرارتی محفظهٔ احتراق، توربین و مبدل کاتالیستی است.',
    exampleFa: 'تأخیر بیش از حد جرقه یا رقیق شدن مخلوط زیر بار سنگین باعث جهش خطرناک EGT می‌شود.',
  },
  LSPI: {
    category: 'acronym',
    explanationFa:
      'پیش‌احتراق مخرب در دور پایین و بار بالا (LSPI) پدیدهٔ خودسوزی ناگهانی مخلوط پیش از جرقهٔ شمع در موتورهای توربوشارژ است.',
    exampleFa: 'درخواست گشتاور سنگین در دندهٔ سنگین و دور پایین می‌تواند موتور توربو را وارد ناحیهٔ پرخطر LSPI کند.',
  },
  WHP: {
    category: 'acronym',
    explanationFa:
      'توان سر چرخ (WHP) توان خالصی است که روی غلطک داینومتر در نقطهٔ تماس تایر پس از کسر تلفات گیربکس و محور اندازه گرفته می‌شود.',
    exampleFa: 'مقایسهٔ توان موتور و WHP میزان اتلاف اصطکاکی سیستم انتقال قدرت را روشن می‌کند.',
  },
  SAE: {
    category: 'acronym',
    explanationFa:
      'استاندارد تصحیح جوی انجمن مهندسان خودرو (SAE) روش همسان‌سازی اعداد توان داینو نسبت به تغییرات فشار، دما و رطوبت محیط است.',
    exampleFa: 'اعمال ضریب تصحیح استاندارد اجازه می‌دهد نتایج تست در شهرهای مرتفع و کم‌ارتفاع منصفانه مقایسه شوند.',
  },
  DIN: {
    category: 'acronym',
    explanationFa:
      'استاندارد اروپایی تصحیح جوی DIN چارچوبی برای تبدیل توان اندازه‌گیری‌شده در شرایط کارگاهی به شرایط مرجع استاندارد است.',
    exampleFa: 'تغییر استاندارد صفحهٔ نمایش داینو از SAE به DIN مستقیماً عدد نمایش‌داده‌شدهٔ توان خروجی را جابه‌جا می‌کند.',
  },
  FCE6: {
    category: 'acronym',
    explanationFa:
      'شناسهٔ هگزا دسیمال FCE6 الگوی باینری مرجعی در دامپ‌های خانوادهٔ زیمنس و کنتیننتال است که نقطهٔ شروع داده‌های محور نقشه‌ها را نشان می‌دهد.',
    exampleFa: 'با جست‌وجوی الگوی مشخص محورها در نمای هگز می‌توان جداول گم‌شده را بدون DAMOS از صفر استخراج کرد.',
  },
  EEPROM: {
    category: 'acronym',
    explanationFa:
      'حافظهٔ غیرفرار قابل بازنویسی بایتی (EEPROM) بخشی از برد ECU است که داده‌های حیاتی مانند کد ضدسرقت، پیکربندی و مقادیر تطبیقی را نگه می‌دارد.',
    exampleFa: 'در عملیات کلون یا بی‌کد کردن، خواندن کامل EEPROM پیش از هر تغییر از الزامات قطعی کارگاه است.',
  },
  IMMO: {
    category: 'acronym',
    explanationFa:
      'سامانهٔ ضدسرقت ایموبلایزر (IMMO) مکانیزم تبادل کد رمزنگاری‌شده بین کلید، BSI/ICU و ECU پیش از صدور اجازهٔ پاشش و جرقه است.',
    exampleFa: 'قطع ارتباط کد امنیتی باعث می‌شود استارت بخورد اما فرمان انژکتور و کوئل مسدود بماند.',
  },
  BSI: {
    category: 'acronym',
    explanationFa:
      'واحد رابط هوشمند بدنه (BSI) گره مرکزی شبکهٔ مالتی‌پلکس در خودروهای گروه PSA است که مدیریت ایموبلایزر، روشنایی و تبادل دادهٔ شبکه را بر عهده دارد.',
    exampleFa: 'در خودروهای مجهز به BSI، خطای پیکربندی یا قطعی شبکه می‌تواند مانع استارت‌زدن موتور شود.',
  },
  BMS: {
    category: 'acronym',
    explanationFa:
      'سامانهٔ مدیریت باتری (BMS) کنترلر نظارت بر ولتاژ سلول‌ها، جریان شارژ/دشارژ، دما و بالانس پک ولتاژ بالای خودروهای برقی و هیبریدی است.',
    exampleFa: 'در صورت اختلاف ولتاژ یک سلول از ماژول، BMS برای ایمنی توان خروجی یا کنتاکتورها را محدود می‌کند.',
  },
  LAMFA: {
    category: 'acronym',
    explanationFa:
      'نقشهٔ درخواست لامبدای راننده (LAMFA) در معماری Bosch ME جدول تعیین نسبت هوا به سوخت هدف بر اساس دور موتور و گشتاور درخواستی است.',
    exampleFa: 'تنظیم اصولی LAMFA به همراه جداول گشتاور مانع غنی‌سازی یا رقیق‌شدن بی‌قاعده هنگام شتاب‌گیری می‌شود.',
  },
  KFZW: {
    category: 'acronym',
    explanationFa:
      'جدول پایهٔ آوانس جرقه‌زنی (KFZW) ماتریس اصلی تعیین زاویهٔ جرقه بر اساس دور موتور و بار نسبی سیلندر در ECUهای بوش است.',
    exampleFa: 'هر سلول در جدول KFZW متناظر با یک زوج دور موتور و بار نسبی خاص از محورهای دامپ است.',
  },
  KFLBTS: {
    category: 'acronym',
    explanationFa:
      'جدول غنی‌سازی حفاظت حرارتی قطعات (KFLBTS) در صورت بالا رفتن مدل دمای اگزوز، پاشش سوخت را برای خنک‌کاری محافظتی افزایش می‌دهد.',
    exampleFa: 'چنانچه این نقشه و دمای آستانهٔ آن نادیده گرفته شود، دمای اگزوز در بار بالا از حد ایمن فراتر می‌رود.',
  },
  LDRXN: {
    category: 'acronym',
    explanationFa:
      'جدول سقف بار نسبی موتور (LDRXN) حد بالای مجاز پرخوران را بر حسب دور موتور در سیستم‌های توربوی بوش تعیین می‌کند.',
    exampleFa: 'افزایش فشار بوست بدون همگام‌سازی LDRXN باعث اعمال کات اضطراری گشتاور توسط کنترلر می‌شود.',
  },
  'λ': {
    category: 'symbol',
    explanationFa:
      'نماد لاندا (λ) نسبت هوای واقعی به هوای تئوری استوکیومتری است؛ مقدار واحد نشانهٔ تعادل استوکیومتری، کمتر از واحد نشانهٔ مخلوط غنی و بیشتر از واحد نشانهٔ مخلوط رقیق است.',
    exampleFa: 'زیر بار سنگین معمولاً مخلوط کمی غنی‌تر از تعادل استوکیومتری انتخاب می‌شود تا دمای احتراق کنترل بماند.',
  },
  'η': {
    category: 'symbol',
    explanationFa:
      'نماد اتا (η) بیانگر بازده یا راندمان سیستم یعنی نسبت انرژی یا کار مفید خروجی به انرژی کل ورودی است.',
    exampleFa: 'افزایش تلفات حرارتی یا اصطکاکی باعث کاهش مستقیم عدد راندمان η در نمودار عملکرد موتور می‌شود.',
  },
  'τ': {
    category: 'symbol',
    explanationFa:
      'نماد تاو (τ) در مکانیک و کنترل سیستم‌ها معمولاً بیانگر گشتاور یا ثابت زمانی تأخیر پاسخ سیستم است.',
    exampleFa: 'ثابت زمانی کوچک‌تر به معنای پاسخ سریع‌تر سنسور یا عملگر به تغییر ناگهانی ورودی است.',
  },
  'ω': {
    category: 'symbol',
    explanationFa:
      'نماد امگا (ω) سرعت زاویه‌ای چرخش برحسب رادیان بر ثانیه است که مستقیماً با دور موتور (RPM) متناسب است.',
    exampleFa: 'ضرب گشتاور مکانیکی در سرعت زاویه‌ای ω توان لحظه‌ای خروجی محور را نتیجه می‌دهد.',
  },
  'Δ': {
    category: 'symbol',
    explanationFa:
      'نماد دلتا (Δ) نشانهٔ اختلاف یا میزان تغییر یک کمیت فیزیکی بین دو وضعیت نهایی و اولیه است (مانند ΔT برای اختلاف دما).',
    exampleFa: 'پایش ΔP یا اختلاف فشار در دو سوی قطعه، وضعیت گرفتگی یا افت فشار جریان را مشخص می‌کند.',
  },
};

function isDefinedInUnits(term: string, units: KnowledgeUnit[]): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const defRx = new RegExp(
    `(?:${escaped}\\s*(?:عبارت\\s*است\\s*از|تعریف\\s*می‌شود|به\\s*معنای|یعنی|:|=)|تعریف\\s+${escaped})`,
    'i'
  );
  return units.some(
    (u) => defRx.test(u.contentFa) || defRx.test(u.decontextualizedText) || u.titleFa.includes(term)
  );
}

/**
 * Scans the knowledge ledger (ordered by graph nodes) for technical acronyms, Greek symbols,
 * or base concepts used without any in-source definition node, creating Bridge Modules
 * inserted right before the first node that uses them.
 */
export function discoverLatentPrerequisites(
  orderedNodes: PedagogicalGraphNode[],
  units: KnowledgeUnit[],
  explicitSourceTerms: string[] = []
): BridgeModule[] {
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const explicitSet = new Set(explicitSourceTerms.map((t) => t.trim().toLowerCase()));
  const found = new Map<string, BridgeModule>();

  const ACRONYM_RX = /\b([A-Z]{2,7})\b/g;
  const GREEK_SYMBOL_RX = /([λητωΔσμφεκ])/g;

  for (const node of orderedNodes) {
    for (const uid of node.knowledgeUnitIds) {
      const unit = unitMap.get(uid);
      if (!unit) continue;
      const text = `${unit.decontextualizedText}\n${unit.contentFa}`;

      // Strip locked tokens [[FIG_xxx]] / [[TBL_xxx]] before scanning acronyms
      const cleanText = text.replace(/\[\[(?:FIG|TBL|HEX|DTC|SCALE)_[A-Z0-9_]+\]\]/g, ' ');

      const acronyms = cleanText.match(ACRONYM_RX) || [];
      for (const acr of acronyms) {
        if (KNOWN_BUILTIN_COMMON_ACRONYMS.has(acr)) continue;
        if (found.has(acr) || explicitSet.has(acr.toLowerCase())) continue;
        if (isDefinedInUnits(acr, units)) continue;

        const hint = BUILTIN_BRIDGE_HINTS[acr];
        found.set(acr, {
          id: `BRG_${String(found.size + 1).padStart(3, '0')}`,
          term: acr,
          category: hint?.category || 'acronym',
          explanationFa:
            hint?.explanationFa ||
            `پیش‌نیاز مفهومی برای نماد/مخفف تخصصی «${acr}» که پیش از اولین کاربرد در متن معرفی می‌شود تا مخاطب بدون پیش‌زمینه معنای دقیق آن را درک کند.`,
          simpleExampleFa:
            hint?.exampleFa ||
            `پیش از بررسی روابط شامل «${acr}»، ابتدا نقش این مفهوم به‌عنوان یک بلوک پایه در سیستم شناخته می‌شود.`,
          insertBeforeNodeId: node.nodeId,
          firstOccurrenceSpanId: unit.sourceSpanIds[0],
          enabled: true,
        });
      }

      const symbols = cleanText.match(GREEK_SYMBOL_RX) || [];
      for (const sym of symbols) {
        if (found.has(sym) || explicitSet.has(sym)) continue;
        if (isDefinedInUnits(sym, units)) continue;

        const hint = BUILTIN_BRIDGE_HINTS[sym];
        found.set(sym, {
          id: `BRG_${String(found.size + 1).padStart(3, '0')}`,
          term: sym,
          category: 'symbol',
          explanationFa:
            hint?.explanationFa ||
            `نماد ریاضی/فیزیکی «${sym}» در این بخش بدون تعریف مقدماتی در منبع به کار رفته است؛ در ادامه مفهوم ساده و واحد آن پیش از فرمول رسمی بیان می‌شود.`,
          simpleExampleFa:
            hint?.exampleFa || `این نماد یک کمیت اندازه‌گیری کلیدی در معادلهٔ پیش‌رو را نمایش می‌دهد.`,
          insertBeforeNodeId: node.nodeId,
          firstOccurrenceSpanId: unit.sourceSpanIds[0],
          enabled: true,
        });
      }

      // Explicit prerequisite strings referenced by units that have no corresponding unit defining them
      for (const prereq of unit.prerequisites || []) {
        const cleanPrereq = prereq.trim();
        if (cleanPrereq.length < 2 || found.has(cleanPrereq)) continue;
        if (isDefinedInUnits(cleanPrereq, units)) continue;
        found.set(cleanPrereq, {
          id: `BRG_${String(found.size + 1).padStart(3, '0')}`,
          term: cleanPrereq,
          category: 'term',
          explanationFa: `پیش‌نیاز پنهان شناسایی‌شده برای درک «${unit.titleFa}»: مفهوم «${cleanPrereq}» در متن منبع تعریف نشده است و باید پیش از کاربرد از صفر توضیح داده شود.`,
          simpleExampleFa: `توضیح شهودی «${cleanPrereq}» در یک مثال روزمره پیش از ورود به فرمول‌ها یا دستورالعمل تخصصی.`,
          insertBeforeNodeId: node.nodeId,
          firstOccurrenceSpanId: unit.sourceSpanIds[0],
          enabled: true,
        });
      }
    }
  }

  return Array.from(found.values());
}

/**
 * Compiles ordered Stage 3 PedagogicalGraphNodes into a cohesive `MasterBlueprint`
 * grouped cleanly by clusterId/clusterTitleFa into Chapters and Subsections,
 * mapping each node's KnowledgeUnits -> `sourceChunkIds` and preserving all locked tokens.
 */
export function compileStage3BlueprintAndArtifacts(params: {
  sourceSpans: SourceSpan[];
  nonEmptySpanCount: number;
  spanCoveragePercent: number;
  uncoveredSpanIds: string[];
  residualExtractionLoops: number;
  decontextualizationWarnings: string[];
  lockedFigures: LockedFigureAsset[];
  lockedTables: LockedTableAsset[];
  visualDiffs: VisualDiffDiscrepancy[];
  knowledgeUnits: KnowledgeUnit[];
  mineruDoclingDetectedFiles: string[];
  visionAnalyzedPagesCount: number;
  detectedDomain: ValidationDomain;
  sourceChunks: HarnessSourceChunk[];
  budgetCapUsd: number;
  frozenGlossaryVersion?: number;
}): {
  blueprint: MasterBlueprint;
  artifacts: Stage1To3Artifacts;
} {
  const {
    sourceSpans,
    nonEmptySpanCount,
    spanCoveragePercent,
    uncoveredSpanIds,
    residualExtractionLoops,
    decontextualizationWarnings,
    lockedFigures,
    lockedTables,
    visualDiffs,
    knowledgeUnits,
    mineruDoclingDetectedFiles,
    visionAnalyzedPagesCount,
    detectedDomain,
    sourceChunks,
    budgetCapUsd,
    frozenGlossaryVersion = 1,
  } = params;

  const rawNodes = buildPedagogicalGraphNodesFromUnits(knowledgeUnits);
  const { nodes: dagNodes, spiralSplitsCount } = detectAndSplitCyclesSpiralCurriculum(rawNodes);
  const orderedNodes = localityAwareTopologicalSort(dagNodes);
  const bridgeModules = discoverLatentPrerequisites(orderedNodes, knowledgeUnits);

  const unitMap = new Map(knowledgeUnits.map((u) => [u.id, u]));
  const spanMap = new Map(sourceSpans.map((s) => [s.spanId, s]));

  // Map spans -> sourceChunks by fileName/text overlap so Layer 1/2 still have full HarnessSourceChunk provenance
  const findChunksForUnitList = (unitIds: string[]): HarnessSourceChunk[] => {
    const matched = new Map<string, HarnessSourceChunk>();
    for (const uid of unitIds) {
      const unit = unitMap.get(uid);
      if (!unit) continue;
      for (const sid of unit.sourceSpanIds) {
        const span = spanMap.get(sid);
        if (!span) continue;
        const snippet = span.text.slice(0, 32).trim();
        for (const ch of sourceChunks) {
          if (
            ch.fileName === span.fileName &&
            (snippet.length < 8 || ch.text.includes(snippet) || span.text.includes(ch.text.slice(0, 24)))
          ) {
            matched.set(ch.id, ch);
          }
        }
      }
    }
    if (matched.size === 0 && sourceChunks.length > 0) {
      matched.set(sourceChunks[0].id, sourceChunks[0]);
    }
    return Array.from(matched.values());
  };

  // Build chapter numbers smoothly following orderedNodes cluster transitions
  const clusterToChapter = new Map<string, { chapterId: string; chapterOrder: number; title: string }>();
  let chapterCounter = 1;
  const sections: BlueprintSection[] = [];
  const sectionOrderPerChapter = new Map<string, number>();

  for (let idx = 0; idx < orderedNodes.length; idx++) {
    const node = orderedNodes[idx];
    let chap = clusterToChapter.get(node.clusterId);
    if (!chap) {
      chap = {
        chapterId: `ch-${chapterCounter}`,
        chapterOrder: chapterCounter,
        title: node.clusterTitleFa || `فصل ${chapterCounter}`,
      };
      chapterToOrderAssign(chap);
      clusterToChapter.set(node.clusterId, chap);
      chapterCounter++;
    }

    const secOrder = (sectionOrderPerChapter.get(chap.chapterId) || 0) + 1;
    sectionOrderPerChapter.set(chap.chapterId, secOrder);

    const matchedChunks = findChunksForUnitList(node.knowledgeUnitIds);
    const wordCount = node.knowledgeUnitIds.reduce((sum, uid) => {
      const u = unitMap.get(uid);
      return sum + (u ? u.decontextualizedText.split(/\s+/).filter(Boolean).length : 0);
    }, 0);

    const lockedTokens = Array.from(
      new Set(
        node.knowledgeUnitIds.flatMap((uid) => unitMap.get(uid)?.lockedTokens || [])
      )
    );
    const attachedBridges = bridgeModules
      .filter((b) => b.insertBeforeNodeId === node.nodeId)
      .map((b) => b.id);

    const sectionNumericLedger = mergeNumericInvariantLedgers([
      ...node.knowledgeUnitIds.map((uid) => unitMap.get(uid)?.numericLedger),
      ...matchedChunks.map((c) => extractNumericInvariantLedger(c.text)),
    ]);

    const estInput = Math.max(250, Math.round(wordCount * 2.3) + 600);
    const estOutput = Math.max(450, Math.round(wordCount * 2.8) + 450);

    sections.push({
      sectionId: `sec-${chap.chapterOrder}-${secOrder}`,
      chapterId: chap.chapterId,
      chapterOrder: chap.chapterOrder,
      chapterTitle: chap.title,
      sectionOrder: secOrder,
      title: node.labelFa,
      sourceChunkIds: matchedChunks.map((c) => c.id),
      sourceWordCount: Math.max(20, wordCount),
      estimatedInputTokens: estInput,
      estimatedOutputTokens: estOutput,
      estimatedCostUsd: Number(((estInput * 0.15 + estOutput * 0.6) / 1_000_000).toFixed(5)),
      clusterId: node.clusterId,
      clusterTitleFa: node.clusterTitleFa,
      complexityLevel: node.complexityLevel,
      knowledgeUnitIds: [...node.knowledgeUnitIds],
      bridgeModuleIds: attachedBridges,
      lockedTokens,
      numericLedger: sectionNumericLedger,
      isSpiralSplit: node.isSpiralSplit,
      spiralPhase: node.spiralPhase,
    });
  }

  function chapterToOrderAssign(_c: { chapterId: string; chapterOrder: number; title: string }) {
    // helper marker
  }

  const chunkContentHashes: Record<string, string> = {};
  for (const ch of sourceChunks) {
    if (ch.contentHash) chunkContentHashes[ch.id] = ch.contentHash;
  }

  const blueprint: MasterBlueprint = {
    version: 2,
    approved: false,
    approvedAt: null,
    hitlApprovedReports: false,
    hitlApprovedAt: null,
    frozenGlossaryVersion,
    budgetCapUsd,
    totalSections: sections.length,
    totalChunks: sourceChunks.length,
    totalSourceWords: sourceChunks.reduce((s, c) => s + c.wordCount, 0),
    estimatedTotalCostUsd: Number(
      sections.reduce((s, sec) => s + sec.estimatedCostUsd, 0).toFixed(4)
    ),
    estimatedSavingsPercent: 45,
    sections,
    validationDomain: detectedDomain,
    chunkContentHashes,
    blueprintAudit: auditMasterBlueprint({
      sections,
      allChunks: sourceChunks,
    }),
  };

  const corpusNumericLedger = mergeNumericInvariantLedgers([
    ...knowledgeUnits.map((u) => u.numericLedger),
    ...sourceSpans.map((s) => s.numericLedger || extractNumericInvariantLedger(s.text, [s.spanId])),
  ]);

  const artifacts: Stage1To3Artifacts = {
    preparedAt: new Date().toISOString(),
    detectedDomain,
    mineruDoclingDetectedFiles,
    visionAnalyzedPagesCount,
    sourceSpans,
    nonEmptySpanCount,
    spanCoveragePercent,
    uncoveredSpanIds,
    residualExtractionLoops,
    decontextualizationWarnings,
    lockedFigures,
    lockedTables,
    visualDiffs,
    knowledgeUnits,
    numericLedger: corpusNumericLedger,
    graphNodes: orderedNodes,
    orderedNodeIds: orderedNodes.map((n) => n.nodeId),
    spiralSplitsCount,
    bridgeModules,
  };

  return { blueprint, artifacts };
}
