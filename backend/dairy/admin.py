from django.contrib import admin
from .models import (
    DairyAnimal,
    MilkProduction,
    MilkDelivery,
    MilkDeliveryPayment,
    MilkDeliveryPayout,
)


@admin.register(DairyAnimal)
class DairyAnimalAdmin(admin.ModelAdmin):
    list_display = ('name', 'animal_type', 'breed', 'farmer', 'tag_number')
    search_fields = ('name', 'tag_number', 'farmer__username')
    list_filter = ('animal_type', 'breed')


@admin.register(MilkProduction)
class MilkProductionAdmin(admin.ModelAdmin):
    list_display = ('animal', 'production_date', 'morning_litres', 'evening_litres', 'total_litres')
    list_filter = ('production_date',)


@admin.register(MilkDelivery)
class MilkDeliveryAdmin(admin.ModelAdmin):
    list_display = ('farmer', 'delivery_date', 'quantity_litres', 'accepted_litres', 'status', 'payment_received')
    list_filter = ('status', 'payment_received', 'delivery_date')


@admin.register(MilkDeliveryPayment)
class MilkDeliveryPaymentAdmin(admin.ModelAdmin):
    list_display = (
        'delivery',
        'cooperative',
        'amount',
        'payment_method',
        'paid_at',
    )
    list_filter = ('payment_method', 'paid_at')
    search_fields = (
        'delivery__farmer__username',
        'cooperative__username',
        'reference',
    )


@admin.register(MilkDeliveryPayout)
class MilkDeliveryPayoutAdmin(admin.ModelAdmin):
    list_display = (
        'delivery',
        'cooperative',
        'phone_number',
        'amount',
        'status',
        'transaction_id',
        'created_at',
    )
    list_filter = ('status', 'created_at')
    search_fields = (
        'delivery__farmer__username',
        'cooperative__username',
        'phone_number',
        'transaction_id',
    )