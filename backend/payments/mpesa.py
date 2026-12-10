
import base64
import re
import requests
from datetime import datetime
from decouple import config
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


class MpesaConfigurationError(Exception):
    pass


class MpesaAuthenticationError(Exception):
    pass


class MpesaOutcomeUnknown(Exception):
    pass


def normalize_phone(phone):
    phone = re.sub(r'\D', '', str(phone))

    if phone.startswith('0') and len(phone) == 10:
        phone = '254' + phone[1:]
    elif phone.startswith('7') and len(phone) == 9:
        phone = '254' + phone
    elif phone.startswith('1') and len(phone) == 9:
        phone = '254' + phone

    if not re.fullmatch(r'254[71]\d{8}', phone):
        raise ValueError(
            'Enter a valid Kenyan phone number, e.g. 0712345678.'
        )

    return phone


def get_access_token():
    consumer_key = config('MPESA_CONSUMER_KEY', default='')
    consumer_secret = config('MPESA_CONSUMER_SECRET', default='')
    if not consumer_key or not consumer_secret:
        raise MpesaConfigurationError(
            'Set MPESA_CONSUMER_KEY and MPESA_CONSUMER_SECRET.'
        )

    url = (
        'https://sandbox.safaricom.co.ke/oauth/v1/generate'
        '?grant_type=client_credentials'
    )

    response = requests.get(
        url,
        auth=(consumer_key, consumer_secret),
        timeout=30
    )

    response.raise_for_status()
    try:
        authentication_data = response.json()
    except ValueError as error:
        raise MpesaAuthenticationError(
            'Daraja returned an unreadable authentication response.'
        ) from error

    if not isinstance(authentication_data, dict):
        raise MpesaAuthenticationError(
            'Daraja returned an unexpected authentication response.'
        )

    access_token = authentication_data.get('access_token')
    if not access_token:
        raise MpesaAuthenticationError(
            'Daraja did not return an access token.'
        )

    return access_token


def initiate_b2c_payout(phone_number, amount, reference):
    environment = config('MPESA_ENVIRONMENT', default='sandbox').lower()
    if environment != 'sandbox':
        raise MpesaConfigurationError(
            'This B2C integration is configured for Daraja sandbox only.'
        )

    shortcode = config('MPESA_B2C_SHORTCODE', default='')
    initiator_name = config('MPESA_B2C_INITIATOR_NAME', default='')
    security_credential = config(
        'MPESA_B2C_SECURITY_CREDENTIAL',
        default='',
    )
    result_url = config('MPESA_B2C_RESULT_URL', default='')
    timeout_url = config('MPESA_B2C_TIMEOUT_URL', default='')
    callback_token = config('MPESA_B2C_CALLBACK_TOKEN', default='')

    missing = [
        name
        for name, value in (
            ('MPESA_B2C_SHORTCODE', shortcode),
            ('MPESA_B2C_INITIATOR_NAME', initiator_name),
            ('MPESA_B2C_SECURITY_CREDENTIAL', security_credential),
            ('MPESA_B2C_RESULT_URL', result_url),
            ('MPESA_B2C_TIMEOUT_URL', timeout_url),
            ('MPESA_B2C_CALLBACK_TOKEN', callback_token),
        )
        if not value
    ]
    if missing:
        raise MpesaConfigurationError(
            'Configure the required Daraja B2C settings: '
            + ', '.join(missing)
        )

    if not shortcode.isdigit():
        raise MpesaConfigurationError(
            'MPESA_B2C_SHORTCODE must contain digits only.'
        )

    def callback_url_with_token(url):
        parsed_url = urlsplit(url)
        query = dict(parse_qsl(parsed_url.query))
        query['token'] = callback_token
        return urlunsplit(parsed_url._replace(query=urlencode(query)))

    try:
        token = get_access_token()
    except requests.RequestException as error:
        raise MpesaAuthenticationError(
            'Could not authenticate with the Daraja sandbox. Check the consumer credentials.'
        ) from error

    url = 'https://sandbox.safaricom.co.ke/mpesa/b2c/v1/paymentrequest'
    payload = {
        'InitiatorName': initiator_name,
        'SecurityCredential': security_credential,
        'CommandID': 'BusinessPayment',
        'Amount': int(amount),
        'PartyA': int(shortcode),
        'PartyB': int(normalize_phone(phone_number)),
        'Remarks': f'Milk delivery {reference}',
        'QueueTimeOutURL': callback_url_with_token(timeout_url),
        'ResultURL': callback_url_with_token(result_url),
        'Occasion': reference,
    }

    try:
        response = requests.post(
            url,
            json=payload,
            headers={
                'Authorization': f'Bearer {token}',
                'Content-Type': 'application/json',
            },
            timeout=30,
        )
    except requests.RequestException as error:
        raise MpesaOutcomeUnknown(
            'Daraja did not return a response; check the sandbox before retrying.'
        ) from error

    try:
        response_data = response.json()
    except ValueError as error:
        raise MpesaOutcomeUnknown(
            'Daraja returned an unreadable response; check the sandbox before retrying.'
        ) from error

    if not isinstance(response_data, dict):
        raise MpesaOutcomeUnknown(
            'Daraja returned an unexpected response; check the sandbox before retrying.'
        )

    if response.status_code >= 500:
        raise MpesaOutcomeUnknown(
            'Daraja returned a server error; check the sandbox before retrying.'
        )
    if response.status_code >= 400:
        return {
            'ResponseCode': response_data.get('ResponseCode', response.status_code),
            'ResponseDescription': (
                response_data.get('errorMessage')
                or 'Daraja rejected the B2C request.'
            ),
        }

    return response_data


