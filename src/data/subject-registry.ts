/**
 * Single source of truth for built-in question bank manifests,
 * subject normalization, stage mapping, and origin labels.
 */
import { APP_CONFIG, SubjectConfig } from '@/config/app.config';
import { Difficulty, ExamStage, Question, QuestionOrigin, Subject } from '@/types';

export interface BuiltInBankSpec {
  bankId: string;
  stage: ExamStage;
  subject: Subject;
  file: string;
  version: string;
  expectedCount: number;
  origin: Extract<QuestionOrigin, 'verified_cmce' | 'syllabus_practice'>;
  difficultyCounts?: Record<Difficulty, number>;
}

export const BUILT_IN_QUESTION_BANKS: BuiltInBankSpec[] = [
  // CCEE Syllabus-Based Practice Banks FIRST (5 tiny files, ~2.5 MB total, 1,200 questions)
  {
    bankId: 'ccee-security-concepts',
    stage: 'ccee',
    subject: 'security-concepts',
    file: 'security_concepts_final_question_bank.json',
    version: '1.0.0',
    expectedCount: 400,
    origin: 'syllabus_practice',
    difficultyCounts: { foundational: 120, intermediate: 180, advanced: 100 },
  },
  {
    bankId: 'ccee-ndc',
    stage: 'ccee',
    subject: 'ndc',
    file: 'ndc_final_question_bank.json',
    version: '1.0.0',
    expectedCount: 300,
    origin: 'syllabus_practice',
    difficultyCounts: { foundational: 90, intermediate: 135, advanced: 75 },
  },
  {
    bankId: 'ccee-pki',
    stage: 'ccee',
    subject: 'pki',
    file: 'pki_final_question_bank.json',
    version: '1.0.0',
    expectedCount: 200,
    origin: 'syllabus_practice',
    difficultyCounts: { foundational: 60, intermediate: 90, advanced: 50 },
  },
  {
    bankId: 'ccee-cyber-forensics',
    stage: 'ccee',
    subject: 'cyber-forensics',
    file: 'cyber_forensics_final_question_bank.json',
    version: '1.0.0',
    expectedCount: 160,
    origin: 'syllabus_practice',
    difficultyCounts: { foundational: 48, intermediate: 72, advanced: 40 },
  },
  {
    bankId: 'ccee-compliance-audit',
    stage: 'ccee',
    subject: 'compliance-audit',
    file: 'compliance_audit_final_question_bank.json',
    version: '1.0.0',
    expectedCount: 140,
    origin: 'syllabus_practice',
    difficultyCounts: { foundational: 42, intermediate: 63, advanced: 35 },
  },

  // CMCE Verified Question Banks (4 larger files, ~47.8 MB total, 7,782 questions)
  {
    bankId: 'cmce-itid',
    stage: 'cmce',
    subject: 'it-infrastructure-devops',
    file: 'it_infrastructure_devops_final_question_bank.json',
    version: '2.1.0',
    expectedCount: 1266,
    origin: 'verified_cmce',
  },
  {
    bankId: 'cmce-pc',
    stage: 'cmce',
    subject: 'programming-concepts',
    file: 'programming_concepts_final_question_bank.json',
    version: '2.1.0',
    expectedCount: 1697,
    origin: 'verified_cmce',
  },
  {
    bankId: 'cmce-fcn',
    stage: 'cmce',
    subject: 'fundamental-computer-networks',
    file: 'fundamental_computer_networks_final_question_bank.json',
    version: '2.1.0',
    expectedCount: 2123,
    origin: 'verified_cmce',
  },
  {
    bankId: 'cmce-cosa',
    stage: 'cmce',
    subject: 'cosa',
    file: 'cosa_final_question_bank.json',
    version: '2.1.0',
    expectedCount: 2696,
    origin: 'verified_cmce',
  },
];

export const BUILT_IN_BANK_IDS = new Set(BUILT_IN_QUESTION_BANKS.map((b) => b.bankId));

export const CMCE_PRIMARY_SUBJECT_IDS = [
  'fundamental-computer-networks',
  'programming-concepts',
  'cosa',
  'it-infrastructure-devops',
] as const;

export const CCEE_SUBJECT_IDS = [
  'ndc',
  'compliance-audit',
  'security-concepts',
  'cyber-forensics',
  'pki',
] as const;

export const ALL_CMCE_SUBJECT_IDS = new Set<string>([
  ...CMCE_PRIMARY_SUBJECT_IDS,
  'fcn',
  'pc',
  'itid',
  'iimd',
  'linux',
  'windows',
  'cross_platform',
]);

export const ALL_CCEE_SUBJECT_IDS = new Set<string>(CCEE_SUBJECT_IDS);

export const EXPECTED_CMCE_TOTAL = BUILT_IN_QUESTION_BANKS
  .filter((b) => b.stage === 'cmce')
  .reduce((sum, b) => sum + b.expectedCount, 0);

export const EXPECTED_CCEE_TOTAL = BUILT_IN_QUESTION_BANKS
  .filter((b) => b.stage === 'ccee')
  .reduce((sum, b) => sum + b.expectedCount, 0);

export const EXPECTED_COMBINED_TOTAL = EXPECTED_CMCE_TOTAL + EXPECTED_CCEE_TOTAL;

