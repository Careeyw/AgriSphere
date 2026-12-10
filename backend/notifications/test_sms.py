import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from notifications.services import send_sms

phone = input("Enter the test recipient phone number (e.g. +2547XXXXXXXX): ")

try:
    response = send_sms(
        phone,
        "AgriSphere test: SMS notifications are now configured successfully!"
    )
    print("SMS API response:")
    print(response)
except Exception as error:
    print("SMS test failed:")
    print(error)