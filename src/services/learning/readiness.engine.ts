/**
 * Paper-Wise CCEE Examination Readiness Engine.
 *
 * Uses actual configured paper compositions:
 *   - ITISS05: 75% NDC (30 Qs) + 25% Compliance Audit (10 Qs)
 *   - ITISS06: 100% Security Concepts (40 Qs)
 *   - ITISS07: 50% Cyber Forensics (20 Qs) + 50% PKI (20 Qs)
 *
 * Clearly separates Coverage, Accuracy, Mastery, and Readiness.
 * Readiness is an internal preparation estimate — NOT an official C-DAC score guarantee.
 */
import { AttemptRecord, Subject } from '@/types';
import { EvidenceConfidence, MasteryResult } from './mastery.engine';

export interface PaperWeight {
  subject: Subject;
  weight: number; // sums to 1
  examQuestionCount: number;
}

export interface PaperReadinessSpec {
  paperId: 'itiss05' | 'itiss06' | 'itiss07';
  code: 'ITISS05' | 'ITISS06' | 'ITISS07';
  title: string;
  compositionLabel: string;
  weights: PaperWeight[];
}

export const CCEE_PAPER_READINESS_SPECS: PaperReadinessSpec[] = [
  {
    paperId: 'itiss05',
    code: 'ITISS05',
    title: 'Paper 1 — NDC & Compliance Audit',
    compositionLabel: '75% NDC (30) + 25% Compliance Audit (10)',
    weights: [
      { subject: 'ndc', weight: 0.75, examQuestionCount: 30 },
      { subject: 'compliance-audit', weight: 0.25, examQuestionCount: 10 },
    ],
  },
  {
    paperId: 'itiss06',
    code: 'ITISS06',
    title: 'Paper 2 — Security Concepts',
    compositionLabel: '100% Security Concepts (40)',
    weights: [
      { subject: 'security-concepts', weight: 1.0, examQuestionCount: 40 },
    ],
  },
  {
    paperId: 'itiss07',
    code: 'ITISS07',
    title: 'Paper 3 — Cyber Forensics & PKI',
    compositionLabel: '50% Cyber Forensics (20) + 50% PKI (20)',
    weights: [
      { subject: 'cyber-forensics', weight: 0.5, examQuestionCount: 20 },
      { subject: 'pki', weight: 0.5, examQuestionCount: 20 },
    ],
  },
];

export interface PaperReadinessResult {
  paperId: 'itiss05' | 'itiss06' | 'itiss07';
  code: string;
  title: string;
  compositionLabel: string;
  readinessPct: number | null; // null when insufficient/zero data
  coveragePct: number;
  accuracyPct: number | null;
  masteryPct: number | null;
  firstAttemptAccuracyPct: number | null;
  recentAccuracyPct: number | null;
  retentionPct: number | null;
  unseenMockScorePct: number | null;
  evidenceConfidence: EvidenceConfidence;
  statusLabel: string;
  subjectBreakdown: {
    subject: Subject;
    weight: number;
    mastery: MasteryResult;
  }[];
  weaknesses: string[];
  recommendedActions: string[];
}

export interface OverallCCEEReadiness {
  readinessPct: number | null;
  evidenceConfidence: EvidenceConfidence;
  statusLabel: string;
  papers: PaperReadinessResult[];
  strongestPaper: PaperReadinessResult | null;
  weakestPaper: PaperReadinessResult | null;
}

function deriveReadinessLabel(pct: number | null, confidence: EvidenceConfidence): string {
  if (pct === null) return 'Not assessed';
  if (confidence === 'low') return `Early estimate (${pct}%)`;
  if (pct >= 85) return 'Exam Ready';
  if (pct >= 70) return 'On Track';
  if (pct >= 50) return 'Needs Reinforcement';
  return 'At Risk — Focus Required';
}

