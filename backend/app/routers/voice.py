import base64
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session
import httpx

from app.core.config import get_settings
from app.core.security import get_current_user, verify_project_access
from app.database.session import get_db
from app.models.all_models import Profile
from app.services.ai_service import GEMINI_API_BASE

router = APIRouter(prefix="/api/voice", tags=["Voice-to-Requirement"])


@router.post("/{project_id}/transcribe")
async def transcribe_audio(
    project_id: str,
    audio: UploadFile = File(...),
    fallback_transcript: str = Form(""),
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    content = await audio.read()
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Audio file exceeds 15 MB limit.")

    settings = get_settings()
    if settings.is_gemini_configured and content:
        b64_audio = base64.b64encode(content).decode("utf-8")
        mime_type = audio.content_type or "audio/webm"
        url = f"{GEMINI_API_BASE}/models/{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
        payload = {
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {"text": "Transcribe this client requirement audio accurately into clean English text."},
                        {"inlineData": {"mimeType": mime_type, "data": b64_audio}},
                    ],
                }
            ]
        }
        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                resp = await client.post(url, json=payload)
                resp.raise_for_status()
                text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                return {"transcript": text.strip(), "ai_mode": "gemini"}
        except Exception:
            pass

    if fallback_transcript.strip():
        return {"transcript": fallback_transcript.strip(), "ai_mode": "browser_speech"}

    return {
        "transcript": "Demo Mode Transcription: Client wants a web portal with user login, dashboard analytics, PDF export, and automated notifications.",
        "ai_mode": "demo",
        "notice": "GEMINI_API_KEY is not configured and browser speech recognition did not supply text. Showing clearly labelled Demo Mode transcript.",
    }
