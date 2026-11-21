from django.urls import path

from .views import MyCouponsView, MyReservationsView, MyStatsView

urlpatterns = [
    path("reservations/", MyReservationsView.as_view(), name="me-reservations"),
    path("coupons/", MyCouponsView.as_view(), name="me-coupons"),
    path("stats/", MyStatsView.as_view(), name="me-stats"),
]
