from typing import Any, Dict, Optional
from sqlalchemy.orm import Session
from app.models.all_models import ActivityLog, Notification


def log_activity(
    db: Session,
    action: str,
    entity_type: str,
    entity_id: str = "",
    project_id: Optional[str] = None,
    user_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
) -> ActivityLog:
    entry = ActivityLog(
        project_id=project_id,
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details or {},
    )
    db.add(entry)
    return entry


def create_notification(
    db: Session,
    user_id: str,
    title: str,
    message: str,
    category: str = "info",
    project_id: Optional[str] = None,
    link_path: str = "",
) -> Notification:
    notif = Notification(
        user_id=user_id,
        project_id=project_id,
        title=title,
        message=message,
        category=category,
        link_path=link_path,
    )
    db.add(notif)
    return notif
