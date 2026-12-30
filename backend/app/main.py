import logging
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.rate_limit import enforce_rate_limit
from sqlalchemy import text
from app.database.session import Base, engine
from app.routers import (
    analysis,
    approvals,
    auth,
    briefs,
    budget,
    developer,
    learning,
    meetings,
    messages,
    notifications,
    planning,
    projects,
    questions,
    requirements,
    scope_changes,
    similarity,
    submissions,
    tasks,
    voice,
    workspace,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("briefready")

settings = get_settings()

# Ensure tables and incremental columns exist in local SQLite or Supabase PostgreSQL
Base.metadata.create_all(bind=engine)


def _ensure_incremental_columns() -> None:
    if engine.dialect.name != "postgresql":
        return
    stmts = [
        "ALTER TABLE requirements ADD COLUMN IF NOT EXISTS original_quote TEXT DEFAULT '';",
        "ALTER TABLE requirements ADD COLUMN IF NOT EXISTS verification_status VARCHAR(32) DEFAULT 'unverified';",
        "ALTER TABLE requirements ADD COLUMN IF NOT EXISTS confidence_score DOUBLE PRECISION DEFAULT 0.0;",
        "ALTER TABLE projects ADD COLUMN IF NOT EXISTS problem_statement TEXT DEFAULT '';",
        "ALTER TABLE projects ADD COLUMN IF NOT EXISTS known_features TEXT DEFAULT '';",
        "ALTER TABLE submissions ADD COLUMN IF NOT EXISTS client_status VARCHAR(32) DEFAULT 'pending_review';",
        "ALTER TABLE submissions ADD COLUMN IF NOT EXISTS client_feedback TEXT DEFAULT '';",
        "ALTER TABLE submissions ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;",
    ]
    with engine.begin() as conn:
        for s in stmts:
            try:
                conn.execute(text(s))
            except Exception as exc:
                logger.warning("Schema sync note: %s", exc)


_ensure_incremental_columns()

app = FastAPI(
    title="BriefReady API",
    description="AI-Powered Client Requirement & Project Development Platform REST API",
    version="1.0.0",
    dependencies=[Depends(enforce_rate_limit)],
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s: %s", request.url.path, exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred. Please try again."},
    )


@app.get("/", tags=["Health"])
def root():
    return {
        "app": settings.APP_NAME,
        "status": "running",
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "ai_mode": "gemini" if settings.is_gemini_configured else "demo",
    }


app.include_router(auth.router)
app.include_router(projects.router)
app.include_router(analysis.router)
app.include_router(requirements.router)
app.include_router(questions.router)
app.include_router(briefs.router)
app.include_router(approvals.router)
app.include_router(planning.router)
app.include_router(tasks.router)
app.include_router(scope_changes.router)
app.include_router(budget.router)
app.include_router(voice.router)
app.include_router(meetings.router)
app.include_router(similarity.router)
app.include_router(learning.router)
app.include_router(submissions.router)
app.include_router(notifications.router)
app.include_router(workspace.router)
app.include_router(developer.router)
app.include_router(messages.router)
