from decimal import Decimal
from unittest.mock import patch

from django.test import SimpleTestCase

from .mpesa import (
    MpesaAuthenticationError,
    MpesaConfigurationError,
    get_access_token,
    initiate_b2c_payout,
)


class DarajaB2CPayoutTests(SimpleTestCase):
    def setUp(self):
        self.settings = {
            'MPESA_ENVIRONMENT': 'sandbox',
            'MPESA_B2C_SHORTCODE': '600000',
            'MPESA_B2C_INITIATOR_NAME': 'test-initiator',
            'MPESA_B2C_SECURITY_CREDENTIAL': 'encrypted-test-credential',
            'MPESA_B2C_RESULT_URL': 'https://example.test/result/',
            'MPESA_B2C_TIMEOUT_URL': 'https://example.test/timeout/',
            'MPESA_B2C_CALLBACK_TOKEN': 'callback-secret',
        }

    @patch('payments.mpesa.requests.get')
    @patch('payments.mpesa.config')
    def test_rejects_an_unexpected_oauth_response(self, config, get):
        config.side_effect = lambda key, default='': {
            'MPESA_CONSUMER_KEY': 'consumer-key',
            'MPESA_CONSUMER_SECRET': 'consumer-secret',
        }.get(key, default)
        get.return_value.json.return_value = []

        with self.assertRaises(MpesaAuthenticationError):
            get_access_token()

    @patch('payments.mpesa.requests.post')
    @patch('payments.mpesa.get_access_token', return_value='access-token')
    @patch('payments.mpesa.config')
    def test_sends_sandbox_b2c_payload_and_protected_callback_urls(
        self,
        config,
        get_access_token,
        post,
    ):
        config.side_effect = lambda key, default='': self.settings.get(
            key,
            default,
        )
        post.return_value.status_code = 200
        post.return_value.json.return_value = {
            'ResponseCode': '0',
            'OriginatorConversationID': 'originator-1',
        }

        response = initiate_b2c_payout(
            phone_number='0712345678',
            amount=Decimal('1260.00'),
            reference='AGRI-DELIVERY-1',
        )

        self.assertEqual(response['ResponseCode'], '0')
        get_access_token.assert_called_once_with()
        post.assert_called_once()
        request_url = post.call_args.args[0]
        payload = post.call_args.kwargs['json']
        self.assertEqual(
            request_url,
            'https://sandbox.safaricom.co.ke/mpesa/b2c/v1/paymentrequest',
        )
        self.assertEqual(payload['InitiatorName'], 'test-initiator')
        self.assertEqual(
            payload['SecurityCredential'],
            'encrypted-test-credential',
        )
        self.assertEqual(payload['CommandID'], 'BusinessPayment')
        self.assertEqual(payload['Amount'], 1260)
        self.assertEqual(payload['PartyA'], 600000)
        self.assertEqual(payload['PartyB'], 254712345678)
        self.assertIn('token=callback-secret', payload['ResultURL'])
        self.assertIn('token=callback-secret', payload['QueueTimeOutURL'])

    @patch('payments.mpesa.requests.post')
    @patch('payments.mpesa.config')
    def test_refuses_to_use_a_production_environment(self, config, post):
        config.side_effect = lambda key, default='': (
            'production' if key == 'MPESA_ENVIRONMENT' else default
        )

        with self.assertRaises(MpesaConfigurationError):
            initiate_b2c_payout(
                phone_number='0712345678',
                amount=Decimal('1260.00'),
                reference='AGRI-DELIVERY-1',
            )

        post.assert_not_called()

    @patch('payments.mpesa.requests.post')
    @patch('payments.mpesa.get_access_token', return_value='access-token')
    @patch('payments.mpesa.config')
    def test_returns_daraja_rejection_for_retryable_handling(
        self,
        config,
        get_access_token,
        post,
    ):
        config.side_effect = lambda key, default='': self.settings.get(
            key,
            default,
        )
        post.return_value.status_code = 400
        post.return_value.json.return_value = {
            'errorMessage': 'Invalid initiator',
        }

        response = initiate_b2c_payout(
            phone_number='0712345678',
            amount=Decimal('1260.00'),
            reference='AGRI-DELIVERY-1',
        )

        self.assertEqual(response['ResponseCode'], 400)
        self.assertEqual(response['ResponseDescription'], 'Invalid initiator')
