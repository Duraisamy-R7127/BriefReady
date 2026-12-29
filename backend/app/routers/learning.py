from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, verify_project_access
from app.database.session import get_db
from app.models.all_models import (
    LearningProgress,
    LearningRoadmap,
    Profile,
    Requirement,
)
from app.schemas.all_schemas import (
    LearningDoubtRequest,
    LearningGenerateRequest,
    LearningProgressUpdate,
)
from app.services.activity_service import log_activity
from app.services.ai_service import answer_learning_doubt_ai, generate_learning_roadmap_ai

router = APIRouter(prefix="/api/learning", tags=["AI Project Learning Guide"])


@router.get("/{project_id}")
def get_learning_guide(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    roadmap = (
        db.query(LearningRoadmap)
        .filter(LearningRoadmap.project_id == project_id)
        .order_by(LearningRoadmap.created_at.desc())
        .first()
    )
    if not roadmap:
        return {"roadmap": None, "progress": []}

    progress = (
        db.query(LearningProgress)
        .filter(LearningProgress.roadmap_id == roadmap.id, LearningProgress.user_id == current_user.id)
        .all()
    )
    return {"roadmap": roadmap, "progress": progress}


@router.post("/{project_id}/generate", status_code=status.HTTP_201_CREATED)
async def generate_learning_guide(
    project_id: str,
    payload: LearningGenerateRequest,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    reqs = db.query(Requirement).filter(Requirement.project_id == project_id).all()
    req_list = [f"{r.title}: {r.description}" for r in reqs]

    steps, ai_mode = await generate_learning_roadmap_ai(
        project_title=project.title,
        category=project.category,
        skill_level=payload.skill_level,
        requirements=req_list,
    )

    roadmap = LearningRoadmap(
        project_id=project_id,
        title=f"{project.title} — {payload.skill_level.title()} Implementation Guide",
        skill_level=payload.skill_level,
        steps=steps,
        ai_mode=ai_mode,
    )
    db.add(roadmap)
    log_activity(
        db,
        action=f"Generated AI Project Learning Guide ({payload.skill_level}, {ai_mode} mode)",
        entity_type="learning_roadmap",
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(roadmap)
    return {"roadmap": roadmap, "ai_mode": ai_mode}


@router.post("/{project_id}/progress")
def update_learning_progress(
    project_id: str,
    payload: LearningProgressUpdate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    roadmap = (
        db.query(LearningRoadmap)
        .filter(LearningRoadmap.project_id == project_id)
        .order_by(LearningRoadmap.created_at.desc())
        .first()
    )
    if not roadmap:
        raise HTTPException(status_code=404, detail="Generate a learning roadmap first.")

    prog = (
        db.query(LearningProgress)
        .filter(
            LearningProgress.roadmap_id == roadmap.id,
            LearningProgress.user_id == current_user.id,
            LearningProgress.step_index == payload.step_index,
        )
        .first()
    )
    if not prog:
        prog = LearningProgress(
            roadmap_id=roadmap.id,
            user_id=current_user.id,
            step_index=payload.step_index,
            completed=payload.completed,
            notes=payload.notes,
        )
        db.add(prog)
    else:
        prog.completed = payload.completed
        prog.notes = payload.notes

    db.commit()
    db.refresh(prog)
    return prog


@router.post("/{project_id}/doubt")
async def ask_learning_doubt(
    project_id: str,
    payload: LearningDoubtRequest,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = verify_project_access(project_id, current_user, db)
    answer, ai_mode = await answer_learning_doubt_ai(project.title, payload.step_title, payload.question)
    return {"answer": answer, "ai_mode": ai_mode}
