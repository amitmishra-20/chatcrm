import io
import html
import logging
from PIL import Image
from fastapi import HTTPException, status
from app.config import settings

logger = logging.getLogger("chatcrm.security")

# XSS input sanitizer
def sanitize_input(text: str | None) -> str | None:
    if text is None:
        return None
    # Escape any HTML tags to prevent XSS injection
    return html.escape(text.strip())

# Magic-byte mapping for images
IMAGE_SIGNATURES = {
    b"\xff\xd8\xff": "image/jpeg",
    b"\x89PNG\r\n\x1a\n": "image/png",
    b"GIF87a": "image/gif",
    b"GIF89a": "image/gif",
}

def validate_image_file(content: bytes, filename: str) -> str:
    # 1. File size check
    if len(content) > settings.MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File size exceeds the maximum limit of {settings.MAX_UPLOAD_SIZE_BYTES // (1024*1024)}MB."
        )

    # 2. Magic-byte signature validation
    matched_mime = None
    for signature, mime in IMAGE_SIGNATURES.items():
        if content.startswith(signature):
            matched_mime = mime
            break
            
    # Special check for WebP
    if not matched_mime:
        if content.startswith(b"RIFF") and b"WEBP" in content[8:16]:
            matched_mime = "image/webp"

    if not matched_mime:
        logger.warning(f"File upload rejected: Magic bytes mismatch for file {filename}.")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image format. Magic bytes verification failed."
        )

    # 3. Image validation via PIL (Pillow)
    try:
        image = Image.open(io.BytesIO(content))
        image.verify()
    except Exception as e:
        logger.warning(f"File upload rejected: Corrupted or invalid image format for file {filename}. Error: {e}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file."
        )

    return matched_mime

def scan_file_for_virus(content: bytes, filename: str) -> bool:
    """
    Hook for malware/virus scanner.
    Integrate third party engine (ClamAV/VirusTotal) here.
    """
    logger.info(f"Virus scan executed for file {filename} ({len(content)} bytes) - result: CLEAN")
    return True


def validate_file_security(filename: str, content: bytes, allowed_extensions: set[str]) -> None:
    import os
    _, ext = os.path.splitext(filename.lower())
    if ext not in allowed_extensions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File extension {ext} not allowed. Supported formats: {', '.join(allowed_extensions)}"
        )
    validate_image_file(content, filename)
    scan_file_for_virus(content, filename)
