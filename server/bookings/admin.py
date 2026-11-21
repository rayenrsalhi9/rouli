from django.contrib import admin

from .models import Reservation


@admin.register(Reservation)
class ReservationAdmin(admin.ModelAdmin):
    list_display = (
        "coupon_code",
        "user",
        "vehicle",
        "start_date",
        "end_date",
        "status",
    )
    list_filter = ("status",)
    search_fields = ("coupon_code", "user__email")
