import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AppProvider } from '@/context/AppContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ExamStageProvider } from '@/context/ExamStageContext';
import { AuthProvider } from '@/context/AuthContext';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';

// Route-level code splitting (named exports adapted cleanly)
const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const ExamSelectionPage = lazy(() => import('@/pages/ExamSelectionPage').then((m) => ({ default: m.ExamSelectionPage })));
const ExamDashboardPage = lazy(() => import('@/pages/ExamDashboardPage').then((m) => ({ default: m.ExamDashboardPage })));
const ModuleWorkspacePage = lazy(() => import('@/pages/ModuleWorkspacePage').then((m) => ({ default: m.ModuleWorkspacePage })));
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const PracticeSetupPage = lazy(() => import('@/pages/PracticeSetupPage').then((m) => ({ default: m.PracticeSetupPage })));
const MockExamPage = lazy(() => import('@/pages/MockExamPage').then((m) => ({ default: m.MockExamPage })));
const ActiveQuizPage = lazy(() => import('@/pages/ActiveQuizPage').then((m) => ({ default: m.ActiveQuizPage })));
const ResultsPage = lazy(() => import('@/pages/ResultsPage').then((m) => ({ default: m.ResultsPage })));
const TopicExplorerPage = lazy(() => import('@/pages/TopicExplorerPage').then((m) => ({ default: m.TopicExplorerPage })));
const ReviewPage = lazy(() => import('@/pages/ReviewPage').then((m) => ({ default: m.ReviewPage })));
const AnalyticsPage = lazy(() => import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const QuestionBankPage = lazy(() => import('@/pages/QuestionBankPage').then((m) => ({ default: m.QuestionBankPage })));
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const StudyPlannerPage = lazy(() => import('@/pages/StudyPlannerPage').then((m) => ({ default: m.StudyPlannerPage })));
const RevisionCenterPage = lazy(() => import('@/pages/RevisionCenterPage').then((m) => ({ default: m.RevisionCenterPage })));
const NotesLibraryPage = lazy(() => import('@/pages/NotesLibraryPage').then((m) => ({ default: m.NotesLibraryPage })));
const SyllabusTrackerPage = lazy(() => import('@/pages/SyllabusTrackerPage').then((m) => ({ default: m.SyllabusTrackerPage })));
const ExamReadinessPage = lazy(() => import('@/pages/ExamReadinessPage').then((m) => ({ default: m.ExamReadinessPage })));

const RouteFallback: React.FC = () => (
  <div className="min-h-[40vh] flex items-center justify-center p-8 text-nexus-text-muted gap-2 text-xs font-mono" role="status">
    <Loader2 className="w-4 h-4 animate-spin text-nexus-accent" />
    <span>Loading workspace…</span>
  </div>
);

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public Login Route */}
              <Route path="/login" element={<LoginPage />} />

              {/* Protected Application Routes — keyed by activeProfileId to prevent stale state */}
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    {(activeProfileId) => (
                      <AppProvider key={activeProfileId} profileId={activeProfileId}>
                        <ExamStageProvider key={activeProfileId} profileId={activeProfileId}>
                          <AppLayout />
                        </ExamStageProvider>
                      </AppProvider>
                    )}
                  </ProtectedRoute>
                }
              >
                {/* 1. Root: Personalized Intelligent Dashboard */}
                <Route index element={<ExamSelectionPage />} />
                <Route path="overview" element={<DashboardPage />} />

                {/* 2. New Intelligent Study Routes */}
                <Route path="planner" element={<StudyPlannerPage />} />
                <Route path="calendar" element={<StudyPlannerPage />} />
                <Route path="revision" element={<RevisionCenterPage />} />
                <Route path="error-notebook" element={<ReviewPage />} />
                <Route path="bookmarks" element={<ReviewPage />} />
                <Route path="notes" element={<NotesLibraryPage />} />
                <Route path="syllabus" element={<SyllabusTrackerPage />} />
                <Route path="readiness" element={<ExamReadinessPage />} />
                <Route path="mock-history" element={<AnalyticsPage />} />
                <Route path="adaptive" element={<PracticeSetupPage />} />

                {/* 3. Stage Dashboards & Module Workspaces */}
                <Route path=":stage" element={<ExamDashboardPage />} />
                <Route path=":stage/readiness" element={<ExamReadinessPage />} />
                <Route path=":stage/syllabus" element={<SyllabusTrackerPage />} />
                <Route path=":stage/adaptive" element={<PracticeSetupPage />} />
                <Route path=":stage/revision" element={<RevisionCenterPage />} />
                <Route path=":stage/error-notebook" element={<ReviewPage />} />
                <Route path=":stage/:moduleSlug" element={<ModuleWorkspacePage />} />

                {/* 4. Module-Level Tools */}
                <Route path=":stage/:moduleSlug/practice" element={<PracticeSetupPage />} />
                <Route path=":stage/:moduleSlug/topics" element={<TopicExplorerPage />} />
                <Route path=":stage/:moduleSlug/exam" element={<MockExamPage />} />
                <Route path=":stage/:moduleSlug/review" element={<ReviewPage />} />
                <Route path=":stage/:moduleSlug/analytics" element={<AnalyticsPage />} />

                {/* 5. Stage-Level Tools */}
                <Route path=":stage/practice" element={<PracticeSetupPage />} />
                <Route path=":stage/practice/linux" element={<PracticeSetupPage />} />
                <Route path=":stage/practice/windows" element={<PracticeSetupPage />} />
                <Route path=":stage/practice/cross-platform" element={<PracticeSetupPage />} />
                <Route path=":stage/practice/ndc" element={<PracticeSetupPage />} />
                <Route path=":stage/practice/compliance-audit" element={<PracticeSetupPage />} />
                <Route path=":stage/practice/security-concepts" element={<PracticeSetupPage />} />
                <Route path=":stage/practice/cyber-forensics" element={<PracticeSetupPage />} />
                <Route path=":stage/practice/pki" element={<PracticeSetupPage />} />
                <Route path=":stage/topics" element={<TopicExplorerPage />} />
                <Route path=":stage/exam" element={<MockExamPage />} />
                <Route path=":stage/quiz/:quizId" element={<ActiveQuizPage />} />
                <Route path=":stage/results/:attemptId" element={<ResultsPage />} />
                <Route path=":stage/review" element={<ReviewPage />} />
                <Route path=":stage/analytics" element={<AnalyticsPage />} />
                <Route path=":stage/question-bank" element={<QuestionBankPage />} />

                {/* 6. Root-Level Direct Tool Routes (Backwards Compatibility) */}
                <Route path="practice" element={<PracticeSetupPage />} />
                <Route path="practice/linux" element={<PracticeSetupPage />} />
                <Route path="practice/windows" element={<PracticeSetupPage />} />
                <Route path="practice/cross-platform" element={<PracticeSetupPage />} />
                <Route path="practice/ndc" element={<PracticeSetupPage />} />
                <Route path="practice/compliance-audit" element={<PracticeSetupPage />} />
                <Route path="practice/security-concepts" element={<PracticeSetupPage />} />
                <Route path="practice/cyber-forensics" element={<PracticeSetupPage />} />
                <Route path="practice/pki" element={<PracticeSetupPage />} />
                <Route path="topics" element={<TopicExplorerPage />} />
                <Route path="exam" element={<MockExamPage />} />
                <Route path="quiz/:quizId" element={<ActiveQuizPage />} />
                <Route path="results/:attemptId" element={<ResultsPage />} />
                <Route path="review" element={<ReviewPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="question-bank" element={<QuestionBankPage />} />
                <Route path="settings" element={<SettingsPage />} />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