const SUBJECT_ALIAS_TO_CANONICAL: Record<string, string> = {
  fcn: 'fundamental-computer-networks',
  'fundamental-computer-networks': 'fundamental-computer-networks',
  pc: 'programming-concepts',
  'programming-concepts': 'programming-concepts',
  cosa: 'cosa',
  itid: 'it-infrastructure-devops',
  iimd: 'it-infrastructure-devops',
  'it-infrastructure-devops': 'it-infrastructure-devops',
  ca: 'compliance-audit',
  'compliance-audit': 'compliance-audit',
  sc: 'security-concepts',
  'security-concepts': 'security-concepts',
  cf: 'cyber-forensics',
  'cyber-forensics': 'cyber-forensics',
  pki: 'pki',
  'public-key-infrastructure': 'pki',
  ndc: 'ndc',
  'network-defense-countermeasures': 'ndc',
  linux: 'linux',
  windows: 'windows',
  cross_platform: 'cross_platform',
};

export function normalizeSubjectId(subject: string | undefined | null): string {
  if (!subject) return 'unknown';
  return SUBJECT_ALIAS_TO_CANONICAL[subject] || subject;
}

export function getSubjectConfig(subject: string | undefined | null): SubjectConfig | undefined {
  if (!subject) return undefined;
  return APP_CONFIG.subjects[subject] || APP_CONFIG.subjects[normalizeSubjectId(subject)];
}

export function getSubjectDisplayName(subject: string | undefined | null): string {
  if (!subject) return 'Unknown';
  const cfg = getSubjectConfig(subject);
  return cfg ? cfg.name : subject.replace(/[-_]/g, ' ');
}

export function getSubjectShortTitle(subject: string | undefined | null): string {
  if (!subject) return 'Unknown';
  const cfg = getSubjectConfig(subject);
  return cfg ? cfg.shortTitle : subject.toUpperCase();
}

export function getSubjectStage(subject: string | undefined | null): ExamStage | null {
  if (!subject) return null;
  if (ALL_CCEE_SUBJECT_IDS.has(subject) || ALL_CCEE_SUBJECT_IDS.has(normalizeSubjectId(subject))) {
    return 'ccee';
  }
  if (ALL_CMCE_SUBJECT_IDS.has(subject) || ALL_CMCE_SUBJECT_IDS.has(normalizeSubjectId(subject))) {
    return 'cmce';
  }
  return null;
}

export function getQuestionStage(q: Pick<Question, 'subject' | 'bank_id'>): ExamStage | null {
  if (q.bank_id?.startsWith('ccee-')) return 'ccee';
  if (q.bank_id?.startsWith('cmce-')) return 'cmce';
  return getSubjectStage(q.subject);
}

export function getQuestionOrigin(q: Pick<Question, 'origin' | 'subject' | 'bank_id'>): QuestionOrigin {
  if (q.origin) return q.origin;
  const stage = getQuestionStage(q);
  if (stage === 'ccee') return 'syllabus_practice';
  if (stage === 'cmce') return 'verified_cmce';
  return 'user_imported';
}

export function getOriginLabel(origin: QuestionOrigin): string {
  switch (origin) {
    case 'syllabus_practice':
      return 'Syllabus-based practice';
    case 'verified_cmce':
      return 'CMCE verified bank';
    case 'reserved_mock':
      return 'Reserved unseen mock';
    case 'user_imported':
      return 'User imported';
  }
}

export function isReservedMockQuestion(q: Pick<Question, 'origin' | 'mock_set_id'>): boolean {
  return q.origin === 'reserved_mock' || Boolean(q.mock_set_id);
}

export function isBuiltInQuestion(q: Pick<Question, 'origin' | 'bank_id'>): boolean {
  if (q.origin === 'user_imported') return false;
  if (q.bank_id && BUILT_IN_BANK_IDS.has(q.bank_id)) return true;
  if (q.bank_id === 'cmce-legacy-fallback') return true;
  return q.origin === 'verified_cmce' || q.origin === 'syllabus_practice';
}

export function matchesSubjectFilter(questionSubject: string, filterSubject: string | 'all'): boolean {
  if (!filterSubject || filterSubject === 'all') return true;
  const normalizedFilter = normalizeSubjectId(filterSubject);
  if (normalizedFilter === 'cosa') {
    return (
      questionSubject === 'cosa' ||
      questionSubject === 'linux' ||
      questionSubject === 'windows' ||
      questionSubject === 'cross_platform'
    );
  }
  if (normalizedFilter === 'fundamental-computer-networks') {
    return questionSubject === 'fundamental-computer-networks' || questionSubject === 'fcn';
  }
  if (normalizedFilter === 'programming-concepts') {
    return questionSubject === 'programming-concepts' || questionSubject === 'pc';
  }
  if (normalizedFilter === 'it-infrastructure-devops') {
    return (
      questionSubject === 'it-infrastructure-devops' ||
      questionSubject === 'itid' ||
      questionSubject === 'iimd'
    );
  }
  return questionSubject === filterSubject || normalizeSubjectId(questionSubject) === normalizedFilter;
}

export function resolveSubjectFromRoute(slugOrSubject: string | undefined | null): Subject | null {
  if (!slugOrSubject) return null;
  const lowered = slugOrSubject.toLowerCase();
  if (lowered === 'cross-platform') return 'cross_platform';
  if (SUBJECT_ALIAS_TO_CANONICAL[lowered]) return SUBJECT_ALIAS_TO_CANONICAL[lowered] as Subject;
  return null;
}
