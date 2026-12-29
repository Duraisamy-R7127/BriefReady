import io
import os
import re
from pathlib import Path
from typing import Tuple
from fastapi import HTTPException, UploadFile, status

ALLOWED_DOC_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}
ALLOWED_ARCHIVE_EXTENSIONS = {".zip", ".pdf", ".pptx", ".ppt", ".docx"}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


def sanitize_filename(filename: str) -> str:
    base = os.path.basename(filename or "upload.txt")
    return re.sub(r"[^a-zA-Z0-9._-]", "_", base)


async def extract_text_from_upload(file: UploadFile) -> Tuple[str, str, bytes]:
    safe_name = sanitize_filename(file.filename or "document.txt")
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_DOC_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{ext}'. Allowed: PDF, DOCX, TXT, MD.",
        )

    content = await file.read()
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File size exceeds the 10 MB limit.",
        )

    extracted = ""
    if ext in {".txt", ".md"}:
        extracted = content.decode("utf-8", errors="ignore")
    elif ext == ".pdf":
        try:
            from pypdf import PdfReader
            reader = PdfReader(io.BytesIO(content))
            extracted = "\n".join(page.extract_text() or "" for page in reader.pages)
        except Exception as exc:
            extracted = f"[PDF uploaded: {safe_name}, text extraction note: {exc}]"
    elif ext == ".docx":
        try:
            from docx import Document
            doc = Document(io.BytesIO(content))
            extracted = "\n".join(p.text for p in doc.paragraphs if p.text.strip())
        except Exception as exc:
            extracted = f"[DOCX uploaded: {safe_name}, text extraction note: {exc}]"

    return safe_name, extracted.strip(), content
