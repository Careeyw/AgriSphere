from rest_framework import serializers
from .models import ProduceListing, ProduceOrder


class ProduceListingSerializer(serializers.ModelSerializer):
    farmer_name = serializers.CharField(
        source='farmer.username',
        read_only=True
    )

    class Meta:
        model = ProduceListing
        fields = '__all__'
        read_only_fields = ['farmer', 'created_at', 'farmer_name']


class ProduceOrderSerializer(serializers.ModelSerializer):
    buyer_name = serializers.CharField(
        source='buyer.username',
        read_only=True
    )
    produce_name = serializers.CharField(
        source='listing.produce_name',
        read_only=True
    )

    class Meta:
        model = ProduceOrder
        fields = '__all__'
        read_only_fields = [
            'buyer',
            'total_amount',
            'status',
            'order_date',
            'buyer_name',
            'produce_name',
        ]