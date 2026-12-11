"""Primary Flask WSGI entrypoint for Vercel, Gunicorn, and local development."""
import os
from backend.app import create_app

app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    debug = os.getenv("FLASK_ENV", "development") == "development"
    print(f"ArthSense AI full-stack server running at http://127.0.0.1:{port}/")
    app.run(host="127.0.0.1", port=port, debug=debug)
