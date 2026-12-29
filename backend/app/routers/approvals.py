from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import generate_share_token, get_current_user, require_client_role, require_developer_role, verify_project_access
from app.database.session import get_db
from app.models.all_models import (
    Approval,
    ApprovalComment,
    ClarificationQuestion,
    Profile,
    Project,
    ProjectBrief,
)
from app.schemas.all_schemas import (
    ApprovalCommentCreate,
    ApprovalCreate,
    ApprovalDecision,
)
from app.services.activity_service import create_notification, log_activity

router = APIRouter(prefix="/api/approvals", tags=["Client Approvals"])


@router.get("/{project_id}")
def list_approvals(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    approvals = (
        db.query(Approval)
        .filter(Approval.project_id == project_id)
        .order_by(Approval.created_at.desc())
        .all()
    )
    comments = (
        db.query(ApprovalComment)
        .filter(ApprovalComment.project_id == project_id)
        .order_by(ApprovalComment.created_at.asc())
        .all()
    )
    c_map = {}
    for c in comments:
        c_map.setdefault(c.approval_id, []).append(c)

    return [
        {
            "id": a.id,
            "project_id": a.project_id,
            "brief_id": a.brief_id,
            "brief_version": a.brief_version,
            "share_token": a.share_token,
            "status": a.status,
            "reviewer_name": a.reviewer_name,
            "reviewer_email": a.reviewer_email,
            "decision_note": a.decision_note,
            "decided_at": a.decided_at.isoformat() if a.decided_at else None,
            "created_at": a.created_at.isoformat(),
            "comments": c_map.get(a.id, []),
        }
        for a in approvals
    ]


@router.post("/{project_id}", status_code=status.HTTP_201_CREATED)
def create_approval_link(
    project_id: str,
    payload: ApprovalCreate,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    brief = db.query(ProjectBrief).filter(ProjectBrief.project_id == project_id).first()
    if not brief:
        raise HTTPException(status_code=400, detail="Generate a project brief before requesting client approval.")

    approval = Approval(
        project_id=project_id,
        brief_id=brief.id,
        brief_version=brief.current_version,
        share_token=generate_share_token(),
        status="pending_review",
        reviewer_name=payload.reviewer_name.strip() or project.client_name,
        reviewer_email=payload.reviewer_email.strip() or project.client_email,
    )
    db.add(approval)
    project.status = "AWAITING_CLIENT_APPROVAL"
    if project.owner_id != current_user.id:
        create_notification(
            db,
            user_id=project.owner_id,
            project_id=project_id,
            title="Project Brief Ready for Approval",
            message=f"Brief v{brief.current_version} for '{project.title}' is awaiting your approval.",
            category="info",
            link_path=f"/app/projects/{project_id}/approvals",
        )
    log_activity(
        db,
        action=f"Created client review link for Brief v{brief.current_version}",
        entity_type="approval",
        entity_id=approval.id,
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(approval)
    return approval


@router.post("/{project_id}/client-decision")
def authenticated_client_decision(
    project_id: str,
    payload: ApprovalDecision,
    current_user: Profile = Depends(require_client_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    brief = db.query(ProjectBrief).filter(ProjectBrief.project_id == project_id).first()
    if not brief:
        raise HTTPException(status_code=404, detail="Project brief not found.")

    if project.status == "APPROVED" and payload.status == "approved":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This project brief has already been approved.",
        )

    if payload.status == "approved":
        open_questions = (
            db.query(ClarificationQuestion)
            .filter(
                ClarificationQuestion.project_id == project_id,
                ClarificationQuestion.status == "open",
            )
            .count()
        )
        if open_questions > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Please answer all {open_questions} open clarification question(s) before approving the brief.",
            )

    approval = (
        db.query(Approval)
        .filter(Approval.project_id == project_id)
        .order_by(Approval.created_at.desc())
        .first()
    )
    if approval and approval.status == "approved" and approval.brief_version == brief.current_version and payload.status == "approved":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This project brief version has already been approved.",
        )

    if not approval or approval.brief_version != brief.current_version:
        approval = Approval(
            project_id=project_id,
            brief_id=brief.id,
            brief_version=brief.current_version,
            share_token=generate_share_token(),
        )
        db.add(approval)

    approval.status = payload.status
    approval.reviewer_name = payload.reviewer_name.strip() or current_user.full_name
    approval.reviewer_email = payload.reviewer_email.strip() or current_user.email
    approval.decision_note = payload.decision_note.strip()
    approval.decided_at = datetime.now(timezone.utc)

    if payload.status == "approved":
        project.status = "APPROVED"
        project.progress_percent = 0
    elif payload.status == "changes_requested":
        project.status = "REVISION_REQUESTED"
    else:
        project.status = "REJECTED"

    if project.assigned_developer_id:
        create_notification(
            db,
            user_id=project.assigned_developer_id,
            project_id=project.id,
            title=f"Client Brief {payload.status.replace('_', ' ').title()}",
            message=f"{approval.reviewer_name} marked Brief v{approval.brief_version} for '{project.title}' as '{payload.status}'.",
            category="success" if payload.status == "approved" else "warning",
            link_path=f"/app/projects/{project.id}/planning",
        )

    log_activity(
        db,
        action=f"Client decision: {payload.status} by {approval.reviewer_name}",
        entity_type="approval",
        entity_id=approval.id,
        project_id=project.id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(approval)
    return {
        "approval": approval,
        "project_status": project.status,
        "message": "Project Brief Approved Successfully!" if payload.status == "approved" else "Decision recorded.",
    }


# --- Public Shareable Client Review Endpoints ---
@router.get("/public/{share_token}")
def get_public_review(share_token: str, db: Session = Depends(get_db)):
    approval = db.query(Approval).filter(Approval.share_token == share_token).first()
    if not approval:
        raise HTTPException(status_code=404, detail="Review link not found or expired.")
    project = db.query(Project).filter(Project.id == approval.project_id).first()
    brief = db.query(ProjectBrief).filter(ProjectBrief.id == approval.brief_id).first()
    comments = (
        db.query(ApprovalComment)
        .filter(ApprovalComment.approval_id == approval.id)
        .order_by(ApprovalComment.created_at.asc())
        .all()
    )
    return {
        "approval": approval,
        "project": {
            "id": project.id,
            "title": project.title,
            "category": project.category,
            "client_name": project.client_name,
        },
        "brief": brief,
        "comments": comments,
    }


@router.post("/public/{share_token}/comments", status_code=status.HTTP_201_CREATED)
def add_public_comment(
    share_token: str,
    payload: ApprovalCommentCreate,
    db: Session = Depends(get_db),
):
    approval = db.query(Approval).filter(Approval.share_token == share_token).first()
    if not approval:
        raise HTTPException(status_code=404, detail="Review link not found.")
    comment = ApprovalComment(
        approval_id=approval.id,
        project_id=approval.project_id,
        author_name=payload.author_name.strip(),
        author_role=payload.author_role,
        section_ref=payload.section_ref,
        comment_text=payload.comment_text.strip(),
    )
    db.add(comment)
    log_activity(
        db,
        action=f"Client comment by {payload.author_name}",
        entity_type="approval_comment",
        entity_id=approval.id,
        project_id=approval.project_id,
    )
    db.commit()
    db.refresh(comment)
    return comment


@router.post("/public/{share_token}/decision")
def submit_public_decision(
    share_token: str,
    payload: ApprovalDecision,
    db: Session = Depends(get_db),
):
    approval = db.query(Approval).filter(Approval.share_token == share_token).first()
    if not approval:
        raise HTTPException(status_code=404, detail="Review link not found.")
    if approval.status == "approved" and payload.status == "approved":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This project brief has already been approved.",
        )

    approval.status = payload.status
    approval.reviewer_name = payload.reviewer_name.strip()
    approval.reviewer_email = payload.reviewer_email.strip()
    approval.decision_note = payload.decision_note.strip()
    approval.decided_at = datetime.now(timezone.utc)

    project = db.query(Project).filter(Project.id == approval.project_id).first()
    if project:
        if payload.status == "approved":
            project.status = "APPROVED"
            project.progress_percent = 0
        elif payload.status == "changes_requested":
            project.status = "REVISION_REQUESTED"
        else:
            project.status = "REJECTED"

        notify_targets = {project.owner_id}
        if project.assigned_developer_id:
            notify_targets.add(project.assigned_developer_id)
        for uid in notify_targets:
            create_notification(
                db,
                user_id=uid,
                project_id=project.id,
                title=f"Client Review: {payload.status.replace('_', ' ').title()}",
                message=f"{approval.reviewer_name} marked Brief v{approval.brief_version} as '{payload.status}'.",
                category="success" if payload.status == "approved" else "warning",
                link_path=f"/app/projects/{project.id}/planning" if payload.status == "approved" else f"/app/projects/{project.id}/approvals",
            )

    log_activity(
        db,
        action=f"Client decision: {payload.status} by {approval.reviewer_name}",
        entity_type="approval",
        entity_id=approval.id,
        project_id=approval.project_id,
    )
    db.commit()
    db.refresh(approval)
    return approval
