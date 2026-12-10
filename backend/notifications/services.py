
import os
import africastalking


def send_sms(phone_number, message):
    """
    Send an SMS using Africa's Talking.
    """

    username = os.getenv("AFRICASTALKING_USERNAME")
    api_key = os.getenv("AFRICASTALKING_API_KEY")

    if not username or not api_key:
        raise ValueError(
            "Africa's Talking credentials are missing."
        )

    if not phone_number:
        raise ValueError("A recipient phone number is required.")

    if not message:
        raise ValueError("SMS message cannot be empty.")

    try:
        africastalking.initialize(username, api_key)

        sms = africastalking.SMS

        response = sms.send(
            message,
            [phone_number]
        )

        return response

    except Exception as error:
        raise RuntimeError(
            f"SMS sending failed: {error}"
        ) from error
