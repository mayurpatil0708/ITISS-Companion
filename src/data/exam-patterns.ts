/**
 * Examination Patterns (CMCE & PGCP-ITISS August 2026 CCEE)
 * and Mastery Benchmark Classifications.
 *
 * IMPORTANT: Existing-bank mocks sample from local practice banks.
 * They are NOT unique, unseen official examination papers.
 */
import { ExamStage, Subject } from '@/types';

export interface SubjectAllocation {
  subject: Subject;
  count: number;
}

export interface ExamPaperBlueprint {
  id: string;
  stage: ExamStage;
  code: string;
  title: string;
  shortTitle: string;
  description: string;
  totalQuestions: number;
  timeLimitMinutes: number;
  allocations: SubjectAllocation[];
  isCombined: boolean;
  isFullTechnicalMock?: boolean;
  routeSlug?: string;
  poolDisclaimer: string;
  accentColor: string;
  badgeVariant: 'default' | 'primary' | 'cyan' | 'success' | 'warning';
}

export const CCEE_EXAM_BLUEPRINTS: ExamPaperBlueprint[] = [
  {
    id: 'itiss05',
    stage: 'ccee',
    code: 'ITISS05',
    title: 'Paper 1 — ITISS05 (NDC + Compliance Audit)',
    shortTitle: 'ITISS05 Combined',
    description: 'Strict subject allocation: 30 Network Defense & Countermeasures + 10 Compliance Audit MCQs.',
    totalQuestions: 40,
    timeLimitMinutes: 45,
    allocations: [
      { subject: 'ndc', count: 30 },
      { subject: 'compliance-audit', count: 10 },
    ],
    isCombined: true,
    poolDisclaimer: 'Generated practice mock sampled from the original syllabus-based CCEE practice banks — not a separate unseen official exam paper.',
    accentColor: 'border-emerald-500/40 bg-emerald-500/10',
    badgeVariant: 'success',
  },
  {
    id: 'itiss06',
    stage: 'ccee',
    code: 'ITISS06',
    title: 'Paper 2 — ITISS06 (Security Concepts)',
    shortTitle: 'ITISS06 Security',
    description: 'Strict subject allocation: 40 Security Concepts MCQs across web, management, network, malware, and mobile security.',
    totalQuestions: 40,
    timeLimitMinutes: 45,
    allocations: [
      { subject: 'security-concepts', count: 40 },
    ],
    isCombined: false,
    routeSlug: 'sc',
    poolDisclaimer: 'Generated practice mock sampled from the original syllabus-based Security Concepts bank — not a separate unseen official exam paper.',
    accentColor: 'border-teal-500/40 bg-teal-500/10',
    badgeVariant: 'cyan',
  },
  {
    id: 'itiss07',
    stage: 'ccee',
    code: 'ITISS07',
    title: 'Paper 3 — ITISS07 (Cyber Forensics + PKI)',
    shortTitle: 'ITISS07 Combined',
    description: 'Strict subject allocation: 20 Cyber Forensics + 20 Public Key Infrastructure MCQs.',
    totalQuestions: 40,
    timeLimitMinutes: 45,
    allocations: [
      { subject: 'cyber-forensics', count: 20 },
      { subject: 'pki', count: 20 },
    ],
    isCombined: true,
    poolDisclaimer: 'Generated practice mock sampled from the original syllabus-based CCEE practice banks — not a separate unseen official exam paper.',
    accentColor: 'border-rose-500/40 bg-rose-500/10',
    badgeVariant: 'primary',
  },
  {
    id: 'ccee-full-technical',
    stage: 'ccee',
    code: 'CCEE-120',
    title: 'Complete Technical Theory Mock (ITISS05 + 06 + 07)',
    shortTitle: 'Full 120-Q Technical',
    description: 'Complete PGCP-ITISS August 2026 technical structure: 30 NDC + 10 Compliance Audit + 40 Security Concepts + 20 Cyber Forensics + 20 PKI. Excludes Aptitude.',
    totalQuestions: 120,
    timeLimitMinutes: 135,
    allocations: [
      { subject: 'ndc', count: 30 },
      { subject: 'compliance-audit', count: 10 },
      { subject: 'security-concepts', count: 40 },
      { subject: 'cyber-forensics', count: 20 },
      { subject: 'pki', count: 20 },
    ],
    isCombined: true,
    isFullTechnicalMock: true,
    poolDisclaimer: 'Generated 120-question practice mock sampled without duplicates from existing syllabus-based CCEE banks — not an unseen official examination paper.',
    accentColor: 'border-nexus-accent/50 bg-nexus-accent/10',
    badgeVariant: 'warning',
  },
];

