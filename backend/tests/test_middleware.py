import unittest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from app.middleware import SecurityHeadersMiddleware, RequestLoggingMiddleware

class TestMiddleware(unittest.TestCase):
    def test_security_headers_and_logging_middleware(self):
        app = FastAPI()
        app.add_middleware(RequestLoggingMiddleware)
        app.add_middleware(SecurityHeadersMiddleware)

        @app.get("/test")
        def test_endpoint():
            return {"status": "ok"}

        client = TestClient(app)
        response = client.get("/test")
        
        # Verify success status and response payload
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})
        
        # Verify security headers are set correctly by SecurityHeadersMiddleware
        self.assertIn("Content-Security-Policy", response.headers)
        self.assertEqual(
            response.headers["Strict-Transport-Security"],
            "max-age=63072000; includeSubDomains; preload"
        )
        self.assertEqual(response.headers["X-Frame-Options"], "DENY")
        self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
        self.assertEqual(response.headers["X-XSS-Protection"], "1; mode=block")
        self.assertEqual(response.headers["Referrer-Policy"], "strict-origin-when-cross-origin")
