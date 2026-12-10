
import logging
from decimal import Decimal, InvalidOperation

from django.db import transaction
from django.shortcuts import get_object_or_404

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.decorators import api_view, permission_classes

from market.models import ProduceOrder
from .models import MpesaPayment
from .serializers import MpesaPaymentSerializer
from .mpesa import initiate_stk_push, normalize_phone


logger = logging.getLogger(__name__)


class InitiateMpesaPaymentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):

        if request.user.role != 'BUYER':
            return Response(
                {'error': 'Only buyers can initiate payments.'},
                status=status.HTTP_403_FORBIDDEN
            )

        order_id = request.data.get('order_id')
        phone = request.data.get('phone_number')

        if not order_id or not phone:
            return Response(
                {'error': 'Order ID and phone number are required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        order = get_object_or_404(
            ProduceOrder,
            id=order_id,
            buyer=request.user
        )

        if order.status in ['CANCELLED', 'COMPLETED']:
            return Response(
                {'error': 'This order cannot be paid for.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if MpesaPayment.objects.filter(
            order=order,
            status='PAID'
        ).exists():
            return Response(
                {'error': 'This order has already been paid for.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if MpesaPayment.objects.filter(
            order=order,
            status='PROCESSING'
        ).exists():
            return Response(
                {
                    'error': (
                        'A payment request is already processing '
                        'for this order. Please wait for its result.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            phone = normalize_phone(phone)

        except ValueError as error:
            return Response(
                {'error': str(error)},
                status=status.HTTP_400_BAD_REQUEST
            )

        amount = Decimal(str(order.total_amount))

        if amount <= 0 or amount != amount.to_integral_value():
            return Response(
                {
                    'error': (
                        'The order amount must be a positive whole '
                        'Kenyan shilling amount for STK Push.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        payment = MpesaPayment.objects.create(
            order=order,
            buyer=request.user,
            phone_number=phone,
            amount=amount,
            status='PROCESSING'
        )

        try:
            response_data = initiate_stk_push(
                phone_number=phone,
                amount=amount,
                account_reference=f'AGRI-ORDER-{order.id}'
            )

            if str(response_data.get('ResponseCode')) != '0':
                payment.status = 'FAILED'
                payment.result_description = response_data.get(
                    'ResponseDescription',
                    'Safaricom did not accept the STK Push request.'
                )
                payment.save()

                return Response(
                    {
                        'error': payment.result_description,
                        'payment': MpesaPaymentSerializer(payment).data
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            checkout_id = response_data.get('CheckoutRequestID')

            if not checkout_id:
                payment.status = 'FAILED'
                payment.result_description = (
                    'No checkout request ID was returned by M-Pesa.'
                )
                payment.save()

                return Response(
                    {'error': payment.result_description},
                    status=status.HTTP_502_BAD_GATEWAY
                )

            payment.merchant_request_id = response_data.get(
                'MerchantRequestID'
            )

            payment.checkout_request_id = checkout_id

            payment.result_description = response_data.get(
                'CustomerMessage',
                'STK Push sent. Complete payment on your phone.'
            )

            payment.save()

            return Response(
                {
                    'message': (
                        'STK Push sent. Enter your M-Pesa PIN '
                        'on your phone to complete payment.'
                    ),
                    'payment': MpesaPaymentSerializer(payment).data
                },
                status=status.HTTP_200_OK
            )

        except Exception:
            logger.exception('M-Pesa STK Push failed')

            payment.status = 'FAILED'
            payment.result_description = (
                'Could not initiate payment. Please try again.'
            )
            payment.save()

            return Response(
                {'error': payment.result_description},
                status=status.HTTP_502_BAD_GATEWAY
            )


@api_view(['POST'])
@permission_classes([AllowAny])
def mpesa_callback(request):

    """
    Receives the Safaricom Daraja STK Push callback.

    A payment is marked PAID only when:
    - Its checkout request ID matches an existing payment.
    - The callback reports success.
    - The receipt number exists.
    - The callback amount matches the stored amount.
    - The callback phone matches the stored phone.
    """

    try:
        callback = request.data.get(
            'Body', {}
        ).get('stkCallback', {})

        checkout_id = callback.get('CheckoutRequestID')
        result_code = callback.get('ResultCode')

        if not checkout_id:
            logger.warning(
                'M-Pesa callback received without checkout ID.'
            )

            return Response({
                'ResultCode': 0,
                'ResultDesc': 'Callback received'
            })

        with transaction.atomic():

            payment = MpesaPayment.objects.select_for_update().filter(
                checkout_request_id=checkout_id
            ).first()

            if not payment:
                logger.warning(
                    'Unknown M-Pesa checkout request: %s',
                    checkout_id
                )

                return Response({
                    'ResultCode': 0,
                    'ResultDesc': 'Callback received'
                })

            # Prevent duplicate callback processing.
            if payment.status == 'PAID':
                return Response({
                    'ResultCode': 0,
                    'ResultDesc': 'Already processed'
                })

            # Handle an unsuccessful or cancelled transaction.
            if str(result_code) != '0':
                payment.status = 'FAILED'

                payment.result_description = callback.get(
                    'ResultDesc',
                    'M-Pesa payment was not completed.'
                )

                payment.save()

                return Response({
                    'ResultCode': 0,
                    'ResultDesc': 'Callback processed'
                })

            # Extract the successful payment details.
            metadata = callback.get(
                'CallbackMetadata', {}
            ).get('Item', [])

            details = {
                item.get('Name'): item.get('Value')
                for item in metadata
                if isinstance(item, dict)
            }

            receipt = details.get('MpesaReceiptNumber')
            callback_amount = details.get('Amount')
            callback_phone = details.get('PhoneNumber')

            callback_merchant_id = callback.get(
                'MerchantRequestID'
            )

            try:
                received_amount = Decimal(str(callback_amount))
                received_phone = normalize_phone(callback_phone)

            except (ValueError, TypeError, InvalidOperation):
                received_amount = None
                received_phone = None

            # Validate all transaction details.
            if (
                not receipt
                or received_amount != payment.amount
                or received_phone != payment.phone_number
                or (
                    callback_merchant_id
                    and callback_merchant_id != payment.merchant_request_id
                )
            ):

                payment.result_description = (
                    'Payment details could not be matched '
                    'with the stored transaction.'
                )

                payment.save()

                logger.error(
                    'M-Pesa callback validation failed for payment %s',
                    payment.id
                )

                return Response({
                    'ResultCode': 0,
                    'ResultDesc': 'Callback received'
                })

            # Check whether another payment already used this receipt.
            duplicate_receipt = MpesaPayment.objects.filter(
                mpesa_receipt_number=receipt,
                status='PAID'
            ).exclude(id=payment.id).exists()

            if duplicate_receipt:

                logger.error(
                    'Duplicate M-Pesa receipt received: %s',
                    receipt
                )

                payment.result_description = (
                    'Duplicate transaction receipt.'
                )

                payment.save()

                return Response({
                    'ResultCode': 0,
                    'ResultDesc': 'Callback received'
                })

            # Only now mark the payment as paid.
            payment.mpesa_receipt_number = receipt
            payment.status = 'PAID'
            payment.result_description = (
                'Payment confirmed through the M-Pesa callback.'
            )

            payment.save()

        return Response({
            'ResultCode': 0,
            'ResultDesc': 'Payment processed successfully'
        })

    except Exception:

        logger.exception(
            'Error processing M-Pesa callback.'
        )

        return Response(
            {
                'ResultCode': 1,
                'ResultDesc': 'Callback processing failed'
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


class MyPaymentsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):

        if request.user.role == 'BUYER':

            payments = MpesaPayment.objects.filter(
                buyer=request.user
            )

        elif request.user.role == 'FARMER':

            payments = MpesaPayment.objects.filter(
                order__listing__farmer=request.user
            )

        else:

            payments = MpesaPayment.objects.none()

        payments = payments.select_related(
            'order',
            'buyer',
            'order__listing'
        ).order_by('-created_at')

        serializer = MpesaPaymentSerializer(
            payments,
            many=True
        )

        return Response(serializer.data)


class ConfirmOrderFulfilmentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, order_id):

        if request.user.role != 'FARMER':
            return Response(
                {'error': 'Only farmers can confirm fulfilment.'},
                status=status.HTTP_403_FORBIDDEN
            )

        order = get_object_or_404(
            ProduceOrder,
            id=order_id,
            listing__farmer=request.user
        )

        if order.status == 'CANCELLED':
            return Response(
                {'error': 'A cancelled order cannot be fulfilled.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if order.status == 'COMPLETED':
            return Response(
                {
                    'message': (
                        'This order is already marked as completed.'
                    )
                },
                status=status.HTTP_200_OK
            )

        paid = MpesaPayment.objects.filter(
            order=order,
            status='PAID'
        ).exists()

        if not paid:
            return Response(
                {
                    'error': (
                        'This order cannot be fulfilled until '
                        'payment has been confirmed by M-Pesa.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        order.status = 'COMPLETED'
        order.save(update_fields=['status'])

        return Response({
            'message': 'Order fulfilment confirmed successfully.',
            'order_id': order.id,
            'status': order.status
        })
