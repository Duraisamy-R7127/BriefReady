from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.security import generate_share_token, get_current_user, verify_project_access
from app.database.session import get_db
from app.models.all_models import (
    ActivityLog,
    Profile,
    Project,
    ProjectInvitation,
    ProjectMember,
    SupportRequest,
)
from app.schemas.all_schemas import (
    SupportRequestCreate,
    TeamInviteCreate,
    TeamMemberRoleUpdate,
)
from app.services.activity_service import create_notification, log_activity

router = APIRouter(prefix="/api/workspace", tags=["Workspace Modules"])


# --- A. Activity History ---
@router.get("/activity")
def list_workspace_activity(
    search: Optional[str] = Query(default=None),
    project_id: Optional[str] = Query(default=None),
    entity_type: Optional[str] = Query(default=None),
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    member_ids = [
        m.project_id
        for m in db.query(ProjectMember).filter(ProjectMember.user_id == current_user.id).all()
    ]
    permitted_projects = (
        db.query(Project)
        .filter(or_(Project.owner_id == current_user.id, Project.id.in_(member_ids)))
        .all()
    )
    project_map = {p.id: p.title for p in permitted_projects}
    permitted_ids = list(project_map.keys())

    if project_id and project_id != "all" and project_id not in project_map:
        raise HTTPException(status_code=403, detail="Unauthorized project filter.")

    if not permitted_ids:
        return []

    q = db.query(ActivityLog).filter(ActivityLog.project_id.in_(permitted_ids))
    if project_id and project_id != "all":
        q = q.filter(ActivityLog.project_id == project_id)
    if entity_type and entity_type != "all":
        q = q.filter(ActivityLog.entity_type == entity_type)
    if search:
        term = f"%{search.strip()}%"
        q = q.filter(ActivityLog.action.ilike(term))

    logs = q.order_by(ActivityLog.created_at.desc()).limit(100).all()
    return [
        {
            "id": l.id,
            "project_id": l.project_id,
            "project_title": project_map.get(l.project_id, "Workspace"),
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "details": l.details,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]


# --- B. Help & Support ---
@router.get("/support")
def list_support_requests(
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(SupportRequest)
        .filter(SupportRequest.user_id == current_user.id)
        .order_by(SupportRequest.created_at.desc())
        .all()
    )


@router.post("/support", status_code=status.HTTP_201_CREATED)
def create_support_request(
    payload: SupportRequestCreate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = SupportRequest(
        user_id=current_user.id,
        subject=payload.subject.strip(),
        category=payload.category,
        message=payload.message.strip(),
        status="open",
    )
    db.add(req)
    create_notification(
        db,
        user_id=current_user.id,
        title="Support Request Submitted",
        message=f"Your request '{req.subject}' has been saved.",
        category="info",
        link_path="/app/support",
    )
    db.commit()
    db.refresh(req)
    return req


# --- C. Team Management ---
def _require_project_owner(project_id: str, user: Profile, db: Session) -> Project:
    project = verify_project_access(project_id, user, db)
    if project.owner_id != user.id and user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the project owner can manage team members and permissions.",
        )
    return project


@router.get("/teams/{project_id}")
def get_project_team(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    members = (
        db.query(ProjectMember, Profile)
        .join(Profile, ProjectMember.user_id == Profile.id)
        .filter(ProjectMember.project_id == project_id)
        .all()
    )
    invitations = (
        db.query(ProjectInvitation)
        .filter(ProjectInvitation.project_id == project_id)
        .order_by(ProjectInvitation.created_at.desc())
        .all()
    )
    return {
        "project_id": project.id,
        "project_title": project.title,
        "is_owner": project.owner_id == current_user.id,
        "email_delivery_configured": False,
        "members": [
            {
                "id": m.id,
                "user_id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "role": m.member_role,
                "joined_at": m.created_at.isoformat(),
            }
            for m, u in members
        ],
        "invitations": [
            {
                "id": inv.id,
                "email": inv.email,
                "role": inv.role,
                "status": inv.status,
                "token": inv.token,
                "created_at": inv.created_at.isoformat(),
            }
            for inv in invitations
        ],
    }


@router.post("/teams/{project_id}/invite", status_code=status.HTTP_201_CREATED)
def invite_team_member(
    project_id: str,
    payload: TeamInviteCreate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = _require_project_owner(project_id, current_user, db)
    email = payload.email.lower().strip()

    existing_user = db.query(Profile).filter(Profile.email == email).first()
    if existing_user:
        existing_member = (
            db.query(ProjectMember)
            .filter(ProjectMember.project_id == project_id, ProjectMember.user_id == existing_user.id)
            .first()
        )
        if existing_member:
            existing_member.member_role = payload.role
            db.commit()
            return {"status": "updated_existing_member", "email": email, "role": payload.role, "email_delivery_configured": False}

        db.add(ProjectMember(project_id=project_id, user_id=existing_user.id, member_role=payload.role))
        create_notification(
            db,
            user_id=existing_user.id,
            project_id=project_id,
            title="Added to Project Team",
            message=f"You were added to '{project.title}' as {payload.role}.",
            category="info",
            link_path=f"/app/projects/{project_id}/request",
        )
        log_activity(
            db,
            action=f"Added {email} to team as {payload.role}",
            entity_type="team",
            project_id=project_id,
            user_id=current_user.id,
        )
        db.commit()
        return {"status": "added_existing_user", "email": email, "role": payload.role, "email_delivery_configured": False}

    # User hasn't registered yet -> store real pending invitation
    invite = ProjectInvitation(
        project_id=project_id,
        email=email,
        role=payload.role,
        invited_by=current_user.id,
        status="pending",
        token=generate_share_token(),
    )
    db.add(invite)
    log_activity(
        db,
        action=f"Created team invitation for {email} ({payload.role})",
        entity_type="team",
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(invite)
    return {
        "status": "invitation_created",
        "invitation": invite,
        "email_delivery_configured": False,
        "notice": "Automated email sending is not configured. Share the invite record or ask the user to register with this email.",
    }


@router.patch("/teams/{project_id}/members/{member_id}")
def update_member_role(
    project_id: str,
    member_id: str,
    payload: TeamMemberRoleUpdate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = _require_project_owner(project_id, current_user, db)
    member = (
        db.query(ProjectMember)
        .filter(ProjectMember.id == member_id, ProjectMember.project_id == project_id)
        .first()
    )
    if not member:
        raise HTTPException(status_code=404, detail="Team member not found.")
    if member.user_id == project.owner_id:
        raise HTTPException(status_code=400, detail="Cannot change the primary project owner's role.")
    member.member_role = payload.role
    db.commit()
    return {"id": member.id, "role": member.member_role}


@router.delete("/teams/{project_id}/members/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_team_member(
    project_id: str,
    member_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = _require_project_owner(project_id, current_user, db)
    member = (
        db.query(ProjectMember)
        .filter(ProjectMember.id == member_id, ProjectMember.project_id == project_id)
        .first()
    )
    if not member:
        raise HTTPException(status_code=404, detail="Team member not found.")
    if member.user_id == project.owner_id:
        raise HTTPException(status_code=400, detail="Cannot remove the project owner.")
    db.delete(member)
    db.commit()
    return None


@router.delete("/teams/{project_id}/invitations/{invite_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_invitation(
    project_id: str,
    invite_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_project_owner(project_id, current_user, db)
    inv = (
        db.query(ProjectInvitation)
        .filter(ProjectInvitation.id == invite_id, ProjectInvitation.project_id == project_id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Invitation not found.")
    db.delete(inv)
    db.commit()
    return None
