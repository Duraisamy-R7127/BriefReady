import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { PublicLayout } from './layouts/PublicLayout';
import { AppLayout } from './layouts/AppLayout';

import { LandingPage } from './pages/public/LandingPage';
import {
  FeaturesPage,
  HowItWorksPage,
  PricingPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/public/MarketingPages';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/public/AuthPages';
import {
  DeveloperLandingPage,
  DeveloperLoginPage,
  DeveloperRegisterPage,
} from './pages/public/DeveloperAuthPages';
import { DashboardPage } from './pages/app/DashboardPage';
import { DeveloperDashboardPage } from './pages/developer/DeveloperDashboardPage';
import {
  AvailableProjectsPage,
  ProjectRequestsPage,
} from './pages/developer/AvailableAndRequestsPages';
import {
  CompletedProjectsPage,
  MilestonesPage,
  ProjectReportsPage,
  TaskManagementPage,
  TimeTrackingPage,
} from './pages/developer/DeveloperToolsPages';
import { CreateProjectPage, ProjectsListPage } from './pages/app/ProjectsPages';
import { AIAnalysisPage, ProjectRequestPage } from './pages/app/RequestAndAnalysisPages';
import { ClassificationPage, ClientQuestionsPage } from './pages/app/ClassificationAndQuestionsPages';
import {
  ClientApprovalPage,
  PdfDocumentsPage,
  ProjectBriefPage,
  PublicClientReviewPage,
} from './pages/app/BriefAndApprovalPages';
import {
  ClientProjectProgressPage,
  DevelopmentWorkspacePage,
  ProjectPlanningPage,
} from './pages/app/PlanningAndWorkspacePages';
import { BudgetEstimatorPage, ScopeChangeDetectorPage } from './pages/app/ScopeAndBudgetPages';
import { MeetingAssistantPage, VoiceToRequirementPage } from './pages/app/VoiceAndMeetingPages';
import { LearningGuidePage, SimilarityCheckerPage } from './pages/app/SimilarityAndLearningPages';
import {
  FinalSubmissionPortalPage,
  NotificationsPage,
  SettingsAndProfilePage,
} from './pages/app/SubmissionAndAccountPages';
import { ActivityHistoryPage } from './pages/app/ActivityHistoryPage';
import { HelpSupportPage } from './pages/app/HelpSupportPage';
import { TeamManagementPage } from './pages/app/TeamManagementPage';
import { MessagesPage } from './pages/app/MessagesPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ivory dark:bg-darkBg text-sm text-mutedOlive">
        Loading workspace...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const DeveloperRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/developer/login" replace />;
  if (user.role === 'client') return <Navigate to="/app/dashboard" replace />;
  return <>{children}</>;
};

const ClientRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'developer') return <Navigate to="/developer/dashboard" replace />;
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/features" element={<FeaturesPage />} />
                  <Route path="/how-it-works" element={<HowItWorksPage />} />
                  <Route path="/pricing" element={<PricingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/developer" element={<DeveloperLandingPage />} />
                  <Route path="/developer/login" element={<DeveloperLoginPage />} />
                  <Route path="/developer/register" element={<DeveloperRegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/privacy" element={<PrivacyPolicyPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/review/:shareToken" element={<PublicClientReviewPage />} />
                </Route>

                <Route
                  path="/developer/dashboard"
                  element={
                    <DeveloperRoute>
                      <AppLayout />
                    </DeveloperRoute>
                  }
                >
                  <Route index element={<DeveloperDashboardPage />} />
                </Route>

                <Route
                  path="/client/projects/:projectId/progress"
                  element={
                    <ClientRoute>
                      <AppLayout />
                    </ClientRoute>
                  }
                >
                  <Route index element={<ClientProjectProgressPage />} />
                </Route>

                {/* Protected Authenticated App */}
                <Route
                  path="/app"
                  element={
                    <ProtectedRoute>
                      <AppLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="/app/dashboard" replace />} />
                  <Route path="dashboard" element={<ClientRoute><DashboardPage /></ClientRoute>} />
                  <Route path="developer/dashboard" element={<DeveloperRoute><DeveloperDashboardPage /></DeveloperRoute>} />
                  <Route path="available-projects" element={<DeveloperRoute><AvailableProjectsPage /></DeveloperRoute>} />
                  <Route path="project-requests" element={<DeveloperRoute><ProjectRequestsPage /></DeveloperRoute>} />
                  <Route path="tasks" element={<DeveloperRoute><TaskManagementPage /></DeveloperRoute>} />
                  <Route path="milestones" element={<DeveloperRoute><MilestonesPage /></DeveloperRoute>} />
                  <Route path="completed-projects" element={<DeveloperRoute><CompletedProjectsPage /></DeveloperRoute>} />
                  <Route path="reports" element={<DeveloperRoute><ProjectReportsPage /></DeveloperRoute>} />
                  <Route path="projects" element={<ProjectsListPage />} />
                  <Route path="projects/new" element={<ClientRoute><CreateProjectPage /></ClientRoute>} />
                  <Route path="messages" element={<MessagesPage />} />

                  <Route path="projects/:projectId/request" element={<ProjectRequestPage />} />
                  <Route path="projects/:projectId/analysis" element={<AIAnalysisPage />} />
                  <Route path="projects/:projectId/classification" element={<ClassificationPage />} />
                  <Route path="projects/:projectId/questions" element={<ClientQuestionsPage />} />
                  <Route path="projects/:projectId/brief" element={<ProjectBriefPage />} />
                  <Route path="projects/:projectId/pdf" element={<PdfDocumentsPage />} />
                  <Route path="projects/:projectId/approvals" element={<ClientApprovalPage />} />
                  <Route path="projects/:projectId/planning" element={<ProjectPlanningPage />} />
                  <Route path="projects/:projectId/workspace" element={<DeveloperRoute><DevelopmentWorkspacePage /></DeveloperRoute>} />
                  <Route path="projects/:projectId/tasks" element={<DeveloperRoute><TaskManagementPage /></DeveloperRoute>} />
                  <Route path="projects/:projectId/milestones" element={<MilestonesPage />} />
                  <Route path="projects/:projectId/time-tracking" element={<DeveloperRoute><TimeTrackingPage /></DeveloperRoute>} />
                  <Route path="projects/:projectId/scope-changes" element={<ScopeChangeDetectorPage />} />
                  <Route path="projects/:projectId/budget" element={<BudgetEstimatorPage />} />
                  <Route path="projects/:projectId/voice" element={<VoiceToRequirementPage />} />
                  <Route path="projects/:projectId/meetings" element={<MeetingAssistantPage />} />
                  <Route path="projects/:projectId/similarity" element={<SimilarityCheckerPage />} />
                  <Route path="projects/:projectId/learning-guide" element={<LearningGuidePage />} />
                  <Route path="projects/:projectId/submission" element={<FinalSubmissionPortalPage />} />
                  <Route path="projects/:projectId/messages" element={<MessagesPage />} />

                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="activity" element={<ActivityHistoryPage />} />
                  <Route path="teams" element={<TeamManagementPage />} />
                  <Route path="support" element={<HelpSupportPage />} />
                  <Route path="settings" element={<SettingsAndProfilePage mode="settings" />} />
                  <Route path="profile" element={<SettingsAndProfilePage mode="profile" />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
