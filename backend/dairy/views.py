
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.decorators import api_view, permission_classes
from rest_framework.views import APIView
from rest_framework.response import Response

from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from requests.exceptions import RequestException
import logging
import secrets
from decouple import config

from .models import (
    DairyAnimal,
    MilkProduction,
    MilkDelivery,
    MilkDeliveryPayment,
    MilkDeliveryPayout,
)
from .serializers import (
    DairyAnimalSerializer,
    MilkProductionSerializer,
    MilkDeliverySerializer,
    MilkDeliveryPaymentSerializer,
    MilkDeliveryPayoutSerializer,
)
from payments.mpesa import (
    MpesaAuthenticationError,
    MpesaConfigurationError,
    MpesaOutcomeUnknown,
    initiate_b2c_payout,
    normalize_phone,
)


logger = logging.getLogger(__name__)


def is_cooperative(user):
    return user.role == 'COOPERATIVE'


def has_active_or_paid_b2c_payout(delivery):
    return MilkDeliveryPayout.objects.filter(
        delivery=delivery,
        status__in=['PROCESSING', 'UNKNOWN', 'PAID'],
    ).exists()


# =====================================================
# DAIRY ANIMALS
# =====================================================

class DairyAnimalListCreateView(generics.ListCreateAPIView):
    serializer_class = DairyAnimalSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if is_cooperative(user):
            return DairyAnimal.objects.filter(
                farmer__cooperative=user
            )

        return DairyAnimal.objects.filter(farmer=user)

    def perform_create(self, serializer):
        if is_cooperative(self.request.user):
            raise PermissionDenied(
                "Cooperatives cannot create farmers' animal records."
            )

        serializer.save(farmer=self.request.user)


class DairyAnimalDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DairyAnimalSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if is_cooperative(user):
            return DairyAnimal.objects.filter(
                farmer__cooperative=user
            )

        return DairyAnimal.objects.filter(farmer=user)

    def update(self, request, *args, **kwargs):
        if is_cooperative(request.user):
            raise PermissionDenied(
                "Cooperatives cannot edit animal records."
            )

        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        if is_cooperative(request.user):
            raise PermissionDenied(
                "Cooperatives cannot edit animal records."
            )

        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if is_cooperative(request.user):
            raise PermissionDenied(
                "Cooperatives cannot delete animal records."
            )

        return super().destroy(request, *args, **kwargs)


# =====================================================
# MILK PRODUCTION
# =====================================================

class MilkProductionListCreateView(generics.ListCreateAPIView):
    serializer_class = MilkProductionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if is_cooperative(user):
            return MilkProduction.objects.filter(
                animal__farmer__cooperative=user
            )

        return MilkProduction.objects.filter(
            animal__farmer=user
        )

    def perform_create(self, serializer):
        user = self.request.user

        if is_cooperative(user):
            raise PermissionDenied(
                "Cooperatives cannot create farmers' milk production records."
            )

        animal_id = self.request.data.get('animal')

        animal = get_object_or_404(
            DairyAnimal,
            id=animal_id,
            farmer=user
        )

        serializer.save(animal=animal)


# =====================================================
# MILK DELIVERIES
# =====================================================

class MilkDeliveryListCreateView(generics.ListCreateAPIView):
    serializer_class = MilkDeliverySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if is_cooperative(user):
            return MilkDelivery.objects.filter(
                farmer__cooperative=user
            )

        return MilkDelivery.objects.filter(farmer=user)

    def perform_create(self, serializer):
        user = self.request.user

        if is_cooperative(user):
            farmer = get_object_or_404(
                user.member_farmers.filter(role='FARMER'),
                id=self.request.data.get('farmer')
            )
            serializer.save(farmer=farmer)
            return

        serializer.save(farmer=user)


class MilkDeliveryDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = MilkDeliverySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if is_cooperative(user):
            return MilkDelivery.objects.filter(
                farmer__cooperative=user
            )

        return MilkDelivery.objects.filter(farmer=user)

    def perform_update(self, serializer):
        if (
            serializer.instance.payment_received
            or MilkDeliveryPayment.objects.filter(
                delivery=serializer.instance
            ).exists()
            or has_active_or_paid_b2c_payout(serializer.instance)
        ):
            raise ValidationError(
                'A paid delivery cannot be edited.'
            )

        user = self.request.user

        if is_cooperative(user) and 'farmer' in self.request.data:
            farmer = get_object_or_404(
                user.member_farmers.filter(role='FARMER'),
                id=self.request.data.get('farmer')
            )
            serializer.save(farmer=farmer)
            return

        serializer.save()

    def perform_destroy(self, instance):
        if (
            instance.payment_received
            or MilkDeliveryPayment.objects.filter(delivery=instance).exists()
            or has_active_or_paid_b2c_payout(instance)
        ):
            raise ValidationError(
                'A paid delivery cannot be deleted.'
            )

        instance.delete()


class MilkDeliveryPaymentCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, delivery_id):
        cooperative = request.user
        if not is_cooperative(cooperative):
            raise PermissionDenied(
                'Only cooperatives can record member delivery payments.'
            )

        serializer = MilkDeliveryPaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            delivery = get_object_or_404(
                MilkDelivery.objects.select_for_update().filter(
                    farmer__cooperative=cooperative
                ),
                id=delivery_id,
            )

            if delivery.payment_received or MilkDeliveryPayment.objects.filter(
                delivery=delivery
            ).exists() or has_active_or_paid_b2c_payout(delivery):
                return Response(
                    {'detail': 'This delivery is already paid or has an active payout.'},
                    status=status.HTTP_409_CONFLICT,
                )

            if delivery.status != 'ACCEPTED':
                return Response(
                    {'detail': 'Only accepted deliveries can be paid.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            amount = (
                delivery.accepted_litres * delivery.price_per_litre
            ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
            if amount <= 0:
                return Response(
                    {'detail': 'The accepted delivery value must be positive.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            payment = serializer.save(
                delivery=delivery,
                cooperative=cooperative,
                amount=amount,
            )
            delivery.payment_received = True
            delivery.save(update_fields=['payment_received'])

        return Response(
            MilkDeliveryPaymentSerializer(payment).data,
            status=status.HTTP_201_CREATED,
        )


class MilkDeliveryB2CPayoutCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, delivery_id):
        cooperative = request.user
        if not is_cooperative(cooperative):
            raise PermissionDenied(
                'Only cooperatives can pay member farmers.'
            )

        try:
            with transaction.atomic():
                delivery = get_object_or_404(
                    MilkDelivery.objects.select_for_update().select_related(
                        'farmer'
                    ).filter(farmer__cooperative=cooperative),
                    id=delivery_id,
                )

                if (
                    delivery.payment_received
                    or MilkDeliveryPayment.objects.filter(
                        delivery=delivery
                    ).exists()
                    or has_active_or_paid_b2c_payout(delivery)
                ):
                    return Response(
                        {'detail': 'This delivery is already paid or has an active payout.'},
                        status=status.HTTP_409_CONFLICT,
                    )

                if delivery.status != 'ACCEPTED':
                    return Response(
                        {'detail': 'Only accepted deliveries can be paid.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                if not delivery.farmer.phone_number:
                    return Response(
                        {'detail': 'The farmer must add a phone number before receiving an M-Pesa payout.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                try:
                    phone_number = normalize_phone(
                        delivery.farmer.phone_number
                    )
                except ValueError as error:
                    return Response(
                        {'detail': str(error)},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                amount = (
                    delivery.accepted_litres * delivery.price_per_litre
                ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
                if amount <= 0:
                    return Response(
                        {'detail': 'The accepted delivery value must be positive.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                if amount != amount.to_integral_value():
                    return Response(
                        {'detail': 'Daraja B2C requires the full payment to be a whole number of Kenyan shillings.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                payout = MilkDeliveryPayout.objects.create(
                    delivery=delivery,
                    cooperative=cooperative,
                    phone_number=phone_number,
                    amount=amount,
                    status='PROCESSING',
                )
        except IntegrityError:
            return Response(
                {'detail': 'A payout is already active or complete for this delivery.'},
                status=status.HTTP_409_CONFLICT,
            )

        try:
            response_data = initiate_b2c_payout(
                phone_number=payout.phone_number,
                amount=payout.amount,
                reference=f'AGRI-DELIVERY-{delivery.id}',
            )
        except MpesaConfigurationError as error:
            payout.status = 'FAILED'
            payout.result_description = str(error)
            payout.save(update_fields=['status', 'result_description'])
            return Response(
                {'detail': str(error)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except MpesaAuthenticationError as error:
            payout.status = 'FAILED'
            payout.result_description = str(error)
            payout.save(update_fields=['status', 'result_description'])
            logger.warning(
                'Daraja authentication failed for payout %s.',
                payout.id,
            )
            return Response(
                {'detail': str(error)},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        except (MpesaOutcomeUnknown, RequestException) as error:
            logger.exception(
                'Daraja B2C request outcome is unknown for payout %s.',
                payout.id,
            )
            payout.status = 'UNKNOWN'
            payout.result_description = str(error) or (
                'Daraja did not return a response. Check the sandbox transaction '
                'status before attempting another payout.'
            )
            payout.save(update_fields=['status', 'result_description'])
            return Response(
                {
                    'detail': payout.result_description,
                    'payout': MilkDeliveryPayoutSerializer(payout).data,
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        if str(response_data.get('ResponseCode')) != '0':
            payout.status = 'FAILED'
            payout.result_description = response_data.get(
                'ResponseDescription',
                'Daraja did not accept the B2C payout request.',
            )
            payout.save(update_fields=['status', 'result_description'])
            return Response(
                {
                    'detail': payout.result_description,
                    'payout': MilkDeliveryPayoutSerializer(payout).data,
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        payout.originator_conversation_id = response_data.get(
            'OriginatorConversationID'
        )
        payout.conversation_id = response_data.get('ConversationID', '')
        payout.result_description = response_data.get(
            'ResponseDescription',
            'Daraja accepted the payout request; awaiting the result callback.',
        )
        if not payout.originator_conversation_id:
            payout.status = 'UNKNOWN'
            payout.result_description = (
                'Daraja accepted the request without returning an originator '
                'conversation ID. Check the sandbox before retrying.'
            )
        payout.save(update_fields=[
            'originator_conversation_id',
            'conversation_id',
            'status',
            'result_description',
        ])

        return Response(
            MilkDeliveryPayoutSerializer(payout).data,
            status=status.HTTP_202_ACCEPTED,
        )


class MilkDeliveryB2CPayoutListView(generics.ListAPIView):
    serializer_class = MilkDeliveryPayoutSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if is_cooperative(user):
            return MilkDeliveryPayout.objects.filter(
                cooperative=user,
                delivery__farmer__cooperative=user,
            ).select_related('delivery__farmer', 'cooperative').order_by(
                '-created_at'
            )

        if user.role == 'FARMER':
            return MilkDeliveryPayout.objects.filter(
                delivery__farmer=user
            ).select_related('delivery__farmer', 'cooperative').order_by(
                '-created_at'
            )

        raise PermissionDenied(
            'Only farmers and cooperatives can view dairy payouts.'
        )


def is_valid_b2c_callback(request):
    expected_token = config('MPESA_B2C_CALLBACK_TOKEN', default='')
    supplied_token = request.query_params.get('token', '')
    return bool(expected_token) and secrets.compare_digest(
        expected_token,
        supplied_token,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def mpesa_b2c_result_callback(request):
    if not is_valid_b2c_callback(request):
        return Response(
            {'detail': 'Invalid callback token.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    result = request.data.get('Result', {})
    if not isinstance(result, dict):
        return Response(
            {'detail': 'Invalid B2C result payload.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    originator_id = result.get('OriginatorConversationID')
    if not originator_id:
        return Response(
            {'detail': 'Missing originator conversation ID.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        payout = MilkDeliveryPayout.objects.select_for_update().filter(
            originator_conversation_id=originator_id,
        ).first()
        if payout is None:
            logger.warning(
                'Received B2C result for unknown originator ID %s.',
                originator_id,
            )
            return Response(
                {'detail': 'Payout not found; retry the callback.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        if payout.status in ['PAID', 'FAILED']:
            return Response({'ResultCode': 0, 'ResultDesc': 'Already processed'})

        conversation_id = result.get('ConversationID')
        if (
            payout.conversation_id
            and conversation_id != payout.conversation_id
        ):
            logger.error(
                'B2C conversation ID mismatch for payout %s.',
                payout.id,
            )
            return Response(
                {'detail': 'Conversation ID mismatch.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if str(result.get('ResultCode')) != '0':
            payout.status = 'FAILED'
            payout.result_description = result.get(
                'ResultDesc',
                'Daraja reported that the payout failed.',
            )
            payout.save(update_fields=['status', 'result_description'])
            return Response({'ResultCode': 0, 'ResultDesc': 'Callback processed'})

        result_parameters = result.get('ResultParameters', {})
        if not isinstance(result_parameters, dict):
            result_parameters = {}
        parameters = result_parameters.get('ResultParameter', [])
        if not isinstance(parameters, list):
            parameters = []
        details = {
            item.get('Key'): item.get('Value')
            for item in parameters
            if isinstance(item, dict)
        }
        transaction_id = details.get('TransactionReceipt') or result.get(
            'TransactionID'
        )
        try:
            callback_amount = Decimal(str(details.get('TransactionAmount')))
        except (InvalidOperation, TypeError, ValueError):
            callback_amount = None

        if not transaction_id or callback_amount != payout.amount:
            payout.status = 'UNKNOWN'
            payout.result_description = (
                'Daraja callback details did not match the requested amount; '
                'check the transaction in the Daraja sandbox.'
            )
            payout.save(update_fields=['status', 'result_description'])
            logger.error(
                'B2C callback validation failed for payout %s.',
                payout.id,
            )
            return Response({'ResultCode': 0, 'ResultDesc': 'Callback received'})

        delivery = MilkDelivery.objects.select_for_update().get(
            id=payout.delivery_id
        )
        if (
            delivery.payment_received
            or MilkDeliveryPayment.objects.filter(delivery=delivery).exists()
        ):
            payout.status = 'UNKNOWN'
            payout.result_description = (
                'Another payment record exists for this delivery; reconcile '
                'the transaction before taking further action.'
            )
            payout.save(update_fields=['status', 'result_description'])
            logger.error(
                'B2C payout %s conflicts with another delivery payment.',
                payout.id,
            )
            return Response({'ResultCode': 0, 'ResultDesc': 'Callback received'})

        payout.status = 'PAID'
        payout.transaction_id = str(transaction_id)
        payout.result_description = 'Payout confirmed by the Daraja callback.'
        payout.paid_at = timezone.now()
        payout.save(update_fields=[
            'status',
            'transaction_id',
            'result_description',
            'paid_at',
        ])
        delivery.payment_received = True
        delivery.save(update_fields=['payment_received'])

    return Response({
        'ResultCode': 0,
        'ResultDesc': 'Payout processed successfully',
    })


@api_view(['POST'])
@permission_classes([AllowAny])
def mpesa_b2c_timeout_callback(request):
    if not is_valid_b2c_callback(request):
        return Response(
            {'detail': 'Invalid callback token.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    result = request.data.get('Result', request.data)
    if not isinstance(result, dict):
        return Response(
            {'detail': 'Invalid B2C timeout payload.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    originator_id = result.get('OriginatorConversationID')
    if not originator_id:
        return Response(
            {'detail': 'Missing originator conversation ID.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        payout = MilkDeliveryPayout.objects.select_for_update().filter(
            originator_conversation_id=originator_id,
        ).first()
        if payout is None:
            return Response(
                {'detail': 'Payout not found; retry the callback.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        if payout.status == 'PROCESSING':
            payout.status = 'UNKNOWN'
            payout.result_description = (
                'Daraja timed out while processing this payout. Check the sandbox '
                'transaction status before retrying.'
            )
            payout.save(update_fields=['status', 'result_description'])

    return Response({
        'ResultCode': 0,
        'ResultDesc': 'Timeout callback processed',
    })


class MilkDeliveryPaymentListView(generics.ListAPIView):
    serializer_class = MilkDeliveryPaymentSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if is_cooperative(user):
            return MilkDeliveryPayment.objects.filter(
                cooperative=user,
                delivery__farmer__cooperative=user,
            ).select_related('delivery__farmer', 'cooperative').order_by(
                '-paid_at'
            )

        if user.role == 'FARMER':
            return MilkDeliveryPayment.objects.filter(
                delivery__farmer=user
            ).select_related('delivery__farmer', 'cooperative').order_by(
                '-paid_at'
            )

        raise PermissionDenied(
            'Only farmers and cooperatives can view dairy payments.'
        )


# =====================================================
# COOPERATIVE DAIRY DASHBOARD
# =====================================================

class CooperativeDairyDashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        cooperative = request.user

        if not is_cooperative(cooperative):
            raise PermissionDenied(
                "Only dairy cooperatives can access this dashboard."
            )

        farmers = cooperative.member_farmers.filter(role='FARMER')

        animals = DairyAnimal.objects.filter(
            farmer__cooperative=cooperative
        )

        production = MilkProduction.objects.filter(
            animal__farmer__cooperative=cooperative
        )

        deliveries = MilkDelivery.objects.filter(
            farmer__cooperative=cooperative
        )

        # Overall milk production
        production_total = production.aggregate(
            total=Sum('total_litres')
        )['total'] or 0

        # Overall delivery totals
        delivery_totals = deliveries.aggregate(
            total=Sum('quantity_litres'),
            accepted=Sum('accepted_litres'),
            rejected=Sum('rejected_litres'),
        )

        # Individual farmer summaries
        farmer_summaries = []

        for farmer in farmers:
            farmer_animals = DairyAnimal.objects.filter(
                farmer=farmer
            )

            farmer_production = MilkProduction.objects.filter(
                animal__farmer=farmer
            ).aggregate(
                total=Sum('total_litres')
            )['total'] or 0

            farmer_deliveries = MilkDelivery.objects.filter(
                farmer=farmer
            ).aggregate(
                total=Sum('quantity_litres'),
                accepted=Sum('accepted_litres'),
                rejected=Sum('rejected_litres'),
            )

            farmer_summaries.append({
                'farmer_id': farmer.id,
                'farmer_name': (
                    farmer.get_full_name() or farmer.username
                ),
                'animal_count': farmer_animals.count(),
                'cow_count': farmer_animals.filter(
                    animal_type='COW'
                ).count(),
                'goat_count': farmer_animals.filter(
                    animal_type='GOAT'
                ).count(),
                'milk_produced_litres': farmer_production,
                'milk_delivered_litres': (
                    farmer_deliveries['total'] or 0
                ),
                'accepted_litres': (
                    farmer_deliveries['accepted'] or 0
                ),
                'rejected_litres': (
                    farmer_deliveries['rejected'] or 0
                ),
            })

        # Latest 10 deliveries
        recent_deliveries = deliveries.order_by(
            '-delivery_date',
            '-created_at'
        )[:10]

        return Response({
            'cooperative': cooperative.username,

            'summary': {
                'total_farmers': farmers.count(),
                'total_animals': animals.count(),

                'total_cows': animals.filter(
                    animal_type='COW'
                ).count(),

                'total_goats': animals.filter(
                    animal_type='GOAT'
                ).count(),

                'total_milk_produced_litres': production_total,

                'total_milk_delivered_litres': (
                    delivery_totals['total'] or 0
                ),

                'total_accepted_litres': (
                    delivery_totals['accepted'] or 0
                ),

                'total_rejected_litres': (
                    delivery_totals['rejected'] or 0
                ),
            },

            'farmers': farmer_summaries,

            'recent_deliveries': MilkDeliverySerializer(
                recent_deliveries,
                many=True,
                context={'request': request}
            ).data,
        })
