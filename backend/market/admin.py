from django.contrib import admin
from .models import ProduceListing, ProduceOrder


@admin.register(ProduceListing)
class ProduceListingAdmin(admin.ModelAdmin):
    list_display = (
        'produce_name',
        'farmer',
        'quantity',
        'price_per_unit',
        'location',
        'status'
    )
    list_filter = ('status', 'produce_name')
    search_fields = ('produce_name', 'farmer__username', 'location')


@admin.register(ProduceOrder)
class ProduceOrderAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'buyer',
        'listing',
        'quantity_ordered',
        'total_amount',
        'status'
    )
    list_filter = ('status', 'order_date')
    search_fields = ('buyer__username', 'listing__produce_name')