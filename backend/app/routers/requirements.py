from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_developer_role, verify_project_access
from app.database.session import get_db
from app.models.all_models import Profile, Requirement
from app.schemas.all_schemas import RequirementCreate, RequirementUpdate
from app.services.activity_service import log_activity
from app.services.ai_service import get_text_embedding

router = APIRouter(prefix="/api/requirements", tags=["Requirements"])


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
    for field, val in data.items():
        setattr(req, field, val)
    if data.get("classification") == "confirmed":
        req.is_confirmed_by_human = True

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
