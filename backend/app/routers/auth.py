from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.database.session import get_db
from app.models.all_models import Profile, ProjectInvitation, ProjectMember
from app.schemas.all_schemas import (
    AuthResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ProfileOut,
    ProfileUpdate,
    RegisterRequest,
)
from app.services.activity_service import create_notification

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.get("/config")
def auth_and_ai_config():
    settings = get_settings()
    return {
        "ai_configured": settings.is_gemini_configured,
        "ai_mode": "gemini" if settings.is_gemini_configured else "demo",
        "supabase_configured": settings.is_supabase_configured,
        "gemini_model": settings.GEMINI_MODEL,
    }


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(Profile).filter(Profile.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = Profile(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        company=payload.company.strip(),
        job_title=payload.job_title.strip(),
        phone=payload.phone.strip(),
        skills=payload.skills,
        experience_level=payload.experience_level,
        tech_expertise=payload.tech_expertise,
    )
    db.add(user)
    db.flush()

    # Auto-accept any pending project invitations for this email
    pending_invites = (
        db.query(ProjectInvitation)
        .filter(ProjectInvitation.email == user.email, ProjectInvitation.status == "pending")
        .all()
    )
    for inv in pending_invites:
        db.add(ProjectMember(project_id=inv.project_id, user_id=user.id, member_role=inv.role))
        inv.status = "accepted"

    create_notification(
        db,
        user_id=user.id,
        title="Welcome to BriefReady",
        message=(
            "Explore available client projects or manage your assigned builds."
            if user.role == "developer"
            else "Create your first project and submit a client request to generate an AI-structured brief."
        ),
        category="success",
        link_path="/app/developer/dashboard" if user.role == "developer" else "/app/dashboard",
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email, user.role)
    return AuthResponse(access_token=token, user=ProfileOut.model_validate(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(Profile).filter(Profile.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(user.id, user.email, user.role)
    return AuthResponse(access_token=token, user=ProfileOut.model_validate(user))


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(Profile).filter(Profile.email == payload.email.lower()).first()
    # Always return neutral response to prevent account enumeration
    return {
        "message": "If an account exists for that email, password reset instructions have been prepared.",
        "supabase_configured": get_settings().is_supabase_configured,
        "account_found": bool(user) if get_settings().DEBUG else None,
    }


@router.get("/me", response_model=ProfileOut)
def get_me(current_user: Profile = Depends(get_current_user)):
    return ProfileOut.model_validate(current_user)


@router.patch("/me", response_model=ProfileOut)
def update_me(
    payload: ProfileUpdate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = payload.model_dump(exclude_unset=True)
    if "email" in data and data["email"]:
        new_email = data["email"].lower()
        if new_email != current_user.email:
            exists = db.query(Profile).filter(Profile.email == new_email).first()
            if exists:
                raise HTTPException(status_code=409, detail="Email is already in use by another account.")
            data["email"] = new_email
    for field, val in data.items():
        setattr(current_user, field, val)
    db.commit()
    db.refresh(current_user)
    return ProfileOut.model_validate(current_user)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully."}
