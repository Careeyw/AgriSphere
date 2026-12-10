
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from django.shortcuts import get_object_or_404

from .models import Farm, Crop, CropMonitoring
from .serializers import (
    FarmSerializer,
    CropSerializer,
    CropMonitoringSerializer,
)


# FARM VIEWS

class FarmListCreateView(generics.ListCreateAPIView):
    serializer_class = FarmSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Farm.objects.filter(farmer=self.request.user)

    def perform_create(self, serializer):
        serializer.save(farmer=self.request.user)


class FarmDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = FarmSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Farm.objects.filter(farmer=self.request.user)


# CROP VIEWS

class CropListCreateView(generics.ListCreateAPIView):
    serializer_class = CropSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Crop.objects.filter(farm__farmer=self.request.user)

    def perform_create(self, serializer):
        farm_id = self.request.data.get('farm')

        farm = get_object_or_404(
            Farm,
            id=farm_id,
            farmer=self.request.user
        )

        serializer.save(farm=farm)


class CropDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CropSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Crop.objects.filter(farm__farmer=self.request.user)

    def perform_update(self, serializer):
        farm_id = self.request.data.get(
            'farm',
            serializer.instance.farm_id
        )

        farm = get_object_or_404(
            Farm,
            id=farm_id,
            farmer=self.request.user
        )

        serializer.save(farm=farm)


# CROP MONITORING VIEWS

class CropMonitoringListCreateView(generics.ListCreateAPIView):
    serializer_class = CropMonitoringSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return CropMonitoring.objects.filter(
            crop__farm__farmer=self.request.user
        )

    def perform_create(self, serializer):
        crop_id = self.request.data.get('crop')

        crop = get_object_or_404(
            Crop,
            id=crop_id,
            farm__farmer=self.request.user
        )

        serializer.save(crop=crop)


class CropMonitoringDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CropMonitoringSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return CropMonitoring.objects.filter(
            crop__farm__farmer=self.request.user
        )

    def perform_update(self, serializer):
        crop_id = self.request.data.get(
            'crop',
            serializer.instance.crop_id
        )

        crop = get_object_or_404(
            Crop,
            id=crop_id,
            farm__farmer=self.request.user
        )

        serializer.save(crop=crop)
