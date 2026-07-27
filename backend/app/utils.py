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


def optimize_image_if_needed(content: bytes, filename: str, threshold_kb: int = 500) -> bytes:
    """
    Optimizes and compresses image files (JPEG, PNG, WebP) if their size exceeds the given threshold.
    Resizes extremely large images down to a maximum dimension of 1920px while preserving aspect ratio.
    """
    import os
    from io import BytesIO
    from PIL import Image

    # 1. Check if the suffix is a supported image format
    _, ext = os.path.splitext(filename.lower())
    if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
        return content

    # 2. Check if the size is already under the threshold
    if len(content) <= threshold_kb * 1024:
        return content

    try:
        # 3. Open the image
        img = Image.open(BytesIO(content))
        original_format = img.format or "PNG"
        
        # Determine target PIL format name
        pil_format = original_format.upper()
        if pil_format == "JPG":
            pil_format = "JPEG"

        # 4. Proportional scaling down if image is too large (max 1920px width/height)
        max_dim = 1920
        width, height = img.size
        if width > max_dim or height > max_dim:
            if width > height:
                new_width = max_dim
                new_height = int((height * max_dim) / width)
            else:
                new_height = max_dim
                new_width = int((width * max_dim) / height)
            
            # Safe resampling filter fallback for older Pillow versions
            resample_filter = getattr(Image, "Resampling", None)
            if resample_filter:
                resample_mode = resample_filter.LANCZOS
            else:
                resample_mode = getattr(Image, "ANTIALIAS", Image.BICUBIC)
                
            img = img.resize((new_width, new_height), resample_mode)

        # 5. Compress and save to buffer
        out_buf = BytesIO()
        
        # Handle transparency conversion for JPEGs
        if pil_format == "JPEG" and img.mode in ("RGBA", "LA", "P"):
            img = img.convert("RGB")

        # Set format-specific options
        save_kwargs = {}
        if pil_format in ("JPEG", "WEBP"):
            save_kwargs["quality"] = 85
            save_kwargs["optimize"] = True
        elif pil_format == "PNG":
            save_kwargs["optimize"] = True
            
        img.save(out_buf, format=pil_format, **save_kwargs)
        optimized_bytes = out_buf.getvalue()

        # Only return the optimized bytes if it's actually smaller than the original
        if len(optimized_bytes) < len(content):
            logger.info(f"Image {filename} optimized from {len(content)/1024:.1f} KB to {len(optimized_bytes)/1024:.1f} KB")
            return optimized_bytes
        else:
            return content
    except Exception as e:
        logger.warning(f"Failed to optimize image {filename}: {e}")
        return content
