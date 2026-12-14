import csv
from datetime import date, datetime
from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.exceptions import ValidationError
from django.db.models import Q, Sum
from django.http import HttpResponse
from .models import Budget, Category, Transaction
from .serializers import BudgetSerializer, CategorySerializer, TransactionSerializer


def _parse_date(value):
    if not value:
        return None
    try:
        return datetime.strptime(value, '%Y-%m-%d').date()
    except ValueError:
        raise ValidationError({"error": "Formato de fecha inválido. Use YYYY-MM-DD"})



class TransactionPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'

class TransactionViewSet(viewsets.ModelViewSet):
    serializer_class = TransactionSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = TransactionPagination

    def get_queryset(self):
        queryset = Transaction.objects.filter(user=self.request.user).order_by('-transaction_date', '-created_at')
        
        params = self.request.query_params
        tx_type = params.get('type')
        category_id = params.get('category')
        search = params.get('search')
        start_date = _parse_date(params.get('start_date'))
        end_date = _parse_date(params.get('end_date'))

        if start_date and end_date and start_date > end_date:
            raise ValidationError({"error": "La fecha inicial no puede ser posterior a la fecha final"})

        if start_date:
            queryset = queryset.filter(transaction_date__gte=start_date)
        if end_date:
            queryset = queryset.filter(transaction_date__lte=end_date)
        if tx_type:
            queryset = queryset.filter(type=tx_type)
        if category_id:
            if not category_id.isdecimal():
                raise ValidationError({"error": "La categoría debe ser un número"})
            queryset = queryset.filter(category_id=category_id)
        if search:
            queryset = queryset.filter(
                Q(description__icontains=search) | Q(category__name__icontains=search)
            )

        return queryset

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=False, methods=['get'], url_path='summary', pagination_class=None)
    def summary(self, request):
        user_tx = Transaction.objects.filter(user=request.user)
        incomes = user_tx.filter(type='income').aggregate(total=Sum('amount'))['total'] or 0
        expenses = user_tx.filter(type='expense').aggregate(total=Sum('amount'))['total'] or 0
        balance = incomes - expenses
        
        return Response({
            "incomes": float(incomes),
            "expenses": float(expenses),
            "balance": float(balance),
            "savings": float(balance if balance > 0 else 0)
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='export', pagination_class=None)
    def export(self, request):
        """HU-10: todas las transacciones que cumplen los filtros, en CSV."""
        # El nombre lleva el mes filtrado o, si no hay filtro de fechas, el mes actual.
        month = (_parse_date(request.query_params.get('start_date')) or date.today()).strftime('%Y-%m')
        response = HttpResponse(content_type='text/csv; charset=utf-8')
        response['Content-Disposition'] = f'attachment; filename="movimientos_{month}.csv"'
        response.write('\ufeff')  # para que Excel lea bien las tildes

        writer = csv.writer(response)
        writer.writerow(['fecha', 'tipo', 'categoría', 'descripción', 'monto'])
        for tx in self.get_queryset().select_related('category'):
            writer.writerow([
                tx.transaction_date.isoformat(),
                'Ingreso' if tx.type == 'income' else 'Gasto',
                tx.category.name,
                tx.description or '',
                tx.amount,
            ])
        return response


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return Category.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def destroy(self, request, *args, **kwargs):
        category = self.get_object()
        if category.is_in_use():
            return Response(
                {"error": "No puedes eliminar una categoría con movimientos asociados"},
                status=status.HTTP_409_CONFLICT,
            )
        category.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class BudgetViewSet(viewsets.ModelViewSet):
    serializer_class = BudgetSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return Budget.objects.filter(user=self.request.user).select_related('category')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
