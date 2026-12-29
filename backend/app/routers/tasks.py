from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_approved_for_development, require_developer_role, verify_project_access
from app.database.session import get_db
from app.models.all_models import Profile, Project, ProjectTask
from app.schemas.all_schemas import TaskCreate, TaskUpdate
from app.services.activity_service import log_activity

router = APIRouter(prefix="/api/tasks", tags=["Tasks & Development"])


def _recalc_project_progress(project: Project, db: Session) -> None:
    tasks = db.query(ProjectTask).filter(ProjectTask.project_id == project.id).all()
    if not tasks:
        return
    avg = int(sum(t.progress_percent for t in tasks) / len(tasks))
    project.progress_percent = max(project.progress_percent, avg)


@router.get("/{project_id}")
def list_tasks(
    project_id: str,
    status_filter: Optional[str] = Query(default=None, alias="status"),
    priority: Optional[str] = Query(default=None),
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    q = db.query(ProjectTask).filter(ProjectTask.project_id == project_id)
    if status_filter and status_filter != "all":
        q = q.filter(ProjectTask.status == status_filter)
    if priority and priority != "all":
        q = q.filter(ProjectTask.priority == priority)
    return q.order_by(ProjectTask.created_at.asc()).all()


@router.post("/{project_id}", status_code=status.HTTP_201_CREATED)
def create_task(
    project_id: str,
    payload: TaskCreate,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    require_approved_for_development(project)
    task = ProjectTask(project_id=project_id, **payload.model_dump())
    if task.status == "completed":
        task.progress_percent = 100
    db.add(task)
    db.flush()
    _recalc_project_progress(project, db)
    log_activity(
        db,
        action=f"Created task: {task.title}",
        entity_type="task",
        entity_id=task.id,
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(task)
    return task


@router.patch("/{project_id}/{task_id}")
def update_task(
    project_id: str,
    task_id: str,
    payload: TaskUpdate,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    task = db.query(ProjectTask).filter(ProjectTask.id == task_id, ProjectTask.project_id == project_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")

    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(task, k, v)
    if data.get("status") == "completed" and "progress_percent" not in data:
        task.progress_percent = 100
    elif data.get("status") == "todo" and "progress_percent" not in data:
        task.progress_percent = 0

    _recalc_project_progress(project, db)
    log_activity(
        db,
        action=f"Updated task '{task.title}' ({task.status})",
        entity_type="task",
        entity_id=task.id,
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{project_id}/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    project_id: str,
    task_id: str,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    task = db.query(ProjectTask).filter(ProjectTask.id == task_id, ProjectTask.project_id == project_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    db.delete(task)
    db.commit()
    return None
