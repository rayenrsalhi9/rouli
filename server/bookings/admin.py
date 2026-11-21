from django.contrib import admin
from django.utils import timezone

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
    actions = ("mark_as_active", "mark_as_completed")

    @admin.action(description="Marquer comme retirée (en cours)")
    def mark_as_active(self, request, queryset):
        updated = queryset.filter(status=Reservation.Status.PENDING).update(
            status=Reservation.Status.ACTIVE, updated_at=timezone.now()
        )
        self.message_user(
            request, f"{updated} réservation(s) marquée(s) comme en cours."
        )

    @admin.action(description="Marquer comme terminée")
    def mark_as_completed(self, request, queryset):
        updated = queryset.filter(status=Reservation.Status.ACTIVE).update(
            status=Reservation.Status.COMPLETED, updated_at=timezone.now()
        )
        self.message_user(request, f"{updated} réservation(s) marquée(s) comme terminée(s).")
