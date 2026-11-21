from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from . import services
from .models import Reservation
from .serializers import ReservationCreateSerializer, ReservationSerializer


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
