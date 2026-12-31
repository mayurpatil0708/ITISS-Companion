import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Sidebar } from '../src/components/layout/Sidebar';
import { PracticeSetupPage } from '../src/pages/PracticeSetupPage';

vi.mock('@/context/AppContext', () => ({
  useApp: () => ({
    profileId: 'mayur',
    profile: { displayName: 'Mayur', avatarInitials: 'M', avatarBgClass: '', role: 'Student' },
    preferences: { preferredTrack: 'cmce' },
    totalQuestionsCount: 0,
    bookmarks: new Map(),
    lastInProgressAttempt: null,
  }),
}));
vi.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark' }) }));
vi.mock('@/context/ExamStageContext', () => ({ useExamStage: () => ({ clearStage: vi.fn() }) }));
vi.mock('@/services/storage/indexeddb.repository', () => ({
  questionRepository: {
    getAllQuestions: vi.fn(async () => []),
    getQuestions: vi.fn(async () => []),
    getPracticePresets: vi.fn(async () => []),
    getAllAttempts: vi.fn(async () => []),
    getRevisionSchedules: vi.fn(async () => []),
  },
}));
vi.mock('@/services/quiz/quiz.service', () => ({ QuizService: { createAttempt: vi.fn() } }));

afterEach(cleanup);

describe('Simplified learning interface', () => {
  it('keeps study shortcuts in the active examination track', () => {
    const { container } = render(<MemoryRouter initialEntries={['/cmce']}><Sidebar isCollapsed={false}
      isMobileOpen={false} onCloseMobile={() => {}} onToggleCollapse={() => {}} /></MemoryRouter>);
    const nav = container.querySelector('aside nav')!;
    expect(within(nav as HTMLElement).getByRole('link', { name: 'Adaptive Practice' })).toHaveAttribute('href', '/cmce/adaptive');
    expect(within(nav as HTMLElement).getByRole('link', { name: 'Mock Examinations' })).toHaveAttribute('href', '/cmce/exam');
    expect(within(nav as HTMLElement).getByRole('link', { name: 'Topic Explorer' })).toHaveAttribute('href', '/cmce/topics');
    expect(within(nav as HTMLElement).queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
    fireEvent.click(within(nav as HTMLElement).getByRole('button', { name: /Management/ }));
    expect(within(nav as HTMLElement).getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings');
  });

  it('switches from mistakes to adaptive practice without keeping the incorrect-only filter', async () => {
    render(<MemoryRouter initialEntries={['/cmce/practice']}><Routes>
      <Route path="/:stage/practice" element={<PracticeSetupPage />} />
    </Routes></MemoryRouter>);
    await waitFor(() => expect(screen.getByText('No Questions Match Criteria')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Mistakes' }));
    expect(screen.getByText(/Advanced settings · Mixed · Practice · incorrect/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Adaptive' }));
    expect(screen.getByText(/Advanced settings · Mixed · Practice · all/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adaptive' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(screen.getByText('No Questions Match Criteria')).toBeInTheDocument());
  });
});
