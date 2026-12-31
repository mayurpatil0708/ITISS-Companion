import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Info, ArrowRight, Play, AlertCircle } from 'lucide-react';
import { StudyLoading, StudyLoadError } from '@/components/common/StudyLoading';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { useApp } from '@/context/AppContext';
import { AnalyticsService, OverallAnalytics } from '@/services/analytics/analytics.service';
import { getSubjectShortTitle } from '@/data/subject-registry';

export const ExamReadinessPage: React.FC = () => {
  const navigate = useNavigate();
  const { profileId, profile } = useApp();
  const [analytics, setAnalytics] = useState<OverallAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true); setLoadError(false);
    AnalyticsService.getAnalytics(profileId, { stage: 'ccee' })
      .then((res) => {
        if (active) setAnalytics(res);
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profileId, reloadKey]);

  if (loadError) return <StudyLoadError retry={() => setReloadKey(k => k + 1)} />;
  if (isLoading || !analytics) return <StudyLoading label="Calculating readiness…" />;

  const readiness = analytics.cceePaperReadiness;
  if (!readiness) return null;

  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="workspace-title">Exam readiness</h1>
          <p className="workspace-description">
            Paper-wise CCEE preparation estimate for {profile.displayName} weighted by actual paper compositions.
          </p>
        </div>
        <Button variant="primary" size="md" icon={<Play className="w-4 h-4 fill-current" />} onClick={() => navigate('/ccee/exam')}>
          Take Mock Paper
        </Button>
      </div>

      {/* Overall Readiness Summary */}
      <Card variant="elevated" padding="lg" className="border-t-2 border-t-nexus-accent">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
          <div className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-nexus-text-muted">Overall CCEE Readiness</span>
            <div className="text-4xl font-bold font-mono text-nexus-accent">
              {readiness.readinessPct !== null ? `${readiness.readinessPct}%` : 'Not assessed'}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Badge variant={readiness.readinessPct === null ? 'default' : readiness.readinessPct >= 75 ? 'success' : 'warning'} size="sm">
                {readiness.statusLabel}
              </Badge>
              <span className="text-[11px] font-mono text-nexus-text-muted">
                Evidence: {readiness.evidenceConfidence}
              </span>
            </div>
          </div>

          <div className="text-xs space-y-1.5">
            <div className="flex justify-between gap-2 p-2 rounded-lg bg-nexus-surface border border-nexus-border">
              <span className="text-nexus-text-muted">Strongest Paper</span>
              <span className="font-semibold text-nexus-text">
                {readiness.strongestPaper ? `${readiness.strongestPaper.code} (${readiness.strongestPaper.readinessPct}%)` : 'Insufficient data'}
              </span>
            </div>
            <div className="flex justify-between gap-2 p-2 rounded-lg bg-nexus-surface border border-nexus-border">
              <span className="text-nexus-text-muted">Weakest Paper</span>
              <span className="font-semibold text-nexus-text">
                {readiness.weakestPaper ? `${readiness.weakestPaper.code} (${readiness.weakestPaper.readinessPct}%)` : 'Insufficient data'}
              </span>
            </div>
          </div>

          <div className="text-[11px] text-nexus-text-secondary space-y-1 leading-relaxed">
            <div className="flex items-center gap-1.5 font-semibold text-nexus-text">
              <Info className="w-3.5 h-3.5 text-nexus-accent" /> Estimate Disclaimer
            </div>
            <p>
              This score blends mastery, first-attempt accuracy, unique coverage, recent accuracy, delayed retention, and unseen mock scores. It is an internal preparation indicator — <strong>not</strong> a guaranteed exam score or official C-DAC result.
            </p>
          </div>
        </div>
      </Card>

      {/* Distinction Guide: Coverage vs Accuracy vs Mastery vs Readiness */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        {[
          { label: 'Coverage', desc: 'Share of unique questions attempted at least once.' },
          { label: 'Accuracy', desc: 'Percentage answered correctly (1st-attempt vs repeat tracked separately).' },
          { label: 'Mastery', desc: 'Confidence-adjusted, difficulty-aware evidence requiring delayed retention.' },
          { label: 'Readiness', desc: 'Paper-weighted blend of mastery, coverage, accuracy, retention, and mock scores.' },
        ].map((item) => (
          <Card key={item.label} padding="sm" className="space-y-1">
            <div className="font-bold text-nexus-text">{item.label}</div>
            <p className="text-[11px] text-nexus-text-muted leading-relaxed">{item.desc}</p>
          </Card>
        ))}
      </div>

      {/* Three Technical Papers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {readiness.papers.map((p) => (
          <Card key={p.paperId} padding="md" className="flex flex-col justify-between gap-4 border-t-2 border-t-nexus-accent">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge variant="cyan" size="sm">{p.code}</Badge>
                  <h2 className="text-base font-bold text-nexus-text mt-1.5">{p.title}</h2>
                  <p className="text-[11px] font-mono text-nexus-text-muted">{p.compositionLabel}</p>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold font-mono text-nexus-text">
                    {p.readinessPct !== null ? `${p.readinessPct}%` : '—'}
                  </div>
                  <div className="text-[10px] font-mono text-nexus-text-muted capitalize">{p.evidenceConfidence}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="p-2 rounded bg-nexus-elevated/50 border border-nexus-border">
                  <span className="text-nexus-text-muted block">Coverage</span>
                  <strong className="text-nexus-text">{p.coveragePct}%</strong>
                </div>
                <div className="p-2 rounded bg-nexus-elevated/50 border border-nexus-border">
                  <span className="text-nexus-text-muted block">1st-Attempt</span>
                  <strong className="text-nexus-text">{p.firstAttemptAccuracyPct !== null ? `${p.firstAttemptAccuracyPct}%` : '—'}</strong>
                </div>
                <div className="p-2 rounded bg-nexus-elevated/50 border border-nexus-border">
                  <span className="text-nexus-text-muted block">Mastery</span>
                  <strong className="text-nexus-text">{p.masteryPct !== null ? `${p.masteryPct}%` : '—'}</strong>
                </div>
                <div className="p-2 rounded bg-nexus-elevated/50 border border-nexus-border">
                  <span className="text-nexus-text-muted block">Unseen Mock</span>
                  <strong className="text-nexus-text">{p.unseenMockScorePct !== null ? `${p.unseenMockScorePct}%` : '—'}</strong>
                </div>
              </div>

              {/* Subject Breakdown */}
              <div className="space-y-1.5 pt-2 border-t border-nexus-border/50 text-xs">
                {p.subjectBreakdown.map((sb) => (
                  <div key={sb.subject} className="flex items-center justify-between gap-2">
                    <span className="text-nexus-text-secondary">
                      {getSubjectShortTitle(sb.subject)} ({Math.round(sb.weight * 100)}%)
                    </span>
                    <Badge variant={sb.mastery?.badgeVariant || 'default'} size="sm">
                      {sb.mastery?.label || 'Not assessed'}
                    </Badge>
                  </div>
                ))}
              </div>

              {/* Weaknesses */}
              <div className="space-y-1 text-[11px] text-nexus-text-secondary">
                <div className="font-semibold text-nexus-text flex items-center gap-1">
                  <AlertCircle className="w-3 h-3 text-nexus-warning" /> Key Gaps
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {p.weaknesses.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-nexus-border/60">
              <div className="text-[11px] font-semibold text-nexus-text flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-nexus-accent" /> Next Recommended
              </div>
              <p className="text-[11px] text-nexus-text-muted">{p.recommendedActions[0]}</p>
              <Button size="sm" variant="secondary" className="w-full justify-center" onClick={() => navigate('/ccee/exam?paper=' + encodeURIComponent(p.paperId))}>
                Launch {p.code} <ArrowRight className="w-3 h-3" />
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
