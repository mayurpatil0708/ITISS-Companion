import { z } from 'zod';
import { Question, QuestionSchema, QuestionBankFileSchema } from '@/types';

export interface ValidationErrorItem {
  questionId?: string;
  field?: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface ValidationReport {
  isValid: boolean;
  totalParsed: number;
  validQuestions: Question[];
  errors: ValidationErrorItem[];
  warnings: string[];
  duplicateIds: string[];
  subjectCounts: Record<string, number>;
  difficultyCounts: Record<string, number>;
}

export interface StrictBankValidationOptions {
  expectedSubject?: string;
  expectedCount?: number;
  expectedDifficultyCounts?: Record<string, number>;
  requireFourOptions?: boolean;
  requireCompleteOptionExplanations?: boolean;
  requireSourceMetadata?: boolean;
  requireTopicMetadata?: boolean;
  rejectExactDuplicateTexts?: boolean;
  allowEmptyOptionText?: boolean;
}

export class QuestionBankValidator {
  /**
   * Validates raw JSON string or parsed object
   */
  public static validateRawJson(
    content: string | unknown,
    existingQuestionIds: Set<string> = new Set(),
    options?: StrictBankValidationOptions
  ): ValidationReport {
    let parsed: unknown;
    const errors: ValidationErrorItem[] = [];
    const warnings: string[] = [];
    const duplicateIds: string[] = [];
    const validQuestions: Question[] = [];
    const seenIdsInBatch = new Set<string>();
    const seenTextsInBatch = new Set<string>();

    const subjectCounts: Record<string, number> = {
      cosa: 0,
      'fundamental-computer-networks': 0,
      'programming-concepts': 0,
      'it-infrastructure-devops': 0,
      fcn: 0,
      pc: 0,
      iimd: 0,
      linux: 0,
      windows: 0,
      cross_platform: 0,
      ndc: 0,
      'compliance-audit': 0,
      'security-concepts': 0,
      'cyber-forensics': 0,
      pki: 0,
    };

    const difficultyCounts: Record<string, number> = {
      foundational: 0,
      intermediate: 0,
      advanced: 0,
    };

    // 1. JSON parsing check
    if (typeof content === 'string') {
      try {
        parsed = JSON.parse(content);
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : 'Invalid JSON format';
        errors.push({
          message: `JSON Parse Error: ${errorMsg}`,
          severity: 'error',
        });
        return {
          isValid: false,
          totalParsed: 0,
          validQuestions: [],
          errors,
          warnings,
          duplicateIds,
          subjectCounts,
          difficultyCounts,
        };
      }
    } else {
      parsed = content;
    }

    if (!parsed || typeof parsed !== 'object') {
      errors.push({
        message: 'Input must be a valid JSON object or array of questions',
        severity: 'error',
      });
      return {
        isValid: false,
        totalParsed: 0,
        validQuestions: [],
        errors,
        warnings,
        duplicateIds,
        subjectCounts,
        difficultyCounts,
      };
    }

    // 2. Extract raw questions list
    let rawQuestions: unknown[] = [];
    const obj = parsed as Record<string, unknown>;

    if (Array.isArray(parsed)) {
      rawQuestions = parsed;
    } else if (Array.isArray(obj.questions)) {
      rawQuestions = obj.questions;
      // Validate container schema if present
      const bankResult = QuestionBankFileSchema.safeParse(obj);
      if (!bankResult.success) {
        for (const issue of bankResult.error.issues) {
          if (issue.path[0] !== 'questions') {
            warnings.push(`Bank Metadata: ${issue.path.join('.')} - ${issue.message}`);
          }
        }
      }
    } else {
      errors.push({
        message: 'No "questions" array found in JSON payload',
        severity: 'error',
      });
      return {
        isValid: false,
        totalParsed: 0,
        validQuestions: [],
        errors,
        warnings,
        duplicateIds,
        subjectCounts,
        difficultyCounts,
      };
    }

    // 3. Validate individual questions
    for (let i = 0; i < rawQuestions.length; i++) {
      const item = rawQuestions[i];
      const fallbackId = `Item[${i}]`;

      const rawRecForPreCheck = item && typeof item === 'object' ? (item as Record<string, unknown>) : undefined;
      const schemaToUse =
        options?.allowEmptyOptionText
          ? QuestionSchema.extend({
              subject: z.string().optional(),
              options: z.array(z.object({ id: z.string(), text: z.string() })).min(2),
            })
          : QuestionSchema.extend({ subject: z.string().optional() });
      const result = schemaToUse.safeParse(item);
      if (!result.success) {
        const qId = (rawRecForPreCheck?.question_id || rawRecForPreCheck?.id)
          ? String(rawRecForPreCheck.question_id || rawRecForPreCheck.id)
          : fallbackId;
        for (const issue of result.error.issues) {
          errors.push({
            questionId: qId,
            field: issue.path.join('.'),
            message: issue.message,
            severity: 'error',
          });
        }
        continue;
      }

      const q = result.data as Question;
      const qId = q.question_id || q.id || fallbackId;
      const resolvedSubject = q.subject || q.subjectId || '';
      const correctOptId = q.correct_option_id || q.correctOptionId || '';

      if (!resolvedSubject) {
        errors.push({
          questionId: qId,
          field: 'subject',
          message: 'Question must include either "subject" or "subjectId"',
          severity: 'error',
        });
        continue;
      }

      // Normalize dual-case keys
      q.question_id = qId;
      q.id = qId;
      q.subject = resolvedSubject;
      q.subjectId = resolvedSubject;
      q.correct_option_id = correctOptId;
      q.correctOptionId = correctOptId;
      q.question_text = q.question_text || q.question || '';
      q.question = q.question || q.question_text || '';
      q.topic_id = q.topic_id || q.topicId || '';
      q.topicId = q.topicId || q.topic_id || '';
      q.subtopic_id = q.subtopic_id || q.subtopicId || '';
      q.subtopicId = q.subtopicId || q.subtopic_id || '';

      if (options?.allowEmptyOptionText && q.options.some((o) => !o.text || !o.text.trim())) {
        warnings.push(`Question "${q.question_id}" contains an empty option text (preserved from legacy bank).`);
      }

      // Check options length (must have at least 2 options, or strictly 4 when requested)
      if (!q.options || q.options.length < 2) {
        errors.push({
          questionId: q.question_id,
          field: 'options',
          message: 'Question options must contain at least 2 choices',
          severity: 'error',
        });
        continue;
      }

      if (options?.requireFourOptions && q.options.length !== 4) {
        errors.push({
          questionId: q.question_id,
          field: 'options',
          message: `Question must contain exactly 4 options, found ${q.options.length}`,
          severity: 'error',
        });
        continue;
      }

      // Check expected subject
      if (options?.expectedSubject && q.subject !== options.expectedSubject) {
        errors.push({
          questionId: q.question_id,
          field: 'subject',
          message: `Expected subject "${options.expectedSubject}", found "${q.subject}"`,
          severity: 'error',
        });
        continue;
      }

      // Check required topic/subtopic metadata if strict
      if (options?.requireTopicMetadata && (!q.topic_id || !q.subtopic_id || !q.topic || !q.subtopic)) {
        errors.push({
          questionId: q.question_id,
          field: 'topic_id',
          message: 'Missing required topic_id, topic, subtopic_id, or subtopic metadata',
          severity: 'error',
        });
        continue;
      }

      // Check unique option IDs
      const optionIds = new Set(q.options.map((o) => o.id));
      if (optionIds.size !== q.options.length) {
        errors.push({
          questionId: q.question_id,
          field: 'options',
          message: 'Question options must have unique option IDs',
          severity: 'error',
        });
        continue;
      }

      // Check correct_option_id matches one of the options
      if (!correctOptId || !optionIds.has(correctOptId)) {
        errors.push({
          questionId: q.question_id,
          field: 'correct_option_id',
          message: `Correct option ID "${correctOptId}" does not exist in options list`,
          severity: 'error',
        });
        continue;
      }

      // Check complete option_explanations mapping if strict
      if (options?.requireCompleteOptionExplanations) {
        const optExp = q.option_explanations || q.optionExplanations || {};
        const missingOptExps = Array.from(optionIds).filter(
          (oid) => !optExp[oid] || !String(optExp[oid]).trim()
        );
        if (missingOptExps.length > 0) {
          errors.push({
            questionId: q.question_id,
            field: 'option_explanations',
            message: `Missing option explanation(s) for option ID(s): ${missingOptExps.join(', ')}`,
            severity: 'error',
          });
          continue;
        }
      }

      // Check duplicate in the batch
      if (seenIdsInBatch.has(q.question_id)) {
        duplicateIds.push(q.question_id);
        errors.push({
          questionId: q.question_id,
          field: 'question_id',
          message: `Duplicate question ID "${q.question_id}" found within the imported file`,
          severity: 'error',
        });
        continue;
      }
      seenIdsInBatch.add(q.question_id);

      // Check exact duplicate question text when requested
      const normalizedText = (q.question_text || '').trim().toLowerCase();
      if (options?.rejectExactDuplicateTexts) {
        if (!normalizedText) {
          errors.push({
            questionId: q.question_id,
            field: 'question_text',
            message: 'Question text cannot be empty',
            severity: 'error',
          });
          continue;
        }
        if (seenTextsInBatch.has(normalizedText)) {
          errors.push({
            questionId: q.question_id,
            field: 'question_text',
            message: `Exact duplicate question text detected for "${q.question_id}"`,
            severity: 'error',
          });
          continue;
        }
      }
      seenTextsInBatch.add(normalizedText);

      // Warning if ID already exists in repository database
      if (existingQuestionIds.has(q.question_id)) {
        warnings.push(`Question ID "${q.question_id}" already exists in the database and will be updated/overwritten.`);
      }

      // Check source reference
      if (!q.source || !q.source.document_id) {
        if (options?.requireSourceMetadata) {
          errors.push({
            questionId: q.question_id,
            field: 'source',
            message: 'Missing required source.document_id metadata',
            severity: 'error',
          });
          continue;
        }
        warnings.push(`Question "${q.question_id}" has incomplete source document reference.`);
      }

      // Accumulate counts
      if (subjectCounts[q.subject] === undefined) {
        subjectCounts[q.subject] = 0;
      }
      subjectCounts[q.subject]++;
      if (difficultyCounts[q.difficulty] !== undefined) {
        difficultyCounts[q.difficulty]++;
      }

      validQuestions.push(q);
    }

    if (options?.expectedCount !== undefined && rawQuestions.length !== options.expectedCount) {
      errors.push({
        field: 'questions',
        message: `Expected ${options.expectedCount} questions, found ${rawQuestions.length}`,
        severity: 'error',
      });
    }

    if (options?.expectedDifficultyCounts) {
      for (const [diffKey, expectedVal] of Object.entries(options.expectedDifficultyCounts)) {
        if ((difficultyCounts[diffKey] || 0) !== expectedVal) {
          errors.push({
            field: `difficulty.${diffKey}`,
            message: `Expected ${expectedVal} ${diffKey} questions, found ${difficultyCounts[diffKey] || 0}`,
            severity: 'error',
          });
        }
      }
    }

    return {
      isValid: errors.length === 0,
      totalParsed: rawQuestions.length,
      validQuestions,
      errors,
      warnings,
      duplicateIds,
      subjectCounts,
      difficultyCounts,
    };
  }

  /**
   * Strict validator for built-in CCEE/CMCE question bank files.
   */
  public static validateBuiltInBank(
    content: string | unknown,
    options: StrictBankValidationOptions
  ): ValidationReport {
    return this.validateRawJson(content, new Set(), {
      requireFourOptions: true,
      requireCompleteOptionExplanations: true,
      requireSourceMetadata: true,
      requireTopicMetadata: true,
      rejectExactDuplicateTexts: true,
      ...options,
    });
  }
}
