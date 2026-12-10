
from django.db import models
from django.conf import settings
from django.db.models import Q


class DairyAnimal(models.Model):
    ANIMAL_TYPES = [
        ('COW', 'Cow'),
        ('GOAT', 'Goat'),
    ]

    farmer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='dairy_animals'
    )

    name = models.CharField(max_length=100)
    animal_type = models.CharField(max_length=10, choices=ANIMAL_TYPES)
    breed = models.CharField(max_length=100, blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    tag_number = models.CharField(max_length=50, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} - {self.animal_type}"


class MilkProduction(models.Model):
    animal = models.ForeignKey(
        DairyAnimal,
        on_delete=models.CASCADE,
        related_name='milk_records'
    )

    production_date = models.DateField()
    morning_litres = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    evening_litres = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    total_litres = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        self.total_litres = self.morning_litres + self.evening_litres
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.animal.name} - {self.production_date}"


class MilkDelivery(models.Model):
    STATUS_CHOICES = [
        ('PENDING', 'Pending'),
        ('ACCEPTED', 'Accepted'),
        ('REJECTED', 'Rejected'),
    ]

    farmer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='milk_deliveries'
    )

    delivery_date = models.DateField()
    quantity_litres = models.DecimalField(max_digits=7, decimal_places=2)
    accepted_litres = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    rejected_litres = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    price_per_litre = models.DecimalField(max_digits=7, decimal_places=2)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='PENDING')
    cooperative_name = models.CharField(max_length=150, blank=True)
    payment_received = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def total_revenue(self):
        return self.accepted_litres * self.price_per_litre

    def __str__(self):
        return f"{self.farmer.username} - {self.delivery_date}"


class MilkDeliveryPayment(models.Model):
    PAYMENT_METHOD_CHOICES = [
        ('MPESA', 'M-Pesa'),
        ('BANK_TRANSFER', 'Bank transfer'),
        ('CASH', 'Cash'),
        ('OTHER', 'Other'),
    ]

    delivery = models.OneToOneField(
        MilkDelivery,
        on_delete=models.PROTECT,
        related_name='payment_record',
    )
    cooperative = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='milk_delivery_payments',
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    payment_method = models.CharField(
        max_length=20,
        choices=PAYMENT_METHOD_CHOICES,
    )
    reference = models.CharField(max_length=100, blank=True)
    paid_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Delivery {self.delivery_id} payment - {self.amount}"


class MilkDeliveryPayout(models.Model):
    STATUS_CHOICES = [
        ('PROCESSING', 'Processing'),
        ('UNKNOWN', 'Needs reconciliation'),
        ('PAID', 'Paid'),
        ('FAILED', 'Failed'),
    ]

    delivery = models.ForeignKey(
        MilkDelivery,
        on_delete=models.PROTECT,
        related_name='payout_attempts',
    )
    cooperative = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='milk_delivery_payouts',
    )
    phone_number = models.CharField(max_length=15)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(
        max_length=12,
        choices=STATUS_CHOICES,
        default='PROCESSING',
    )
    originator_conversation_id = models.CharField(
        max_length=100,
        unique=True,
        null=True,
        blank=True,
    )
    conversation_id = models.CharField(max_length=100, blank=True)
    transaction_id = models.CharField(max_length=50, blank=True)
    result_description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['delivery'],
                condition=Q(status__in=['PROCESSING', 'UNKNOWN', 'PAID']),
                name='unique_active_or_paid_delivery_payout',
            ),
        ]

    def __str__(self):
        return f"Delivery {self.delivery_id} B2C payout - {self.status}"
