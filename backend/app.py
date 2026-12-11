"""Flask Application Factory for ArthSense AI."""
from pathlib import Path
from flask import Flask, send_from_directory
from backend.config import Config
from backend.database import close_db, init_db
from backend.routes.auth_routes import auth_bp
from backend.routes.transaction_routes import tx_bp
from backend.routes.dashboard_routes import dash_bp
from backend.routes.analytics_routes import analytics_bp
from backend.routes.goals_routes import goals_bp
from backend.routes.simulator_routes import sim_bp
from backend.routes.assistant_routes import ai_bp
from backend.routes.demo_routes import demo_bp

ROOT_DIR = Path(__file__).resolve().parent.parent


def create_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__, static_folder=None)
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    app.teardown_appcontext(close_db)

    with app.app_context():
        init_db()

    # Register API blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(tx_bp)
    app.register_blueprint(dash_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(goals_bp)
    app.register_blueprint(sim_bp)
    app.register_blueprint(ai_bp)
    app.register_blueprint(demo_bp)

    @app.after_request
    def apply_headers(response):
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    # Serve existing ArthSense AI frontend through Flask
    @app.get("/")
    def serve_index():
        return send_from_directory(str(ROOT_DIR), "index.html")

    @app.get("/login")
    @app.get("/login.html")
    def serve_login_page():
        return send_from_directory(str(ROOT_DIR), "login.html")

    @app.get("/css/<path:filename>")
    def serve_css(filename: str):
        return send_from_directory(str(ROOT_DIR / "css"), filename)

    @app.get("/js/<path:filename>")
    def serve_js(filename: str):
        return send_from_directory(str(ROOT_DIR / "js"), filename)

    return app
