export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: string;
  company: string;
  job_title: string;
  avatar_url: string;
  theme_preference: 'light' | 'dark';
  email_notifications: boolean;
  phone?: string;
  skills?: string[];
  experience_level?: string;
  tech_expertise?: string[];
  portfolio_url?: string;
  github_url?: string;
  linkedin_url?: string;
  bio?: string;
  created_at: string;
}

export interface Project {
  id: string;
  owner_id: string;
  assigned_developer_id?: string | null;
  title: string;
  description: string;
  category: string;
  target_audience: string;
  client_name: string;
  client_email: string;
  status: string;
  progress_percent: number;
  target_deadline: string | null;
  is_open_for_developers?: boolean;
  priority?: string;
  required_skills?: string[];
  tech_preferences?: string[];
  estimated_budget?: number | null;
  start_date?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RequirementItem {
  id: string;
  project_id: string;
  request_id: string | null;
  title: string;
  description: string;
  req_type: string;
  classification: 'confirmed' | 'unclear' | 'missing' | 'rejected';
  priority: 'critical' | 'high' | 'medium' | 'low';
  source: string;
  ai_rationale: string;
  is_confirmed_by_human: boolean;
  original_quote?: string;
  verification_status?: 'verified' | 'unsupported' | 'unverified' | 'human_confirmed';
  confidence_score?: number;
  created_at: string;
}

export interface ClarificationQuestion {
  id: string;
  project_id: string;
  requirement_id: string | null;
  requirement_title?: string;
  question_text: string;
  context_reason: string;
  category: string;
  priority: 'critical' | 'important' | 'optional' | 'high' | 'medium' | 'low';
  status: 'open' | 'answered' | 'dismissed';
  is_custom: boolean;
  created_at: string;
  responses: Array<{
    id: string;
    responder_name: string;
    response_text: string;
    created_at: string;
  }>;
}

export interface ProjectBrief {
  id: string;
  project_id: string;
  current_version: number;
  executive_summary: string;
  problem_statement: string;
  objectives: string[];
  scope: string;
  functional_requirements: string[];
  non_functional_requirements: string[];
  user_roles: string[];
  modules: string[];
  technology_suggestions: string[];
  assumptions: string[];
  constraints: string[];
  risks: string[];
  deliverables: string[];
  acceptance_criteria: string[];
  share_token: string | null;
  ai_mode: 'gemini' | 'demo';
  updated_at: string;
}

export interface ProjectTask {
  id: string;
  project_id: string;
  milestone_id: string | null;
  title: string;
  description: string;
  phase_name: string;
  status: 'todo' | 'in_progress' | 'completed';
  priority: 'critical' | 'high' | 'medium' | 'low';
  assignee_name: string;
  due_date: string | null;
  estimated_hours: number;
  progress_percent: number;
  dependencies: string[];
  team_notes: string;
}

export interface Milestone {
  id: string;
  project_id: string;
  title: string;
  description: string;
  phase_name: string;
  due_date: string | null;
  deliverables: string[];
  status: 'planned' | 'in_progress' | 'completed' | 'delayed';
}
