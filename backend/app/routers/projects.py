from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.security import get_current_user, verify_project_access
from app.database.session import get_db
from app.models.all_models import (
    ActivityLog,
    Approval,
    ClarificationQuestion,
    Milestone,
    Notification,
    Profile,
    Project,
    ProjectMember,
    ProjectRequest,
    ProjectTask,
    Requirement,
)
from app.schemas.all_schemas import ProjectCreate, ProjectOut, ProjectUpdate
from app.services.activity_service import create_notification, log_activity

router = APIRouter(prefix="/api/projects", tags=["Projects"])


@router.get("", response_model=List[ProjectOut])
def list_projects(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    member_project_ids = [
        m.project_id
        for m in db.query(ProjectMember).filter(ProjectMember.user_id == current_user.id).all()
    ]
    q = db.query(Project).filter(
        or_(
            Project.owner_id == current_user.id,
            Project.assigned_developer_id == current_user.id,
            Project.id.in_(member_project_ids),
        )
    )
    if status_filter and status_filter != "all":
        q = q.filter(Project.status == status_filter)
    if search:
        term = f"%{search.strip()}%"
        q = q.filter(or_(Project.title.ilike(term), Project.client_name.ilike(term), Project.category.ilike(term)))

    return q.order_by(Project.updated_at.desc()).all()


@router.get("/dashboard/summary")
def dashboard_summary(
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    member_ids = [
        m.project_id
        for m in db.query(ProjectMember).filter(ProjectMember.user_id == current_user.id).all()
    ]
    projects = (
        db.query(Project)
        .filter(
            or_(
                Project.owner_id == current_user.id,
                Project.assigned_developer_id == current_user.id,
                Project.id.in_(member_ids),
            )
        )
        .order_by(Project.updated_at.desc())
        .all()
    )
    project_ids = [p.id for p in projects]

    total_projects = len(projects)
    active_projects = sum(1 for p in projects if p.status not in {"COMPLETED", "completed", "CANCELLED", "archived"})
    completed_projects = sum(1 for p in projects if p.status in {"COMPLETED", "completed"})
    awaiting_developer = sum(1 for p in projects if p.status in {"NEW_REQUEST", "UNDER_REVIEW"})
    under_analysis = sum(1 for p in projects if p.status in {"ACCEPTED", "ANALYSIS_IN_PROGRESS", "AWAITING_CLIENT_RESPONSES", "BRIEF_IN_PREPARATION"})
    awaiting_approval = sum(1 for p in projects if p.status in {"AWAITING_CLIENT_APPROVAL", "REVISION_REQUESTED", "in_review"})
    in_development = sum(1 for p in projects if p.status in {"APPROVED", "IN_DEVELOPMENT", "in_development"})
    unread_notifications = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read == False)
        .count()
    )

    if not project_ids:
        return {
            "total_projects": 0,
            "active_projects": 0,
            "completed_projects": 0,
            "awaiting_developer": 0,
            "under_analysis": 0,
            "awaiting_approval": 0,
            "in_development": 0,
            "pending_approvals": 0,
            "pending_questions": 0,
            "unread_notifications": unread_notifications,
            "requirements_awaiting_clarification": 0,
            "upcoming_milestones": [],
            "recent_activity": [],
            "task_completion": {"todo": 0, "in_progress": 0, "completed": 0},
            "project_progress": [],
        }

    pending_approvals = (
        db.query(Approval)
        .filter(Approval.project_id.in_(project_ids), Approval.status == "pending_review")
        .count()
    )
    awaiting_clarification = (
        db.query(Requirement)
        .filter(
            Requirement.project_id.in_(project_ids),
            Requirement.classification.in_(["unclear", "missing"]),
        )
        .count()
    )
    upcoming_milestones = (
        db.query(Milestone)
        .filter(Milestone.project_id.in_(project_ids), Milestone.status != "completed")
        .order_by(Milestone.due_date.asc())
        .limit(6)
        .all()
    )
    recent_activity = (
        db.query(ActivityLog)
        .filter(ActivityLog.project_id.in_(project_ids))
        .order_by(ActivityLog.created_at.desc())
        .limit(10)
        .all()
    )
    tasks = db.query(ProjectTask).filter(ProjectTask.project_id.in_(project_ids)).all()
    task_completion = {
        "todo": sum(1 for t in tasks if t.status == "todo"),
        "in_progress": sum(1 for t in tasks if t.status == "in_progress"),
        "completed": sum(1 for t in tasks if t.status == "completed"),
    }

    pending_questions = (
        db.query(ClarificationQuestion)
        .filter(ClarificationQuestion.project_id.in_(project_ids), ClarificationQuestion.status == "open")
        .count()
    )

    return {
        "total_projects": total_projects,
        "active_projects": active_projects,
        "completed_projects": completed_projects,
        "awaiting_developer": awaiting_developer,
        "under_analysis": under_analysis,
        "awaiting_approval": awaiting_approval,
        "in_development": in_development,
        "pending_approvals": pending_approvals,
        "pending_questions": pending_questions,
        "unread_notifications": unread_notifications,
        "requirements_awaiting_clarification": awaiting_clarification,
        "upcoming_milestones": [
            {
                "id": m.id,
                "project_id": m.project_id,
                "title": m.title,
                "phase_name": m.phase_name,
                "due_date": m.due_date.isoformat() if m.due_date else None,
                "status": m.status,
            }
            for m in upcoming_milestones
        ],
        "recent_activity": [
            {
                "id": a.id,
                "project_id": a.project_id,
                "action": a.action,
                "entity_type": a.entity_type,
                "details": a.details,
                "created_at": a.created_at.isoformat(),
            }
            for a in recent_activity
        ],
        "task_completion": task_completion,
        "project_progress": [
            {
                "id": p.id,
                "title": p.title,
                "status": p.status,
                "progress_percent": p.progress_percent,
            }
            for p in projects[:8]
        ],
    }


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = Project(
        owner_id=current_user.id,
        assigned_developer_id=current_user.id if current_user.role == "developer" else None,
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category,
        target_audience=payload.target_audience.strip(),
        client_name=payload.client_name.strip() or (current_user.full_name if current_user.role == "client" else ""),
        client_email=payload.client_email.strip() or (current_user.email if current_user.role == "client" else ""),
        target_deadline=payload.target_deadline,
        is_open_for_developers=payload.is_open_for_developers or (current_user.role == "client"),
        priority=payload.priority,
        required_skills=payload.required_skills,
        tech_preferences=payload.tech_preferences,
        estimated_budget=payload.estimated_budget,
        problem_statement=payload.problem_statement.strip(),
        known_features=payload.known_features.strip(),
        status="NEW_REQUEST" if current_user.role == "client" else "ACCEPTED",
        progress_percent=5,
    )
    db.add(project)
    db.flush()

    if payload.known_features.strip() or payload.description.strip():
        db.add(
            ProjectRequest(
                project_id=project.id,
                submitted_by=current_user.id,
                raw_text=f"{payload.description.strip()}\n\nKnown Features:\n{payload.known_features.strip()}".strip(),
                objectives=payload.objectives.strip(),
                source_type="text",
                analysis_status="pending",
            )
        )

    db.add(ProjectMember(project_id=project.id, user_id=current_user.id, member_role="owner"))
    log_activity(
        db,
        action="Created project",
        entity_type="project",
        entity_id=project.id,
        project_id=project.id,
        user_id=current_user.id,
        details={"title": project.title},
    )
    create_notification(
        db,
        user_id=current_user.id,
        project_id=project.id,
        title="Project created",
        message=f"'{project.title}' is ready for requirement input.",
        category="success",
        link_path=f"/app/projects/{project.id}/request",
    )
    db.commit()
    db.refresh(project)
    return project


