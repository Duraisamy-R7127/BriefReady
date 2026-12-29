from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import generate_share_token, get_current_user, require_developer_role, verify_project_access
from app.database.session import get_db
from app.models.all_models import (
    BriefVersion,
    ClarificationQuestion,
    ClientResponse,
    Profile,
    ProjectBrief,
    Requirement,
)
from app.schemas.all_schemas import BriefUpdate
from app.services.activity_service import create_notification, log_activity
from app.services.ai_service import generate_brief_content

router = APIRouter(prefix="/api/briefs", tags=["Project Briefs"])


def _brief_snapshot(brief: ProjectBrief) -> dict:
    return {
        "executive_summary": brief.executive_summary,
        "problem_statement": brief.problem_statement,
        "objectives": brief.objectives,
        "scope": brief.scope,
        "functional_requirements": brief.functional_requirements,
        "non_functional_requirements": brief.non_functional_requirements,
        "user_roles": brief.user_roles,
        "modules": brief.modules,
        "technology_suggestions": brief.technology_suggestions,
        "assumptions": brief.assumptions,
        "constraints": brief.constraints,
        "risks": brief.risks,
        "deliverables": brief.deliverables,
        "acceptance_criteria": brief.acceptance_criteria,
    }


@router.get("/{project_id}")
def get_brief(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    brief = db.query(ProjectBrief).filter(ProjectBrief.project_id == project_id).first()
    versions = (
        db.query(BriefVersion)
        .filter(BriefVersion.project_id == project_id)
        .order_by(BriefVersion.version_number.desc())
        .all()
    )
    return {"brief": brief, "versions": versions}


@router.post("/{project_id}/generate", status_code=status.HTTP_201_CREATED)
async def generate_brief(
    project_id: str,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    reqs = db.query(Requirement).filter(Requirement.project_id == project_id).all()
    confirmed = [f"{r.title}: {r.description}" for r in reqs if r.classification == "confirmed"]
    unclear = [f"{r.title}: {r.description}" for r in reqs if r.classification in {"unclear", "missing"}]

    questions = db.query(ClarificationQuestion).filter(ClarificationQuestion.project_id == project_id).all()
    q_map = {q.id: q.question_text for q in questions}
    responses = db.query(ClientResponse).filter(ClientResponse.project_id == project_id).all()
    answered_qa = [
        {"question": q_map.get(r.question_id, ""), "answer": r.response_text}
        for r in responses
    ]

    content, ai_mode = await generate_brief_content(
        project_title=project.title,
        category=project.category,
        target_audience=project.target_audience,
        confirmed_reqs=confirmed,
        unclear_reqs=unclear,
        answered_qa=answered_qa,
    )

    brief = db.query(ProjectBrief).filter(ProjectBrief.project_id == project_id).first()
    if not brief:
        brief = ProjectBrief(
            project_id=project_id,
            current_version=1,
            share_token=generate_share_token(),
        )
        db.add(brief)
    else:
        brief.current_version += 1

    brief.executive_summary = content.get("executive_summary", "")
    brief.problem_statement = content.get("problem_statement", "")
    brief.objectives = content.get("objectives", [])
    brief.scope = content.get("scope", "")
    brief.functional_requirements = content.get("functional_requirements", [])
    brief.non_functional_requirements = content.get("non_functional_requirements", [])
    brief.user_roles = content.get("user_roles", [])
    brief.modules = content.get("modules", [])
    brief.technology_suggestions = content.get("technology_suggestions", [])
    brief.assumptions = content.get("assumptions", [])
    brief.constraints = content.get("constraints", [])
    brief.risks = content.get("risks", [])
    brief.deliverables = content.get("deliverables", [])
    brief.acceptance_criteria = content.get("acceptance_criteria", [])
    brief.ai_mode = ai_mode
    db.flush()

    db.add(
        BriefVersion(
            brief_id=brief.id,
            project_id=project_id,
            version_number=brief.current_version,
            snapshot=_brief_snapshot(brief),
            change_note=f"AI Generated v{brief.current_version} ({ai_mode} mode)",
            created_by=current_user.id,
        )
    )
    project.status = "brief_ready"
    project.progress_percent = max(project.progress_percent, 45)

    log_activity(
        db,
        action=f"Generated Project Brief v{brief.current_version}",
        entity_type="project_brief",
        entity_id=brief.id,
        project_id=project_id,
        user_id=current_user.id,
    )
    create_notification(
        db,
        user_id=current_user.id,
        project_id=project_id,
        title="Project Brief Generated",
        message=f"Brief v{brief.current_version} for '{project.title}' is ready for review and PDF export.",
        category="success",
        link_path=f"/app/projects/{project_id}/brief",
    )
    db.commit()
    db.refresh(brief)
    return {"brief": brief, "ai_mode": ai_mode}


@router.put("/{project_id}")
def update_brief(
    project_id: str,
    payload: BriefUpdate,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    brief = db.query(ProjectBrief).filter(ProjectBrief.project_id == project_id).first()
    if not brief:
        raise HTTPException(status_code=404, detail="Project brief not found. Generate it first.")

    data = payload.model_dump(exclude_unset=True)
    change_note = data.pop("change_note", "Manual brief update")
    for field, val in data.items():
        setattr(brief, field, val)

    brief.current_version += 1
    db.flush()

    db.add(
        BriefVersion(
            brief_id=brief.id,
            project_id=project_id,
            version_number=brief.current_version,
            snapshot=_brief_snapshot(brief),
            change_note=change_note,
            created_by=current_user.id,
        )
    )
    log_activity(
        db,
        action=f"Saved Project Brief v{brief.current_version}",
        entity_type="project_brief",
        entity_id=brief.id,
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(brief)
    return brief
