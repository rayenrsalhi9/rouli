from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "Rouli — Administration"
admin.site.site_title = "Rouli"
admin.site.index_title = "Gestion de la plateforme"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/me/", include("bookings.me_urls")),
    path("api/", include("config.api_urls")),
]