@router.get("/{project_id}/progress-overview")
def get_project_progress_overview(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    developer = None
    if project.assigned_developer_id:
        dev = db.query(Profile).filter(Profile.id == project.assigned_developer_id).first()
        if dev:
            developer = {
                "id": dev.id,
                "full_name": dev.full_name,
                "email": dev.email,
                "job_title": dev.job_title,
                "experience_level": dev.experience_level,
            }

    latest_approval = (
        db.query(Approval)
        .filter(Approval.project_id == project_id)
        .order_by(Approval.created_at.desc())
        .first()
    )
    milestones = (
        db.query(Milestone)
        .filter(Milestone.project_id == project_id)
        .order_by(Milestone.due_date.asc())
        .all()
    )
    tasks = db.query(ProjectTask).filter(ProjectTask.project_id == project_id).all()

    return {
        "project": ProjectOut.model_validate(project),
        "developer": developer,
        "latest_approval": latest_approval,
        "milestones": milestones,
        "tasks_summary": {
            "total": len(tasks),
            "completed": sum(1 for t in tasks if t.status == "completed"),
            "in_progress": sum(1 for t in tasks if t.status == "in_progress"),
            "todo": sum(1 for t in tasks if t.status == "todo"),
        },
    }


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return verify_project_access(project_id, current_user, db)


@router.patch("/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: str,
    payload: ProjectUpdate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(project, field, val)
    log_activity(
        db,
        action="Updated project details",
        entity_type="project",
        entity_id=project.id,
        project_id=project.id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(project)
    return project


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    db.delete(project)
    db.commit()
    return None


@router.get("/{project_id}/activity")
def get_project_activity(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    logs = (
        db.query(ActivityLog)
        .filter(ActivityLog.project_id == project_id)
        .order_by(ActivityLog.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": l.id,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "details": l.details,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]
