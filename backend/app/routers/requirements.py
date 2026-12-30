from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_developer_role, verify_project_access
from app.database.session import get_db
from app.models.all_models import (
    ClarificationQuestion,
    Profile,
    Requirement,
    RequirementHistory,
)
from app.schemas.all_schemas import RequirementCreate, RequirementUpdate
from app.services.activity_service import log_activity
from app.services.ai_service import get_text_embedding

router = APIRouter(prefix="/api/requirements", tags=["Requirements"])


@router.get("/{project_id}/readiness")
def get_requirement_readiness(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    reqs = (
        db.query(Requirement)
        .filter(Requirement.project_id == project_id, Requirement.classification != "rejected")
        .all()
    )
    total = len(reqs)
    confirmed = sum(1 for r in reqs if r.classification == "confirmed")
    unclear = sum(1 for r in reqs if r.classification == "unclear")
    missing = sum(1 for r in reqs if r.classification == "missing")

    critical_pending = (
        db.query(ClarificationQuestion)
        .filter(
            ClarificationQuestion.project_id == project_id,
            ClarificationQuestion.status == "open",
            ClarificationQuestion.priority.in_(["critical", "high"]),
        )
        .count()
    )

    if total == 0:
        return {
            "total_requirements": 0,
            "confirmed_count": 0,
            "unclear_count": 0,
            "missing_count": 0,
            "critical_pending_questions": critical_pending,
            "readiness_percentage": 0,
            "readiness_label": "Not analysed",
        }

    pct = round((confirmed / total) * 100)
    # Never show 100% if critical questions or missing requirements remain unresolved
    if (critical_pending > 0 or missing > 0) and pct >= 100:
        pct = 95

    if pct <= 39:
        label = "Needs Clarification"
    elif pct <= 69:
        label = "Partially Defined"
    elif pct <= 89:
        label = "Almost Ready"
    else:
        label = "Ready for Review"

    return {
        "total_requirements": total,
        "confirmed_count": confirmed,
        "unclear_count": unclear,
        "missing_count": missing,
        "critical_pending_questions": critical_pending,
        "readiness_percentage": pct,
        "readiness_label": label,
    }


@router.get("/{project_id}/history")
def list_requirement_history(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    return (
        db.query(RequirementHistory)
        .filter(RequirementHistory.project_id == project_id)
        .order_by(RequirementHistory.changed_at.desc())
        .limit(50)
        .all()
    )


@router.get("/{project_id}")
def list_requirements(
    project_id: str,
    classification: Optional[str] = Query(default=None),
    req_type: Optional[str] = Query(default=None),
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    q = db.query(Requirement).filter(Requirement.project_id == project_id)
    if classification and classification != "all":
        q = q.filter(Requirement.classification == classification)
    if req_type and req_type != "all":
        q = q.filter(Requirement.req_type == req_type)
    items = q.order_by(Requirement.created_at.asc()).all()
    return items


@router.post("/{project_id}", status_code=status.HTTP_201_CREATED)
async def create_requirement(
    project_id: str,
    payload: RequirementCreate,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    vec, _ = await get_text_embedding(f"{payload.title} {payload.description}")
    req = Requirement(
        project_id=project_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        req_type=payload.req_type,
        classification=payload.classification,
        priority=payload.priority,
        source="user_added",
        is_confirmed_by_human=(payload.classification == "confirmed"),
        embedding_vector=vec,
    )
    db.add(req)
    log_activity(
        db,
        action=f"Added requirement: {req.title}",
        entity_type="requirement",
        entity_id=req.id,
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(req)
    return req


@router.patch("/{project_id}/{req_id}")
def update_requirement(
    project_id: str,
    req_id: str,
    payload: RequirementUpdate,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    req = (
        db.query(Requirement)
        .filter(Requirement.id == req_id, Requirement.project_id == project_id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found.")

    data = payload.model_dump(exclude_unset=True)
    change_reason = data.pop("change_reason", "Manual requirement update")
    prev_val = {
        "title": req.title,
        "description": req.description,
        "classification": req.classification,
        "verification_status": req.verification_status,
    }
    for field, val in data.items():
        setattr(req, field, val)
    if data.get("classification") == "confirmed":
        req.is_confirmed_by_human = True
        if req.verification_status != "verified":
            req.verification_status = "human_confirmed"

    db.add(
        RequirementHistory(
            requirement_id=req.id,
            project_id=project_id,
            previous_value=prev_val,
            updated_value={
                "title": req.title,
                "description": req.description,
                "classification": req.classification,
                "verification_status": req.verification_status,
            },
            change_reason=change_reason,
            changed_by=current_user.id,
        )
    )

    log_activity(
        db,
        action=f"Updated requirement classification/details: {req.title}",
        entity_type="requirement",
        entity_id=req.id,
        project_id=project_id,
        user_id=current_user.id,
        details={"classification": req.classification},
    )
    db.commit()
    db.refresh(req)
    return req


@router.delete("/{project_id}/{req_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_requirement(
    project_id: str,
    req_id: str,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    req = (
        db.query(Requirement)
        .filter(Requirement.id == req_id, Requirement.project_id == project_id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found.")
    db.delete(req)
    db.commit()
    return None
