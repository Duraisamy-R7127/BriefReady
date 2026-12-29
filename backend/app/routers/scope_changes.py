from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_client_role, verify_project_access
from app.database.session import get_db
from app.models.all_models import Profile, ProjectBrief, Requirement, ScopeChange
from app.schemas.all_schemas import ScopeChangeAnalyzeRequest, ScopeChangeDecision
from app.services.activity_service import create_notification, log_activity
from app.services.ai_service import analyze_scope_change_ai, get_text_embedding

router = APIRouter(prefix="/api/scope-changes", tags=["Scope Change Detector"])


@router.get("/{project_id}")
def list_scope_changes(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    return (
        db.query(ScopeChange)
        .filter(ScopeChange.project_id == project_id)
        .order_by(ScopeChange.created_at.desc())
        .all()
    )


@router.post("/{project_id}/analyze", status_code=status.HTTP_201_CREATED)
async def analyze_scope_change(
    project_id: str,
    payload: ScopeChangeAnalyzeRequest,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    brief = db.query(ProjectBrief).filter(ProjectBrief.project_id == project_id).first()
    reqs = db.query(Requirement).filter(Requirement.project_id == project_id, Requirement.classification == "confirmed").all()

    baseline = list(brief.functional_requirements) if brief and brief.functional_requirements else [f"{r.title}: {r.description}" for r in reqs]
    analysis, ai_mode = await analyze_scope_change_ai(baseline, payload.new_request_text)

    sc = ScopeChange(
        project_id=project_id,
        new_request_text=payload.new_request_text.strip(),
        new_requirements=analysis.get("new_requirements", []),
        modified_requirements=analysis.get("modified_requirements", []),
        removed_requirements=analysis.get("removed_requirements", []),
        duplicate_requirements=analysis.get("duplicate_requirements", []),
        conflicts=analysis.get("conflicts", []),
        timeline_impact=analysis.get("timeline_impact", ""),
        budget_impact=analysis.get("budget_impact", ""),
        effort_impact=analysis.get("effort_impact", ""),
        dependency_impact=analysis.get("dependency_impact", ""),
        change_proposal=analysis.get("change_proposal", ""),
        approval_status="pending_client_approval",
        ai_mode=ai_mode,
    )
    db.add(sc)
    log_activity(
        db,
        action=f"Analyzed scope change request ({ai_mode} mode)",
        entity_type="scope_change",
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(sc)
    return sc


@router.post("/{project_id}/{change_id}/decision")
async def decide_scope_change(
    project_id: str,
    change_id: str,
    payload: ScopeChangeDecision,
    current_user: Profile = Depends(require_client_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    sc = db.query(ScopeChange).filter(ScopeChange.id == change_id, ScopeChange.project_id == project_id).first()
    if not sc:
        raise HTTPException(status_code=404, detail="Scope change record not found.")

    sc.approval_status = payload.approval_status
    sc.approved_by = payload.approved_by.strip()
    sc.approved_at = datetime.now(timezone.utc)

    # Only update approved baseline if explicitly approved
    if payload.approval_status == "approved":
        for item in sc.new_requirements:
            vec, _ = await get_text_embedding(item)
            db.add(
                Requirement(
                    project_id=project_id,
                    title=item[:240],
                    description=item,
                    req_type="functional",
                    classification="confirmed",
                    priority="medium",
                    source="scope_change",
                    is_confirmed_by_human=True,
                    embedding_vector=vec,
                )
            )
        brief = db.query(ProjectBrief).filter(ProjectBrief.project_id == project_id).first()
        if brief:
            updated_fr = list(brief.functional_requirements or []) + list(sc.new_requirements or [])
            brief.functional_requirements = updated_fr
            brief.current_version += 1

    if project.assigned_developer_id:
        create_notification(
            db,
            user_id=project.assigned_developer_id,
            project_id=project_id,
            title=f"Scope Change {payload.approval_status.title()}",
            message=f"{current_user.full_name} {payload.approval_status} the scope change proposal on '{project.title}'.",
            category="success" if payload.approval_status == "approved" else "warning",
            link_path=f"/app/projects/{project_id}/scope-changes",
        )
    log_activity(
        db,
        action=f"Scope change {payload.approval_status} by {sc.approved_by}",
        entity_type="scope_change",
        entity_id=sc.id,
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(sc)
    return sc
