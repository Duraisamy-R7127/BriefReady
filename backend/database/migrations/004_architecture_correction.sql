-- Migration 004: Architecture Correction (Messages, Submission Acceptance, Client Intake Fields)
-- Run in Supabase SQL Editor after 003_rbac_and_developer_portal.sql

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS problem_statement TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS known_features TEXT DEFAULT '';

ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS client_status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (client_status IN ('pending_review', 'accepted', 'corrections_requested')),
  ADD COLUMN IF NOT EXISTS client_feedback TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.project_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL,
  message_text TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_project_messages_project_id ON public.project_messages(project_id);

ALTER TABLE public.project_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Project members access messages" ON public.project_messages
  FOR ALL USING (public.has_project_access(project_id));