export const CCEE_SUBJECT_MOCK_BLUEPRINTS: ExamPaperBlueprint[] = [
  {
    id: 'ccee-subject-ndc',
    stage: 'ccee',
    code: 'NDC-MOCK',
    title: 'Network Defense & Countermeasures Mock',
    shortTitle: 'NDC Mock',
    description: 'Focused 30-MCQ timed practice mock matching the ITISS05 NDC section weightage.',
    totalQuestions: 30,
    timeLimitMinutes: 35,
    allocations: [{ subject: 'ndc', count: 30 }],
    isCombined: false,
    routeSlug: 'ndc',
    poolDisclaimer: 'Generated from the existing NDC syllabus-based practice bank (300 questions).',
    accentColor: 'border-emerald-500/30 bg-emerald-500/10',
    badgeVariant: 'success',
  },
  {
    id: 'ccee-subject-compliance-audit',
    stage: 'ccee',
    code: 'CA-MOCK',
    title: 'Compliance Audit Mock',
    shortTitle: 'Compliance Audit Mock',
    description: 'Focused 20-MCQ timed practice mock across audit principles, ISO/IEC 27000, sector standards, and Indian legislation.',
    totalQuestions: 20,
    timeLimitMinutes: 25,
    allocations: [{ subject: 'compliance-audit', count: 20 }],
    isCombined: false,
    routeSlug: 'ca',
    poolDisclaimer: 'Generated from the existing Compliance Audit syllabus-based practice bank (140 questions).',
    accentColor: 'border-amber-500/30 bg-amber-500/10',
    badgeVariant: 'warning',
  },
  {
    id: 'ccee-subject-cyber-forensics',
    stage: 'ccee',
    code: 'CF-MOCK',
    title: 'Cyber Forensics Mock',
    shortTitle: 'Cyber Forensics Mock',
    description: 'Focused 20-MCQ timed practice mock matching the ITISS07 Cyber Forensics section weightage.',
    totalQuestions: 20,
    timeLimitMinutes: 25,
    allocations: [{ subject: 'cyber-forensics', count: 20 }],
    isCombined: false,
    routeSlug: 'cf',
    poolDisclaimer: 'Generated from the existing Cyber Forensics syllabus-based practice bank (160 questions).',
    accentColor: 'border-rose-500/30 bg-rose-500/10',
    badgeVariant: 'default',
  },
  {
    id: 'ccee-subject-pki',
    stage: 'ccee',
    code: 'PKI-MOCK',
    title: 'Public Key Infrastructure Mock',
    shortTitle: 'PKI Mock',
    description: 'Focused 20-MCQ timed practice mock matching the ITISS07 PKI section weightage.',
    totalQuestions: 20,
    timeLimitMinutes: 25,
    allocations: [{ subject: 'pki', count: 20 }],
    isCombined: false,
    routeSlug: 'pki',
    poolDisclaimer: 'Generated from the existing PKI syllabus-based practice bank (200 questions).',
    accentColor: 'border-cyan-500/30 bg-cyan-500/10',
    badgeVariant: 'cyan',
  },
];

