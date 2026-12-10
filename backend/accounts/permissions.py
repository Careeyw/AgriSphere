
from rest_framework.permissions import BasePermission


class IsFarmer(BasePermission):
    """
    Allows access only to users with the FARMER role.
    """

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == 'FARMER'
        )


class IsBuyer(BasePermission):
    """
    Allows access only to users with the BUYER role.
    """

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == 'BUYER'
        )


class IsCooperative(BasePermission):
    """
    Allows access only to users with the COOPERATIVE role.
    """

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == 'COOPERATIVE'
        )
