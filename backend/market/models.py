
from django.db import models
from django.conf import settings


class ProduceListing(models.Model):
    CATEGORY_CHOICES = [
        ('CROP', 'Crops and Vegetables'),
        ('ANIMAL', 'Livestock and Animal Products'),
    ]

    STATUS_CHOICES = [
        ('AVAILABLE', 'Available'),
        ('SOLD', 'Sold'),
        ('UNAVAILABLE', 'Unavailable'),
    ]

    farmer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='produce_listings'
    )

    category = models.CharField(
        max_length=20,
        choices=CATEGORY_CHOICES,
        default='CROP'
    )

    produce_name = models.CharField(max_length=100)
    description = models.TextField(blank=True)

    image = models.ImageField(
        upload_to='produce_images/',
        null=True,
        blank=True
    )

    quantity = models.DecimalField(max_digits=10, decimal_places=2)
    unit = models.CharField(max_length=30, default='kg')
    price_per_unit = models.DecimalField(max_digits=10, decimal_places=2)
    location = models.CharField(max_length=150)
    harvest_date = models.DateField(null=True, blank=True)

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='AVAILABLE'
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.produce_name} - {self.farmer.username}"


class ProduceOrder(models.Model):
    STATUS_CHOICES = [
        ('PENDING', 'Pending'),
        ('CONFIRMED', 'Confirmed'),
        ('COMPLETED', 'Completed'),
        ('CANCELLED', 'Cancelled'),
    ]

    buyer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='produce_orders'
    )

    listing = models.ForeignKey(
        ProduceListing,
        on_delete=models.CASCADE,
        related_name='orders'
    )

    quantity_ordered = models.DecimalField(max_digits=10, decimal_places=2)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='PENDING'
    )

    order_date = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Order #{self.id} - {self.listing.produce_name}"
