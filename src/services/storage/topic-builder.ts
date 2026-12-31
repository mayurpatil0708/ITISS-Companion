/**
 * Builds and merges TopicItem hierarchies automatically from question bank records
 * while keeping existing CMCE topic inventory entries intact.
 */
import { Difficulty, Question, TopicItem, TopicSubtopic } from '@/types';
import { getSubjectStage } from '@/data/subject-registry';

export function deriveTopicsFromQuestions(questions: Question[]): TopicItem[] {
  const topicMap = new Map<
    string,
    {
      topic_id: string;
      subject: string;
      topic: string;
      question_count: number;
      sections: Set<string>;
      tags: Set<string>;
      difficulty_counts: Record<Difficulty, number>;
      subtopics: Map<
        string,
        {
          subtopic_id: string;
          subtopic: string;
          count: number;
          sections: Set<string>;
          tags: Set<string>;
          difficulty_counts: Record<Difficulty, number>;
        }
      >;
    }
  >();

  for (const q of questions) {
    const topicId = q.topic_id || q.topicId || 'GENERAL';
    const topicName = q.topic || q.topicName || topicId;
    const subtopicId = q.subtopic_id || q.subtopicId || `${topicId}-SUB`;
    const subtopicName = q.subtopic || q.subtopicName || topicName;
    const diff: Difficulty =
      q.difficulty === 'foundational' || q.difficulty === 'intermediate' || q.difficulty === 'advanced'
        ? q.difficulty
        : 'intermediate';

    let tEntry = topicMap.get(topicId);
    if (!tEntry) {
      tEntry = {
        topic_id: topicId,
        subject: q.subject,
        topic: topicName,
        question_count: 0,
        sections: new Set(),
        tags: new Set(),
        difficulty_counts: { foundational: 0, intermediate: 0, advanced: 0 },
        subtopics: new Map(),
      };
      topicMap.set(topicId, tEntry);
    }

    tEntry.question_count++;
    tEntry.difficulty_counts[diff]++;

    const section = q.source?.section ? String(q.source.section).trim() : '';
    if (section) tEntry.sections.add(section);
    if (Array.isArray(q.tags)) {
      for (const tag of q.tags) {
        if (tag && String(tag).trim()) tEntry.tags.add(String(tag).trim());
      }
    }

    let stEntry = tEntry.subtopics.get(subtopicId);
    if (!stEntry) {
      stEntry = {
        subtopic_id: subtopicId,
        subtopic: subtopicName,
        count: 0,
        sections: new Set(),
        tags: new Set(),
        difficulty_counts: { foundational: 0, intermediate: 0, advanced: 0 },
      };
      tEntry.subtopics.set(subtopicId, stEntry);
    }

    stEntry.count++;
    stEntry.difficulty_counts[diff]++;
    if (section) stEntry.sections.add(section);
    if (Array.isArray(q.tags)) {
      for (const tag of q.tags) {
        if (tag && String(tag).trim()) stEntry.tags.add(String(tag).trim());
      }
    }
  }

  return Array.from(topicMap.values())
    .sort((a, b) => a.topic_id.localeCompare(b.topic_id, undefined, { numeric: true }))
    .map((t) => {
      const subtopics: TopicSubtopic[] = Array.from(t.subtopics.values())
        .sort((a, b) => a.subtopic_id.localeCompare(b.subtopic_id, undefined, { numeric: true }))
        .map((st) => {
          const sortedSections = Array.from(st.sections).sort((a, b) =>
            a.localeCompare(b, undefined, { numeric: true })
          );
          return {
            subtopic_id: st.subtopic_id,
            subtopic: st.subtopic,
            description:
              sortedSections.length > 0
                ? `${sortedSections.join(', ')}`
                : `${st.subtopic} in ${t.topic}`,
            actual_question_count: st.count,
            coverage_status: 'syllabus_practice',
            sections: sortedSections,
            tags: Array.from(st.tags).sort(),
            difficulty_counts: st.difficulty_counts,
          };
        });

      const stage = getSubjectStage(t.subject) ?? undefined;
      return {
        topic_id: t.topic_id,
        subject: t.subject,
        stage,
        topic: t.topic,
        question_count: t.question_count,
        sections: Array.from(t.sections).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
        tags: Array.from(t.tags).sort(),
        difficulty_counts: t.difficulty_counts,
        subtopics,
      };
    });
}

/**
 * Merges incoming topic entries into existing topics without removing CMCE entries.
 */
export function mergeTopicLists(existing: TopicItem[], incoming: TopicItem[]): TopicItem[] {
  const byId = new Map<string, TopicItem>();
  for (const t of existing) {
    byId.set(t.topic_id, {
      ...t,
      stage: t.stage || getSubjectStage(t.subject) || undefined,
    });
  }
  for (const t of incoming) {
    byId.set(t.topic_id, {
      ...t,
      stage: t.stage || getSubjectStage(t.subject) || undefined,
    });
  }
  return Array.from(byId.values());
}
