import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Clock, RotateCcw, Play } from 'lucide-react';
import {
  ExamStage,
  EXAM_STAGES,
  getModulesByStage,
  ModuleDefinition,
  isModuleAvailable,
} from '@/data/module-registry';
import { useExamStage } from '@/context/ExamStageContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { Question } from '@/types';

export const ExamDashboardPage: React.FC = () => {
  const { stage } = useParams<{ stage: string }>();
  const navigate = useNavigate();
  const { setStage } = useExamStage();

  const [questionCounts, setQuestionCounts] = useState<Record<string, number>>({});
  const [totalStageQuestions, setTotalStageQuestions] = useState<number>(0);
  const [isLoadingCounts, setIsLoadingCounts] = useState<boolean>(true);

  const isValidStage = stage === 'cmce' || stage === 'ccee';
  const currentStage = isValidStage ? (stage as ExamStage) : null;

  useEffect(() => {
    if (!stage || (stage !== 'cmce' && stage !== 'ccee')) {
      navigate('/', { replace: true });
      return;
    }
    setStage(stage as ExamStage);
  }, [stage, navigate, setStage]);

  useEffect(() => {
    if (!isValidStage || !currentStage) return;

    let isMounted = true;

    const loadQuestionCounts = async () => {
      try {
        setIsLoadingCounts(true);
        const stageModules = getModulesByStage(currentStage);
        const availableModules = stageModules.filter(
          (m) => m.contentStatus === 'available' || isModuleAvailable(m.id)
        );

        if (availableModules.length === 0) {
          setTotalStageQuestions(0);
          setQuestionCounts({});
          if (isMounted) setIsLoadingCounts(false);
          return;
        }

        const allQuestions: Question[] = await questionRepository.getAllQuestions();
        if (!isMounted) return;

        const counts: Record<string, number> = {};
        let total = 0;
        for (const mod of availableModules) {
          if (mod.subjectMapping && mod.subjectMapping.length > 0) {
            const count = allQuestions.filter((q) =>
              mod.subjectMapping.includes(q.subject)
            ).length;
            counts[mod.id] = count;
            total += count;
          } else {
            counts[mod.id] = 0;
          }
        }

        setQuestionCounts(counts);
        setTotalStageQuestions(total);
      } catch (err) {
        console.error('Failed to load question counts:', err);
      } finally {
        if (isMounted) {
          setIsLoadingCounts(false);
        }
      }
    };

    loadQuestionCounts();

    return () => {
      isMounted = false;
    };
  }, [isValidStage, currentStage]);

  if (!isValidStage || !currentStage) {
    return null;
  }

  const stageDef = EXAM_STAGES[currentStage];
  const modules: ModuleDefinition[] = getModulesByStage(currentStage);
  const availableModules = modules.filter(
    (m) => m.contentStatus === 'available' || isModuleAvailable(m.id)
  );
  const hasAvailableModules = availableModules.length > 0;

  return (
    <div className="study-home">
      <section className="track-intro">
        <Link to="/" className="inline-flex items-center gap-2 text-sm"><ArrowLeft size={16}/> Examination stages</Link>
        <h1>{stageDef.name} Preparation</h1><p>{stageDef.fullName}</p>
        <div className="track-facts"><span>{modules.length} modules</span>
          <span>{hasAvailableModules ? (isLoadingCounts ? 'Loading question bank…' : totalStageQuestions.toLocaleString() + ' questions') : 'Curriculum preview'}</span>
        </div>
        {hasAvailableModules && <Link className="cover-action" to={`/${stage}/practice`}><Play size={16}/> Start practice</Link>}
      </section>
      <section><h2 className="study-heading">Curriculum modules</h2>
        <div className="stage-pair">{modules.map(mod => {
          const ready = availableModules.includes(mod);
          const detail = <><span className="stage-icon"><BookOpen /></span><div><h3>{mod.name}</h3>
            <p>{mod.durationHours} hours · {mod.topicCount} topics</p><small>{ready ? (isLoadingCounts ? 'Loading questions…' : (questionCounts[mod.id] ?? 0).toLocaleString() + ' questions') : 'Coming soon'}</small></div></>;
          return ready ? <Link key={mod.id} className="stage-entry" to={`/${stage}/${mod.slug}`}>{detail}<ArrowRight size={18}/></Link>
            : <div key={mod.id} className="stage-entry">{detail}</div>;
        })}</div>
      </section>
      {hasAvailableModules && <nav className="study-tools" aria-label="More ways to study">
        <Link to={`/${stage}/exam`}><Clock/>Mock exam</Link><Link to={`/${stage}/review`}><RotateCcw/>Review mistakes</Link>
        <Link to={`/${stage}/topics`}><BookOpen/>Explore topics</Link>
      </nav>}
    </div>
  );
};
