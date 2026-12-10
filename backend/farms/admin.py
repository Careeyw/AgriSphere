from django.contrib import admin

from .models import Farm, Crop, CropMonitoring

@admin.register(Farm)
class FarmAdmin(admin.ModelAdmin):
    list_display = ('name', 'farmer', 'location', 'size_in_acres', 'created_at')
    search_fields = ('name', 'farmer__username', 'location')
    
@admin.register(Crop)
class CropAdmin(admin.ModelAdmin):
    list_display = ('name', 'farm', 'planting_date', 'expected_harvest_date', 'area_planted', 'created_at')
    search_fields = ('name', 'farm__name')

@admin.register(CropMonitoring)
class CropMonitoringAdmin(admin.ModelAdmin):
    list_display = ('crop', 'observation_date', 'status')
    list_filter = ('status', 'observation_date')
    search_fields = ('crop__name', 'observations')