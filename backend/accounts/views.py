from  .permissions import IsFarmer, IsBuyer, IsCooperative
from rest_framework import generics
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView
from rest_framework.response import Response

from .serializers import UserRegistrationSerializer


class UserRegistrationView(generics.CreateAPIView):
    serializer_class = UserRegistrationSerializer
    permission_classes = [AllowAny]


class UserProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({
            'id': request.user.id,
            'username': request.user.username,
            'email': request.user.email,
            'role': request.user.role,
            'phone_number': request.user.phone_number,
        })

class FarmerDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsFarmer]

    def get(self, request):
        return Response({
            'message': 'Welcome to Agrisphere Farmer Dashboard!',
            'username': request.user.username,
            'role': request.user.role,
        })


class BuyerDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsBuyer]

    def get(self, request):
        return Response({
            'message': 'Welcome to Agrisphere Buyer Dashboard!',
            'username': request.user.username,
            'role': request.user.role,
        })
class CooperativeDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsCooperative]

    def get(self, request):
        return Response({
            'message': 'Welcome to Agrisphere Cooperative Dashboard!',
            'username': request.user.username,
            'role': request.user.role,
        })