
from django.urls import path

from .views import (
    InitiateMpesaPaymentView,
    MyPaymentsView,
    ConfirmOrderFulfilmentView,
    mpesa_callback,
)

urlpatterns = [
    path(
        'initiate/',
        InitiateMpesaPaymentView.as_view(),
        name='initiate-mpesa-payment'
    ),

    path(
        'callback/',
        mpesa_callback,
        name='mpesa-callback'
    ),

    path(
        'my-payments/',
        MyPaymentsView.as_view(),
        name='my-payments'
    ),

    path(
        'orders/<int:order_id>/confirm-fulfilment/',
        ConfirmOrderFulfilmentView.as_view(),
        name='confirm-order-fulfilment'
    ),
]
