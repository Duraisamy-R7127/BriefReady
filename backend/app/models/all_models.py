import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.database.session import Base


def gen_uuid() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class TimestampMixin:
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)


class Profile(Base, TimestampMixin):
    __tablename__ = "profiles"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(255), nullable=False)
    password_hash = Column(String(255), nullable=True)
    role = Column(String(32), default="owner", nullable=False)
    company = Column(String(255), default="")
    job_title = Column(String(255), default="")
    avatar_url = Column(Text, default="")
    theme_preference = Column(String(16), default="light", nullable=False)
    email_notifications = Column(Boolean, default=True, nullable=False)
    phone = Column(String(40), default="")
    skills = Column(JSON, default=list, nullable=False)
    experience_level = Column(String(32), default="intermediate")
    tech_expertise = Column(JSON, default=list, nullable=False)
    portfolio_url = Column(Text, default="")
    github_url = Column(Text, default="")
    linkedin_url = Column(Text, default="")
    bio = Column(Text, default="")


class Project(Base, TimestampMixin):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    owner_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, default="")
    category = Column(String(120), default="Web Application", nullable=False)
    target_audience = Column(String(255), default="")
    client_name = Column(String(255), default="")
    client_email = Column(String(255), default="")
    status = Column(String(40), default="NEW_REQUEST", nullable=False, index=True)
    progress_percent = Column(Integer, default=0, nullable=False)
    target_deadline = Column(Date, nullable=True)
    assigned_developer_id = Column(String(36), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True, index=True)
    is_open_for_developers = Column(Boolean, default=False, nullable=False)
    priority = Column(String(32), default="medium", nullable=False)
    required_skills = Column(JSON, default=list, nullable=False)
    tech_preferences = Column(JSON, default=list, nullable=False)
    estimated_budget = Column(Float, nullable=True)
    start_date = Column(Date, nullable=True)
    problem_statement = Column(Text, default="")
    known_features = Column(Text, default="")

    owner = relationship("Profile", foreign_keys=[owner_id])


class ProjectMember(Base, TimestampMixin):
    __tablename__ = "project_members"
    __table_args__ = (UniqueConstraint("project_id", "user_id", name="uq_project_member"),)

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    member_role = Column(String(32), default="collaborator", nullable=False)


class ProjectRequest(Base, TimestampMixin):
    __tablename__ = "project_requests"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    submitted_by = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    raw_text = Column(Text, nullable=False)
    objectives = Column(Text, default="")
    source_type = Column(String(32), default="text", nullable=False)
    attachment_names = Column(JSON, default=list, nullable=False)
    attachment_paths = Column(JSON, default=list, nullable=False)
    extracted_text = Column(Text, default="")
    analysis_status = Column(String(32), default="pending", nullable=False)
    analysis_summary = Column(JSON, default=dict, nullable=False)
    ai_mode = Column(String(16), default="demo", nullable=False)