export function calculatePaperReadiness(params: {
  spec: PaperReadinessSpec;
  subjectMasteries: Record<string, MasteryResult>;
  completedAttempts: AttemptRecord[];
}): PaperReadinessResult {
  const { spec, subjectMasteries, completedAttempts } = params;

  const subjectBreakdown = spec.weights.map((w) => ({
    subject: w.subject,
    weight: w.weight,
    mastery: subjectMasteries[w.subject],
  }));

  const weightedCoverage = subjectBreakdown.reduce(
    (sum, s) => sum + (s.mastery?.uniqueCoveragePct ?? 0) * s.weight,
    0
  );

  const assessedParts = subjectBreakdown.filter((s) => s.mastery && s.mastery.evidenceSampleSize > 0);
  if (assessedParts.length === 0) {
    return {
      paperId: spec.paperId,
      code: spec.code,
      title: spec.title,
      compositionLabel: spec.compositionLabel,
      readinessPct: null,
      coveragePct: 0,
      accuracyPct: null,
      masteryPct: null,
      firstAttemptAccuracyPct: null,
      recentAccuracyPct: null,
      retentionPct: null,
      unseenMockScorePct: null,
      evidenceConfidence: 'none',
      statusLabel: 'Not assessed',
      subjectBreakdown,
      weaknesses: ['No practice attempts recorded for this paper yet.'],
      recommendedActions: [`Start with 20 unseen questions in ${spec.code}.`],
    };
  }

  const totalAssessedWeight = assessedParts.reduce((s, p) => s + p.weight, 0);
  const norm = (val: number) => val / Math.max(0.01, totalAssessedWeight);

  const weightedMastery = norm(
    assessedParts.reduce((s, p) => s + (p.mastery.scorePct ?? 0) * p.weight, 0)
  );
  const weightedFirstAttempt = norm(
    assessedParts.reduce((s, p) => s + (p.mastery.firstAttemptAccuracyPct ?? 0) * p.weight, 0)
  );
  const weightedRecent = norm(
    assessedParts.reduce((s, p) => s + (p.mastery.recentAccuracyPct ?? 0) * p.weight, 0)
  );
  const retentionParts = assessedParts.filter((p) => p.mastery.delayedRevisionSuccessPct !== null);
  const retentionPct =
    retentionParts.length > 0
      ? Math.round(
          retentionParts.reduce((s, p) => s + (p.mastery.delayedRevisionSuccessPct ?? 0) * p.weight, 0) /
            retentionParts.reduce((s, p) => s + p.weight, 0)
        )
      : null;

  // Check unseen mock scores matching this paper
  const matchingMocks = completedAttempts.filter(
    (a) => a.mode === 'exam' && a.paperId === spec.paperId && a.score
  );
  const unseenMock = matchingMocks.find((a) => a.isReservedMock && a.isFirstExposureMock) || matchingMocks[0];
  const unseenMockScorePct = unseenMock?.score ? unseenMock.score.accuracyPct : null;

  // Transparent weighted readiness blend
  // Without unseen mock: 35% mastery + 25% 1st-attempt + 20% coverage + 10% recent + 10% retention (or redistributed)
  let readinessRaw = 0;
  if (unseenMockScorePct !== null && retentionPct !== null) {
    readinessRaw =
      weightedMastery * 0.25 +
      weightedFirstAttempt * 0.18 +
      weightedCoverage * 0.17 +
      weightedRecent * 0.10 +
      retentionPct * 0.10 +
      unseenMockScorePct * 0.20;
  } else if (unseenMockScorePct !== null) {
    readinessRaw =
      weightedMastery * 0.30 +
      weightedFirstAttempt * 0.20 +
      weightedCoverage * 0.20 +
      weightedRecent * 0.10 +
      unseenMockScorePct * 0.20;
  } else if (retentionPct !== null) {
    readinessRaw =
      weightedMastery * 0.35 +
      weightedFirstAttempt * 0.25 +
      weightedCoverage * 0.20 +
      weightedRecent * 0.10 +
      retentionPct * 0.10;
  } else {
    readinessRaw =
      weightedMastery * 0.40 +
      weightedFirstAttempt * 0.28 +
      weightedCoverage * 0.22 +
      weightedRecent * 0.10;
  }

  // Penalize missing subject within combined paper (e.g., practiced NDC but zero CA)
  if (assessedParts.length < subjectBreakdown.length) {
    readinessRaw *= totalAssessedWeight;
  }

  const totalUnique = assessedParts.reduce((s, p) => s + p.mastery.uniqueAttempted, 0);
  const evidenceConfidence: EvidenceConfidence =
    assessedParts.length === subjectBreakdown.length && totalUnique >= 40 && weightedCoverage >= 50
      ? 'high'
      : totalUnique >= 15
      ? 'moderate'
      : 'low';

  const readinessPct = Math.round(Math.max(0, Math.min(100, readinessRaw)));
  const weaknesses: string[] = [];
  const recommendedActions: string[] = [];

  for (const part of subjectBreakdown) {
    if (!part.mastery || part.mastery.evidenceSampleSize === 0) {
      weaknesses.push(`${part.subject} has zero attempts (${Math.round(part.weight * 100)}% of ${spec.code}).`);
      recommendedActions.push(`Attempt 20 unseen ${part.subject} questions.`);
    } else {
      if ((part.mastery.firstAttemptAccuracyPct ?? 0) < 70) {
        weaknesses.push(`${part.subject} first-attempt accuracy is ${part.mastery.firstAttemptAccuracyPct}%.`);
        recommendedActions.push(`Drill weak topics and mistakes in ${part.subject}.`);
      }
      if (part.mastery.uniqueCoveragePct < 60) {
        weaknesses.push(`${part.subject} coverage is only ${part.mastery.uniqueCoveragePct}%.`);
        recommendedActions.push(`Complete more unseen ${part.subject} questions.`);
      }
    }
  }
  if (unseenMockScorePct === null) {
    recommendedActions.push(`Take a timed ${spec.code} mock examination to calibrate pacing.`);
  }

  return {
    paperId: spec.paperId,
    code: spec.code,
    title: spec.title,
    compositionLabel: spec.compositionLabel,
    readinessPct,
    coveragePct: Math.round(weightedCoverage),
    accuracyPct: Math.round(weightedFirstAttempt),
    masteryPct: Math.round(weightedMastery),
    firstAttemptAccuracyPct: Math.round(weightedFirstAttempt),
    recentAccuracyPct: Math.round(weightedRecent),
    retentionPct,
    unseenMockScorePct,
    evidenceConfidence,
    statusLabel: deriveReadinessLabel(readinessPct, evidenceConfidence),
    subjectBreakdown,
    weaknesses: weaknesses.length > 0 ? weaknesses : ['No major gaps detected in current evidence.'],
    recommendedActions: recommendedActions.slice(0, 3),
  };
}

