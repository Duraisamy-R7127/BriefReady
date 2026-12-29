from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.security import require_developer_role, verify_project_access
from app.database.session import get_db
from app.models.all_models import (
    ActivityLog,
    Approval,
    BudgetEstimate,
    Milestone,
    Profile,
    Project,
    ProjectAssignment,
    ProjectMember,
    ProjectTask,
    ScopeChange,
    TimeEntry,
)
from app.schemas.all_schemas import AssignmentAction, TimeEntryCreate
from app.services.activity_service import create_notification, log_activity

router = APIRouter(prefix="/api/developer", tags=["Developer Portal"])


def _developer_projects(user: Profile, db: Session):
    member_ids = [
        m.project_id
        for m in db.query(ProjectMember).filter(ProjectMember.user_id == user.id).all()
    ]
    return (
        db.query(Project)
        .filter(
            or_(
                Project.owner_id == user.id,
                Project.assigned_developer_id == user.id,
                Project.id.in_(member_ids),
            )
        )
        .order_by(Project.updated_at.desc())
        .all()
    )


@router.get("/dashboard")
def developer_dashboard(
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    projects = _developer_projects(current_user, db)
    project_ids = [p.id for p in projects]
    today = date.today()

    pending_requests = (
        db.query(Project)
        .filter(Project.is_open_for_developers == True, Project.assigned_developer_id == None)
        .count()
    )
    recent_requests = (
        db.query(Project)
        .filter(Project.is_open_for_developers == True, Project.assigned_developer_id == None)
        .order_by(Project.created_at.desc())
        .limit(5)
        .all()
    )

    if not project_ids:
        return {
            "total_projects": 0,
            "active_projects": 0,
            "pending_requests": pending_requests,
            "completed_projects": 0,
            "pending_approvals": 0,
            "overdue_tasks": 0,
            "projects": [],
            "recent_requests": [
                {
                    "id": r.id,
                    "title": r.title,
                    "category": r.category,
                    "priority": r.priority,
                    "client_name": r.client_name,
                    "created_at": r.created_at.isoformat(),
                }
                for r in recent_requests
            ],
            "upcoming_deadlines": [],
            "recent_activity": [],
            "task_overview": {"todo": 0, "in_progress": 0, "completed": 0, "overdue": 0},
        }

    tasks = db.query(ProjectTask).filter(ProjectTask.project_id.in_(project_ids)).all()
    overdue_tasks = sum(
        1 for t in tasks if t.status != "completed" and t.due_date is not None and t.due_date < today
    )
    pending_approvals = (
        db.query(Approval)
        .filter(Approval.project_id.in_(project_ids), Approval.status == "pending_review")
        .count()
    )
    upcoming_deadlines = (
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
        .limit(8)
        .all()
    )

    return {
        "total_projects": len(projects),
        "active_projects": sum(1 for p in projects if p.status not in {"completed", "archived"}),
        "pending_requests": pending_requests,
        "completed_projects": sum(1 for p in projects if p.status == "completed"),
        "pending_approvals": pending_approvals,
        "overdue_tasks": overdue_tasks,
        "projects": [
            {
                "id": p.id,
                "title": p.title,
                "client_name": p.client_name,
                "status": p.status,
                "priority": p.priority,
                "progress_percent": p.progress_percent,
                "target_deadline": p.target_deadline.isoformat() if p.target_deadline else None,
            }
            for p in projects[:8]
        ],
        "recent_requests": [
            {
                "id": r.id,
                "title": r.title,
                "category": r.category,
                "priority": r.priority,
                "client_name": r.client_name,
                "created_at": r.created_at.isoformat(),
            }
            for r in recent_requests
        ],
        "upcoming_deadlines": [
            {
                "id": m.id,
                "project_id": m.project_id,
                "title": m.title,
                "due_date": m.due_date.isoformat() if m.due_date else None,
                "status": m.status,
            }
            for m in upcoming_deadlines
        ],
        "recent_activity": [
            {
                "id": a.id,
                "action": a.action,
                "entity_type": a.entity_type,
                "created_at": a.created_at.isoformat(),
            }
            for a in recent_activity
        ],
        "task_overview": {
            "todo": sum(1 for t in tasks if t.status == "todo"),
            "in_progress": sum(1 for t in tasks if t.status == "in_progress"),
            "completed": sum(1 for t in tasks if t.status == "completed"),
            "overdue": overdue_tasks,
        },
    }


@router.get("/available-projects")
def list_available_projects(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    q = db.query(Project).filter(
        Project.is_open_for_developers == True,
        Project.assigned_developer_id == None,
    )
    if category and category != "all":
        q = q.filter(Project.category == category)
    if priority and priority != "all":
        q = q.filter(Project.priority == priority)
    if search:
        term = f"%{search.strip()}%"
        q = q.filter(or_(Project.title.ilike(term), Project.description.ilike(term)))

    projects = q.order_by(Project.created_at.desc()).all()
    my_assignments = {
        a.project_id: a.status
        for a in db.query(ProjectAssignment).filter(ProjectAssignment.developer_id == current_user.id).all()
    }
    return [
        {
            "id": p.id,
            "title": p.title,
            "description": p.description,
            "category": p.category,
            "priority": p.priority,
            "required_skills": p.required_skills,
            "tech_preferences": p.tech_preferences,
            "estimated_budget": p.estimated_budget,
            "target_deadline": p.target_deadline.isoformat() if p.target_deadline else None,
            "client_name": p.client_name,
            "status": p.status,
            "created_at": p.created_at.isoformat(),
            "my_assignment_status": my_assignments.get(p.id),
        }
        for p in projects
    ]


@router.post("/available-projects/{project_id}/interest")
def express_interest(
    project_id: str,
    payload: AssignmentAction,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project or not project.is_open_for_developers or project.assigned_developer_id is not None:
        raise HTTPException(status_code=400, detail="Project is no longer open for developer interest.")

    assign = (
        db.query(ProjectAssignment)
        .filter(ProjectAssignment.project_id == project_id, ProjectAssignment.developer_id == current_user.id)
        .first()
    )
    if not assign:
        assign = ProjectAssignment(
            project_id=project_id,
            developer_id=current_user.id,
            status="interested",
            note=payload.note.strip(),
        )
        db.add(assign)
    else:
        assign.status = "interested"
        assign.note = payload.note.strip()

    create_notification(
        db,
        user_id=project.owner_id,
        project_id=project_id,
        title="Developer Expressed Interest",
        message=f"{current_user.full_name} expressed interest in '{project.title}'.",
        category="info",
        link_path=f"/app/projects/{project_id}/request",
    )
    db.commit()
    return {"status": "interested", "project_id": project_id}


@router.post("/available-projects/{project_id}/accept")
def accept_project(
    project_id: str,
    payload: AssignmentAction,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    if project.assigned_developer_id is not None and project.assigned_developer_id != current_user.id:
        raise HTTPException(
            status_code=409,
            detail="This project has already been accepted by another developer.",
        )
    if not project.is_open_for_developers and project.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="This project is not open for assignment.")

    project.assigned_developer_id = current_user.id
    project.is_open_for_developers = False

    existing_member = (
        db.query(ProjectMember)
        .filter(ProjectMember.project_id == project_id, ProjectMember.user_id == current_user.id)
        .first()
    )
    if not existing_member:
        db.add(ProjectMember(project_id=project_id, user_id=current_user.id, member_role="developer"))

    assign = (
        db.query(ProjectAssignment)
        .filter(ProjectAssignment.project_id == project_id, ProjectAssignment.developer_id == current_user.id)
        .first()
    )
    if not assign:
        assign = ProjectAssignment(
            project_id=project_id,
            developer_id=current_user.id,
            status="accepted",
            note=payload.note.strip(),
        )
        db.add(assign)
    else:
        assign.status = "accepted"

    log_activity(
        db,
        action=f"Developer {current_user.full_name} accepted project",
        entity_type="project",
        entity_id=project.id,
        project_id=project.id,
        user_id=current_user.id,
    )
    create_notification(
        db,
        user_id=project.owner_id,
        project_id=project.id,
        title="Developer Assigned to Project",
        message=f"{current_user.full_name} accepted '{project.title}'.",
        category="success",
        link_path=f"/app/projects/{project.id}/request",
    )
    db.commit()
    return {"status": "accepted", "project_id": project.id}


@router.post("/requests/{project_id}/reject")
def reject_project_request(
    project_id: str,
    payload: AssignmentAction,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    assign = (
        db.query(ProjectAssignment)
        .filter(ProjectAssignment.project_id == project_id, ProjectAssignment.developer_id == current_user.id)
        .first()
    )
    if not assign:
        assign = ProjectAssignment(
            project_id=project_id,
            developer_id=current_user.id,
            status="rejected",
            note=payload.note.strip(),
        )
        db.add(assign)
    else:
        assign.status = "rejected"
        assign.note = payload.note.strip()

    project = db.query(Project).filter(Project.id == project_id).first()
    if project and project.owner_id != current_user.id:
        create_notification(
            db,
            user_id=project.owner_id,
            project_id=project_id,
            title="Developer Declined Request",
            message=f"{current_user.full_name} declined '{project.title}'. It remains open for other developers.",
            category="info",
            link_path=f"/app/projects/{project_id}/analysis",
        )
    db.commit()
    return {"status": "rejected", "project_id": project_id}


@router.get("/requests")
def list_developer_requests(
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    open_projects = (
        db.query(Project)
        .filter(or_(Project.is_open_for_developers == True, Project.assigned_developer_id == current_user.id))
        .order_by(Project.created_at.desc())
        .all()
    )
    assignments = {
        a.project_id: a
        for a in db.query(ProjectAssignment).filter(ProjectAssignment.developer_id == current_user.id).all()
    }
    return [
        {
            "project_id": p.id,
            "title": p.title,
            "description": p.description,
            "category": p.category,
            "priority": p.priority,
            "client_name": p.client_name,
            "estimated_budget": p.estimated_budget,
            "target_deadline": p.target_deadline.isoformat() if p.target_deadline else None,
            "request_status": (
                "assigned"
                if p.assigned_developer_id == current_user.id
                else assignments[p.id].status
                if p.id in assignments
                else "new"
            ),
            "created_at": p.created_at.isoformat(),
        }
        for p in open_projects
    ]


@router.get("/tasks")
def list_all_developer_tasks(
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    projects = _developer_projects(current_user, db)
    p_map = {p.id: p.title for p in projects}
    if not p_map:
        return []
    today = date.today()
    tasks = (
        db.query(ProjectTask)
        .filter(ProjectTask.project_id.in_(list(p_map.keys())))
        .order_by(ProjectTask.due_date.asc())
        .all()
    )
    return [
        {
            "id": t.id,
            "project_id": t.project_id,
            "project_title": p_map.get(t.project_id, ""),
            "title": t.title,
            "status": t.status,
            "priority": t.priority,
            "assignee_name": t.assignee_name,
            "due_date": t.due_date.isoformat() if t.due_date else None,
            "progress_percent": t.progress_percent,
            "is_overdue": t.status != "completed" and t.due_date is not None and t.due_date < today,
        }
        for t in tasks
    ]


@router.get("/milestones")
def list_all_developer_milestones(
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    projects = _developer_projects(current_user, db)
    p_map = {p.id: p.title for p in projects}
    if not p_map:
        return []
    milestones = (
        db.query(Milestone)
        .filter(Milestone.project_id.in_(list(p_map.keys())))
        .order_by(Milestone.due_date.asc())
        .all()
    )
    return [
        {
            "id": m.id,
            "project_id": m.project_id,
            "project_title": p_map.get(m.project_id, ""),
            "title": m.title,
            "phase_name": m.phase_name,
            "due_date": m.due_date.isoformat() if m.due_date else None,
            "status": m.status,
        }
        for m in milestones
    ]


@router.get("/time-entries/{project_id}")
def list_time_entries(
    project_id: str,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    return (
        db.query(TimeEntry)
        .filter(TimeEntry.project_id == project_id)
        .order_by(TimeEntry.logged_date.desc(), TimeEntry.created_at.desc())
        .all()
    )


@router.post("/time-entries/{project_id}", status_code=status.HTTP_201_CREATED)
def log_time_entry(
    project_id: str,
    payload: TimeEntryCreate,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    entry = TimeEntry(
        project_id=project_id,
        task_id=payload.task_id,
        user_id=current_user.id,
        hours=payload.hours,
        description=payload.description.strip(),
        logged_date=payload.logged_date or date.today(),
    )
    db.add(entry)
    log_activity(
        db,
        action=f"Logged {payload.hours}h on project",
        entity_type="time_entry",
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/time-entries/{project_id}/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_time_entry(
    project_id: str,
    entry_id: str,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    entry = db.query(TimeEntry).filter(TimeEntry.id == entry_id, TimeEntry.project_id == project_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Time entry not found.")
    db.delete(entry)
    db.commit()
    return None


@router.get("/reports/{project_id}")
def get_project_report(
    project_id: str,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    tasks = db.query(ProjectTask).filter(ProjectTask.project_id == project_id).all()
    milestones = db.query(Milestone).filter(Milestone.project_id == project_id).all()
    scope_changes = db.query(ScopeChange).filter(ScopeChange.project_id == project_id).all()
    budget = (
        db.query(BudgetEstimate)
        .filter(BudgetEstimate.project_id == project_id)
        .order_by(BudgetEstimate.created_at.desc())
        .first()
    )
    time_entries = db.query(TimeEntry).filter(TimeEntry.project_id == project_id).all()
    today = date.today()

    return {
        "project": {
            "id": project.id,
            "title": project.title,
            "client_name": project.client_name,
            "status": project.status,
            "progress_percent": project.progress_percent,
            "target_deadline": project.target_deadline.isoformat() if project.target_deadline else None,
        },
        "tasks": {
            "total": len(tasks),
            "completed": sum(1 for t in tasks if t.status == "completed"),
            "in_progress": sum(1 for t in tasks if t.status == "in_progress"),
            "todo": sum(1 for t in tasks if t.status == "todo"),
            "overdue": sum(1 for t in tasks if t.status != "completed" and t.due_date and t.due_date < today),
        },
        "milestones": {
            "total": len(milestones),
            "completed": sum(1 for m in milestones if m.status == "completed"),
        },
        "scope_changes_count": len(scope_changes),
        "total_logged_hours": round(sum(e.hours for e in time_entries), 2),
        "latest_budget": budget.total_estimated_cost if budget else None,
        "budget_currency": budget.currency if budget else "USD",
    }
