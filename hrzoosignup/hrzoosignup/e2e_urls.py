"""Use the real URL tree; add only the temporary built-asset directory."""
from django.conf import settings
from django.urls import path
from django.views.static import serve
from .urls import urlpatterns as application_urls

urlpatterns = [
    path("e2e-assets/<path:path>", serve, {"document_root": settings.E2E_BUNDLE_DIR}),
    *application_urls,
]
