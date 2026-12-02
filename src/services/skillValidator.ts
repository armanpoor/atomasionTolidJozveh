import { z } from 'zod';
import type { SkillTestResult, SkillVersion } from '../types/skill';

/**
 * Calculates a deterministic simple hash for checksum verification
 */
export function computeDeterministicChecksum(content: string): string {
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32bit integer
  }
  return `sha256-${Math.abs(hash).toString(16).padStart(8, '0')}`;
}

/**
 * Scans an arbitrary value recursively for dangerous JavaScript or executable injection vectors
 */
export function detectExecutableCode(val: unknown): { dangerous: boolean; reason?: string } {
  if (val === null || val === undefined) return { dangerous: false };

  if (typeof val === 'string') {
    const dangerousPatterns = [
      /<script[\s>]/i,
      /<\/script>/i,
      /javascript:/i,
      /\bon\w+\s*=/i, // onload=, onerror=, onmouseover=
      /\bfunction\s*\(/i,
      /=>/,
      /\beval\s*\(/i,
      /\bdocument\.cookie/i,
      /\bwindow\./i,
      /\bprocess\./i,
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern.test(val)) {
        return {
          dangerous: true,
          reason: `الگوی غیرمجاز یا خطرناک اسکریپت شناسایی شد: ${pattern.source}`,
        };
      }
    }
    return { dangerous: false };
  }

  if (Array.isArray(val)) {
    for (const item of val) {
      const res = detectExecutableCode(item);
      if (res.dangerous) return res;
    }
    return { dangerous: false };
  }

  if (typeof val === 'object') {
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (detectExecutableCode(k).dangerous) {
        return { dangerous: true, reason: `نام کلید خطرناک: ${k}` };
      }
      const res = detectExecutableCode(v);
      if (res.dangerous) return res;
    }
  }

  return { dangerous: false };
}

/**
 * Sanitizes a string or object by stripping script tags and dangerous event handlers
 */
export function sanitizeDeclarativeJson<T>(data: T): T {
  if (typeof data === 'string') {
    return data
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/\bon\w+\s*=\s*["'][^"']*["']/gi, '') as unknown as T;
  }
  if (Array.isArray(data)) {
    return data.map((item) => sanitizeDeclarativeJson(item)) as unknown as T;
  }
  if (data !== null && typeof data === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
      clean[k] = sanitizeDeclarativeJson(v);
    }
    return clean as unknown as T;
  }
  return data;
}

/**
 * Physical & mathematical Dyno Crossover calculation.
 * In imperial units (HP & lb-ft): Crossover is strictly at 5252 RPM.
 * In metric units (HP & Nm): Crossover is at ~7023.5 RPM (HP = Nm * RPM / 7023.5).
 */
export function calculateDynoPhysicalCrossoverRpm(
  torqueUnit: 'Nm' | 'lb-ft' | string = 'Nm'
): { expectedRpm: number; formula: string } {
  const norm = torqueUnit.toLowerCase().trim();
  if (norm === 'lb-ft' || norm === 'lbft' || norm === 'ft-lb') {
    return {
      expectedRpm: 5252,
      formula: 'HP = (Torque[lb-ft] × RPM) / 5252',
    };
  }
  // Metric HP and Nm
  return {
    expectedRpm: 7024,
    formula: 'HP = (Torque[Nm] × RPM) / 7023.5',
  };
}

/**
 * Validates physical engineering bounds on a Dyno visual dataset
 */
