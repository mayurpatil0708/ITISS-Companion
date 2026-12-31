import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MobileStudyNavigation } from '../src/components/layout/WorkspaceNavigation';
import { ActiveQuizPage } from '../src/pages/ActiveQuizPage';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import type { AttemptRecord } from '@/types';

vi.mock('@/context/AppContext', () => ({
  useApp: () => ({ profileId: 'mayur', profile: { displayName: 'Mayur' }, preferences: { preferredTrack: 'ccee', keyboardShortcutsEnabled: true }, toggleBookmark: vi.fn(), isBookmarked: () => false, addNotification: vi.fn() }),
}));
const unregister = () => {};
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ registerBeforeLeaveCallback: () => unregister }) }));
vi.mock('@/services/storage/indexeddb.repository', () => ({ questionRepository: {
  getAttemptAccess: vi.fn(async () => 'ok'), getAttemptById: vi.fn(), getPersonalNotes: vi.fn(async () => []), saveAttempt: vi.fn(async () => {}),
} }));

function fixture(mode: 'practice' | 'exam') {
  return { id: 'fixture', profileId: 'mayur', title: 'Fixture', mode, totalQuestions: 2, items: [1, 2].map(n => ({
    questionId: 'q' + n, originalQuestion: { question_id: 'q' + n, question_text: 'Question text ' + n, correct_option_id: 'A', explanation: 'A is correct.', option_explanations: { A: 'Reason A' }, topic: 'Test', subject: 'ndc' },
    displayOptions: [{ id: 'A', text: 'First' }, { id: 'B', text: 'Second' }], selectedOptionId: null, isMarkedForReview: false, timeSpentSeconds: 0,
  })) } as unknown as AttemptRecord;
}
async function openQuiz(mode: 'practice' | 'exam') {
  vi.mocked(questionRepository.getAttemptById).mockResolvedValue(fixture(mode));
  render(<MemoryRouter initialEntries={['/quiz/fixture']}><Routes><Route path="/quiz/:quizId" element={<ActiveQuizPage />} /></Routes></MemoryRouter>);
  await screen.findByText('Question text 1');
}
afterEach(cleanup);

describe('Study interaction', () => {
  it('keeps mobile links in the active track and hides them during quizzes', () => {
    const first = render(<MemoryRouter initialEntries={['/cmce/topics']}><MobileStudyNavigation /></MemoryRouter>);
    const nav = screen.getByRole('navigation', { name: 'Quick study navigation' });
    expect(within(nav).getByRole('link', { name: 'Practice' })).toHaveAttribute('href', '/cmce/practice');
    first.unmount();
    render(<MemoryRouter initialEntries={['/quiz/fixture']}><MobileStudyNavigation /></MemoryRouter>);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
  it('offers focus mode, answer feedback, and practice-only correctness navigation', async () => {
    await openQuiz('practice');
    fireEvent.click(screen.getByRole('button', { name: 'Enter focus mode' }));
    expect(screen.getByRole('button', { name: 'Exit focus mode' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('radio', { name: /Second/ }));
    expect(await screen.findByText('Not quite. Here is why.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Toggle Question Navigator' }));
    expect(screen.getByRole('button', { name: /Question 1, Incorrect/ })).toBeInTheDocument();
    expect(screen.getByText('Why each option is right or wrong')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Question text 2');
    expect(questionRepository.saveAttempt).toHaveBeenCalled();
  });
  it('supports review and explanation shortcuts and retries a failed progress write', async () => {
    await openQuiz('practice');
    vi.mocked(questionRepository.saveAttempt).mockRejectedValueOnce(new Error('storage failure'));
    fireEvent.click(screen.getByRole('radio', { name: /First/ }));
    await screen.findByText(/saving failed/);
    fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
    await waitFor(() => expect(screen.queryByText(/saving failed/)).not.toBeInTheDocument());
    fireEvent.keyDown(window, { key: 'e' });
    expect(screen.getByText('Why each option is right or wrong').closest('details')).toHaveAttribute('open');
    fireEvent.keyDown(window, { key: 'r' });
    expect(screen.getByRole('button', { name: 'Unmark for review' })).toBeInTheDocument();
  });
  it('optionally advances only after a newly correct practice answer', async () => {
    await openQuiz('practice');
    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole('checkbox', { name: /Auto-next/ }));
      await act(async () => { fireEvent.click(screen.getByRole('radio', { name: /First/ })); });
      await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
      expect(screen.getByText('Question text 2')).toBeInTheDocument();
    } finally { vi.useRealTimers(); }
  });
  it('never reveals correctness in exam mode before submission', async () => {
    await openQuiz('exam');
    expect(screen.queryByRole('checkbox', { name: /Auto-next/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Second/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Question 1, Answered/ })).toBeInTheDocument());
    expect(screen.queryByText('Not quite. Here is why.')).not.toBeInTheDocument();
    expect(screen.queryByText('A is correct.')).not.toBeInTheDocument();
  });
});
