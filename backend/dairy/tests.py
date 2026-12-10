from unittest.mock import patch
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import MilkDelivery, MilkDeliveryPayment, MilkDeliveryPayout


User = get_user_model()


class CooperativeMilkDeliveryManagementTests(APITestCase):
    def setUp(self):
        self.cooperative = User.objects.create_user(
            username='coop-one',
            password='test-password',
            role='COOPERATIVE',
        )
        self.member_farmer = User.objects.create_user(
            username='member-farmer',
            password='test-password',
            role='FARMER',
            cooperative=self.cooperative,
        )
        self.other_cooperative = User.objects.create_user(
            username='coop-two',
            password='test-password',
            role='COOPERATIVE',
        )
        self.other_farmer = User.objects.create_user(
            username='other-farmer',
            password='test-password',
            role='FARMER',
            cooperative=self.other_cooperative,
        )
        self.delivery = MilkDelivery.objects.create(
            farmer=self.member_farmer,
            delivery_date='2026-12-01',
            quantity_litres=20,
            accepted_litres=18,
            rejected_litres=2,
            price_per_litre=70,
            cooperative_name='Cooperative One',
        )
        self.client.force_authenticate(self.cooperative)

    def delivery_payload(self, farmer_id):
        return {
            'farmer': farmer_id,
            'delivery_date': '2026-12-10',
            'quantity_litres': '25.00',
            'accepted_litres': '25.00',
            'rejected_litres': '0.00',
            'price_per_litre': '70.00',
            'status': 'ACCEPTED',
            'cooperative_name': 'Cooperative One',
        }

    def test_cooperative_can_create_delivery_for_member_farmer(self):
        response = self.client.post(
            reverse('milk-deliveries'),
            self.delivery_payload(self.member_farmer.id),
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['farmer'], self.member_farmer.id)

    def test_cooperative_cannot_create_delivery_for_non_member(self):
        response = self.client.post(
            reverse('milk-deliveries'),
            self.delivery_payload(self.other_farmer.id),
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.delivery.refresh_from_db()
        self.assertEqual(self.delivery.farmer, self.member_farmer)

    def test_cooperative_cannot_change_another_cooperatives_delivery(self):
        other_delivery = MilkDelivery.objects.create(
            farmer=self.other_farmer,
            delivery_date='2026-12-02',
            quantity_litres=15,
            accepted_litres=15,
            rejected_litres=0,
            price_per_litre=70,
        )
        detail_url = reverse(
            'milk-delivery-detail',
            kwargs={'pk': other_delivery.id},
        )

        response = self.client.patch(
            detail_url,
            {'status': 'REJECTED'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_cooperative_can_update_and_delete_member_delivery(self):
        detail_url = reverse(
            'milk-delivery-detail',
            kwargs={'pk': self.delivery.id},
        )

        update_response = self.client.patch(
            detail_url,
            {'status': 'ACCEPTED', 'payment_received': True},
            format='json',
        )

        self.assertEqual(update_response.status_code, status.HTTP_200_OK)
        self.assertEqual(update_response.data['status'], 'ACCEPTED')
        self.assertFalse(update_response.data['payment_received'])

        delete_response = self.client.delete(detail_url)

        self.assertEqual(delete_response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(
            MilkDelivery.objects.filter(id=self.delivery.id).exists()
        )

    def test_cooperative_can_reassign_delivery_to_another_member(self):
        second_member = User.objects.create_user(
            username='second-member',
            password='test-password',
            role='FARMER',
            cooperative=self.cooperative,
        )
        detail_url = reverse(
            'milk-delivery-detail',
            kwargs={'pk': self.delivery.id},
        )

        response = self.client.patch(
            detail_url,
            {'farmer': second_member.id},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.delivery.refresh_from_db()
        self.assertEqual(self.delivery.farmer, second_member)

    def test_cooperative_cannot_reassign_delivery_to_non_member(self):
        detail_url = reverse(
            'milk-delivery-detail',
            kwargs={'pk': self.delivery.id},
        )

        response = self.client.patch(
            detail_url,
            {'farmer': self.other_farmer.id},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class CooperativeMilkDeliveryPaymentTests(APITestCase):
    def setUp(self):
        self.cooperative = User.objects.create_user(
            username='payment-coop',
            password='test-password',
            role='COOPERATIVE',
        )
        self.farmer = User.objects.create_user(
            username='payment-farmer',
            password='test-password',
            role='FARMER',
            cooperative=self.cooperative,
        )
        self.other_cooperative = User.objects.create_user(
            username='payment-other-coop',
            password='test-password',
            role='COOPERATIVE',
        )
        self.delivery = MilkDelivery.objects.create(
            farmer=self.farmer,
            delivery_date='2026-12-01',
            quantity_litres='20.00',
            accepted_litres='18.00',
            rejected_litres='2.00',
            price_per_litre='70.00',
            status='ACCEPTED',
        )
        self.client.force_authenticate(self.cooperative)
        self.payment_url = reverse(
            'milk-delivery-payment-create',
            kwargs={'delivery_id': self.delivery.id},
        )

    def record_payment(self):
        return self.client.post(
            self.payment_url,
            {
                'payment_method': 'MPESA',
                'reference': 'QWE123456',
                'amount': '1.00',
            },
            format='json',
        )

    def test_cooperative_records_full_delivery_payment_for_farmer(self):
        response = self.record_payment()

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['amount'], '1260.00')
        self.assertEqual(response.data['farmer_username'], self.farmer.username)
        self.assertEqual(response.data['payment_method'], 'MPESA')

        self.delivery.refresh_from_db()
        self.assertTrue(self.delivery.payment_received)
        self.assertEqual(MilkDeliveryPayment.objects.count(), 1)

        cooperative_payments = self.client.get(
            reverse('milk-delivery-payments')
        )
        self.assertEqual(cooperative_payments.status_code, status.HTTP_200_OK)
        self.assertEqual(len(cooperative_payments.data), 1)

        self.client.force_authenticate(self.farmer)
        farmer_payments = self.client.get(reverse('milk-delivery-payments'))
        self.assertEqual(farmer_payments.status_code, status.HTTP_200_OK)
        self.assertEqual(len(farmer_payments.data), 1)
        self.assertEqual(farmer_payments.data[0]['amount'], '1260.00')

        another_member = User.objects.create_user(
            username='another-payment-farmer',
            password='test-password',
            role='FARMER',
            cooperative=self.cooperative,
        )
        self.client.force_authenticate(another_member)
        other_farmer_payments = self.client.get(
            reverse('milk-delivery-payments')
        )
        self.assertEqual(other_farmer_payments.status_code, status.HTTP_200_OK)
        self.assertEqual(len(other_farmer_payments.data), 0)

    def test_only_delivery_cooperative_can_record_payment(self):
        self.client.force_authenticate(self.other_cooperative)

        response = self.record_payment()

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertFalse(
            MilkDeliveryPayment.objects.filter(delivery=self.delivery).exists()
        )

    def test_farmer_cannot_record_cooperative_payment(self):
        self.client.force_authenticate(self.farmer)

        response = self.record_payment()

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_only_accepted_deliveries_can_be_paid(self):
        self.delivery.status = 'PENDING'
        self.delivery.save(update_fields=['status'])

        response = self.record_payment()

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(self.delivery.payment_received)

    def test_cooperative_cannot_record_duplicate_payment(self):
        self.assertEqual(
            self.record_payment().status_code,
            status.HTTP_201_CREATED,
        )

        response = self.record_payment()

        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(MilkDeliveryPayment.objects.count(), 1)

    def test_paid_delivery_cannot_be_edited_or_deleted(self):
        self.record_payment()
        detail_url = reverse(
            'milk-delivery-detail',
            kwargs={'pk': self.delivery.id},
        )

        update_response = self.client.patch(
            detail_url,
            {'quantity_litres': '25.00'},
            format='json',
        )
        delete_response = self.client.delete(detail_url)

        self.assertEqual(update_response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(delete_response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(MilkDelivery.objects.filter(id=self.delivery.id).exists())
        self.delivery.refresh_from_db()
        self.assertEqual(str(self.delivery.quantity_litres), '20.00')


class CooperativeMilkDeliveryB2CPayoutTests(APITestCase):
    def setUp(self):
        self.cooperative = User.objects.create_user(
            username='b2c-coop',
            password='test-password',
            role='COOPERATIVE',
        )
        self.farmer = User.objects.create_user(
            username='b2c-farmer',
            password='test-password',
            role='FARMER',
            cooperative=self.cooperative,
            phone_number='0712345678',
        )
        self.other_cooperative = User.objects.create_user(
            username='b2c-other-coop',
            password='test-password',
            role='COOPERATIVE',
        )
        self.delivery = MilkDelivery.objects.create(
            farmer=self.farmer,
            delivery_date='2026-12-01',
            quantity_litres='20.00',
            accepted_litres='18.00',
            rejected_litres='2.00',
            price_per_litre='70.00',
            status='ACCEPTED',
        )
        self.client.force_authenticate(self.cooperative)
        self.payout_url = reverse(
            'milk-delivery-b2c-payout-create',
            kwargs={'delivery_id': self.delivery.id},
        )

    def accepted_response(self):
        return {
            'ResponseCode': '0',
            'ResponseDescription': 'Accept the service request successfully.',
            'OriginatorConversationID': 'originator-123',
            'ConversationID': 'conversation-123',
        }

    def initiate_payout(self, helper):
        helper.return_value = self.accepted_response()
        return self.client.post(self.payout_url, {}, format='json')

    @patch('dairy.views.initiate_b2c_payout')
    def test_cooperative_initiates_full_b2c_payout_to_member_phone(
        self,
        initiate_b2c,
    ):
        response = self.initiate_payout(initiate_b2c)

        self.assertEqual(response.status_code, status.HTTP_202_ACCEPTED)
        self.assertEqual(response.data['amount'], '1260.00')
        self.assertEqual(response.data['phone_number'], '254712345678')
        self.assertEqual(response.data['status'], 'PROCESSING')
        initiate_b2c.assert_called_once_with(
            phone_number='254712345678',
            amount=Decimal('1260.00'),
            reference=f'AGRI-DELIVERY-{self.delivery.id}',
        )

        self.delivery.refresh_from_db()
        self.assertFalse(self.delivery.payment_received)

        self.client.force_authenticate(self.farmer)
        farmer_payouts = self.client.get(
            reverse('milk-delivery-b2c-payouts')
        )
        self.assertEqual(farmer_payouts.status_code, status.HTTP_200_OK)
        self.assertEqual(len(farmer_payouts.data), 1)

    @patch('dairy.views.initiate_b2c_payout')
    def test_non_cooperative_cannot_initiate_payout(self, initiate_b2c):
        self.client.force_authenticate(self.farmer)

        response = self.client.post(self.payout_url, {}, format='json')

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        initiate_b2c.assert_not_called()

    @patch('dairy.views.initiate_b2c_payout')
    def test_other_cooperative_cannot_pay_delivery(self, initiate_b2c):
        self.client.force_authenticate(self.other_cooperative)

        response = self.client.post(self.payout_url, {}, format='json')

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        initiate_b2c.assert_not_called()

    @patch('dairy.views.initiate_b2c_payout')
    def test_payout_requires_valid_farmer_phone(self, initiate_b2c):
        self.farmer.phone_number = ''
        self.farmer.save(update_fields=['phone_number'])

        response = self.client.post(self.payout_url, {}, format='json')

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        initiate_b2c.assert_not_called()

    @patch('dairy.views.initiate_b2c_payout')
    def test_callback_marks_delivery_paid_only_after_confirmation(
        self,
        initiate_b2c,
    ):
        self.initiate_payout(initiate_b2c)
        callback_url = (
            reverse('milk-delivery-b2c-result') + '?token=test-callback-token'
        )
        callback = {
            'Result': {
                'OriginatorConversationID': 'originator-123',
                'ConversationID': 'conversation-123',
                'ResultCode': 0,
                'ResultDesc': 'The service request is processed successfully.',
                'TransactionID': 'QWE123',
                'ResultParameters': {
                    'ResultParameter': [
                        {'Key': 'TransactionAmount', 'Value': 1260},
                        {'Key': 'TransactionReceipt', 'Value': 'QWE123'},
                    ],
                },
            },
        }

        with patch(
            'dairy.views.config',
            return_value='test-callback-token',
        ):
            response = self.client.post(
                callback_url,
                callback,
                format='json',
            )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.delivery.refresh_from_db()
        self.assertTrue(self.delivery.payment_received)

        payout = MilkDeliveryPayout.objects.get(delivery=self.delivery)
        self.assertEqual(payout.status, 'PAID')
        self.assertEqual(payout.transaction_id, 'QWE123')
        self.assertIsNotNone(payout.paid_at)

    @patch('dairy.views.initiate_b2c_payout')
    def test_invalid_callback_token_does_not_change_payout(self, initiate_b2c):
        self.initiate_payout(initiate_b2c)

        response = self.client.post(
            reverse('milk-delivery-b2c-result') + '?token=wrong-token',
            {
                'Result': {
                    'OriginatorConversationID': 'originator-123',
                    'ResultCode': 0,
                },
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.delivery.refresh_from_db()
        self.assertFalse(self.delivery.payment_received)
