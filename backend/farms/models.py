from django.db import models

from django.conf import settings

class Farm(models.Model):
    farmer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='farms')
    name = models.CharField(max_length=150)
    location = models.CharField(max_length=200)
    size_in_acres = models.DecimalField(max_digits=8, decimal_places=2)
    description = models.TextField(blank=True) 
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):  
        return self.name
class Crop(models.Model):
    CROP_CHOICES = [
        ('SUKUMA_WIKI', 'Sukuma Wiki'),
        ('SPINACH', 'Spinach'),
        ('MANAGU', 'Managu'),
        ('TERERE', 'Terere'),
        ('KUNDE', 'Kunde'),
        ('CABBAGE', 'Cabbage'),
        ('LETTUCE', 'Lettuce'),
        ('TOMATOES', 'Tomatoes'),
        ('CAPSICUM', 'Capsicum'),
        ('EGGPLANT', 'Eggplant'),
        ('CUCUMBER', 'Cucumber'),
        ('COURGETTES', 'Courgettes'),
        ('CARROTS', 'Carrots'),
        ('ONIONS', 'Onions'),
        ('BEETROOT', 'Beetroot'),
        ('BROCCOLI', 'Broccoli'),
        ('CAULIFLOWER', 'Cauliflower'),
        ('GREEN_BEANS', 'Green Beans'),
        ('OTHER', 'Other'),
    ]
    farm = models.ForeignKey(Farm, on_delete=models.CASCADE, related_name='crops')
    name = models.CharField(max_length=100, choices=CROP_CHOICES)
    planting_date = models.DateField()
    expected_harvest_date = models.DateField()
    area_planted = models.DecimalField(max_digits=8, decimal_places=2)
    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} on {self.farm.name}"

class CropMonitoring(models.Model):

    STATUS_CHOICES = [
        ('HEALTHY', 'Healthy'),
        ('WARNING', 'Needs Attention'),
        ('AFFECTED', 'Pest or Disease suspected'),
        ('RECOVERING', 'Recovering'),
    ]
    crop = models.ForeignKey(Crop, on_delete=models.CASCADE, related_name='monitoring_records')

    observation_date = models.DateField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default = 'HEALTHY')
  
    observations = models.TextField() 
    action_taken = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.crop.name} - {self.observation_date} "
    