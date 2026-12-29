from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.security import get_current_user, verify_project_access
from app.database.session import get_db
from app.models.all_models import Profile, Requirement, SimilarityResult
from app.services.activity_service import log_activity
from app.services.ai_service import cosine_similarity, get_text_embedding

router = APIRouter(prefix="/api/similarity", tags=["Similarity Checker"])


@router.get("/{project_id}")
def list_similarity_results(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    results = (
        db.query(SimilarityResult)
        .filter(SimilarityResult.project_id == project_id)
        .order_by(SimilarityResult.similarity_score.desc())
        .all()
    )
    reqs = {r.id: r for r in db.query(Requirement).filter(Requirement.project_id == project_id).all()}
    return [
        {
            "id": res.id,
            "similarity_score": res.similarity_score,
            "match_type": res.match_type,
            "explanation": res.explanation,
            "reviewed": res.reviewed,
            "requirement_a": {
                "id": reqs[res.requirement_a_id].id,
                "title": reqs[res.requirement_a_id].title,
                "description": reqs[res.requirement_a_id].description,
            } if res.requirement_a_id in reqs else None,
            "requirement_b": {
                "id": reqs[res.requirement_b_id].id,
                "title": reqs[res.requirement_b_id].title,
                "description": reqs[res.requirement_b_id].description,
            } if res.requirement_b_id in reqs else None,
        }
        for res in results
    ]


@router.post("/{project_id}/scan")
async def run_similarity_scan(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    reqs = db.query(Requirement).filter(Requirement.project_id == project_id).all()
    if len(reqs) < 2:
        return {"matches_found": 0, "message": "At least 2 requirements are needed to run similarity analysis."}

    # Ensure embeddings exist
    for r in reqs:
        if not r.embedding_vector:
            vec, _ = await get_text_embedding(f"{r.title} {r.description}")
            r.embedding_vector = vec

    # Clear previous unreviewed scan results
    db.query(SimilarityResult).filter(SimilarityResult.project_id == project_id).delete()

    matches = 0
    for i in range(len(reqs)):
        for j in range(i + 1, len(reqs)):
            ra, rb = reqs[i], reqs[j]
            score = cosine_similarity(ra.embedding_vector or [], rb.embedding_vector or [])
            if score >= 0.45:
                if score >= 0.9:
                    m_type = "exact_duplicate"
                    expl = "Very high semantic overlap — likely duplicate requirement. Review before merging."
                elif score >= 0.72:
                    m_type = "similar"
                    expl = "Strong semantic similarity — consider consolidating or clarifying boundaries."
                elif score >= 0.58:
                    m_type = "overlapping"
                    expl = "Shared functional concepts — check for overlapping scope."
                else:
                    m_type = "potential_conflict"
                    expl = "Related requirements — verify they do not contradict each other."

                db.add(
                    SimilarityResult(
                        project_id=project_id,
                        requirement_a_id=ra.id,
                        requirement_b_id=rb.id,
                        similarity_score=round(score, 4),
                        match_type=m_type,
                        explanation=expl,
                        reviewed=False,
                    )
                )
                matches += 1

    log_activity(
        db,
        action=f"Ran requirement similarity scan ({matches} matches flagged)",
        entity_type="similarity",
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    return {"matches_found": matches}


@router.patch("/{project_id}/{result_id}/review")
def mark_similarity_reviewed(
    project_id: str,
    result_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    res = db.query(SimilarityResult).filter(SimilarityResult.id == result_id, SimilarityResult.project_id == project_id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Similarity result not found.")
    res.reviewed = True
    db.commit()
    return res
