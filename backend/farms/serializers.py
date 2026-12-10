
from rest_framework import serializers
from .models import Farm, Crop, CropMonitoring


class FarmSerializer(serializers.ModelSerializer):
    class Meta:
        model = Farm
        fields = '__all__'
        read_only_fields = ['farmer', 'created_at']


class CropSerializer(serializers.ModelSerializer):
    class Meta:
        model = Crop
        fields = '__all__'
        read_only_fields = ['created_at']


class CropMonitoringSerializer(serializers.ModelSerializer):
    class Meta:
        model = CropMonitoring
        fields = '__all__'
        read_only_fields = ['created_at']
