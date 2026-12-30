from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_developer_role, verify_project_access
from app.database.session import get_db
from app.models.all_models import BudgetEstimate, Profile, Requirement
from app.schemas.all_schemas import BudgetEstimateInput
from app.services.activity_service import log_activity

router = APIRouter(prefix="/api/budget", tags=["Budget Estimator"])

COMPLEXITY_MULTIPLIER = {
    "low": 1.0,
    "medium": 1.35,
    "high": 1.75,
    "enterprise": 2.3,
}


@router.get("/{project_id}")
def list_budget_estimates(
    project_id: str,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    return (
        db.query(BudgetEstimate)
        .filter(BudgetEstimate.project_id == project_id)
        .order_by(BudgetEstimate.created_at.desc())
        .all()
    )


@router.post("/{project_id}/estimate", status_code=status.HTTP_201_CREATED)
def calculate_budget_estimate(
    project_id: str,
    payload: BudgetEstimateInput,
    current_user: Profile = Depends(require_developer_role),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    req_count = db.query(Requirement).filter(Requirement.project_id == project_id).count()
    feature_count = payload.feature_count or max(req_count, 5)
    mult = COMPLEXITY_MULTIPLIER.get(payload.complexity, 1.35)

    if payload.estimated_hours is not None:
        total_hours = float(payload.estimated_hours)
    else:
        base_dev_hours = feature_count * 12.0 * mult
        integration_hours = payload.integration_count * 16.0
        qa_pm_hours = (base_dev_hours + integration_hours) * 0.25
        total_hours = round(base_dev_hours + integration_hours + qa_pm_hours, 1)

    rate = float(payload.hourly_rate)
    arch_hours = round(total_hours * 0.15, 1)
    core_hours = round(total_hours * 0.55, 1)
    integ_hours = round(total_hours * 0.15, 1)
    qa_hours = round(total_hours * 0.15, 1)

    breakdown = [
        {"category": "Discovery & Architecture", "hours": arch_hours, "cost": round(arch_hours * rate, 2)},
        {"category": "Core Feature Engineering", "hours": core_hours, "cost": round(core_hours * rate, 2)},
        {"category": "Integrations & Security", "hours": integ_hours, "cost": round(integ_hours * rate, 2)},
        {"category": "QA Testing & Deployment", "hours": qa_hours, "cost": round(qa_hours * rate, 2)},
    ]
    total_cost = round(sum(item["cost"] for item in breakdown), 2)
    min_cost = round(total_cost * 0.85, 2)
    max_cost = round(total_cost * 1.25, 2)
    explanation = (
        f"Approximate estimate based on {feature_count} feature(s), {payload.complexity} complexity (×{mult}), "
        f"{payload.integration_count} integration(s), team size {payload.team_size}, at {payload.currency} {rate}/hr. "
        f"Estimated range: {payload.currency} {min_cost:,.2f} – {payload.currency} {max_cost:,.2f}."
    )

    est = BudgetEstimate(
        project_id=project_id,
        feature_count=feature_count,
        complexity=payload.complexity,
        estimated_hours=total_hours,
        technology_stack=payload.technology_stack,
        integration_count=payload.integration_count,
        team_size=payload.team_size,
        hourly_rate=rate,
        currency=payload.currency,
        breakdown=breakdown,
        total_estimated_cost=total_cost,
        notes=f"{explanation} {payload.notes}".strip(),
    )
    db.add(est)
    log_activity(
        db,
        action=f"Calculated approximate budget estimate (${total_cost:,.2f})",
        entity_type="budget_estimate",
        project_id=project_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(est)
    return est
