from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_developer_role, verify_project_access
from app.database.session import get_db
from app.models.all_models import (
    ClarificationQuestion,
    ClientResponse,
    Profile,
    Requirement,
    RequirementHistory,
)
from app.schemas.all_schemas import (
    ClientResponseCreate,
    QuestionCreate,
    QuestionUpdate,
)
from app.services.activity_service import create_notification, log_activity

router = APIRouter(prefix="/api/questions", tags=["Clarification Questions"])


@router.get("/{project_id}")
def list_questions(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    questions = (
        db.query(ClarificationQuestion)
        .filter(ClarificationQuestion.project_id == project_id)
        .order_by(ClarificationQuestion.created_at.asc())
        .all()
    )
    responses = (
        db.query(ClientResponse)
        .filter(ClientResponse.project_id == project_id)
        .order_by(ClientResponse.created_at.asc())
        .all()
    )
    resp_map = {}
    for r in responses:
        resp_map.setdefault(r.question_id, []).append(
            {
                "id": r.id,
                "responder_name": r.responder_name,
                "response_text": r.response_text,
                "created_at": r.created_at.isoformat(),
            }
        )

    reqs_map = {
        r.id: r.title
        for r in db.query(Requirement).filter(Requirement.project_id == project_id).all()
    }
    prio_map = {"high": "critical", "medium": "important", "low": "optional"}

    return [
        {
            "id": q.id,
            "project_id": q.project_id,
            "requirement_id": q.requirement_id,
            "requirement_title": reqs_map.get(q.requirement_id, "") if q.requirement_id else "",
            "question_text": q.question_text,
            "context_reason": q.context_reason,
            "category": q.category,
            "priority": prio_map.get(q.priority, q.priority),
            "status": q.status,
            "is_custom": q.is_custom,
            "created_at": q.created_at.isoformat(),
            "responses": resp_map.get(q.id, []),
        }
        for q in questions
    ]


@router.post("/{project_id}", status_code=status.HTTP_201_CREATED)
def create_question(
    project_id: str,
    payload: QuestionCreate,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    q = ClarificationQuestion(
        project_id=project_id,
        requirement_id=payload.requirement_id,
        question_text=payload.question_text.strip(),
        context_reason=payload.context_reason.strip(),
        category=payload.category,
        priority=payload.priority,
        status="open",
        is_custom=True,
    )
    db.add(q)
    db.commit()
    db.refresh(q)
    return q


@router.post("/{project_id}/regenerate")
def regenerate_questions(
    project_id: str,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    unclear_or_missing = (
        db.query(Requirement)
        .filter(
            Requirement.project_id == project_id,
            Requirement.classification.in_(["unclear", "missing"]),
        )
        .all()
    )
    existing_texts = {
        q.question_text.lower()
        for q in db.query(ClarificationQuestion).filter(ClarificationQuestion.project_id == project_id).all()
    }
    created = 0
    for req in unclear_or_missing:
        q_text = f"Can you clarify the exact acceptance criteria and behavior for '{req.title}'?"
        if q_text.lower() not in existing_texts:
            db.add(
                ClarificationQuestion(
                    project_id=project_id,
                    requirement_id=req.id,
                    question_text=q_text,
                    context_reason=f"Requirement is currently marked as '{req.classification}'.",
                    category="scope",
                    priority="critical" if req.priority in {"critical", "high"} else "important",
                    status="open",
                    is_custom=False,
                )
            )
            created += 1

    if created > 0:
        project.status = "AWAITING_CLIENT_RESPONSES"
        if project.owner_id != current_user.id:
            create_notification(
                db,
                user_id=project.owner_id,
                project_id=project_id,
                title="Clarification Questions Ready",
                message=f"Developer added {created} clarification questions for '{project.title}'.",
                category="info",
                link_path=f"/app/projects/{project_id}/questions",
            )
    log_activity(
        db,
        action=f"Regenerated {created} clarification questions",
        entity_type="question",
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    return {"created": created}


@router.patch("/{project_id}/{question_id}")
def update_question(
    project_id: str,
    question_id: str,
    payload: QuestionUpdate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    q = (
        db.query(ClarificationQuestion)
        .filter(ClarificationQuestion.id == question_id, ClarificationQuestion.project_id == project_id)
        .first()
    )
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(q, field, val)
    db.commit()
    db.refresh(q)
    return q


@router.post("/{project_id}/{question_id}/responses", status_code=status.HTTP_201_CREATED)
def add_client_response(
    project_id: str,
    question_id: str,
    payload: ClientResponseCreate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    q = (
        db.query(ClarificationQuestion)
        .filter(ClarificationQuestion.id == question_id, ClarificationQuestion.project_id == project_id)
        .first()
    )
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")

    resp = ClientResponse(
        question_id=question_id,
        project_id=project_id,
        responder_name=payload.responder_name.strip(),
        response_text=payload.response_text.strip(),
        recorded_by=current_user.id,
    )
    q.status = "answered"
    db.add(resp)

    # Update related requirement & record history when a valid response is received
    if q.requirement_id:
        rel_req = (
            db.query(Requirement)
            .filter(Requirement.id == q.requirement_id, Requirement.project_id == project_id)
            .first()
        )
        if rel_req:
            prev_val = {
                "classification": rel_req.classification,
                "ai_rationale": rel_req.ai_rationale,
            }
            rel_req.classification = "confirmed"
            rel_req.is_confirmed_by_human = True
            if rel_req.verification_status != "verified":
                rel_req.verification_status = "human_confirmed"
            rel_req.ai_rationale = (
                f"{rel_req.ai_rationale} [Client Answer: {payload.response_text.strip()}]"
            ).strip()
            db.add(
                RequirementHistory(
                    requirement_id=rel_req.id,
                    project_id=project_id,
                    previous_value=prev_val,
                    updated_value={
                        "classification": rel_req.classification,
                        "ai_rationale": rel_req.ai_rationale,
                    },
                    change_reason=f"Clarification question answered by {payload.responder_name.strip()}",
                    changed_by=current_user.id,
                )
            )
    if project.assigned_developer_id and project.assigned_developer_id != current_user.id:
        create_notification(
            db,
            user_id=project.assigned_developer_id,
            project_id=project_id,
            title="Client Answered Question",
            message=f"{current_user.full_name} answered a clarification question on '{project.title}'.",
            category="success",
            link_path=f"/app/projects/{project_id}/questions",
        )
    log_activity(
        db,
        action="Recorded client response to clarification question",
        entity_type="client_response",
        entity_id=question_id,
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(resp)
    return resp


@router.delete("/{project_id}/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_question(
    project_id: str,
    question_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    q = (
        db.query(ClarificationQuestion)
        .filter(ClarificationQuestion.id == question_id, ClarificationQuestion.project_id == project_id)
        .first()
    )
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")
    db.delete(q)
    db.commit()
    return None
