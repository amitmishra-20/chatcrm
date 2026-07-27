import io
import random
from PIL import Image
from app.utils import optimize_image_if_needed

def create_test_image(width: int, height: int, format: str = "JPEG", make_complex: bool = False) -> bytes:
    """Generates a dummy image for testing, optionally complex enough to exceed size thresholds."""
    img = Image.new("RGB", (width, height))
    if make_complex:
        pixels = img.load()
        # Draw columns of random colors to prevent high compression ratio
        for x in range(width):
            color = (random.randint(0, 255), random.randint(0, 255), random.randint(0, 255))
            for y in range(height):
                pixels[x, y] = color
    else:
        # Simple solid color image (highly compressible)
        img = Image.new("RGB", (width, height), color="blue")
        
    buf = io.BytesIO()
    img.save(buf, format=format, quality=100)
    return buf.getvalue()

def test_optimize_small_image():
    # Create a small image (100x100)
    original_bytes = create_test_image(100, 100, format="JPEG")
    
    # Run optimization (default threshold is 500 KB, so it shouldn't optimize)
    optimized_bytes = optimize_image_if_needed(original_bytes, "test.jpg", threshold_kb=500)
    
    # Verify content remains unchanged
    assert len(optimized_bytes) == len(original_bytes)
    assert optimized_bytes == original_bytes

def test_optimize_non_image():
    # Plain text data
    original_bytes = b"Hello World! This is a plain text file that should not be optimized."
    
    # Run optimization
    optimized_bytes = optimize_image_if_needed(original_bytes, "test.txt", threshold_kb=0)
    
    # Verify content remains unchanged
    assert optimized_bytes == original_bytes

def test_optimize_large_image_resizing():
    # Create a giant simple image (2500x2000) that exceeds 500KB or threshold
    # Let's set a small threshold of 10 KB to force optimization
    original_bytes = create_test_image(2500, 2000, format="JPEG")
    
    # Run optimization
    optimized_bytes = optimize_image_if_needed(original_bytes, "large.jpg", threshold_kb=1)
    
    # Verify dimensions are scaled down to max 1920px
    img = Image.open(io.BytesIO(optimized_bytes))
    assert max(img.size) == 1920
    assert img.size[0] == 1920
    assert img.size[1] == 1536 # 2000 * 1920 / 2500

def test_optimize_large_complex_image_compression():
    # Create a complex image (1000x1000) that is larger than 10KB
    original_bytes = create_test_image(1000, 1000, format="JPEG", make_complex=True)
    original_size = len(original_bytes)
    
    # Run optimization with 10KB threshold
    optimized_bytes = optimize_image_if_needed(original_bytes, "complex.jpg", threshold_kb=10)
    optimized_size = len(optimized_bytes)
    
    # Verify size is reduced
    assert optimized_size < original_size
    
    # Verify image is still readable and format is preserved
    img = Image.open(io.BytesIO(optimized_bytes))
    assert img.format == "JPEG"
    assert img.size == (1000, 1000) # Not resized since both dimensions < 1920
