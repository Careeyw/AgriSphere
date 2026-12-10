from django.urls import path 
from .views import (
    ProduceListingListCreateView,
    MyProduceListingsView,
    ProduceOrderListCreateView,
    FarmerOrdersView,
)
urlpatterns = [
    path('listings/', ProduceListingListCreateView.as_view(), name='produce-listings'),
    path('my-listings/', MyProduceListingsView.as_view(), name='my-listings'),
    path('orders/', ProduceOrderListCreateView.as_view(), name='produce-orders'),
    path('farmer-orders/', FarmerOrdersView.as_view(), name='farmer-orders'),
]
