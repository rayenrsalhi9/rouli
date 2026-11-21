from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/me/", include("bookings.me_urls")),
    path("api/", include("config.api_urls")),
]
