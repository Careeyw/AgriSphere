
from rest_framework import serializers
from .models import MpesaPayment


class MpesaPaymentSerializer(serializers.ModelSerializer):
    order_id = serializers.IntegerField(source='order.id', read_only=True)

    class Meta:
        model = MpesaPayment
        fields = [
            'id',
            'order_id',
            'phone_number',
            'amount',
            'status',
            'mpesa_receipt_number',
            'result_description',
            'created_at',
            'updated_at',
        ]

        read_only_fields = [
            'id',
            'amount',
            'status',
            'mpesa_receipt_number',
            'result_description',
            'created_at',
            'updated_at',
        ]
