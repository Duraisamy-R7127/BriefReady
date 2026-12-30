from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, EmailStr, Field, HttpUrl


# --- Auth & Profile ---
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    role: str = Field(default="client", pattern="^(client|developer)$")
    company: str = ""
    job_title: str = ""
    phone: str = ""
    skills: List[str] = []
    experience_level: str = "intermediate"
    tech_expertise: List[str] = []


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    email: Optional[EmailStr] = None
    company: Optional[str] = None
    job_title: Optional[str] = None
    theme_preference: Optional[str] = Field(default=None, pattern="^(light|dark)$")
    email_notifications: Optional[bool] = None
    phone: Optional[str] = None
    skills: Optional[List[str]] = None
    experience_level: Optional[str] = None
    tech_expertise: Optional[List[str]] = None
    portfolio_url: Optional[str] = None
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    bio: Optional[str] = None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=8, max_length=128)


class ProfileOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    company: str
    job_title: str
    avatar_url: str
    theme_preference: str
    email_notifications: bool
    phone: str = ""
    skills: List[str] = []
    experience_level: str = "intermediate"
    tech_expertise: List[str] = []
    portfolio_url: str = ""
    github_url: str = ""
    linkedin_url: str = ""
    bio: str = ""
    created_at: datetime

    class Config:
        from_attributes = True


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: ProfileOut


# --- Projects ---
class ProjectCreate(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    description: str = ""
    category: str = "Web Application"
    target_audience: str = ""
    client_name: str = ""
    client_email: str = ""
    target_deadline: Optional[date] = None
    is_open_for_developers: bool = False
    priority: str = "medium"
    required_skills: List[str] = []
    tech_preferences: List[str] = []
    estimated_budget: Optional[float] = None
    problem_statement: str = ""
    known_features: str = ""
    objectives: str = ""


class ProjectUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=255)
    description: Optional[str] = None
    category: Optional[str] = None
    target_audience: Optional[str] = None
    client_name: Optional[str] = None
    client_email: Optional[str] = None
    status: Optional[str] = None
    progress_percent: Optional[int] = Field(default=None, ge=0, le=100)
    target_deadline: Optional[date] = None
    is_open_for_developers: Optional[bool] = None
    priority: Optional[str] = None
    required_skills: Optional[List[str]] = None
    tech_preferences: Optional[List[str]] = None
    estimated_budget: Optional[float] = None
    start_date: Optional[date] = None


class ProjectOut(BaseModel):
    id: str
    owner_id: str
    assigned_developer_id: Optional[str] = None
    title: str
    description: str
    category: str
    target_audience: str
    client_name: str
    client_email: str
    status: str
    progress_percent: int
    target_deadline: Optional[date]
    is_open_for_developers: bool = False
    priority: str = "medium"
    required_skills: List[str] = []
    tech_preferences: List[str] = []
    estimated_budget: Optional[float] = None
    start_date: Optional[date] = None
    problem_statement: str = ""
    known_features: str = ""
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# --- Requests & AI Analysis ---
class ProjectRequestCreate(BaseModel):
    raw_text: str = Field(min_length=10, max_length=50000)
    objectives: str = ""
    source_type: str = "text"


class AnalyzedRequirementItem(BaseModel):
    title: str
    description: str
    req_type: str = "functional"
    classification: str = "unclear"
    priority: str = "medium"
    ai_rationale: str = ""
    original_quote: str = ""
    confidence_score: float = 0.75
    verification_status: str = "unverified"


class AIAnalysisStructuredOutput(BaseModel):
    objectives: List[str] = []
    functional_requirements: List[AnalyzedRequirementItem] = []
    non_functional_requirements: List[AnalyzedRequirementItem] = []
    user_roles: List[str] = []
    modules: List[str] = []
    constraints: List[str] = []
    dependencies: List[str] = []
    technical_expectations: List[str] = []
    security_needs: List[str] = []
    deliverables: List[str] = []
    missing_areas: List[str] = []
    clarification_questions: List[Dict[str, str]] = []


