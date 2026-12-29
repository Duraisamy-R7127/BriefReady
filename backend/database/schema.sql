-- ============================================================================
-- BRIEFREADY - Complete Supabase PostgreSQL Database Schema
-- ============================================================================
-- Includes all 23 core tables, foreign keys, indexes, constraints,
-- updated_at triggers, and Row Level Security (RLS) policies.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper function for automatic updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'developer', 'client', 'admin')),
  company TEXT DEFAULT '',
  job_title TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
  theme_preference TEXT NOT NULL DEFAULT 'light' CHECK (theme_preference IN ('light', 'dark')),
  email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. PROJECTS
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Web Application',
  target_audience TEXT DEFAULT '',
  client_name TEXT DEFAULT '',
  client_email TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'analyzing', 'clarifying', 'brief_ready', 'in_review', 'approved', 'in_development', 'completed', 'archived')
  ),
  progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
  target_deadline DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_projects_owner_id ON public.projects(owner_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);

-- 3. PROJECT MEMBERS
CREATE TABLE IF NOT EXISTS public.project_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'collaborator' CHECK (member_role IN ('owner', 'collaborator', 'viewer', 'client')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(project_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_project_members_project_id ON public.project_members(project_id);
CREATE INDEX IF NOT EXISTS idx_project_members_user_id ON public.project_members(user_id);

-- 4. PROJECT REQUESTS
CREATE TABLE IF NOT EXISTS public.project_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  submitted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  raw_text TEXT NOT NULL,
  objectives TEXT DEFAULT '',
  source_type TEXT NOT NULL DEFAULT 'text' CHECK (source_type IN ('text', 'file', 'voice', 'mixed')),
  attachment_names JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachment_paths JSONB NOT NULL DEFAULT '[]'::jsonb,
  extracted_text TEXT DEFAULT '',
  analysis_status TEXT NOT NULL DEFAULT 'pending' CHECK (analysis_status IN ('pending', 'processing', 'completed', 'failed')),
  analysis_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_mode TEXT NOT NULL DEFAULT 'gemini' CHECK (ai_mode IN ('gemini', 'demo')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_project_requests_project_id ON public.project_requests(project_id);

-- 5. REQUIREMENTS
CREATE TABLE IF NOT EXISTS public.requirements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  request_id UUID REFERENCES public.project_requests(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  req_type TEXT NOT NULL DEFAULT 'functional' CHECK (
    req_type IN ('functional', 'non_functional', 'objective', 'user_role', 'module', 'constraint', 'dependency', 'technical', 'security', 'deliverable')
  ),
  classification TEXT NOT NULL DEFAULT 'unclear' CHECK (classification IN ('confirmed', 'unclear', 'missing', 'rejected')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical', 'high', 'medium', 'low')),
  source TEXT NOT NULL DEFAULT 'ai_extracted' CHECK (source IN ('ai_extracted', 'client_stated', 'user_added', 'meeting', 'scope_change')),
  ai_rationale TEXT DEFAULT '',
  is_confirmed_by_human BOOLEAN NOT NULL DEFAULT FALSE,
  embedding_vector JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_requirements_project_id ON public.requirements(project_id);
CREATE INDEX IF NOT EXISTS idx_requirements_classification ON public.requirements(classification);

-- 6. CLARIFICATION QUESTIONS
CREATE TABLE IF NOT EXISTS public.clarification_questions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  requirement_id UUID REFERENCES public.requirements(id) ON DELETE SET NULL,
  question_text TEXT NOT NULL,
  context_reason TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'general',
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered', 'dismissed')),
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_clarification_questions_project_id ON public.clarification_questions(project_id);

-- 7. CLIENT RESPONSES
CREATE TABLE IF NOT EXISTS public.client_responses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  question_id UUID NOT NULL REFERENCES public.clarification_questions(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  responder_name TEXT NOT NULL DEFAULT 'Client',
  response_text TEXT NOT NULL,
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_client_responses_question_id ON public.client_responses(question_id);

-- 8. PROJECT BRIEFS
CREATE TABLE IF NOT EXISTS public.project_briefs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID UNIQUE NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  current_version INTEGER NOT NULL DEFAULT 1,
  executive_summary TEXT DEFAULT '',
  problem_statement TEXT DEFAULT '',
  objectives JSONB NOT NULL DEFAULT '[]'::jsonb,
  scope TEXT DEFAULT '',
  functional_requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  non_functional_requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  user_roles JSONB NOT NULL DEFAULT '[]'::jsonb,
  modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  technology_suggestions JSONB NOT NULL DEFAULT '[]'::jsonb,
  assumptions JSONB NOT NULL DEFAULT '[]'::jsonb,
  constraints JSONB NOT NULL DEFAULT '[]'::jsonb,
  risks JSONB NOT NULL DEFAULT '[]'::jsonb,
  deliverables JSONB NOT NULL DEFAULT '[]'::jsonb,
  acceptance_criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
  share_token TEXT UNIQUE,
  ai_mode TEXT NOT NULL DEFAULT 'gemini' CHECK (ai_mode IN ('gemini', 'demo')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. BRIEF VERSIONS
CREATE TABLE IF NOT EXISTS public.brief_versions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brief_id UUID NOT NULL REFERENCES public.project_briefs(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  snapshot JSONB NOT NULL,
  change_note TEXT DEFAULT 'Initial version',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_brief_versions_brief_id ON public.brief_versions(brief_id);

-- 10. APPROVALS
CREATE TABLE IF NOT EXISTS public.approvals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  brief_id UUID NOT NULL REFERENCES public.project_briefs(id) ON DELETE CASCADE,
  brief_version INTEGER NOT NULL DEFAULT 1,
  share_token TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'changes_requested', 'approved', 'rejected')),
  reviewer_name TEXT DEFAULT '',
  reviewer_email TEXT DEFAULT '',
  decision_note TEXT DEFAULT '',
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_approvals_project_id ON public.approvals(project_id);
CREATE INDEX IF NOT EXISTS idx_approvals_share_token ON public.approvals(share_token);

-- 11. APPROVAL COMMENTS
CREATE TABLE IF NOT EXISTS public.approval_comments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  approval_id UUID NOT NULL REFERENCES public.approvals(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL DEFAULT 'client',
  section_ref TEXT DEFAULT 'general',
  comment_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. MILESTONES
CREATE TABLE IF NOT EXISTS public.milestones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  phase_name TEXT DEFAULT 'Phase 1',
  due_date DATE,
  deliverables JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'completed', 'delayed')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_milestones_project_id ON public.milestones(project_id);

-- 13. PROJECT TASKS
CREATE TABLE IF NOT EXISTS public.project_tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  milestone_id UUID REFERENCES public.milestones(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  phase_name TEXT DEFAULT 'Development',
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'completed')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical', 'high', 'medium', 'low')),
  assignee_name TEXT DEFAULT '',
  due_date DATE,
  estimated_hours NUMERIC(8,2) NOT NULL DEFAULT 0,
  progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
  dependencies JSONB NOT NULL DEFAULT '[]'::jsonb,
  team_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_project_tasks_project_id ON public.project_tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_project_tasks_status ON public.project_tasks(status);

-- 14. SCOPE CHANGES
CREATE TABLE IF NOT EXISTS public.scope_changes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  new_request_text TEXT NOT NULL,
  new_requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  modified_requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  removed_requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  duplicate_requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  conflicts JSONB NOT NULL DEFAULT '[]'::jsonb,
  timeline_impact TEXT DEFAULT '',
  budget_impact TEXT DEFAULT '',
  effort_impact TEXT DEFAULT '',
  dependency_impact TEXT DEFAULT '',
  change_proposal TEXT DEFAULT '',
  approval_status TEXT NOT NULL DEFAULT 'pending_client_approval' CHECK (
    approval_status IN ('pending_client_approval', 'approved', 'rejected')
  ),
  approved_by TEXT DEFAULT '',
  approved_at TIMESTAMPTZ,
  ai_mode TEXT NOT NULL DEFAULT 'gemini' CHECK (ai_mode IN ('gemini', 'demo')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_scope_changes_project_id ON public.scope_changes(project_id);

-- 15. BUDGET ESTIMATES
CREATE TABLE IF NOT EXISTS public.budget_estimates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  feature_count INTEGER NOT NULL DEFAULT 0,
  complexity TEXT NOT NULL DEFAULT 'medium' CHECK (complexity IN ('low', 'medium', 'high', 'enterprise')),
  estimated_hours NUMERIC(10,2) NOT NULL DEFAULT 0,
  technology_stack JSONB NOT NULL DEFAULT '[]'::jsonb,
  integration_count INTEGER NOT NULL DEFAULT 0,
  team_size INTEGER NOT NULL DEFAULT 2,
  hourly_rate NUMERIC(10,2) NOT NULL DEFAULT 65.00,
  currency TEXT NOT NULL DEFAULT 'USD',
  breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_estimated_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes TEXT DEFAULT 'Approximate estimate only. Not a guaranteed quotation.',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_budget_estimates_project_id ON public.budget_estimates(project_id);

-- 16. MEETING RECORDS
CREATE TABLE IF NOT EXISTS public.meeting_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  meeting_date DATE,
  transcript_text TEXT NOT NULL,
  summary TEXT DEFAULT '',
  decisions JSONB NOT NULL DEFAULT '[]'::jsonb,
  new_requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  pending_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_mode TEXT NOT NULL DEFAULT 'gemini' CHECK (ai_mode IN ('gemini', 'demo')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_meeting_records_project_id ON public.meeting_records(project_id);

-- 17. MEETING ACTION ITEMS
CREATE TABLE IF NOT EXISTS public.meeting_action_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  meeting_id UUID NOT NULL REFERENCES public.meeting_records(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  owner_name TEXT DEFAULT '',
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'saved_to_tasks', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. SIMILARITY RESULTS
CREATE TABLE IF NOT EXISTS public.similarity_results (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  requirement_a_id UUID REFERENCES public.requirements(id) ON DELETE CASCADE,
  requirement_b_id UUID REFERENCES public.requirements(id) ON DELETE CASCADE,
  similarity_score NUMERIC(5,4) NOT NULL,
  match_type TEXT NOT NULL CHECK (match_type IN ('exact_duplicate', 'similar', 'overlapping', 'potential_conflict')),
  explanation TEXT NOT NULL,
  reviewed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_similarity_results_project_id ON public.similarity_results(project_id);

-- 19. LEARNING ROADMAPS
CREATE TABLE IF NOT EXISTS public.learning_roadmaps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  skill_level TEXT NOT NULL DEFAULT 'beginner',
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_mode TEXT NOT NULL DEFAULT 'gemini' CHECK (ai_mode IN ('gemini', 'demo')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_learning_roadmaps_project_id ON public.learning_roadmaps(project_id);

-- 20. LEARNING PROGRESS
CREATE TABLE IF NOT EXISTS public.learning_progress (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  roadmap_id UUID NOT NULL REFERENCES public.learning_roadmaps(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  step_index INTEGER NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(roadmap_id, user_id, step_index)
);

-- 21. SUBMISSIONS
CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID UNIQUE NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  live_website_url TEXT DEFAULT '',
  github_repo_url TEXT DEFAULT '',
  source_zip_path TEXT DEFAULT '',
  project_pdf_path TEXT DEFAULT '',
  ppt_path TEXT DEFAULT '',
  demo_video_url TEXT DEFAULT '',
  documentation_url TEXT DEFAULT '',
  team_details JSONB NOT NULL DEFAULT '[]'::jsonb,
  submission_notes TEXT DEFAULT '',
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'info',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  link_path TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);

-- 23. ACTIVITY LOGS
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT DEFAULT '',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_activity_logs_project_id ON public.activity_logs(project_id);

-- Attach updated_at triggers to all tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles','projects','project_members','project_requests','requirements',
    'clarification_questions','client_responses','project_briefs','brief_versions',
    'approvals','approval_comments','milestones','project_tasks','scope_changes',
    'budget_estimates','meeting_records','meeting_action_items','similarity_results',
    'learning_roadmaps','learning_progress','submissions','notifications','activity_logs'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', tbl, tbl);
  END LOOP;
END $$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clarification_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_briefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brief_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scope_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_action_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.similarity_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_roadmaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Ownership helper function
CREATE OR REPLACE FUNCTION public.has_project_access(p_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.projects WHERE id = p_id AND owner_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.project_members WHERE project_id = p_id AND user_id = auth.uid()
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (id = auth.uid());

CREATE POLICY "Project owners and members can view projects" ON public.projects FOR SELECT USING (public.has_project_access(id));
CREATE POLICY "Users can create projects" ON public.projects FOR INSERT WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners can update projects" ON public.projects FOR UPDATE USING (owner_id = auth.uid());
CREATE POLICY "Owners can delete projects" ON public.projects FOR DELETE USING (owner_id = auth.uid());

CREATE POLICY "Project access for members" ON public.project_members FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for requests" ON public.project_requests FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for requirements" ON public.requirements FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for questions" ON public.clarification_questions FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for responses" ON public.client_responses FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for briefs" ON public.project_briefs FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for brief versions" ON public.brief_versions FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for approvals" ON public.approvals FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for approval comments" ON public.approval_comments FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for milestones" ON public.milestones FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for tasks" ON public.project_tasks FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for scope changes" ON public.scope_changes FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for budget" ON public.budget_estimates FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for meetings" ON public.meeting_records FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for meeting items" ON public.meeting_action_items FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for similarity" ON public.similarity_results FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Project access for learning" ON public.learning_roadmaps FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Users manage own learning progress" ON public.learning_progress FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Project access for submissions" ON public.submissions FOR ALL USING (public.has_project_access(project_id));
CREATE POLICY "Users manage own notifications" ON public.notifications FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Project access for activity logs" ON public.activity_logs FOR ALL USING (public.has_project_access(project_id));