export const CMCE_EXAM_BLUEPRINTS: ExamPaperBlueprint[] = [
  {
    id: 'cmce-standard',
    stage: 'cmce',
    code: 'CMCE-50',
    title: 'CDAC CMCE Comprehensive',
    shortTitle: 'CMCE Comprehensive',
    description: 'Balanced generated practice mock across FCN, PC, COSA, and IIMD modules.',
    totalQuestions: 50,
    timeLimitMinutes: 60,
    allocations: [
      { subject: 'fundamental-computer-networks', count: 13 },
      { subject: 'programming-concepts', count: 12 },
      { subject: 'cosa', count: 13 },
      { subject: 'it-infrastructure-devops', count: 12 },
    ],
    isCombined: true,
    poolDisclaimer: 'Generated practice mock sampled from the existing CMCE question bank — not an unseen official exam paper.',
    accentColor: 'border-nexus-accent/40 bg-nexus-accent/10',
    badgeVariant: 'primary',
  },
  {
    id: 'fcn',
    stage: 'cmce',
    code: 'FCN-40',
    title: 'Computer Networks Exam',
    shortTitle: 'FCN Mock',
    description: 'OSI/TCP-IP models, subnetting, CIDR, static & dynamic routing, switches, VLANs, and DNS/DHCP.',
    totalQuestions: 40,
    timeLimitMinutes: 45,
    allocations: [{ subject: 'fundamental-computer-networks', count: 40 }],
    isCombined: false,
    routeSlug: 'fcn',
    poolDisclaimer: 'Generated practice mock sampled from the FCN question bank.',
    accentColor: 'border-blue-500/40 bg-blue-500/10',
    badgeVariant: 'default',
  },
  {
    id: 'pc',
    stage: 'cmce',
    code: 'PC-40',
    title: 'Programming Concepts Exam',
    shortTitle: 'PC Mock',
    description: 'Database modeling, SQL queries, Python core syntax, OOP, scripting, and exploit fundamentals.',
    totalQuestions: 40,
    timeLimitMinutes: 45,
    allocations: [{ subject: 'programming-concepts', count: 40 }],
    isCombined: false,
    routeSlug: 'pc',
    poolDisclaimer: 'Generated practice mock sampled from the PC question bank.',
    accentColor: 'border-violet-500/40 bg-violet-500/10',
    badgeVariant: 'cyan',
  },
  {
    id: 'cosa',
    stage: 'cmce',
    code: 'COSA-40',
    title: 'Operating Systems & Admin',
    shortTitle: 'COSA Mock',
    description: 'Linux process management, LVM, permissions, Windows Server AD DS, Group Policy, and hybrid auth.',
    totalQuestions: 40,
    timeLimitMinutes: 45,
    allocations: [{ subject: 'cosa', count: 40 }],
    isCombined: false,
    routeSlug: 'cosa',
    poolDisclaimer: 'Generated practice mock sampled from the COSA question bank.',
    accentColor: 'border-indigo-500/40 bg-indigo-500/10',
    badgeVariant: 'default',
  },
  {
    id: 'iimd',
    stage: 'cmce',
    code: 'IIMD-40',
    title: 'Infra & DevOps Exam',
    shortTitle: 'IIMD Mock',
    description: 'Virtualization, Docker containers, CI/CD pipelines, AWS/Cloud fundamentals, and Ansible orchestration.',
    totalQuestions: 40,
    timeLimitMinutes: 45,
    allocations: [{ subject: 'it-infrastructure-devops', count: 40 }],
    isCombined: false,
    routeSlug: 'itid',
    poolDisclaimer: 'Generated practice mock sampled from the IIMD question bank.',
    accentColor: 'border-sky-500/40 bg-sky-500/10',
    badgeVariant: 'warning',
  },
];

export const ALL_EXAM_BLUEPRINTS: ExamPaperBlueprint[] = [
  ...CCEE_EXAM_BLUEPRINTS,
  ...CCEE_SUBJECT_MOCK_BLUEPRINTS,
  ...CMCE_EXAM_BLUEPRINTS,
];

export function getExamBlueprintById(id: string): ExamPaperBlueprint | undefined {
  return ALL_EXAM_BLUEPRINTS.find((bp) => bp.id === id);
}

export function getExamBlueprintForModuleSlug(stage: ExamStage | undefined, moduleSlug: string | undefined): ExamPaperBlueprint | undefined {
  if (!moduleSlug) return undefined;
  if (stage === 'ccee' || ['ndc', 'ca', 'sc', 'cf', 'pki'].includes(moduleSlug)) {
    if (moduleSlug === 'sc') return getExamBlueprintById('itiss06');
    return CCEE_SUBJECT_MOCK_BLUEPRINTS.find((bp) => bp.routeSlug === moduleSlug);
  }
  const normalizedSlug = moduleSlug === 'itid' ? 'iimd' : moduleSlug;
  return CMCE_EXAM_BLUEPRINTS.find((bp) => bp.id === normalizedSlug);
}

// ─── Mastery Preparation Benchmarks (separate from pass/fail threshold) ────

export type MasteryBandId =
  | 'unassessed'
  | 'weak'
  | 'average'
  | 'good'
  | 'exam_ready'
  | 'excellent'
  | 'mastery';

export interface MasteryBand {
  id: MasteryBandId;
  label: string;
  minPct: number;
  maxPct: number;
  badgeVariant: 'default' | 'error' | 'warning' | 'primary' | 'cyan' | 'success';
  description: string;
}

export const MASTERY_BENCHMARKS: MasteryBand[] = [
  { id: 'weak', label: 'Weak', minPct: 0, maxPct: 59, badgeVariant: 'error', description: 'Below 60% — focus on foundational revision and missed concepts.' },
  { id: 'average', label: 'Average', minPct: 60, maxPct: 74, badgeVariant: 'warning', description: '60–74% — strengthen weak topics and intermediate scenarios.' },
  { id: 'good', label: 'Good', minPct: 75, maxPct: 84, badgeVariant: 'primary', description: '75–84% — solid grasp; target remaining gaps and advanced items.' },
  { id: 'exam_ready', label: 'Exam-ready', minPct: 85, maxPct: 89, badgeVariant: 'cyan', description: '85–89% — consistent readiness for timed mock papers.' },
  { id: 'excellent', label: 'Excellent', minPct: 90, maxPct: 94, badgeVariant: 'success', description: '90–94% — strong mastery across topics and difficulty tiers.' },
  { id: 'mastery', label: 'Mastery-level accuracy', minPct: 95, maxPct: 100, badgeVariant: 'success', description: '95–100% — sustain with full coverage and periodic drills.' },
];

