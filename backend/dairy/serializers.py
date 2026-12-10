from rest_framework import serializers
from .models import (
    DairyAnimal,
    MilkProduction,
    MilkDelivery,
    MilkDeliveryPayment,
    MilkDeliveryPayout,
)


class DairyAnimalSerializer(serializers.ModelSerializer):
    class Meta:
        model = DairyAnimal
        fields = '__all__'
        read_only_fields = ['farmer', 'created_at']


class MilkProductionSerializer(serializers.ModelSerializer):
    total_litres = serializers.DecimalField(
        max_digits=7,
        decimal_places=2,
        read_only=True
    )

    class Meta:
        model = MilkProduction
        fields = '__all__'
        read_only_fields = ['total_litres', 'created_at']


class MilkDeliverySerializer(serializers.ModelSerializer):
    total_revenue = serializers.ReadOnlyField()
    farmer_phone = serializers.CharField(
        source='farmer.phone_number',
        read_only=True,
    )

    class Meta:
        model = MilkDelivery
        fields = '__all__'
        read_only_fields = [
            'farmer',
            'total_revenue',
            'created_at',
            'payment_received',
        ]


class MilkDeliveryPaymentSerializer(serializers.ModelSerializer):
    delivery_id = serializers.IntegerField(
        source='delivery.id',
        read_only=True,
    )
    farmer_username = serializers.CharField(
        source='delivery.farmer.username',
        read_only=True,
    )
    cooperative_username = serializers.CharField(
        source='cooperative.username',
        read_only=True,
    )

    class Meta:
        model = MilkDeliveryPayment
        fields = [
            'id',
            'delivery_id',
            'farmer_username',
            'cooperative_username',
            'amount',
            'payment_method',
            'reference',
            'paid_at',
        ]
        read_only_fields = [
            'id',
            'delivery_id',
            'farmer_username',
            'cooperative_username',
            'amount',
            'paid_at',
        ]


class MilkDeliveryPayoutSerializer(serializers.ModelSerializer):
    delivery_id = serializers.IntegerField(
        source='delivery.id',
        read_only=True,
    )
    farmer_username = serializers.CharField(
        source='delivery.farmer.username',
        read_only=True,
    )
    cooperative_username = serializers.CharField(
        source='cooperative.username',
        read_only=True,
    )

    class Meta:
        model = MilkDeliveryPayout
        fields = [
            'id',
            'delivery_id',
            'farmer_username',
            'cooperative_username',
            'phone_number',
            'amount',
            'status',
            'transaction_id',
            'result_description',
            'created_at',
            'paid_at',
        ]
        read_only_fields = fields