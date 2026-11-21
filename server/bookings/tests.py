import re
import uuid
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APITestCase
from vehicles.models import Vehicle

from .models import Reservation

User = get_user_model()


class ReservationApiTests(APITestCase):
    def setUp(self):
        call_command("seed_demo", verbosity=0)
        self.user = User.objects.create_user(
            username="bookinguser", email="booking@example.com", password="secret123"
        )
        self.other_user = User.objects.create_user(
            username="otherbooking",
            email="otherbooking@example.com",
            password="secret123",
        )
        self.vehicle = Vehicle.objects.get(slug="cowboy-4-st")
        self.start = timezone.localdate() + timedelta(days=2)
        self.client.force_authenticate(user=self.user) # type: ignore

    def book(self, *, user=None, start=None, end=None, vehicle=None, vehicle_id=None, **extra):
        if user is not None:
            self.client.force_authenticate(user=user) # type: ignore
        payload = {
            "vehicle": vehicle_id or str((vehicle or self.vehicle).id),
            "start_date": (start or self.start).isoformat(),
            "end_date": (end or self.start + timedelta(days=1)).isoformat(),
            **extra,
        }
        return self.client.post("/api/reservations/", payload, format="json")

    def test_create_requires_authentication(self):
        self.client.force_authenticate(user=None) # type: ignore
        response = self.book()
        self.assertEqual(response.status_code, 401)

    def test_create_returns_coupon_and_nested_vehicle_and_agency(self):
        response = self.book(
            end=self.start + timedelta(days=3), days=99, total_dt=0
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["days"], 3) # type: ignore
        self.assertEqual(
            response.data["total_dt"], float(self.vehicle.price_per_day_dt * 3) # type: ignore
        )
        self.assertRegex(response.data["code"], re.compile(r"^RL-MNS-[A-Z0-9]{6}$")) # type: ignore
        self.assertEqual(response.data["status"], "pending") # type: ignore
        self.assertEqual(response.data["agency"]["slug"], self.vehicle.agency.slug) # type: ignore
        for field in ("id", "slug", "name"):
            self.assertEqual(response.data["vehicle"][field], str(getattr(self.vehicle, field))) # type: ignore

    def test_same_start_and_end_counts_as_one_day(self):
        response = self.book(end=self.start)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["days"], 1) # type: ignore
        self.assertEqual(
            response.data["end_date"], (self.start + timedelta(days=1)).isoformat() # type: ignore
        )

    def test_date_validation(self):
        cases = [
            (
                self.start,
                self.start + timedelta(days=8),
                "end_date",
            ),
            (self.start, self.start - timedelta(days=1), "end_date"),
            (
                timezone.localdate() - timedelta(days=1),
                self.start,
                "start_date",
            ),
            (
                timezone.localdate() + timedelta(days=91),
                timezone.localdate() + timedelta(days=92),
                "start_date",
            ),
        ]
        for start, end, field in cases:
            with self.subTest(field=field, start=start, end=end):
                response = self.book(start=start, end=end)
                self.assertEqual(response.status_code, 400)
                self.assertIn(field, response.data) # type: ignore

    def test_unknown_vehicle_is_rejected(self):
        response = self.book(vehicle_id=str(uuid.uuid4()))
        self.assertEqual(response.status_code, 400)

    def test_last_unit_cannot_be_booked_twice_for_overlapping_dates(self):
        Vehicle.objects.filter(pk=self.vehicle.pk).update(total_units=1)
        self.assertEqual(self.book().status_code, 201)
        response = self.book(user=self.other_user)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(Reservation.objects.count(), 1)

    def test_adjacent_bookings_do_not_conflict_but_overlapping_do(self):
        Vehicle.objects.filter(pk=self.vehicle.pk).update(total_units=1)
        self.assertEqual(
            self.book(end=self.start + timedelta(days=3)).status_code, 201
        )
        self.assertEqual(
            self.book(
                user=self.other_user,
                start=self.start + timedelta(days=3),
                end=self.start + timedelta(days=4),
            ).status_code,
            201,
        )
        response = self.book(
            user=self.other_user,
            start=self.start + timedelta(days=2),
            end=self.start + timedelta(days=4),
        )
        self.assertEqual(response.status_code, 409)

    def test_multi_unit_availability_is_checked_day_by_day(self):
        Vehicle.objects.filter(pk=self.vehicle.pk).update(total_units=2)
        self.assertEqual(
            self.book(end=self.start + timedelta(days=2)).status_code, 201
        )
        self.assertEqual(
            self.book(
                user=self.other_user,
                start=self.start + timedelta(days=2),
                end=self.start + timedelta(days=4),
            ).status_code,
            201,
        )
        third_user = User.objects.create_user(
            username="thirdbooking",
            email="thirdbooking@example.com",
            password="secret123",
        )
        self.assertEqual(
            self.book(user=third_user, end=self.start + timedelta(days=4)).status_code,
            201,
        )
        fourth_user = User.objects.create_user(
            username="fourthbooking",
            email="fourthbooking@example.com",
            password="secret123",
        )
        self.assertEqual(
            self.book(
                user=fourth_user, end=self.start + timedelta(days=1)
            ).status_code,
            409,
        )

    def test_cancel_releases_dates_and_cannot_be_repeated(self):
        response = self.book()
        url = f"/api/reservations/{response.data['id']}/cancel/" # type: ignore
        cancelled = self.client.patch(url, {}, format="json")
        self.assertEqual(cancelled.status_code, 200)
        self.assertEqual(cancelled.data["status"], "cancelled") # type: ignore
        self.assertEqual(self.book().status_code, 201)
        self.assertEqual(self.client.patch(url, {}, format="json").status_code, 409)

    def test_another_users_reservation_is_hidden(self):
        response = self.book()
        reservation_url = f"/api/reservations/{response.data['id']}/" # type: ignore
        self.client.force_authenticate(user=self.other_user) # type: ignore
        self.assertEqual(self.client.get(reservation_url).status_code, 404)
        self.assertEqual(
            self.client.patch(f"{reservation_url}cancel/", {}, format="json").status_code,
            404,
        )

    def test_owner_can_get_reservation(self):
        created = self.book()
        response = self.client.get(f"/api/reservations/{created.data['id']}/") # type: ignore
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["id"], created.data["id"]) # type: ignore

    def test_coupon_codes_are_distinct(self):
        vehicle = Vehicle.objects.get(slug="cowboy-4-st")
        Vehicle.objects.filter(pk=vehicle.pk).update(total_units=6)
        codes = [self.book().data["code"] for _ in range(5)] # type: ignore
        self.assertEqual(len(set(codes)), 5)