export interface MasteryAssessment {
  accuracyBand: MasteryBand | null;
  displayLabel: string;
  isConfirmedMastery: boolean;
  isSufficientSample: boolean;
  minSampleRequired: number;
  minCoveragePctRequired: number;
  reason: string;
}

export const MASTERY_MIN_UNIQUE_SAMPLE = 20;
export const MASTERY_MIN_COVERAGE_PCT = 50;

export function getAccuracyBand(accuracyPct: number): MasteryBand {
  const clamped = Math.max(0, Math.min(100, Math.round(accuracyPct)));
  return (
    MASTERY_BENCHMARKS.find((b) => clamped >= b.minPct && clamped <= b.maxPct) ||
    MASTERY_BENCHMARKS[0]
  );
}

/**
 * Classifies readiness WITHOUT falsely claiming mastery from a small quiz.
 */
export function assessMastery(params: {
  accuracyPct: number;
  uniqueAttempted: number;
  totalQuestions: number;
  topicCoveragePct?: number;
  firstAttemptAccuracyPct?: number;
  difficultyAttemptedCount?: number;
}): MasteryAssessment {
  const {
    accuracyPct,
    uniqueAttempted,
    totalQuestions,
    topicCoveragePct = 0,
    firstAttemptAccuracyPct = accuracyPct,
    difficultyAttemptedCount = 0,
  } = params;

  const minSample = Math.min(MASTERY_MIN_UNIQUE_SAMPLE, Math.max(1, totalQuestions));
  const coveragePct = totalQuestions > 0 ? Math.round((uniqueAttempted / totalQuestions) * 100) : 0;

  if (uniqueAttempted === 0) {
    return {
      accuracyBand: null,
      displayLabel: 'Not yet assessed',
      isConfirmedMastery: false,
      isSufficientSample: false,
      minSampleRequired: minSample,
      minCoveragePctRequired: MASTERY_MIN_COVERAGE_PCT,
      reason: 'Attempt questions to compute preparation benchmarks.',
    };
  }

  const band = getAccuracyBand(accuracyPct);
  const isSufficientSample = uniqueAttempted >= minSample;
  const meetsCoverage = coveragePct >= MASTERY_MIN_COVERAGE_PCT;
  const meetsTopics = topicCoveragePct === 0 || topicCoveragePct >= 75;
  const meetsDifficulty = difficultyAttemptedCount === 0 || difficultyAttemptedCount >= 3;
  const isConfirmedMastery =
    band.id === 'mastery' &&
    isSufficientSample &&
    meetsCoverage &&
    meetsTopics &&
    meetsDifficulty &&
    firstAttemptAccuracyPct >= 90;

  if (!isSufficientSample) {
    return {
      accuracyBand: band,
      displayLabel: `Provisional: ${band.label}`,
      isConfirmedMastery: false,
      isSufficientSample: false,
      minSampleRequired: minSample,
      minCoveragePctRequired: MASTERY_MIN_COVERAGE_PCT,
      reason: `Small sample (${uniqueAttempted} of ${minSample} minimum unique questions needed for reliable classification).`,
    };
  }

  if (band.id === 'mastery' && !isConfirmedMastery) {
    const gaps: string[] = [];
    if (!meetsCoverage) gaps.push(`coverage ${coveragePct}% < ${MASTERY_MIN_COVERAGE_PCT}%`);
    if (topicCoveragePct > 0 && !meetsTopics) gaps.push(`topic coverage ${topicCoveragePct}% < 75%`);
    if (difficultyAttemptedCount > 0 && !meetsDifficulty) gaps.push('attempt all 3 difficulty tiers');
    if (firstAttemptAccuracyPct < 90) gaps.push(`first-attempt accuracy ${firstAttemptAccuracyPct}% < 90%`);
    return {
      accuracyBand: band,
      displayLabel: 'Mastery-level accuracy (coverage pending)',
      isConfirmedMastery: false,
      isSufficientSample: true,
      minSampleRequired: minSample,
      minCoveragePctRequired: MASTERY_MIN_COVERAGE_PCT,
      reason: `High accuracy, but mastery not yet confirmed: ${gaps.join(', ')}.`,
    };
  }

  return {
    accuracyBand: band,
    displayLabel: band.label,
    isConfirmedMastery,
    isSufficientSample: true,
    minSampleRequired: minSample,
    minCoveragePctRequired: MASTERY_MIN_COVERAGE_PCT,
    reason: isConfirmedMastery
      ? `Confirmed mastery across ${coveragePct}% bank coverage (${uniqueAttempted}/${totalQuestions} unique).`
      : `${band.description} Based on ${uniqueAttempted}/${totalQuestions} unique questions (${coveragePct}% coverage).`,
  };
}
