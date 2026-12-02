/**
 * Auditable Tier-2 Dynamic Skill Registry Data Contracts
 * Separates mutable skill identity from immutable versions, audit logs, and test results.
 */

export type SkillStatus = 'draft' | 'staging' | 'approved' | 'disabled';

export type SkillRouteType = 'A_QUANTITATIVE' | 'B_DIAGRAM' | 'C_MECHANICAL';

export type SkillRendererType =
  | 'native-dyno'
  | 'native-winols'
  | 'native-mermaid'
  | 'declarative-echarts'
  | 'native-spec-table'
  | 'sanitized-svg';

export interface SkillTestResult {
  caseName: 'valid_sample' | 'missing_fields' | 'out_of_range' | 'adversarial_injection';
  passed: boolean;
  details: string;
}

export interface SkillVersion {
  version: number;
  /** Deterministic SHA-256 hash of schema + template */
  checksum: string;
  changelog: string;
  routeType: SkillRouteType;
  rendererType: SkillRendererType;
  /** Keywords & semantic triggers for classifier matching */
  classifierRules: string[];
  /** Declarative extraction guidance (never executable code) */
  extractionSpec: string;
  /** Declarative Zod schema definition with allowed fields, units, and numeric min/max bounds */
  zodSchemaConfig: Record<string, unknown>;
  /** Pure declarative JSON ECharts/layout spec or static SVG string (function-free) */
  declarativeTemplate?: Record<string, unknown> | string;
  /** Verified sample payload used for deterministic testing */
  samplePayload: Record<string, unknown>;
  /** Automated 4-case test suite results */
  testResults?: SkillTestResult[];
  createdAt: string;
}

export interface VisualSkill {
  id: string;
  name: string;
  titleFa: string;
  description: string;
  domainTags: string[];
  status: SkillStatus;
  activeVersion: number;
  /** Immutable version history enabling instant rollback */
  versions: SkillVersion[];
  usageCount: number;
  createdBy: 'system' | 'ai-synthesizer' | 'admin';
  approvedBy?: string;
  updatedAt: string;
}

export interface SkillReviewRecord {
  id: string;
  skillId: string;
  version: number;
  decision: 'approved' | 'rejected' | 'disabled' | 'rolled_back';
  note: string;
  timestamp: string;
}

export interface RenderEvent {
  id: string;
  uploadHash: string;
  sectionTitle: string;
  skillId: string;
  skillVersion: number;
  status: 'success' | 'repaired' | 'fallback_error';
  errorMessage?: string;
  timestamp: string;
}
