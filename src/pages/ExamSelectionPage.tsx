import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock3, Layers, Play, RotateCcw } from 'lucide-react';
import { EXAM_STAGES, getModulesByStage } from '@/data/module-registry';
import { useExamStage } from '@/context/ExamStageContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { AttemptRecord } from '@/types';

export const ExamSelectionPage: React.FC = () => {
  const { setStage } = useExamStage();
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  useEffect(() => {
    let active = true;
    questionRepository.getAllAttempts().then(rows => {
      if (active) setAttempts(rows);
    }).catch(console.error);
    return () => { active = false; };
  }, []);
  const unfinished = attempts.find(row => !row.isCompleted);
  const completed = attempts.find(row => row.isCompleted);
  const cmceModules = getModulesByStage('cmce');
  const cceeModules = getModulesByStage('ccee');
  const unfinishedStage = unfinished?.examStage === 'ccee' ? 'ccee' : 'cmce';
  return (
    <div className="study-home">
      <section className="study-cover">
        <div className="cover-copy">
          <p className="cover-label"><BookOpen size={16} /> ITISS Companion</p>
          <h1>Your study<br /><em>workspace.</em></h1>
          <p>{unfinished ? unfinished.title : 'Prepare for CMCE and CCEE technical papers, explore your modules, and track exam readiness.'}</p>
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
