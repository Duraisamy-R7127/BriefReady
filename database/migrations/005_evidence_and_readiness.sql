-- Migration 005: Evidence-Based Verification, Requirement History & Priority Questions
-- Run in Supabase SQL Editor after 004_architecture_correction.sql

ALTER TABLE public.requirements
  ADD COLUMN IF NOT EXISTS original_quote TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('verified', 'unsupported', 'unverified', 'human_confirmed')),
  ADD COLUMN IF NOT EXISTS confidence_score NUMERIC(4,2) NOT NULL DEFAULT 0.0;

ALTER TABLE public.clarification_questions
  DROP CONSTRAINT IF EXISTS clarification_questions_priority_check;
ALTER TABLE public.clarification_questions
  ADD CONSTRAINT clarification_questions_priority_check
  CHECK (priority IN ('critical', 'important', 'optional', 'high', 'medium', 'low'));

CREATE TABLE IF NOT EXISTS public.requirement_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  requirement_id UUID NOT NULL REFERENCES public.requirements(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  previous_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  change_reason TEXT DEFAULT '',
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_requirement_history_req_id ON public.requirement_history(requirement_id);
CREATE INDEX IF NOT EXISTS idx_requirement_history_project_id ON public.requirement_history(project_id);

ALTER TABLE public.requirement_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Project access for requirement history" ON public.requirement_history
  FOR ALL USING (public.has_project_access(project_id));