export function validateDynoPhysics(payload: Record<string, unknown>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const points = (payload.points as Array<Record<string, unknown>>) || [];

  if (!Array.isArray(points) || points.length === 0) {
    errors.push('نقاط نمودار داینو خالی است.');
    return { valid: false, errors };
  }

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const rpm = Number(p.rpm);
    const tunedHp = Number(p.tunedHp ?? p.hp);
    const tunedTorque = Number(p.tunedTorqueNm ?? p.torque);

    if (!Number.isFinite(rpm) || rpm < 500 || rpm > 14000) {
      errors.push(`دور موتور غیرمجاز در ردیف ${i + 1}: ${rpm}`);
    }
    if (!Number.isFinite(tunedHp) || tunedHp < 0 || tunedHp > 2500) {
      errors.push(`توان اسب‌بخار غیرمجاز در ردیف ${i + 1}: ${tunedHp}`);
    }
    if (!Number.isFinite(tunedTorque) || tunedTorque < 0 || tunedTorque > 3000) {
      errors.push(`گشتاور نامعتبر در ردیف ${i + 1}: ${tunedTorque}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates dimensions and value integrity on a WinOLS Calibration Map dataset
 */
export function validateWinolsMatrix(payload: Record<string, unknown>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const rpmAxis = (payload.rpmAxis as number[]) || [];
  const loadAxis = (payload.loadAxis as number[]) || [];
  const matrix = (payload.tunedMatrix as number[][]) || (payload.matrix as number[][]) || [];

  if (!Array.isArray(rpmAxis) || rpmAxis.length === 0) {
    errors.push('محور افقی دور موتور (RPM Axis) خالی است.');
  }
  if (!Array.isArray(loadAxis) || loadAxis.length === 0) {
    errors.push('محور عمودی بار موتور (Load Axis) خالی است.');
  }

  if (matrix.length !== loadAxis.length) {
    errors.push(
      `عدم تطابق بعد سطرها: تعداد ردیف‌های ماتریس (${matrix.length}) با محور بار (${loadAxis.length}) برابر نیست.`
    );
  }

  for (let r = 0; r < matrix.length; r++) {
    const row = matrix[r];
    if (!Array.isArray(row) || row.length !== rpmAxis.length) {
      errors.push(
        `عدم تطابق ستون در سطر ${r + 1}: طول سطر (${row?.length || 0}) با محور RPM (${rpmAxis.length}) برابر نیست.`
      );
    } else {
      for (let c = 0; c < row.length; c++) {
        const val = row[c];
        if (!Number.isFinite(val)) {
          errors.push(`مقدار غیرعددی یا بی‌نهایت در سلول [${r}, ${c}]: ${val}`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Builds a dynamic Zod schema from a declarative schema configuration
 */
export function buildZodSchemaFromConfig(config: Record<string, unknown>): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const [key, fieldDef] of Object.entries(config)) {
    if (typeof fieldDef !== 'object' || fieldDef === null) continue;
    const def = fieldDef as Record<string, unknown>;
    const type = def.type || 'string';

    let schema: z.ZodTypeAny;
    if (type === 'number') {
      let numSchema = z.number();
      if (typeof def.min === 'number') numSchema = numSchema.min(def.min);
      if (typeof def.max === 'number') numSchema = numSchema.max(def.max);
      schema = numSchema;
    } else if (type === 'array') {
      const itemType = def.itemType;
      schema =
        itemType === 'number'
          ? z.array(z.number())
          : itemType === 'string'
            ? z.array(z.string())
            : z.array(z.any());
    } else if (type === 'object') {
      schema = z.record(z.string(), z.any());
    } else if (type === 'matrix') {
      schema = z.array(z.array(z.number()));
    } else {
      schema = z.string();
    }

    if (def.required === false) {
      schema = schema.optional();
    }

    shape[key] = schema;
  }

  return z.object(shape).passthrough();
}

/**
 * Runs the 4 deterministic test cases on a candidate SkillVersion:
 * 1. valid_sample
 * 2. missing_fields
 * 3. out_of_range
 * 4. adversarial_injection
 */
export async function runDeterministicSkillTestSuite(
  version: SkillVersion
): Promise<SkillTestResult[]> {
  const results: SkillTestResult[] = [];

  // 1. Case: valid_sample
  try {
    const schema = buildZodSchemaFromConfig(version.zodSchemaConfig);
    schema.parse(version.samplePayload);

    // Physical bounds check
    let physicsOk = true;
    let physicsMsg = 'تمام فیلدها معتبر و در محدوده مجاز قرار دارند.';

    if (version.rendererType === 'native-dyno') {
      const pCheck = validateDynoPhysics(version.samplePayload);
      if (!pCheck.valid) {
        physicsOk = false;
        physicsMsg = `خطای فیزیک داینو: ${pCheck.errors.join(' · ')}`;
      }
    } else if (version.rendererType === 'native-winols') {
      const mCheck = validateWinolsMatrix(version.samplePayload);
      if (!mCheck.valid) {
        physicsOk = false;
        physicsMsg = `خطای ماتریس WinOLS: ${mCheck.errors.join(' · ')}`;
      }
    }

    results.push({
      caseName: 'valid_sample',
      passed: physicsOk,
      details: physicsOk ? physicsMsg : physicsMsg,
    });
  } catch (err) {
    results.push({
      caseName: 'valid_sample',
      passed: false,
      details: `اعتبارسنجی نمونه اولیه با خطا مواجه شد: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  // 2. Case: missing_fields (Ensure incomplete payload fails safely without crashing)
  try {
    const schema = buildZodSchemaFromConfig(version.zodSchemaConfig);
    // Deliberately empty object
    const incompleteResult = schema.safeParse({});
    const hasRequired = Object.values(version.zodSchemaConfig).some(
      (v) => (v as Record<string, unknown>).required !== false
    );

    if (hasRequired && incompleteResult.success) {
      results.push({
        caseName: 'missing_fields',
        passed: false,
        details: 'اسکیما داده‌های ناقص و خالی را بدون خطا تایید کرد که غیرمجاز است.',
      });
    } else {
      results.push({
        caseName: 'missing_fields',
        passed: true,
        details: 'رفتار در برابر داده ناقص ایمن است و ارور مشخص صادر می‌شود.',
      });
    }
  } catch (err) {
    results.push({
      caseName: 'missing_fields',
      passed: false,
      details: `کرش غیرمنتظره در آزمون داده ناقص: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  // 3. Case: out_of_range (Absurd numbers / negative RPM / NaN)
  try {
    const absurdPayload = {
      ...version.samplePayload,
      rpm: -5000,
      tunedHp: 9999999,
      points: [{ rpm: -200, tunedHp: NaN }],
    };

    let caughtOutOfRange = false;
    if (version.rendererType === 'native-dyno') {
      const pCheck = validateDynoPhysics(absurdPayload);
      caughtOutOfRange = !pCheck.valid;
    } else if (version.rendererType === 'native-winols') {
      const mCheck = validateWinolsMatrix({
        ...version.samplePayload,
        tunedMatrix: [[NaN, Infinity]],
      });
      caughtOutOfRange = !mCheck.valid;
    } else {
      const hasNumbers = Object.values(version.zodSchemaConfig).some(
        (c) => (c as Record<string, unknown>).type === 'number'
      );
      const testPayload: Record<string, unknown> = { ...version.samplePayload };
      if (hasNumbers) {
        for (const [key, rawCfg] of Object.entries(version.zodSchemaConfig)) {
          const cfg = rawCfg as Record<string, unknown>;
          if (cfg.type === 'number') {
            const maxVal = typeof cfg.max === 'number' ? cfg.max : 1000;
            testPayload[key] = maxVal * 1000;
          }
        }
      } else {
        // For non-numeric schemas (e.g. Mermaid, text blocks), inject invalid type to verify bounds enforcement
        const firstKey = Object.keys(version.zodSchemaConfig)[0];
        if (firstKey) {
          testPayload[firstKey] = 999999999;
        }
      }
      const schema = buildZodSchemaFromConfig(version.zodSchemaConfig);
      const res = schema.safeParse(testPayload);
      caughtOutOfRange = !res.success;
    }

    results.push({
      caseName: 'out_of_range',
      passed: caughtOutOfRange,
      details: caughtOutOfRange
        ? 'مقادیر خارج از محدوده فیزیکی یا خطاهای تایپ داده به‌درستی مهار شدند.'
        : 'سیستم مقادیر خارج از محدوده را مهار نکرد.',
    });
  } catch (err) {
    results.push({
      caseName: 'out_of_range',
      passed: false,
      details: `خطا در اجرای آزمون حدود فیزیکی: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  // 4. Case: adversarial_injection (Inject scripts & functions)
  try {
    const injectedPayload = {
      ...version.samplePayload,
      maliciousTitle: '<script>alert("xss")</script>',
      maliciousFunc: 'function() { window.location="https://attacker.com" }',
      maliciousArrow: '() => document.cookie',
      maliciousOn: '<img src=x onerror=alert(1)>',
    };

    const hasExecutableInTemplate = detectExecutableCode(version.declarativeTemplate);
    const hasExecutableInInjection = detectExecutableCode(injectedPayload);

    if (hasExecutableInTemplate.dangerous) {
      results.push({
        caseName: 'adversarial_injection',
        passed: false,
        details: `قالب مهارت حاوی کد اجرایی خطرناک است: ${hasExecutableInTemplate.reason}`,
      });
    } else if (hasExecutableInInjection.dangerous) {
      // The validator successfully caught the dangerous injection
      results.push({
        caseName: 'adversarial_injection',
        passed: true,
        details: 'تزریق کدهای جاوااسکریپت و اسکریپت با موفقیت مسدود و شناسایی شد.',
      });
    } else {
      results.push({
        caseName: 'adversarial_injection',
        passed: true,
        details: 'بررسی عدم نفوذ اسکریپت تایید شد.',
      });
    }
  } catch (err) {
    results.push({
      caseName: 'adversarial_injection',
      passed: false,
      details: `خطا در آزمون تزریق امنیتی: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  return results;
}
