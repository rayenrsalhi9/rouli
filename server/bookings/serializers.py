from datetime import timedelta

from agencies.serializers import AgencySummarySerializer
from django.utils import timezone
from rest_framework import serializers
from vehicles.models import Vehicle

from .models import Reservation
from .services import MAX_ADVANCE_DAYS, MAX_DAYS


class ReservationCreateSerializer(serializers.Serializer):
    vehicle = serializers.PrimaryKeyRelatedField(
        queryset=Vehicle.objects.filter(is_active=True)
    )
    start_date = serializers.DateField()
    end_date = serializers.DateField()

    def validate(self, attrs):
        today = timezone.localdate()
        start_date = attrs["start_date"]
        end_date = attrs["end_date"]
        if start_date < today:
            raise serializers.ValidationError(
                {"start_date": "La date de début ne peut pas être dans le passé."}
            )
        if start_date > today + timedelta(days=MAX_ADVANCE_DAYS):
            raise serializers.ValidationError(
                {
                    "start_date": (
                        f"La réservation ne peut pas commencer plus de "
                        f"{MAX_ADVANCE_DAYS} jours à l'avance."
                    )
                }
            )
        if end_date < start_date:
            raise serializers.ValidationError(
                {"end_date": "La date de fin doit être après la date de début."}
            )
        if (end_date - start_date).days > MAX_DAYS:
            raise serializers.ValidationError(
                {"end_date": "La durée maximale est de 7 jours."}
            )
        return attrs


class ReservationVehicleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vehicle
        fields = ["id", "slug", "name", "image"]  # noqa: RUF012


class ReservationSerializer(serializers.ModelSerializer):
    code = serializers.CharField(source="coupon_code", read_only=True)
    vehicle = ReservationVehicleSerializer(read_only=True)
    agency = AgencySummarySerializer(read_only=True)

    class Meta:
        model = Reservation
        fields = [  # noqa: RUF012
            "id",
            "code",
            "vehicle",
            "agency",
            "start_date",
            "end_date",
            "days",
            "total_dt",
            "status",
            "created_at",
        ]
