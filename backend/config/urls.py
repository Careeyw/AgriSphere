
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/accounts/', include('accounts.urls')),
    path('api/grow/', include('farms.urls')),
    path('api/dairy/', include('dairy.urls')),
    path('api/market/', include('market.urls')),
    path('api/payments/', include('payments.urls')),
    path('api/weather/', include('weather.urls')),
]

if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT
    )
