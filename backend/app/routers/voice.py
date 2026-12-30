import base64
import logging
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session
import httpx

from app.core.config import get_settings
from app.core.security import get_current_user, verify_project_access
from app.database.session import get_db
from app.models.all_models import Profile
from app.services.ai_service import GEMINI_API_BASE

logger = logging.getLogger("briefready.voice")
router = APIRouter(prefix="/api/voice", tags=["Voice-to-Requirement"])


@router.post("/{project_id}/transcribe")
async def transcribe_audio(
    project_id: str,
    audio: UploadFile = File(...),
    fallback_transcript: str = Form(""),
    language: str = Form("en"),
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    content = await audio.read()
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Audio file exceeds 15 MB limit.")

    settings = get_settings()
    gemini_error = ""
    if settings.is_gemini_configured and content:
        b64_audio = base64.b64encode(content).decode("utf-8")
        # Strip codec parameters like 'audio/webm;codecs=opus' -> 'audio/webm'
        mime_type = (audio.content_type or "audio/webm").split(";")[0].strip()
        if mime_type not in {"audio/webm", "audio/mp3", "audio/mpeg", "audio/wav", "audio/ogg", "audio/mp4", "audio/aac", "audio/flac"}:
            mime_type = "audio/webm"

        lang_label = "Tamil (or English if spoken in English)" if language == "ta" else "English"
        url = f"{GEMINI_API_BASE}/models/{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
        payload = {
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {"text": f"Transcribe this client requirement audio accurately into clean {lang_label} text. Return only the transcription."},
                        {"inlineData": {"mimeType": mime_type, "data": b64_audio}},
                    ],
                }
            ]
        }
        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                resp = await client.post(url, json=payload)
                if resp.status_code == 404 and settings.GEMINI_MODEL != "gemini-2.0-flash":
                    fallback_url = f"{GEMINI_API_BASE}/models/gemini-2.0-flash:generateContent?key={settings.GEMINI_API_KEY}"
                    resp = await client.post(fallback_url, json=payload)
                resp.raise_for_status()
                text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                return {"transcript": text.strip(), "ai_mode": "gemini"}
        except Exception as exc:
            gemini_error = str(exc)
            logger.warning("Gemini audio transcription failed (%s)", exc)

    if fallback_transcript.strip():
        return {"transcript": fallback_transcript.strip(), "ai_mode": "browser_speech"}

    if settings.is_gemini_configured:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini audio transcription failed ({gemini_error or 'empty audio'}). Please try recording again or type/edit the transcript.",
        )

    return {
        "transcript": "Demo Mode Transcription: Client wants a web portal with user login, dashboard analytics, PDF export, and automated notifications.",
        "ai_mode": "demo",
        "notice": "GEMINI_API_KEY is not configured and browser speech recognition did not supply text. Showing clearly labelled Demo Mode transcript.",
    }
