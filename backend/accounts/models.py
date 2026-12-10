
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):

    ROLE_CHOICES = [
        ('FARMER', 'FARMER'),
        ('BUYER', 'BUYER'),
        ('COOPERATIVE', 'Dairy Cooperative'),
    ]

    role = models.CharField(
        max_length=20,
        choices=ROLE_CHOICES,
        default='FARMER'
    )

    phone_number = models.CharField(max_length=15, blank=True)

    cooperative = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='member_farmers',
        limit_choices_to={'role': 'COOPERATIVE'}
    )

    def __str__(self):
        return f"{self.username} - {self.role}"
