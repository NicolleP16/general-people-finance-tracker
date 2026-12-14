"""Configuracion principal de urls del backend"""

from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, include
from django.db.utils import OperationalError
from django.db import connection
from django.views.decorators.http import require_safe

@require_safe
def health_check(_request):
    """Devuelve un estado de salud del backend"""
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
    except OperationalError:
        return JsonResponse({'status': 'unhealthy', 'database': 'down'}, status=503)
    return JsonResponse({'status': 'healthy', 'database': 'up'})

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('users.urls')),
    path('api/finances/', include('finances.urls')),
    path('api/health/', health_check),
]
