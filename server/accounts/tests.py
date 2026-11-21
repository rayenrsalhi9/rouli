from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import TestCase
from rest_framework.test import APITestCase

from .models import User


class AdminChangelistTests(TestCase):
    def test_changelists_load_before_and_after_demo_seed(self):
        User.objects.create_superuser(
            username="admin",
            email="admin@example.com",
            password="Admin-Pass-2026",
        )
        self.client.force_login(User.objects.get(username="admin"))
        changelists = (
            "/admin/accounts/user/",
            "/admin/agencies/agency/",
            "/admin/vehicles/category/",
            "/admin/vehicles/vehicle/",
            "/admin/bookings/reservation/",
        )

        for path in changelists:
            with self.subTest(path=path, seed="before"):
                self.assertEqual(self.client.get(path).status_code, 200)

        call_command("seed_demo", verbosity=0)

        for path in changelists:
            with self.subTest(path=path, seed="after"):
                self.assertEqual(self.client.get(path).status_code, 200)


class UserModelTests(TestCase):
    def test_email_is_the_login_identifier_and_password_is_hashed(self):
        user = User.objects.create_user(
            username="rayen", email="rayen@example.com", password="secret123"
        )
        self.assertEqual(User.USERNAME_FIELD, "email")
        self.assertTrue(user.check_password("secret123"))
        self.assertNotEqual(user.password, "secret123")

    def test_username_is_unique_ignoring_case(self):
        User.objects.create_user(
            username="Rayen", email="a@example.com", password="secret123"
        )
        with self.assertRaises(IntegrityError), transaction.atomic():
            User.objects.create_user(
                username="rayen", email="b@example.com", password="secret123"
            )


class AuthApiTests(APITestCase):
    password = "Rouli-Pass-2026"

    def setUp(self):
        self.user = User.objects.create_user(
            username="rayen", email="rayen@example.com", password=self.password
        )

    def login(self, email=None, password=None):
        return self.client.post(
            "/api/auth/login/",
            {
                "email": email or "rayen@example.com",
                "password": password or self.password,
            },
            format="json",
        )

    def test_register_returns_user_and_tokens(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "email": "New@Example.com",
                "username": "newuser",
                "password": self.password,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertIn("access", response.data) # type: ignore
        self.assertIn("refresh", response.data) # type: ignore
        self.assertNotIn("password", response.data["user"]) # type: ignore
        self.assertEqual(response.data["user"]["email"], "new@example.com") # type: ignore

    def test_register_rejects_duplicate_email_ignoring_case(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "email": "RAYEN@EXAMPLE.COM",
                "username": "otheruser",
                "password": self.password,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.data) # type: ignore

    def test_register_rejects_duplicate_username_ignoring_case(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "email": "other@example.com",
                "username": "RAYEN",
                "password": self.password,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("username", response.data) # type: ignore

    def test_register_rejects_weak_password(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "email": "weak@example.com",
                "username": "weakuser",
                "password": "12345678",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("password", response.data) # type: ignore

    def test_login_accepts_differently_cased_email(self):
        response = self.login(email="RAYEN@EXAMPLE.COM")
        self.assertEqual(response.status_code, 200)
        self.assertIn("access", response.data) # type: ignore
        self.assertEqual(response.data["user"]["email"], "rayen@example.com") # type: ignore

    def test_login_with_wrong_password_is_401(self):
        response = self.login(password="Wrong-Pass-2026")
        self.assertEqual(response.status_code, 401)

    def test_me_requires_authentication(self):
        response = self.client.get("/api/auth/me/")
        self.assertEqual(response.status_code, 401)

    def test_me_with_bearer_token(self):
        access = self.login().data["access"] # type: ignore
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}") # type: ignore

        response = self.client.get("/api/auth/me/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["username"], "rayen") # type: ignore

        response = self.client.patch(
            "/api/auth/me/", {"city": "Monastir"}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.city, "Monastir")

        response = self.client.patch(
            "/api/auth/me/", {"email": "hacked@example.com"}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.email, "rayen@example.com")

    def test_refresh_returns_new_access(self):
        refresh = self.login().data["refresh"] # type: ignore
        response = self.client.post(
            "/api/auth/refresh/", {"refresh": refresh}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("access", response.data) # type: ignore

    def test_logout_blacklists_refresh_token(self):
        refresh = self.login().data["refresh"] # type: ignore
        response = self.client.post(
            "/api/auth/logout/", {"refresh": refresh}, format="json"
        )
        self.assertEqual(response.status_code, 204)

        response = self.client.post(
            "/api/auth/refresh/", {"refresh": refresh}, format="json"
        )
        self.assertEqual(response.status_code, 401)
