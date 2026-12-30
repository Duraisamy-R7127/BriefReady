import os
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user, verify_project_access
from app.database.session import get_db
from app.models.all_models import (
    ClarificationQuestion,
    Profile,
    ProjectRequest,
    Requirement,
)
from app.services.activity_service import create_notification, log_activity
from app.services.ai_service import analyze_project_request, get_text_embedding
from app.services.file_service import extract_text_from_upload

router = APIRouter(prefix="/api/analysis", tags=["AI Analysis"])


@router.get("/{project_id}/requests")
def list_project_requests(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    reqs = (
        db.query(ProjectRequest)
        .filter(ProjectRequest.project_id == project_id)
        .order_by(ProjectRequest.created_at.desc())
        .all()
    )
    return reqs


@router.post("/{project_id}/submit", status_code=status.HTTP_201_CREATED)
async def submit_and_analyze_request(
    project_id: str,
    raw_text: str = Form(...),
    objectives: str = Form(""),
    source_type: str = Form("text"),
    run_analysis: bool = Form(True),
    files: Optional[List[UploadFile]] = File(default=None),
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    if run_analysis and current_user.role == "client":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the assigned developer can execute AI requirement analysis.",
        )
    settings = get_settings()

    attachment_names: List[str] = []
    attachment_paths: List[str] = []
    extracted_parts: List[str] = []

    if files:
        upload_dir = Path(settings.UPLOAD_DIR) / project_id
        upload_dir.mkdir(parents=True, exist_ok=True)
        for f in files:
            if not f.filename:
                continue
            safe_name, extracted, raw_bytes = await extract_text_from_upload(f)
            dest = upload_dir / safe_name
            dest.write_bytes(raw_bytes)
            attachment_names.append(safe_name)
            attachment_paths.append(str(dest))
            if extracted:
                extracted_parts.append(f"[From {safe_name}]\n{extracted}")

    combined_text = raw_text.strip()
    if extracted_parts:
        combined_text = f"{combined_text}\n\n" + "\n\n".join(extracted_parts)

    req_record = ProjectRequest(
        project_id=project_id,
        submitted_by=current_user.id,
        raw_text=raw_text.strip(),
        objectives=objectives.strip(),
        source_type="mixed" if attachment_names and raw_text.strip() else source_type,
        attachment_names=attachment_names,
        attachment_paths=attachment_paths,
        extracted_text="\n\n".join(extracted_parts),
        analysis_status="processing" if run_analysis else "pending",
    )
    db.add(req_record)
    db.flush()

    if not run_analysis:
        log_activity(
            db,
            action="Saved project request draft",
            entity_type="project_request",
            entity_id=req_record.id,
            project_id=project_id,
            user_id=current_user.id,
        )
        db.commit()
        db.refresh(req_record)
        return {"request": req_record, "ai_mode": "draft", "requirements_created": 0, "questions_created": 0}

    analysis, ai_mode = await analyze_project_request(
        project_title=project.title,
        category=project.category,
        target_audience=project.target_audience,
        raw_text=combined_text,
        objectives=objectives,
    )

    req_record.analysis_status = "completed"
    req_record.analysis_summary = analysis.model_dump()
    req_record.ai_mode = ai_mode

    created_reqs = 0
    first_unclear_id = None
    for item in [*analysis.functional_requirements, *analysis.non_functional_requirements]:
        vec, _ = await get_text_embedding(f"{item.title} {item.description}")
        r = Requirement(
            project_id=project_id,
            request_id=req_record.id,
            title=item.title[:250],
            description=item.description,
            req_type=item.req_type,
            classification=item.classification if item.classification in {"confirmed", "unclear", "missing"} else "unclear",
            priority=item.priority if item.priority in {"critical", "high", "medium", "low"} else "medium",
            source="ai_extracted",
            ai_rationale=item.ai_rationale,
            is_confirmed_by_human=False,
            original_quote=item.original_quote,
            verification_status=item.verification_status,
            confidence_score=item.confidence_score,
            embedding_vector=vec,
        )
        db.add(r)
        db.flush()
        if first_unclear_id is None and r.classification in {"unclear", "missing"}:
            first_unclear_id = r.id
        created_reqs += 1

    existing_q_texts = {
        q.question_text.strip().lower()
        for q in db.query(ClarificationQuestion)
        .filter(ClarificationQuestion.project_id == project_id)
        .all()
    }
    created_qs = 0
    for q in analysis.clarification_questions:
        q_text = q.get("question_text", "Please clarify this requirement.").strip()
        if q_text.lower() in existing_q_texts:
            continue
        existing_q_texts.add(q_text.lower())
        raw_prio = q.get("priority", "important").lower()
        norm_prio = {"high": "critical", "medium": "important", "low": "optional"}.get(raw_prio, raw_prio)
        if norm_prio not in {"critical", "important", "optional"}:
            norm_prio = "important"
        cq = ClarificationQuestion(
            project_id=project_id,
            requirement_id=first_unclear_id,
            question_text=q_text,
            context_reason=q.get("context_reason", ""),
            category=q.get("category", "general"),
            priority=norm_prio,
            status="open",
            is_custom=False,
        )
        db.add(cq)
        created_qs += 1

    project.status = "ANALYSIS_IN_PROGRESS"
    project.progress_percent = max(project.progress_percent, 25)

    log_activity(
        db,
        action=f"Ran AI requirement analysis ({ai_mode} mode)",
        entity_type="project_request",
        entity_id=req_record.id,
        project_id=project_id,
        user_id=current_user.id,
        details={"requirements_created": created_reqs, "questions_created": created_qs},
    )
    if project.owner_id != current_user.id:
        create_notification(
            db,
            user_id=project.owner_id,
            project_id=project_id,
            title="AI Requirement Analysis Completed",
            message=f"Developer analyzed '{project.title}' ({created_reqs} requirements, {created_qs} questions).",
            category="info",
            link_path=f"/app/projects/{project_id}/analysis",
        )
    db.commit()
    db.refresh(req_record)

    return {
        "request": req_record,
        "ai_mode": ai_mode,
        "requirements_created": created_reqs,
        "questions_created": created_qs,
    }
