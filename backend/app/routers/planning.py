from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_approved_for_development, require_developer_role, verify_project_access
from app.database.session import get_db
from app.models.all_models import Milestone, Profile, ProjectBrief, ProjectTask, Requirement
from app.schemas.all_schemas import MilestoneCreate, MilestoneUpdate
from app.services.activity_service import create_notification, log_activity

router = APIRouter(prefix="/api/planning", tags=["Project Planning"])


@router.get("/{project_id}")
def get_project_plan(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    milestones = (
        db.query(Milestone)
        .filter(Milestone.project_id == project_id)
        .order_by(Milestone.sort_order.asc(), Milestone.due_date.asc())
        .all()
    )
    tasks = (
        db.query(ProjectTask)
        .filter(ProjectTask.project_id == project_id)
        .order_by(ProjectTask.created_at.asc())
        .all()
    )
    return {"milestones": milestones, "tasks": tasks}


@router.post("/{project_id}/generate", status_code=status.HTTP_201_CREATED)
def generate_project_plan(
    project_id: str,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    require_approved_for_development(project)
    reqs = (
        db.query(Requirement)
        .filter(Requirement.project_id == project_id, Requirement.classification != "rejected")
        .all()
    )
    brief = db.query(ProjectBrief).filter(ProjectBrief.project_id == project_id).first()

    today = date.today()
    phases = [
        ("Phase 1: Architecture & Setup", "Initialize repo, environment, database schema, and auth.", 7, ["Database Schema", "Auth & Core Setup"]),
        ("Phase 2: Core Feature Development", "Build primary user workflows and API endpoints.", 21, ["Core APIs", "Frontend Modules"]),
        ("Phase 3: QA, Security & Handover", "End-to-end testing, deployment, and client handover.", 30, ["Test Suite", "Production Deployment"]),
    ]

    created_milestones = []
    for idx, (title, desc, offset, delivs) in enumerate(phases):
        m = Milestone(
            project_id=project_id,
            title=title,
            description=desc,
            phase_name=title.split(":")[0],
            due_date=today + timedelta(days=offset),
            deliverables=delivs,
            status="planned",
            sort_order=idx,
        )
        db.add(m)
        db.flush()
        created_milestones.append(m)

    # Create tasks from confirmed requirements or brief modules
    task_sources = [r.title for r in reqs[:8]]
    if not task_sources and brief and brief.modules:
        task_sources = [f"Implement {mod}" for mod in brief.modules[:6]]
    if not task_sources:
        task_sources = [
            "Setup backend & database migrations",
            "Build authentication & user profile flow",
            "Implement core project workflow UI",
            "Write integration tests & deploy",
        ]

    created_tasks = []
    for i, t_title in enumerate(task_sources):
        m_target = created_milestones[min(i // 3, len(created_milestones) - 1)]
        task = ProjectTask(
            project_id=project_id,
            milestone_id=m_target.id,
            title=t_title[:240],
            description=f"Deliverable under {m_target.title}",
            phase_name=m_target.phase_name,
            status="todo",
            priority="high" if i < 2 else "medium",
            due_date=m_target.due_date,
            estimated_hours=8.0,
            progress_percent=0,
        )
        db.add(task)
        created_tasks.append(task)

    if project.status in {"APPROVED", "approved"}:
        project.status = "IN_DEVELOPMENT"
    log_activity(
        db,
        action=f"Generated project plan ({len(created_milestones)} milestones, {len(created_tasks)} tasks)",
        entity_type="planning",
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    return {"milestones_created": len(created_milestones), "tasks_created": len(created_tasks)}


@router.post("/{project_id}/start-development")
def start_development(
    project_id: str,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    if project.status not in {"APPROVED", "approved", "IN_DEVELOPMENT"}:
        raise HTTPException(
            status_code=400,
            detail="Client brief approval is required before starting development.",
        )
    project.status = "IN_DEVELOPMENT"
    project.progress_percent = max(project.progress_percent, 65)
    if project.owner_id != current_user.id:
        create_notification(
            db,
            user_id=project.owner_id,
            project_id=project_id,
            title="Development Started",
            message=f"Development has officially started on '{project.title}'.",
            category="success",
            link_path=f"/app/projects/{project_id}/planning",
        )
    log_activity(
        db,
        action="Started project development",
        entity_type="project",
        entity_id=project_id,
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    return {"status": project.status}


@router.post("/{project_id}/milestones", status_code=status.HTTP_201_CREATED)
def create_milestone(
    project_id: str,
    payload: MilestoneCreate,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    require_approved_for_development(project)
    m = Milestone(project_id=project_id, **payload.model_dump())
    db.add(m)
    db.commit()
    db.refresh(m)
    return m


@router.patch("/{project_id}/milestones/{milestone_id}")
def update_milestone(
    project_id: str,
    milestone_id: str,
    payload: MilestoneUpdate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    m = db.query(Milestone).filter(Milestone.id == milestone_id, Milestone.project_id == project_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Milestone not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(m, k, v)
    db.commit()
    db.refresh(m)
    return m


@router.delete("/{project_id}/milestones/{milestone_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_milestone(
    project_id: str,
    milestone_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    m = db.query(Milestone).filter(Milestone.id == milestone_id, Milestone.project_id == project_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Milestone not found.")
    db.delete(m)
    db.commit()
    return None
