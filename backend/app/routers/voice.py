import base64
import logging
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session
import httpx

from app.core.config import get_settings
from app.core.security import get_current_user, verify_project_access
from app.database.session import get_db
from app.models.all_models import Profile
from app.services.ai_service import build_gemini_url

logger = logging.getLogger("briefready.voice")
router = APIRouter(prefix="/api/voice", tags=["Voice-to-Requirement"])

ALLOWED_AUDIO_MIMES = {
    "audio/webm",
    "audio/mp3",
    "audio/mpeg",
    "audio/wav",
    "audio/x-wav",
    "audio/ogg",
    "audio/mp4",
    "audio/aac",
    "audio/flac",
}

LANGUAGE_PROMPTS = {
    "en": "Transcribe this client requirement audio accurately in English. Preserve exact spoken words. Return only the transcription text.",
    "ta": "Transcribe this client requirement audio accurately in Tamil. Preserve the original Tamil script and spoken words without translating. Return only the transcription text.",
    "hi": "Transcribe this client requirement audio accurately in Hindi. Preserve the original Hindi script and spoken words without translating. Return only the transcription text.",
    "ta-en": "Transcribe this client requirement audio accurately, preserving mixed Tamil and English (Tanglish) words as spoken without translating. Return only the transcription text.",
}


async def _handle_transcription(
    audio: UploadFile,
    fallback_transcript: str,
    language: str,
) -> dict:
    raw_mime = (audio.content_type or "audio/webm").split(";")[0].strip().lower()
    if raw_mime not in ALLOWED_AUDIO_MIMES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported audio format '{raw_mime}'. Supported formats: WebM, MP3, WAV, OGG, MP4, AAC, FLAC.",
        )

    content = await audio.read()
    if not content or len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded audio recording is empty.")
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Audio file exceeds the 15 MB limit.")

    settings = get_settings()
    gemini_error = ""

    if settings.is_gemini_configured:
        api_key = settings.GEMINI_API_KEY.strip()
        headers = {"x-goog-api-key": api_key}
        b64_audio = base64.b64encode(content).decode("utf-8")
        instruction = LANGUAGE_PROMPTS.get(language, LANGUAGE_PROMPTS["en"])
        payload = {
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {"text": instruction},
                        {"inlineData": {"mimeType": raw_mime, "data": b64_audio}},
                    ],
                }
            ]
        }
        models_to_try = [settings.GEMINI_MODEL]
        for fallback_model in ("gemini-2.5-flash", "gemini-2.0-flash"):
            if fallback_model not in models_to_try:
                models_to_try.append(fallback_model)
        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                resp = None
                for model_name in models_to_try:
                    url = build_gemini_url(model_name, "generateContent", api_key)
                    resp = await client.post(url, headers=headers, json=payload)
                    if resp.status_code != 404:
                        break
                assert resp is not None
                if resp.status_code in {401, 403}:
                    raise HTTPException(
                        status_code=502,
                        detail="AI provider authentication failed. Check GEMINI_API_KEY on the backend.",
                    )
                resp.raise_for_status()
                candidates = resp.json().get("candidates", [])
                if not candidates:
                    raise ValueError("Gemini returned no transcription candidates.")
                text = candidates[0]["content"]["parts"][0]["text"].strip()
                if not text:
                    raise ValueError("Gemini returned an empty transcription.")
                return {
                    "success": True,
                    "transcription": text,
                    "transcript": text,
                    "ai_mode": "gemini",
                    "message": "Transcription completed successfully",
                }
        except HTTPException:
            raise
        except httpx.TimeoutException:
            gemini_error = "AI provider timed out while transcribing audio."
            logger.warning("Gemini transcription timeout")
        except Exception as exc:
            gemini_error = str(exc)
            logger.warning("Gemini audio transcription failed: %s", exc)

    if fallback_transcript.strip():
        clean = fallback_transcript.strip()
        return {
            "success": True,
            "transcription": clean,
            "transcript": clean,
            "ai_mode": "browser_speech",
            "message": "Transcription completed using browser speech recognition",
        }

    if not settings.is_gemini_configured:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured on the backend, and no browser speech recognition text was captured.",
        )

    raise HTTPException(
        status_code=502,
        detail=f"Transcription failed: {gemini_error or 'Unable to transcribe audio.'}",
    )


@router.post("/transcribe")
async def transcribe_audio_direct(
    audio: UploadFile = File(...),
    fallback_transcript: str = Form(""),
    language: str = Form("en"),
    project_id: Optional[str] = Form(None),
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if project_id:
        verify_project_access(project_id, current_user, db)
    return await _handle_transcription(audio, fallback_transcript, language)


@router.post("/{project_id}/transcribe")
async def transcribe_project_audio(
    project_id: str,
    audio: UploadFile = File(...),
    fallback_transcript: str = Form(""),
    language: str = Form("en"),
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    verify_project_access(project_id, current_user, db)
    return await _handle_transcription(audio, fallback_transcript, language)