class Requirement(Base, TimestampMixin):
    __tablename__ = "requirements"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    request_id = Column(String(36), ForeignKey("project_requests.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    req_type = Column(String(40), default="functional", nullable=False)
    classification = Column(String(32), default="unclear", nullable=False, index=True)
    priority = Column(String(32), default="medium", nullable=False)
    source = Column(String(32), default="ai_extracted", nullable=False)
    ai_rationale = Column(Text, default="")
    is_confirmed_by_human = Column(Boolean, default=False, nullable=False)
    original_quote = Column(Text, default="")
    verification_status = Column(String(32), default="unverified", nullable=False)
    confidence_score = Column(Float, default=0.0, nullable=False)
    embedding_vector = Column(JSON, nullable=True)


class RequirementHistory(Base):
    __tablename__ = "requirement_history"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    requirement_id = Column(String(36), ForeignKey("requirements.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    previous_value = Column(JSON, default=dict, nullable=False)
    updated_value = Column(JSON, default=dict, nullable=False)
    change_reason = Column(Text, default="")
    changed_by = Column(String(36), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True)
    changed_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)


class ClarificationQuestion(Base, TimestampMixin):
    __tablename__ = "clarification_questions"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    requirement_id = Column(String(36), ForeignKey("requirements.id", ondelete="SET NULL"), nullable=True)
    question_text = Column(Text, nullable=False)
    context_reason = Column(Text, default="")
    category = Column(String(64), default="general", nullable=False)
    priority = Column(String(16), default="medium", nullable=False)
    status = Column(String(32), default="open", nullable=False)
    is_custom = Column(Boolean, default=False, nullable=False)


class ClientResponse(Base, TimestampMixin):
    __tablename__ = "client_responses"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    question_id = Column(String(36), ForeignKey("clarification_questions.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    responder_name = Column(String(255), default="Client", nullable=False)
    response_text = Column(Text, nullable=False)
    recorded_by = Column(String(36), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True)


class ProjectBrief(Base, TimestampMixin):
    __tablename__ = "project_briefs"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), unique=True, nullable=False)
    current_version = Column(Integer, default=1, nullable=False)
    executive_summary = Column(Text, default="")
    problem_statement = Column(Text, default="")
    objectives = Column(JSON, default=list, nullable=False)
    scope = Column(Text, default="")
    functional_requirements = Column(JSON, default=list, nullable=False)
    non_functional_requirements = Column(JSON, default=list, nullable=False)
    user_roles = Column(JSON, default=list, nullable=False)
    modules = Column(JSON, default=list, nullable=False)
    technology_suggestions = Column(JSON, default=list, nullable=False)
    assumptions = Column(JSON, default=list, nullable=False)
    constraints = Column(JSON, default=list, nullable=False)
    risks = Column(JSON, default=list, nullable=False)
    deliverables = Column(JSON, default=list, nullable=False)
    acceptance_criteria = Column(JSON, default=list, nullable=False)
    share_token = Column(String(128), unique=True, nullable=True)
    ai_mode = Column(String(16), default="demo", nullable=False)


class BriefVersion(Base, TimestampMixin):
    __tablename__ = "brief_versions"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    brief_id = Column(String(36), ForeignKey("project_briefs.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    version_number = Column(Integer, nullable=False)
    snapshot = Column(JSON, nullable=False)
    change_note = Column(Text, default="Updated brief")
    created_by = Column(String(36), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True)


class Approval(Base, TimestampMixin):
    __tablename__ = "approvals"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    brief_id = Column(String(36), ForeignKey("project_briefs.id", ondelete="CASCADE"), nullable=False)
    brief_version = Column(Integer, default=1, nullable=False)
    share_token = Column(String(128), unique=True, nullable=False, index=True)
    status = Column(String(32), default="pending_review", nullable=False)
    reviewer_name = Column(String(255), default="")
    reviewer_email = Column(String(255), default="")
    decision_note = Column(Text, default="")
    decided_at = Column(DateTime(timezone=True), nullable=True)


class ApprovalComment(Base, TimestampMixin):
    __tablename__ = "approval_comments"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    approval_id = Column(String(36), ForeignKey("approvals.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    author_name = Column(String(255), nullable=False)
    author_role = Column(String(32), default="client", nullable=False)
    section_ref = Column(String(120), default="general")
    comment_text = Column(Text, nullable=False)


class Milestone(Base, TimestampMixin):
    __tablename__ = "milestones"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, default="")
    phase_name = Column(String(120), default="Phase 1")
    due_date = Column(Date, nullable=True)
    deliverables = Column(JSON, default=list, nullable=False)
    status = Column(String(32), default="planned", nullable=False)
    sort_order = Column(Integer, default=0, nullable=False)


class ProjectTask(Base, TimestampMixin):
    __tablename__ = "project_tasks"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    milestone_id = Column(String(36), ForeignKey("milestones.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, default="")
    phase_name = Column(String(120), default="Development")
    status = Column(String(32), default="todo", nullable=False, index=True)
    priority = Column(String(32), default="medium", nullable=False)
    assignee_name = Column(String(255), default="")
    due_date = Column(Date, nullable=True)
    estimated_hours = Column(Float, default=0.0, nullable=False)
    progress_percent = Column(Integer, default=0, nullable=False)
    dependencies = Column(JSON, default=list, nullable=False)
    team_notes = Column(Text, default="")


class ScopeChange(Base, TimestampMixin):
    __tablename__ = "scope_changes"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    new_request_text = Column(Text, nullable=False)
    new_requirements = Column(JSON, default=list, nullable=False)
    modified_requirements = Column(JSON, default=list, nullable=False)
    removed_requirements = Column(JSON, default=list, nullable=False)
    duplicate_requirements = Column(JSON, default=list, nullable=False)
    conflicts = Column(JSON, default=list, nullable=False)
    timeline_impact = Column(Text, default="")
    budget_impact = Column(Text, default="")
    effort_impact = Column(Text, default="")
    dependency_impact = Column(Text, default="")
    change_proposal = Column(Text, default="")
    approval_status = Column(String(40), default="pending_client_approval", nullable=False)
    approved_by = Column(String(255), default="")
    approved_at = Column(DateTime(timezone=True), nullable=True)
    ai_mode = Column(String(16), default="demo", nullable=False)


class BudgetEstimate(Base, TimestampMixin):
    __tablename__ = "budget_estimates"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    feature_count = Column(Integer, default=0, nullable=False)
    complexity = Column(String(32), default="medium", nullable=False)
    estimated_hours = Column(Float, default=0.0, nullable=False)
    technology_stack = Column(JSON, default=list, nullable=False)
    integration_count = Column(Integer, default=0, nullable=False)
    team_size = Column(Integer, default=2, nullable=False)
    hourly_rate = Column(Float, default=65.0, nullable=False)
    currency = Column(String(8), default="USD", nullable=False)
    breakdown = Column(JSON, default=list, nullable=False)
    total_estimated_cost = Column(Float, default=0.0, nullable=False)
    notes = Column(Text, default="Approximate estimate only. Not a guaranteed quotation.")


class MeetingRecord(Base, TimestampMixin):
    __tablename__ = "meeting_records"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    meeting_date = Column(Date, nullable=True)
    transcript_text = Column(Text, nullable=False)
    summary = Column(Text, default="")
    decisions = Column(JSON, default=list, nullable=False)
    new_requirements = Column(JSON, default=list, nullable=False)
    pending_questions = Column(JSON, default=list, nullable=False)
    ai_mode = Column(String(16), default="demo", nullable=False)


class MeetingActionItem(Base, TimestampMixin):
    __tablename__ = "meeting_action_items"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    meeting_id = Column(String(36), ForeignKey("meeting_records.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    description = Column(Text, nullable=False)
    owner_name = Column(String(255), default="")
    due_date = Column(Date, nullable=True)
    status = Column(String(32), default="open", nullable=False)


class SimilarityResult(Base, TimestampMixin):
    __tablename__ = "similarity_results"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    requirement_a_id = Column(String(36), ForeignKey("requirements.id", ondelete="CASCADE"), nullable=True)
    requirement_b_id = Column(String(36), ForeignKey("requirements.id", ondelete="CASCADE"), nullable=True)
    similarity_score = Column(Float, nullable=False)
    match_type = Column(String(32), nullable=False)
    explanation = Column(Text, nullable=False)
    reviewed = Column(Boolean, default=False, nullable=False)


class LearningRoadmap(Base, TimestampMixin):
    __tablename__ = "learning_roadmaps"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    skill_level = Column(String(32), default="beginner", nullable=False)
    steps = Column(JSON, default=list, nullable=False)
    ai_mode = Column(String(16), default="demo", nullable=False)


class LearningProgress(Base, TimestampMixin):
    __tablename__ = "learning_progress"
    __table_args__ = (UniqueConstraint("roadmap_id", "user_id", "step_index", name="uq_learning_step"),)

    id = Column(String(36), primary_key=True, default=gen_uuid)
    roadmap_id = Column(String(36), ForeignKey("learning_roadmaps.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    step_index = Column(Integer, nullable=False)
    completed = Column(Boolean, default=False, nullable=False)
    notes = Column(Text, default="")


class Submission(Base, TimestampMixin):
    __tablename__ = "submissions"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), unique=True, nullable=False)
    live_website_url = Column(Text, default="")
    github_repo_url = Column(Text, default="")
    source_zip_path = Column(Text, default="")
    project_pdf_path = Column(Text, default="")
    ppt_path = Column(Text, default="")
    demo_video_url = Column(Text, default="")
    documentation_url = Column(Text, default="")
    team_details = Column(JSON, default=list, nullable=False)
    submission_notes = Column(Text, default="")
    submitted_at = Column(DateTime(timezone=True), nullable=True)
    client_status = Column(String(32), default="pending_review", nullable=False)
    client_feedback = Column(Text, default="")
    reviewed_at = Column(DateTime(timezone=True), nullable=True)


class Notification(Base, TimestampMixin):
    __tablename__ = "notifications"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    category = Column(String(32), default="info", nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    link_path = Column(Text, default="")


class ActivityLog(Base, TimestampMixin):
    __tablename__ = "activity_logs"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=True, index=True)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True)
    action = Column(String(120), nullable=False)
    entity_type = Column(String(64), nullable=False)
    entity_id = Column(String(64), default="")
    details = Column(JSON, default=dict, nullable=False)


class ProjectInvitation(Base, TimestampMixin):
    __tablename__ = "project_invitations"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    email = Column(String(255), nullable=False)
    role = Column(String(32), default="developer", nullable=False)
    invited_by = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(32), default="pending", nullable=False)
    token = Column(String(128), unique=True, nullable=False)


class SupportRequest(Base, TimestampMixin):
    __tablename__ = "support_requests"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    subject = Column(String(255), nullable=False)
    category = Column(String(64), default="general", nullable=False)
    message = Column(Text, nullable=False)
    status = Column(String(32), default="open", nullable=False)


class ProjectAssignment(Base, TimestampMixin):
    __tablename__ = "project_assignments"
    __table_args__ = (UniqueConstraint("project_id", "developer_id", name="uq_project_dev_assignment"),)

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    developer_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(String(32), default="interested", nullable=False)
    note = Column(Text, default="")


class TimeEntry(Base, TimestampMixin):
    __tablename__ = "time_entries"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    task_id = Column(String(36), ForeignKey("project_tasks.id", ondelete="SET NULL"), nullable=True)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    hours = Column(Float, nullable=False)
    description = Column(Text, default="")
    logged_date = Column(Date, nullable=False)


class ProjectMessage(Base, TimestampMixin):
    __tablename__ = "project_messages"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    sender_role = Column(String(32), nullable=False)
    message_text = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
