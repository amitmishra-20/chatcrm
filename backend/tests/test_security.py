import unittest
import io
from fastapi import HTTPException
from app.utils import sanitize_input, validate_image_file
from app.schemas import check_password_strength, check_gst_format, check_mobile_format

class TestSecurityControls(unittest.TestCase):
    
    def test_xss_sanitization(self):
        self.assertEqual(sanitize_input("<script>alert(1)</script>"), "&lt;script&gt;alert(1)&lt;/script&gt;")
        self.assertEqual(sanitize_input("Hello <b>World</b>"), "Hello &lt;b&gt;World&lt;/b&gt;")
        self.assertEqual(sanitize_input(None), None)
        self.assertEqual(sanitize_input("  clean text  "), "clean text")

    def test_password_policy(self):
        # Valid password
        self.assertEqual(check_password_strength("P@ssw0rd123"), "P@ssw0rd123")
        
        # Weak passwords
        with self.assertRaises(ValueError):
            check_password_strength("weak") # short
        with self.assertRaises(ValueError):
            check_password_strength("nouppercase123!") # no uppercase
        with self.assertRaises(ValueError):
            check_password_strength("NOLOWERCASE123!") # no lowercase
        with self.assertRaises(ValueError):
            check_password_strength("NoSpecialChar123") # no special
        with self.assertRaises(ValueError):
            check_password_strength("NoDigitHere!!!") # no digits

    def test_gst_validation(self):
        # Valid Indian GST format
        self.assertEqual(check_gst_format("22AAAAA1111A1Z1"), "22AAAAA1111A1Z1")
        self.assertEqual(check_gst_format("  22AAAAA1111A1z1  "), "22AAAAA1111A1Z1")
        
        # Invalid GST formats
        with self.assertRaises(ValueError):
            check_gst_format("invalidgst")
        with self.assertRaises(ValueError):
            check_gst_format("22AAAAA1111A") # too short

    def test_mobile_validation(self):
        self.assertEqual(check_mobile_format("+91 99999-88888"), "+91 99999-88888")
        with self.assertRaises(ValueError):
            check_mobile_format("123") # too short
        with self.assertRaises(ValueError):
            check_mobile_format("not-a-number")

    def test_file_upload_validation(self):
        # 1. Test invalid file size (mock size limit exceeded)
        huge_content = b"0" * (6 * 1024 * 1024) # 6MB
        with self.assertRaises(HTTPException) as ctx:
            validate_image_file(huge_content, "large.png")
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertIn("exceeds the maximum limit", ctx.exception.detail)

        # 2. Test magic bytes check - invalid signatures
        invalid_bytes = b"badbytes12345"
        with self.assertRaises(HTTPException) as ctx:
            validate_image_file(invalid_bytes, "test.png")
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertIn("Magic bytes verification failed", ctx.exception.detail)

        # 3. Test magic bytes check - valid PNG header but corrupted image
        corrupted_png_bytes = b"\x89PNG\r\n\x1a\n" + b"some bad data payload"
        with self.assertRaises(HTTPException) as ctx:
            validate_image_file(corrupted_png_bytes, "corrupt.png")
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertIn("Invalid or corrupted image", ctx.exception.detail)

if __name__ == "__main__":
    unittest.main()
