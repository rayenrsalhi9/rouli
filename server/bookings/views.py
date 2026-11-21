from django.db.models import Count, Sum
from rest_framework import generics, mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .models import Reservation
from .serializers import ReservationCreateSerializer, ReservationSerializer


class MyReservationsView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]  # noqa: RUF012
    serializer_class = ReservationSerializer
    pagination_class = None

    def get_queryset(self):  # type: ignore
        return (
            Reservation.objects.filter(user=self.request.user)
            .select_related("vehicle", "agency")
            .order_by("-created_at")
        )


class MyCouponsView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]  # noqa: RUF012
    serializer_class = ReservationSerializer
    pagination_class = None

    def get_queryset(self):  # type: ignore
        return (
            Reservation.objects.filter(
                user=self.request.user, status__in=Reservation.BLOCKING_STATUSES
            )
            .select_related("vehicle", "agency")
            .order_by("start_date")
        )


class MyStatsView(APIView):
    permission_classes = [IsAuthenticated]  # noqa: RUF012

    def get(self, request, *args, **kwargs):
        stats = Reservation.objects.filter(
            user=request.user, status=Reservation.Status.COMPLETED
        ).aggregate(
            rides=Count("id"),
            total_days=Sum("days"),
            total_dt=Sum("total_dt"),
        )
        rides = stats["rides"] or 0
        total_days = stats["total_days"] or 0
        total_dt = float(stats["total_dt"] or 0)
        return Response(
            {
                "rides": rides,
                "total_days": total_days,
                "total_dt": total_dt,
                "co2_saved_kg": round(total_days * 4.6),
            },
            status=status.HTTP_200_OK,
        )


class ReservationViewSet(mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated]  # noqa: RUF012
    pagination_class = None

    def get_queryset(self):  # type: ignore
        return Reservation.objects.filter(user=self.request.user).select_related(
            "vehicle", "agency"
        )

    def get_serializer_class(self):  # type: ignore
        if self.action == "create":
            return ReservationCreateSerializer
        return ReservationSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reservation = services.create_reservation(
            user=request.user, **serializer.validated_data
        )
        return Response(
            ReservationSerializer(
                reservation, context=self.get_serializer_context()
            ).data,
            status=201,
        )

    @action(detail=True, methods=["patch"])
    def cancel(self, request, *args, **kwargs):
        reservation = self.get_object()
        reservation = services.cancel_reservation(reservation)
        return Response(
            ReservationSerializer(
                reservation, context=self.get_serializer_context()
            ).data
        )
