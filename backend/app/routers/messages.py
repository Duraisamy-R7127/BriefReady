from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, verify_project_access
from app.database.session import get_db
from app.models.all_models import Profile, ProjectMessage
from app.schemas.all_schemas import ProjectMessageCreate
from app.services.activity_service import create_notification

router = APIRouter(prefix="/api/messages", tags=["Messages"])


@router.get("/{project_id}")
def list_project_messages(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    msgs = (
        db.query(ProjectMessage, Profile)
        .join(Profile, ProjectMessage.sender_id == Profile.id)
        .filter(ProjectMessage.project_id == project_id)
        .order_by(ProjectMessage.created_at.asc())
        .all()
    )
    # Mark incoming messages as read
    db.query(ProjectMessage).filter(
        ProjectMessage.project_id == project_id,
        ProjectMessage.sender_id != current_user.id,
        ProjectMessage.is_read == False,
    ).update({"is_read": True})
    db.commit()

    return [
        {
            "id": m.id,
            "project_id": m.project_id,
            "sender_id": m.sender_id,
            "sender_name": u.full_name,
            "sender_role": m.sender_role,
            "message_text": m.message_text,
            "is_read": m.is_read,
            "created_at": m.created_at.isoformat(),
        }
        for m, u in msgs
    ]


@router.post("/{project_id}", status_code=status.HTTP_201_CREATED)
def send_project_message(
    project_id: str,
    payload: ProjectMessageCreate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    msg = ProjectMessage(
        project_id=project_id,
        sender_id=current_user.id,
        sender_role=current_user.role,
        message_text=payload.message_text.strip(),
    )
    db.add(msg)

    # Notify counterparty
    recipient_id = (
        project.assigned_developer_id
        if current_user.id == project.owner_id
        else project.owner_id
    )
    if recipient_id and recipient_id != current_user.id:
        create_notification(
            db,
            user_id=recipient_id,
            project_id=project_id,
            title=f"New message on {project.title}",
            message=f"{current_user.full_name}: {payload.message_text.strip()[:90]}",
            category="info",
            link_path=f"/app/projects/{project_id}/messages",
        )

    db.commit()
    db.refresh(msg)
    return {
        "id": msg.id,
        "project_id": msg.project_id,
        "sender_id": msg.sender_id,
        "sender_name": current_user.full_name,
        "sender_role": msg.sender_role,
        "message_text": msg.message_text,
        "created_at": msg.created_at.isoformat(),
    }
