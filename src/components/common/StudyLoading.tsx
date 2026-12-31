import React from 'react';
import { Button } from './Button';

export function StudyLoading({ label = 'Loading…', rows = 3 }: { label?: string; rows?: number }) {
  return <div role="status" aria-label={label} className="space-y-3">
    {Array.from({ length: rows }, (_, i) => <div key={i} className="rounded-xl border border-nexus-border bg-nexus-surface p-4 space-y-3" aria-hidden="true">
      <div className="quiz-skeleton h-5 w-2/3 rounded" />
      <div className="quiz-skeleton h-3 w-4/5 rounded" />
      <div className="quiz-skeleton h-3 w-1/2 rounded" />
    </div>)}
    <p className="text-sm text-nexus-text-secondary">{label}</p>
  </div>;
}
export function StudyLoadError({ retry, label = 'Could not load this workspace.' }: { retry: () => void; label?: string }) {
  return <div role="alert" className="p-5 rounded-xl border border-nexus-warning/40 bg-nexus-surface space-y-3">
    <p className="font-semibold text-nexus-text">{label}</p>
    <p className="text-sm text-nexus-text-secondary">Your existing study data has not been changed.</p>
    <Button variant="outline" onClick={retry}>Try again</Button>
  </div>;
}
