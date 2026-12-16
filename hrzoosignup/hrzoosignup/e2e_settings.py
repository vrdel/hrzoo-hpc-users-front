"""Isolated browser-test configuration; never imports deployment secrets/settings."""
import os
from pathlib import Path
from django.core.exceptions import ImproperlyConfigured

if os.environ.get("HZSI_E2E") != "1" or not os.environ.get("HZSI_E2E_STATE_DIR"):
    raise ImproperlyConfigured("Start browser tests through npm run test:e2e")

BASE_DIR = Path(__file__).resolve().parent.parent
STATE_DIR = Path(os.environ["HZSI_E2E_STATE_DIR"])
SECRET_KEY = "isolated-browser-tests-not-a-deployment-secret"
DEBUG = True
ALLOWED_HOSTS = ["127.0.0.1", "localhost", "testserver"]
INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles",
    "django.contrib.sites", "djangosaml2", "invitations", "rest_framework",
    "rest_framework.authtoken", "rest_framework_api_key", "dj_rest_auth",
    "webpack_loader", "frontend", "backend", "drf_spectacular",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "djangosaml2.middleware.SamlSessionMiddleware",
]
ROOT_URLCONF = "hrzoosignup.e2e_urls"
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates",
    "DIRS": [BASE_DIR / "templates"], "APP_DIRS": True,
    "OPTIONS": {"context_processors": [
        "django.template.context_processors.request",
        "django.contrib.auth.context_processors.auth",
        "django.contrib.messages.context_processors.messages",
    ]},
}]
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": STATE_DIR / "test.sqlite3"}}
if os.environ.get("HZSI_E2E_DB_NAME"):
    name = os.environ["HZSI_E2E_DB_NAME"]
    if not name.startswith("hzsi_e2e"):
        raise ImproperlyConfigured("Browser test database names must start with hzsi_e2e")
    DATABASES["default"] = {
        "ENGINE": "django.db.backends.postgresql", "NAME": name,
        "USER": os.environ.get("HZSI_E2E_DB_USER", "postgres"),
        "PASSWORD": os.environ.get("HZSI_E2E_DB_PASSWORD", "postgres"),
        "HOST": os.environ.get("HZSI_E2E_DB_HOST", "127.0.0.1"),
        "PORT": os.environ.get("HZSI_E2E_DB_PORT", "5432"),
    }
AUTH_USER_MODEL = "backend.User"
AUTHENTICATION_BACKENDS = ["django.contrib.auth.backends.ModelBackend"]
SITE_ID = 1
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
USE_TZ = True
TIME_ZONE = "Europe/Zagreb"
LANGUAGE_CODE = "hr"
LOGIN_URL = "/ui/login"
SESSION_COOKIE_SECURE = False  # Local HTTP only; production settings are untouched.
CSRF_USE_SESSIONS = True
REST_AUTH = {"SESSION_LOGIN": True}
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.SessionAuthentication",
        "rest_framework.authentication.TokenAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
}
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
EMAIL_SEND = False
INVITATIONS_INVITATION_MODEL = "backend.CustomInvitation"
INVITATIONS_INVITATION_EXPIRY = 14
SAML_SESSION_COOKIE_NAME = "saml_session"
SAML_CSP_HANDLER = ""
SAML_EDUGAINENABLE = False
SAML_EDUGAINATTRS = []
SHOW_GRAPHS = False
SHOW_STORAGE_GRAPHS = False
GRACE_MONTHS = 3
EXTEND_WARNING_DAYS = 30
VIRTUAL_SCROLL = False
VIRTUAL_SCROLL_ROWS = 10
VIRTUAL_SCROLL_HEIGHT = 400
MAP_REALMS = []
MAP_INSTITUTIONS = []
PROJECT_IDENTIFIER_MAP = []
ALLOWED_RESOURCES = ["supek", "padobran", "cloud", "jupyter", "galaxy"]
CHUNK_SIZE = 100
STATIC_URL = "/static/"
STATIC_ROOT = STATE_DIR / "static"
STATICFILES_DIRS = [BASE_DIR / "static"]
E2E_BUNDLE_DIR = STATE_DIR / "bundles"
WEBPACK_LOADER = {"DEFAULT": {
    "CACHE": False, "STATS_FILE": str(E2E_BUNDLE_DIR / "webpack-stats.json"),
    "BUNDLE_DIR_NAME": "", "POLL_INTERVAL": 0.1,
}}
