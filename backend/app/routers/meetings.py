from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, verify_project_access
from app.database.session import get_db
from app.models.all_models import (
    MeetingActionItem,
    MeetingRecord,
    Profile,
    ProjectTask,
    Requirement,
)
from app.schemas.all_schemas import MeetingCreate
from app.services.activity_service import log_activity
from app.services.ai_service import analyze_meeting_transcript_ai, get_text_embedding

router = APIRouter(prefix="/api/meetings", tags=["Meeting Assistant"])


@router.get("/{project_id}")
def list_meetings(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    meetings = (
        db.query(MeetingRecord)
        .filter(MeetingRecord.project_id == project_id)
        .order_by(MeetingRecord.created_at.desc())
        .all()
    )
    items = (
        db.query(MeetingActionItem)
        .filter(MeetingActionItem.project_id == project_id)
        .all()
    )
    item_map = {}
    for it in items:
        item_map.setdefault(it.meeting_id, []).append(it)

    return [
        {
            "id": m.id,
            "project_id": m.project_id,
            "title": m.title,
            "meeting_date": m.meeting_date.isoformat() if m.meeting_date else None,
            "transcript_text": m.transcript_text,
            "summary": m.summary,
            "decisions": m.decisions,
            "new_requirements": m.new_requirements,
            "pending_questions": m.pending_questions,
            "ai_mode": m.ai_mode,
            "created_at": m.created_at.isoformat(),
            "action_items": item_map.get(m.id, []),
        }
        for m in meetings
    ]


@router.post("/{project_id}", status_code=status.HTTP_201_CREATED)
async def analyze_meeting(
    project_id: str,
    payload: MeetingCreate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    analysis, ai_mode = await analyze_meeting_transcript_ai(payload.title, payload.transcript_text)

    meeting = MeetingRecord(
        project_id=project_id,
        title=payload.title.strip(),
        meeting_date=payload.meeting_date,
        transcript_text=payload.transcript_text.strip(),
        summary=analysis.get("summary", ""),
        decisions=analysis.get("decisions", []),
        new_requirements=analysis.get("new_requirements", []),
        pending_questions=analysis.get("pending_questions", []),
        ai_mode=ai_mode,
    )
    db.add(meeting)
    db.flush()

    for act in analysis.get("action_items", []):
        db.add(
            MeetingActionItem(
                meeting_id=meeting.id,
                project_id=project_id,
                description=act.get("description", "Follow up"),
                owner_name=act.get("owner_name", "Team"),
                status="open",
            )
        )

    log_activity(
        db,
        action=f"Analyzed meeting '{meeting.title}' ({ai_mode} mode)",
        entity_type="meeting",
        entity_id=meeting.id,
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(meeting)
    return meeting


@router.post("/{project_id}/{meeting_id}/save-to-project")
async def save_meeting_items_to_project(
    project_id: str,
    meeting_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    meeting = db.query(MeetingRecord).filter(MeetingRecord.id == meeting_id, MeetingRecord.project_id == project_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting record not found.")

    reqs_added = 0
    for req_text in meeting.new_requirements or []:
        vec, _ = await get_text_embedding(req_text)
        db.add(
            Requirement(
                project_id=project_id,
                title=req_text[:240],
                description=req_text,
                req_type="functional",
                classification="unclear",
                priority="medium",
                source="meeting",
                ai_rationale=f"Extracted from meeting: {meeting.title}",
                embedding_vector=vec,
            )
        )
        reqs_added += 1

    tasks_added = 0
    action_items = db.query(MeetingActionItem).filter(MeetingActionItem.meeting_id == meeting_id, MeetingActionItem.status == "open").all()
    for item in action_items:
        db.add(
            ProjectTask(
                project_id=project_id,
                title=item.description[:240],
                description=f"Action item from meeting '{meeting.title}'",
                assignee_name=item.owner_name,
                status="todo",
                priority="medium",
            )
        )
        item.status = "saved_to_tasks"
        tasks_added += 1

    log_activity(
        db,
        action=f"Saved {reqs_added} requirements and {tasks_added} tasks from meeting '{meeting.title}'",
        entity_type="meeting",
        entity_id=meeting.id,
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    return {"requirements_added": reqs_added, "tasks_added": tasks_added}
