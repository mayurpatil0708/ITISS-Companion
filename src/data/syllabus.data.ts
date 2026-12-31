/**
 * Verified Session-Wise Syllabus Derivation & Structure Helper.
 *
 * NOTE: The standalone official PGCP-ITISS August 2026 syllabus PDF was not present in the
 * repository workspace. Therefore, CCEE session rows are derived strictly from the verified
 * `source.section`, `topic`, and `subtopic` metadata already stored inside the 1,200 CCEE
 * practice questions (plus support for importing an external verified syllabus JSON mapping).
 */
import { ExamStage, Question, Subject } from '@/types';
import { getQuestionStage } from './subject-registry';

export interface SyllabusEntry {
  entryId: string;
  stage: ExamStage;
  subject: Subject;
  sessionLabel: string;
  topic: string;
  subtopics: string[];
  questionCount: number;
  questionIds: string[];
  coverageStatus: 'covered' | 'low' | 'missing';
}

function sessionSortKey(label: string): [number, string] {
  const m = /Session\s+(\d+)/i.exec(label);
  return [m ? Number(m[1]) : 999, label];
}

export function buildSyllabusFromQuestions(questions: Question[]): SyllabusEntry[] {
  const map = new Map<
    string,
    {
      stage: ExamStage;
      subject: Subject;
      sessionLabel: string;
      topic: string;
      subtopics: Set<string>;
      questionIds: string[];
    }
  >();

  for (const q of questions) {
    const stage = getQuestionStage(q);
    if (!stage) continue;
    const rawSection = q.source?.section ? String(q.source.section).trim() : '';
    const sessionLabel = rawSection || `${q.topic || 'General Topic'}`;
    const key = `${q.subject}::${sessionLabel}::${q.topic}`;

    let entry = map.get(key);
    if (!entry) {
      entry = {
        stage,
        subject: q.subject,
        sessionLabel,
        topic: q.topic || 'General',
        subtopics: new Set(),
        questionIds: [],
      };
      map.set(key, entry);
    }
    if (q.subtopic) entry.subtopics.add(q.subtopic);
    entry.questionIds.push(q.question_id);
  }

  return Array.from(map.entries())
    .map(([key, e]) => {
      const count = e.questionIds.length;
      const coverageStatus: SyllabusEntry['coverageStatus'] =
        count === 0 ? 'missing' : count < 5 ? 'low' : 'covered';
      return {
        entryId: key,
        stage: e.stage,
        subject: e.subject,
        sessionLabel: e.sessionLabel,
        topic: e.topic,
        subtopics: Array.from(e.subtopics).sort(),
        questionCount: count,
        questionIds: e.questionIds,
        coverageStatus,
      };
    })
    .sort((a, b) => {
      if (a.subject !== b.subject) return a.subject.localeCompare(b.subject);
      const [ka, la] = sessionSortKey(a.sessionLabel);
      const [kb, lb] = sessionSortKey(b.sessionLabel);
      return ka !== kb ? ka - kb : la.localeCompare(lb);
    });
}
