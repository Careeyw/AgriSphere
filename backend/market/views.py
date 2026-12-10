
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from django.shortcuts import get_object_or_404

from .models import ProduceListing, ProduceOrder
from .serializers import ProduceListingSerializer, ProduceOrderSerializer


class ProduceListingListCreateView(generics.ListCreateAPIView):
    serializer_class = ProduceListingSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = ProduceListing.objects.filter(status='AVAILABLE')

        # Cooperatives only access livestock and animal products.
        if self.request.user.role == 'COOPERATIVE':
            queryset = queryset.filter(category='ANIMAL')

        # Farmers and buyers can browse all available produce.
        return queryset

    def perform_create(self, serializer):
        role = self.request.user.role
        category = serializer.validated_data.get('category', 'CROP')

        if role not in ['FARMER', 'COOPERATIVE']:
            raise PermissionDenied(
                "Only farmers and cooperatives can list produce."
            )

        if role == 'COOPERATIVE' and category != 'ANIMAL':
            raise PermissionDenied(
                "Cooperatives can only list livestock and animal products."
            )

        serializer.save(farmer=self.request.user)


class MyProduceListingsView(generics.ListAPIView):
    serializer_class = ProduceListingSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if self.request.user.role not in ['FARMER', 'COOPERATIVE']:
            raise PermissionDenied(
                "Only farmers and cooperatives can view their listings."
            )

        return ProduceListing.objects.filter(farmer=self.request.user)


class ProduceOrderListCreateView(generics.ListCreateAPIView):
    serializer_class = ProduceOrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return ProduceOrder.objects.filter(buyer=self.request.user)

    def perform_create(self, serializer):
        if self.request.user.role != 'BUYER':
            raise PermissionDenied("Only buyers can place orders.")

        listing_id = self.request.data.get('listing')

        listing = get_object_or_404(
            ProduceListing,
            id=listing_id,
            status='AVAILABLE'
        )

        # Cooperatives cannot order crop listings.
        if (
            self.request.user.role == 'COOPERATIVE'
            and listing.category != 'ANIMAL'
        ):
            raise PermissionDenied(
                "Cooperatives can only access animal products."
            )

        quantity = serializer.validated_data['quantity_ordered']

        if quantity <= 0 or quantity > listing.quantity:
            raise PermissionDenied("Invalid order quantity.")

        total = quantity * listing.price_per_unit

        serializer.save(
            buyer=self.request.user,
            total_amount=total
        )


class FarmerOrdersView(generics.ListAPIView):
    serializer_class = ProduceOrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if self.request.user.role not in ['FARMER', 'COOPERATIVE']:
            raise PermissionDenied(
                "Only farmers and cooperatives can view seller orders."
            )

        return ProduceOrder.objects.filter(
            listing__farmer=self.request.user
        )
