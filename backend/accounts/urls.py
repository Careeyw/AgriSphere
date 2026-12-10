from django.urls import path
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)
from .views import (
    UserRegistrationView,
    UserProfileView,
    FarmerDashboardView,
    BuyerDashboardView,
    CooperativeDashboardView,
)

urlpatterns = [
    path('register/', UserRegistrationView.as_view(), name='register'),
    path('login/', TokenObtainPairView.as_view(), name='login'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('profile/', UserProfileView.as_view(), name='user-profile'),
    path('farmer/dashboard/', FarmerDashboardView.as_view(), name='farmer-dashboard'),
    path('buyer/dashboard/', BuyerDashboardView.as_view(), name='buyer-dashboard'),
    path('cooperative/dashboard/', CooperativeDashboardView.as_view(), name='cooperative-dashboard'),
]