export function calculateOverallCCEEReadiness(params: {
  subjectMasteries: Record<string, MasteryResult>;
  completedAttempts: AttemptRecord[];
}): OverallCCEEReadiness {
  const papers = CCEE_PAPER_READINESS_SPECS.map((spec) =>
    calculatePaperReadiness({ spec, ...params })
  );
  const assessed = papers.filter((p) => p.readinessPct !== null);
  if (assessed.length === 0) {
    return {
      readinessPct: null,
      evidenceConfidence: 'none',
      statusLabel: 'Not assessed',
      papers,
      strongestPaper: null,
      weakestPaper: null,
    };
  }

  const readinessPct = Math.round(
    assessed.reduce((sum, p) => sum + (p.readinessPct ?? 0), 0) / papers.length
  );
  const evidenceConfidence: EvidenceConfidence =
    assessed.length === 3 && papers.every((p) => p.evidenceConfidence === 'high')
      ? 'high'
      : assessed.length >= 2
      ? 'moderate'
      : 'low';

  const sorted = [...assessed].sort((a, b) => (b.readinessPct ?? 0) - (a.readinessPct ?? 0));

  return {
    readinessPct,
    evidenceConfidence,
    statusLabel: deriveReadinessLabel(readinessPct, evidenceConfidence),
    papers,
    strongestPaper: sorted[0] || null,
    weakestPaper: sorted[sorted.length - 1] || null,
  };
}
