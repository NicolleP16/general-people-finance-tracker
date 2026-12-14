"""Configuracion principal de urls del backend"""

from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, include

def health_check(_request):
    """Devuelve un estado de salud del backend"""
    return JsonResponse({'status': 'healthy'})

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('users.urls')),
    path('api/finances/', include('finances.urls')),
    path('api/health/', health_check),
]
