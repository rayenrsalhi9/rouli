import secrets
from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException
from vehicles.models import Vehicle

from .models import Reservation

MAX_DAYS = 7
MAX_ADVANCE_DAYS = 90
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I


class SoldOut(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "Ce véhicule n'est plus disponible pour ces dates."
    default_code = "sold_out"


class NotCancellable(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "Cette réservation ne peut plus être annulée."
    default_code = "not_cancellable"


def compute_period(start_date, end_date):
    """Return (days, exclusive_end). start == end counts as 1 day."""
    days = max(1, (end_date - start_date).days)
    return days, start_date + timedelta(days=days)


def generate_coupon_code():
    while True:
        suffix = "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        code = f"RL-MNS-{suffix}"
        if not Reservation.objects.filter(coupon_code=code).exists():
            return code


def units_in_use(vehicle, start_date, end_exclusive):
    """For each day of [start_date, end_exclusive): how many units are already reserved."""
    usage = {
        start_date + timedelta(days=i): 0
        for i in range((end_exclusive - start_date).days)
    }
    overlapping = Reservation.objects.filter(
        vehicle=vehicle,
        status__in=Reservation.BLOCKING_STATUSES,
        start_date__lt=end_exclusive,
        end_date__gt=start_date,
    ).values_list("start_date", "end_date")
    for res_start, res_end in overlapping:
        for day in usage:
            if res_start <= day < res_end:
                usage[day] += 1
    return usage


@transaction.atomic
def create_reservation(*, user, vehicle, start_date, end_date):
    # Re-read the vehicle inside the transaction: price and stock must be current.
    vehicle = Vehicle.objects.select_related("agency").get(pk=vehicle.pk)
    days, end_exclusive = compute_period(start_date, end_date)
    usage = units_in_use(vehicle, start_date, end_exclusive)
    if max(usage.values()) >= vehicle.total_units:
        raise SoldOut()
    return Reservation.objects.create(
        coupon_code=generate_coupon_code(),
        user=user,
        vehicle=vehicle,
        agency=vehicle.agency,
        start_date=start_date,
        end_date=end_exclusive,
        days=days,
        total_dt=vehicle.price_per_day_dt * days,
    )


@transaction.atomic
def cancel_reservation(reservation):
    reservation.refresh_from_db()
    if reservation.status != Reservation.Status.PENDING:
        raise NotCancellable()
    reservation.status = Reservation.Status.CANCELLED
    reservation.cancelled_at = timezone.now()
    reservation.save(update_fields=["status", "cancelled_at", "updated_at"])
    return reservation