def initiate_stk_push(phone_number, amount, account_reference):
    shortcode = config('MPESA_SHORTCODE')
    passkey = config('MPESA_PASSKEY')
    callback_url = config('MPESA_CALLBACK_URL')

    timestamp = datetime.now().strftime('%Y%m%d%H%M%S')

    password_string = f'{shortcode}{passkey}{timestamp}'
    password = base64.b64encode(
        password_string.encode()
    ).decode()

    token = get_access_token()

    url = 'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest'

    headers = {
        'Authorization': f'Bearer {token}',
        'Content-Type': 'application/json',
    }

    payload = {
        'BusinessShortCode': shortcode,
        'Password': password,
        'Timestamp': timestamp,
        'TransactionType': 'CustomerPayBillOnline',
        'Amount': int(amount),
        'PartyA': phone_number,
        'PartyB': shortcode,
        'PhoneNumber': phone_number,
        'CallBackURL': callback_url,
        'AccountReference': account_reference,
        'TransactionDesc': 'AgriSphere produce payment',
    }

    response = requests.post(
        url,
        json=payload,
        headers=headers,
        timeout=30
    )

    response.raise_for_status()
    return response.json()

def query_stk_push(checkout_request_id):
    shortcode = config('MPESA_SHORTCODE')
    passkey = config('MPESA_PASSKEY')

    timestamp = datetime.now().strftime('%Y%m%d%H%M%S')

    password_string = f'{shortcode}{passkey}{timestamp}'
    password = base64.b64encode(
        password_string.encode()
    ).decode()

    token = get_access_token()

    url = (
        'https://sandbox.safaricom.co.ke/'
        'mpesa/stkpushquery/v1/query'
    )

    headers = {
        'Authorization': f'Bearer {token}',
        'Content-Type': 'application/json',
    }

    payload = {
        'BusinessShortCode': shortcode,
        'Password': password,
        'Timestamp': timestamp,
        'CheckoutRequestID': checkout_request_id,
    }

    response = requests.post(
        url,
        json=payload,
        headers=headers,
        timeout=30
    )

    response.raise_for_status()
    return response.json()