# --- Requirements ---
class RequirementCreate(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    description: str = Field(min_length=3)
    req_type: str = "functional"
    classification: str = "confirmed"
    priority: str = "medium"


class RequirementUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    req_type: Optional[str] = None
    classification: Optional[str] = None
    priority: Optional[str] = None
    is_confirmed_by_human: Optional[bool] = None
    original_quote: Optional[str] = None
    verification_status: Optional[str] = None
    change_reason: str = "Manual requirement update"


# --- Questions & Responses ---
class QuestionCreate(BaseModel):
    question_text: str = Field(min_length=5)
    context_reason: str = ""
    category: str = "general"
    priority: str = "medium"
    requirement_id: Optional[str] = None


class QuestionUpdate(BaseModel):
    question_text: Optional[str] = None
    context_reason: Optional[str] = None
    category: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None


class ClientResponseCreate(BaseModel):
    responder_name: str = "Client"
    response_text: str = Field(min_length=1)


# --- Project Brief ---
class BriefUpdate(BaseModel):
    executive_summary: Optional[str] = None
    problem_statement: Optional[str] = None
    objectives: Optional[List[str]] = None
    scope: Optional[str] = None
    functional_requirements: Optional[List[str]] = None
    non_functional_requirements: Optional[List[str]] = None
    user_roles: Optional[List[str]] = None
    modules: Optional[List[str]] = None
    technology_suggestions: Optional[List[str]] = None
    assumptions: Optional[List[str]] = None
    constraints: Optional[List[str]] = None
    risks: Optional[List[str]] = None
    deliverables: Optional[List[str]] = None
    acceptance_criteria: Optional[List[str]] = None
    change_note: str = "Manual brief update"


# --- Approvals ---
class ApprovalCreate(BaseModel):
    reviewer_name: str = ""
    reviewer_email: str = ""


class ApprovalDecision(BaseModel):
    status: str = Field(pattern="^(approved|changes_requested|rejected)$")
    reviewer_name: str = Field(min_length=2)
    reviewer_email: str = ""
    decision_note: str = ""


class ApprovalCommentCreate(BaseModel):
    author_name: str = Field(min_length=2)
    author_role: str = "client"
    section_ref: str = "general"
    comment_text: str = Field(min_length=2)


# --- Planning & Tasks ---
class MilestoneCreate(BaseModel):
    title: str = Field(min_length=2)
    description: str = ""
    phase_name: str = "Phase 1"
    due_date: Optional[date] = None
    deliverables: List[str] = []
    status: str = "planned"


class MilestoneUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    phase_name: Optional[str] = None
    due_date: Optional[date] = None
    deliverables: Optional[List[str]] = None
    status: Optional[str] = None


class TaskCreate(BaseModel):
    title: str = Field(min_length=2)
    description: str = ""
    phase_name: str = "Development"
    status: str = "todo"
    priority: str = "medium"
    assignee_name: str = ""
    due_date: Optional[date] = None
    estimated_hours: float = 0.0
    progress_percent: int = Field(default=0, ge=0, le=100)
    milestone_id: Optional[str] = None
    dependencies: List[str] = []
    team_notes: str = ""


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    phase_name: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    assignee_name: Optional[str] = None
    due_date: Optional[date] = None
    estimated_hours: Optional[float] = None
    progress_percent: Optional[int] = Field(default=None, ge=0, le=100)
    milestone_id: Optional[str] = None
    dependencies: Optional[List[str]] = None
    team_notes: Optional[str] = None


# --- Scope Change ---
class ScopeChangeAnalyzeRequest(BaseModel):
    new_request_text: str = Field(min_length=10)


class ScopeChangeDecision(BaseModel):
    approval_status: str = Field(pattern="^(approved|rejected)$")
    approved_by: str = Field(min_length=2)


# --- Budget ---
class BudgetEstimateInput(BaseModel):
    feature_count: Optional[int] = Field(default=None, ge=1)
    complexity: str = Field(default="medium", pattern="^(low|medium|high|enterprise)$")
    estimated_hours: Optional[float] = Field(default=None, ge=1)
    technology_stack: List[str] = []
    integration_count: int = Field(default=1, ge=0)
    team_size: int = Field(default=2, ge=1, le=50)
    hourly_rate: float = Field(default=65.0, ge=5.0, le=1000.0)
    currency: str = "USD"
    notes: str = "Approximate estimate only. Not a guaranteed quotation."


# --- Meetings ---
class MeetingCreate(BaseModel):
    title: str = Field(min_length=2)
    meeting_date: Optional[date] = None
    transcript_text: str = Field(min_length=15)


# --- Learning Guide ---
class LearningGenerateRequest(BaseModel):
    skill_level: str = Field(default="beginner", pattern="^(beginner|intermediate|advanced)$")


class LearningDoubtRequest(BaseModel):
    question: str = Field(min_length=4)
    step_title: str = ""


class LearningProgressUpdate(BaseModel):
    step_index: int = Field(ge=0)
    completed: bool
    notes: str = ""


# --- Submission ---
class SubmissionUpsert(BaseModel):
    live_website_url: str = ""
    github_repo_url: str = ""
    demo_video_url: str = ""
    documentation_url: str = ""
    team_details: List[Dict[str, str]] = []
    submission_notes: str = ""


# --- Workspace: Support & Team Management ---
class SupportRequestCreate(BaseModel):
    subject: str = Field(min_length=3, max_length=255)
    category: str = Field(default="general", max_length=64)
    message: str = Field(min_length=10, max_length=5000)


class TeamInviteCreate(BaseModel):
    email: EmailStr
    role: str = Field(default="developer", pattern="^(owner|developer|client|viewer)$")


class TeamMemberRoleUpdate(BaseModel):
    role: str = Field(pattern="^(owner|developer|client|viewer)$")


class TimeEntryCreate(BaseModel):
    task_id: Optional[str] = None
    hours: float = Field(gt=0, le=24)
    description: str = ""
    logged_date: Optional[date] = None


class AssignmentAction(BaseModel):
    note: str = ""


class ProjectMessageCreate(BaseModel):
    message_text: str = Field(min_length=1, max_length=4000)


class SubmissionClientDecision(BaseModel):
    decision: str = Field(pattern="^(accepted|corrections_requested)$")
    feedback: str = ""
