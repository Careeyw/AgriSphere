from django.urls import path

from .views import (
    FarmListCreateView,
    FarmDetailView,
    CropListCreateView,
    CropDetailView,
    CropMonitoringListCreateView,
    CropMonitoringDetailView,
)

urlpatterns = [
    # Farm endpoints
    path('farms/', FarmListCreateView.as_view(), name='farm-list-create'),
    path('farms/<int:pk>/', FarmDetailView.as_view(), name='farm-detail'),

    # Crop endpoints
    path('crops/', CropListCreateView.as_view(), name='crop-list-create'),
    path('crops/<int:pk>/', CropDetailView.as_view(), name='crop-detail'),

    # Crop Monitoring endpoints
    path('monitoring/', CropMonitoringListCreateView.as_view(), name='monitoring-list-create'),
    path('monitoring/<int:pk>/', CropMonitoringDetailView.as_view(), name='monitoring-detail'),
]