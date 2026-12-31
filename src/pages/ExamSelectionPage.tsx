import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock3, Flame, Layers, Play, RotateCcw, Target } from 'lucide-react';
import { EXAM_STAGES, getModulesByStage } from '@/data/module-registry';
import { useExamStage } from '@/context/ExamStageContext';
import { useApp } from '@/context/AppContext';
import { AnalyticsService, OverallAnalytics } from '@/services/analytics/analytics.service';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { AttemptRecord } from '@/types';
import { formatStudyTime } from '@/utils/format';

export const ExamSelectionPage: React.FC = () => {
  const { setStage } = useExamStage();
  const { profileId, profile } = useApp();
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [analytics, setAnalytics] = useState<OverallAnalytics | null>(null);

  useEffect(() => {
    let active = true;
    const currentProfileId = profileId;
    Promise.all([
      questionRepository.getAllAttempts(currentProfileId),
      AnalyticsService.getAnalytics(currentProfileId),
    ])
      .then(([rows, stats]) => {
        if (active) {
          setAttempts(rows);
          setAnalytics(stats);
        }
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [profileId]);

  const unfinished = attempts.find((row) => !row.isCompleted);
  const completed = attempts.find((row) => row.isCompleted);
  const cmceModules = getModulesByStage('cmce');
  const cceeModules = getModulesByStage('ccee');
  const unfinishedStage = unfinished?.examStage === 'ccee' ? 'ccee' : 'cmce';

  return (
    <div className="study-home">
      <section className="study-cover">
        <div className="cover-copy">
          <div className="flex items-center gap-2.5 mb-2">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shadow-subtle ${profile.avatarBgClass}`}
              aria-hidden="true"
            >
              {profile.avatarInitials}
            </div>
            <p className="cover-label !m-0">
              <BookOpen size={15} /> Welcome back, {profile.displayName}
            </p>
          </div>
          <h1>Your study<br /><em>workspace.</em></h1>
          <p>
            {unfinished
              ? `Unfinished session: ${unfinished.title}`
              : 'Prepare for CMCE and CCEE technical papers, explore your modules, and track exam readiness.'}
          </p>
          {analytics && (
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-nexus-text-secondary mb-4">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-nexus-surface/80 border border-nexus-border">
                <Target size={13} className="text-nexus-accent" />
                {analytics.distinctAttemptedQuestions} unique attempted
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-nexus-surface/80 border border-nexus-border">
                {analytics.totalAnsweredEvents > 0
                  ? `${analytics.overallAccuracyPct}% accuracy`
                  : 'No attempts yet'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-nexus-surface/80 border border-nexus-border">
                <Flame size={13} className="text-amber-400" />
                {analytics.studyStreakDays}d streak
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-nexus-surface/80 border border-nexus-border">
                <Clock3 size={13} className="text-nexus-accent" />
                {formatStudyTime(analytics.totalStudyTimeSeconds)} studied
              </span>
            </div>
          )}
          <Link className="cover-action" onClick={() => setStage(unfinishedStage)}
            to={unfinished ? `/quiz/${unfinished.id}` : '/cmce/practice'}>
            <Play size={16} />{unfinished ? (unfinished.mode === 'exam' ? 'Resume exam' : 'Resume practice') : 'Start CMCE practice'}<ArrowRight size={16} />
          </Link>
        </div>
        <div className="study-volumes" aria-hidden="true">
          {['IV', 'III', 'II', 'I'].map(label => <i key={label}><span>{label}</span></i>)}
        </div>
      </section>
      <section aria-labelledby="stages">
        <h2 id="stages" className="study-heading">Examination stages</h2>
        <div className="stage-pair">
          {(['cmce','ccee'] as const).map(stage => {
            const list = getModulesByStage(stage);
            const ready = list.filter(m => m.contentStatus === 'available').length;
            return <Link className="stage-entry" key={stage} to={'/'+stage} onClick={() => setStage(stage)}>
              <span className="stage-icon">{stage === 'cmce' ? <BookOpen /> : <Layers />}</span>
              <div><h3>{stage.toUpperCase()} Preparation</h3><p>{EXAM_STAGES[stage].fullName}</p>
              <small>{ready ? `${ready} modules available${stage === 'ccee' ? ' · 3 technical papers' : ''}` : 'Curriculum preview'}</small></div><ArrowRight size={18} />
            </Link>;
          })}
        </div>
      </section>
      <section><h2 className="study-heading">Your CMCE modules</h2>
        <div className="study-list">{cmceModules.map(mod => <Link key={mod.id} to={`/cmce/${mod.slug}`} onClick={() => setStage('cmce')}>
          <strong>{mod.name}</strong><span>{mod.durationHours} hours</span><ArrowRight size={16} />
        </Link>)}</div>
      </section>
      <section><h2 className="study-heading">Your CCEE modules</h2>
        <div className="study-list">{cceeModules.map(mod => <Link key={mod.id} to={`/ccee/${mod.slug}`} onClick={() => setStage('ccee')}>
          <strong>{mod.name}</strong><span>{mod.durationHours} hours</span><ArrowRight size={16} />
        </Link>)}</div>
      </section>
      <nav className="study-tools" aria-label="Study tools">
        <Link onClick={() => setStage('cmce')} to="/cmce/exam"><Clock3 />CMCE mock exam</Link>
        <Link onClick={() => setStage('ccee')} to="/ccee/exam"><Clock3 />CCEE mock papers</Link>
        <Link onClick={() => setStage('ccee')} to="/ccee/review"><RotateCcw />Review mistakes</Link>
        <Link onClick={() => setStage('ccee')} to="/ccee/topics"><Layers />Explore topics</Link>
        {completed && <Link to={`/results/${completed.id}`}><BookOpen />Latest results</Link>}
      </nav>
    </div>
  );
};
