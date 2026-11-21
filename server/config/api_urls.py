from agencies.views import AgencyViewSet
from bookings.views import ReservationViewSet
from rest_framework.routers import DefaultRouter
from vehicles.views import CategoryViewSet, VehicleViewSet

router = DefaultRouter()
router.register("vehicles", VehicleViewSet, basename="vehicle")
router.register("categories", CategoryViewSet, basename="category")
router.register("agencies", AgencyViewSet, basename="agency")
router.register("reservations", ReservationViewSet, basename="reservation")

urlpatterns = router.urls
