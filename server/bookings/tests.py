import re
import uuid
from datetime import date, timedelta
from unittest.mock import patch

from django.contrib.admin.sites import AdminSite
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APITestCase

from vehicles.models import Vehicle

from .admin import ReservationAdmin
from .models import Reservation

User = get_user_model()


def make_reservation(user, vehicle, start, days, status, code):
    return Reservation.objects.create(
        coupon_code=code,
        user=user,
        vehicle=vehicle,
        agency=vehicle.agency,
        start_date=start,
        end_date=start + timedelta(days=days),
        days=days,
        total_dt=vehicle.price_per_day_dt * days,
        status=status,
    )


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
        self.assertEqual(Reservation.objects.filter(user=self.user).count(), 1)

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


class ProfileReservationApiTests(APITestCase):
    def setUp(self):
        call_command("seed_demo", verbosity=0)
        self.user = User.objects.create_user(
            username="profileuser", email="profile@example.com", password="secret123"
        )
        self.other_user = User.objects.create_user(
            username="otherprofile",
            email="otherprofile@example.com",
            password="secret123",
        )
        self.cowboy = Vehicle.objects.get(slug="cowboy-4-st")
        self.trek = Vehicle.objects.get(slug="trek-verve-plus-3-lowstep")
        self.scooter = Vehicle.objects.get(slug="segway-ninebot-max-g2")
        self.start = date(2026, 11, 25)
        self.client.force_authenticate(user=self.user) # type: ignore

    def test_profile_endpoints_require_authentication(self):
        self.client.force_authenticate(user=None) # type: ignore
        for path in (
            "/api/me/reservations/",
            "/api/me/coupons/",
            "/api/me/stats/",
        ):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 401)

    def test_my_reservations_are_newest_first_and_exclude_other_users(self):
        reservations = [
            make_reservation(
                self.user, self.cowboy, self.start, 1, Reservation.Status.PENDING, "MY01"
            ),
            make_reservation(
                self.user,
                self.trek,
                self.start + timedelta(days=1),
                1,
                Reservation.Status.COMPLETED,
                "MY02",
            ),
            make_reservation(
                self.user,
                self.scooter,
                self.start + timedelta(days=2),
                1,
                Reservation.Status.CANCELLED,
                "MY03",
            ),
        ]
        make_reservation(
            self.other_user,
            self.cowboy,
            self.start,
            1,
            Reservation.Status.PENDING,
            "OTHER01",
        )
        for index, reservation in enumerate(reservations):
            Reservation.objects.filter(pk=reservation.pk).update(
                created_at=timezone.now() + timedelta(seconds=index)
            )

        response = self.client.get("/api/me/reservations/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["code"] for item in response.data], ["MY03", "MY02", "MY01"] # type: ignore
        )

    def test_my_coupons_include_only_pending_and_active_in_start_order(self):
        make_reservation(
            self.user,
            self.cowboy,
            self.start + timedelta(days=4),
            1,
            Reservation.Status.PENDING,
            "PENDING",
        )
        make_reservation(
            self.user,
            self.trek,
            self.start + timedelta(days=1),
            1,
            Reservation.Status.ACTIVE,
            "ACTIVE",
        )
        make_reservation(
            self.user,
            self.scooter,
            self.start,
            1,
            Reservation.Status.COMPLETED,
            "COMPLETED",
        )
        make_reservation(
            self.user,
            self.cowboy,
            self.start + timedelta(days=2),
            1,
            Reservation.Status.CANCELLED,
            "CANCELLED",
        )
        make_reservation(
            self.other_user,
            self.cowboy,
            self.start,
            1,
            Reservation.Status.PENDING,
            "OTHER02",
        )

        response = self.client.get("/api/me/coupons/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["code"] for item in response.data], ["ACTIVE", "PENDING"] # type: ignore
        )

    def test_stats_aggregate_completed_reservations_with_exact_response_keys(self):
        make_reservation(
            self.user,
            self.cowboy,
            self.start,
            3,
            Reservation.Status.COMPLETED,
            "DONE01",
        )
        make_reservation(
            self.user,
            self.trek,
            self.start + timedelta(days=3),
            2,
            Reservation.Status.COMPLETED,
            "DONE02",
        )
        make_reservation(
            self.user,
            self.scooter,
            self.start,
            4,
            Reservation.Status.CANCELLED,
            "CANCEL02",
        )
        make_reservation(
            self.user,
            self.cowboy,
            self.start,
            1,
            Reservation.Status.PENDING,
            "PENDING02",
        )

        response = self.client.get("/api/me/stats/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            set(response.data),
            {"rides", "total_days", "total_dt", "co2_saved_kg"}, # type: ignore
        )
        self.assertEqual(response.data["rides"], 2) # type: ignore
        self.assertEqual(response.data["total_days"], 5) # type: ignore
        self.assertEqual(response.data["total_dt"], 126.0) # type: ignore
        self.assertEqual(response.data["co2_saved_kg"], 23) # type: ignore

    def test_stats_without_reservations_return_zero_values(self):
        response = self.client.get("/api/me/stats/")
        self.assertEqual(
            response.data,
            {"rides": 0, "total_days": 0, "total_dt": 0.0, "co2_saved_kg": 0}, # type: ignore
        )

    def test_seed_demo_adds_idempotent_demo_history_and_expected_stats(self):
        call_command("seed_demo", verbosity=0)
        call_command("seed_demo", verbosity=0)
        demo_user = User.objects.get(email="demo@rouli.tn")
        self.client.force_authenticate(user=demo_user) # type: ignore

        response = self.client.get("/api/me/stats/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data,
            {"rides": 3, "total_days": 6, "total_dt": 144.0, "co2_saved_kg": 28}, # type: ignore
        )
        self.assertEqual(Reservation.objects.filter(user=demo_user).count(), 4)

    def test_my_reservations_use_one_query(self):
        for index in range(3):
            make_reservation(
                self.user,
                self.cowboy,
                self.start + timedelta(days=index),
                1,
                Reservation.Status.PENDING,
                f"QUERY{index}",
            )

        with self.assertNumQueries(1):
            response = self.client.get("/api/me/reservations/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 3) # type: ignore

    def test_admin_actions_only_advance_pending_and_active_reservations(self):
        reservations = [
            make_reservation(self.user, self.cowboy, self.start, 1, status, code)
            for status, code in (
                (Reservation.Status.PENDING, "ADMIN01"),
                (Reservation.Status.ACTIVE, "ADMIN02"),
                (Reservation.Status.COMPLETED, "ADMIN03"),
                (Reservation.Status.CANCELLED, "ADMIN04"),
            )
        ]
        queryset = Reservation.objects.filter(
            pk__in=[reservation.pk for reservation in reservations]
        )
        reservation_admin = ReservationAdmin(Reservation, AdminSite())

        with patch.object(reservation_admin, "message_user") as message_user:
            reservation_admin.mark_as_active(None, queryset)
        message_user.assert_called_once()
        for reservation in reservations:
            reservation.refresh_from_db()
        self.assertEqual(reservations[0].status, Reservation.Status.ACTIVE)
        self.assertEqual(reservations[1].status, Reservation.Status.ACTIVE)
        self.assertEqual(reservations[2].status, Reservation.Status.COMPLETED)
        self.assertEqual(reservations[3].status, Reservation.Status.CANCELLED)

        with patch.object(reservation_admin, "message_user") as message_user:
            reservation_admin.mark_as_completed(None, queryset)
        message_user.assert_called_once()
        for reservation in reservations:
            reservation.refresh_from_db()
        self.assertEqual(reservations[0].status, Reservation.Status.COMPLETED)
        self.assertEqual(reservations[1].status, Reservation.Status.COMPLETED)
        self.assertEqual(reservations[2].status, Reservation.Status.COMPLETED)
        self.assertEqual(reservations[3].status, Reservation.Status.CANCELLED)
