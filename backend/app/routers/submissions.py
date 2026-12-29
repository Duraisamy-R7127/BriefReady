from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user, require_approved_for_development, require_client_role, require_developer_role, verify_project_access
from app.database.session import get_db
from app.models.all_models import Profile, Submission
from app.schemas.all_schemas import SubmissionClientDecision, SubmissionUpsert
from app.services.activity_service import create_notification, log_activity
from app.services.file_service import ALLOWED_ARCHIVE_EXTENSIONS, MAX_UPLOAD_BYTES, sanitize_filename

router = APIRouter(prefix="/api/submissions", tags=["Final Submission Portal"])


def _validate_url(url: str, label: str) -> None:
    if url and not (url.startswith("http://") or url.startswith("https://")):
        raise HTTPException(status_code=400, detail=f"{label} must start with http:// or https://")


@router.get("/{project_id}")
def get_submission(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    return db.query(Submission).filter(Submission.project_id == project_id).first()


@router.put("/{project_id}")
def upsert_submission(
    project_id: str,
    payload: SubmissionUpsert,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    require_approved_for_development(project)
    _validate_url(payload.live_website_url, "Live website URL")
    _validate_url(payload.github_repo_url, "GitHub repository URL")
    _validate_url(payload.demo_video_url, "Demo video URL")
    _validate_url(payload.documentation_url, "Documentation URL")

    sub = db.query(Submission).filter(Submission.project_id == project_id).first()
    if not sub:
        sub = Submission(project_id=project_id)
        db.add(sub)

    sub.live_website_url = payload.live_website_url.strip()
    sub.github_repo_url = payload.github_repo_url.strip()
    sub.demo_video_url = payload.demo_video_url.strip()
    sub.documentation_url = payload.documentation_url.strip()
    sub.team_details = payload.team_details
    sub.submission_notes = payload.submission_notes.strip()
    sub.submitted_at = datetime.now(timezone.utc)
    sub.client_status = "pending_review"

    project.status = "FINAL_REVIEW"
    project.progress_percent = 95

    log_activity(
        db,
        action="Submitted final project deliverables for client review",
        entity_type="submission",
        project_id=project_id,
        user_id=current_user.id,
    )
    create_notification(
        db,
        user_id=project.owner_id,
        project_id=project_id,
        title="Final Project Ready for Review",
        message=f"Final deliverables for '{project.title}' have been submitted for your acceptance.",
        category="success",
        link_path=f"/app/projects/{project_id}/submission",
    )
    db.commit()
    db.refresh(sub)
    return sub


@router.post("/{project_id}/client-decision")
def client_review_submission(
    project_id: str,
    payload: SubmissionClientDecision,
    current_user: Profile = Depends(require_client_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    sub = db.query(Submission).filter(Submission.project_id == project_id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="No final submission found.")
    if sub.client_status == "accepted" and project.status == "COMPLETED":
        raise HTTPException(status_code=409, detail="Final delivery has already been accepted.")

    sub.client_status = payload.decision
    sub.client_feedback = payload.feedback.strip()
    sub.reviewed_at = datetime.now(timezone.utc)

    if payload.decision == "accepted":
        project.status = "COMPLETED"
        project.progress_percent = 100
    else:
        project.status = "IN_DEVELOPMENT"
        project.progress_percent = 85

    if project.assigned_developer_id:
        create_notification(
            db,
            user_id=project.assigned_developer_id,
            project_id=project_id,
            title=f"Final Delivery {payload.decision.replace('_', ' ').title()}",
            message=f"{current_user.full_name} marked final delivery for '{project.title}' as '{payload.decision}'.",
            category="success" if payload.decision == "accepted" else "warning",
            link_path=f"/app/projects/{project_id}/submission",
        )

    log_activity(
        db,
        action=f"Client final delivery decision: {payload.decision}",
        entity_type="submission",
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(sub)
    return sub


@router.post("/{project_id}/upload")
async def upload_submission_file(
    project_id: str,
    file_kind: str,
    file: UploadFile = File(...),
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    if file_kind not in {"source_zip", "project_pdf", "ppt"}:
        raise HTTPException(status_code=400, detail="file_kind must be source_zip, project_pdf, or ppt.")

    safe_name = sanitize_filename(file.filename or "artifact")
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_ARCHIVE_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Allowed file types: .zip, .pdf, .ppt, .pptx, .docx")

    content = await file.read()
    if len(content) > MAX_UPLOAD_BYTES * 5:
        raise HTTPException(status_code=400, detail="File exceeds 50 MB limit.")

    settings = get_settings()
    dest_dir = Path(settings.UPLOAD_DIR) / project_id / "submissions"
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / f"{file_kind}_{safe_name}"
    dest.write_bytes(content)

    sub = db.query(Submission).filter(Submission.project_id == project_id).first()
    if not sub:
        sub = Submission(project_id=project_id)
        db.add(sub)

    if file_kind == "source_zip":
        sub.source_zip_path = str(dest)
    elif file_kind == "project_pdf":
        sub.project_pdf_path = str(dest)
    else:
        sub.ppt_path = str(dest)

    db.commit()
    db.refresh(sub)
    return {"file_kind": file_kind, "filename": safe_name, "submission": sub}


@router.get("/{project_id}/download/{file_kind}")
def download_submission_file(
    project_id: str,
    file_kind: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    sub = db.query(Submission).filter(Submission.project_id == project_id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Submission not found.")

    path_map = {
        "source_zip": sub.source_zip_path,
        "project_pdf": sub.project_pdf_path,
        "ppt": sub.ppt_path,
    }
    file_path = path_map.get(file_kind)
    if not file_path or not Path(file_path).exists():
        raise HTTPException(status_code=404, detail="Requested file not uploaded yet.")
    return FileResponse(path=file_path, filename=Path(file_path).name)
