from datetime import date
from rest_framework import serializers
from .models import Category, Transaction, Budget

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ('id', 'user', 'name', 'type', 'color', 'created_at')
        read_only_fields = ('id', 'user', 'created_at')

class TransactionSerializer(serializers.ModelSerializer):
    category_name = serializers.ReadOnlyField(source='category.name')
    category_color = serializers.ReadOnlyField(source='category.color')

    class Meta:
        model = Transaction
        fields = (
            'id', 'user', 'category', 'category_name', 'category_color',
            'amount', 'type', 'transaction_date', 'description', 'created_at'
        )
        read_only_fields = ('id', 'user', 'created_at')

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError("El monto debe ser mayor que cero")
        return value

    def validate_transaction_date(self, value):
        if value > date.today():
            raise serializers.ValidationError("Fecha no válida")
        return value

    def validate_description(self, value):
        if value and len(value) > 255:
            raise serializers.ValidationError("La descripción no puede exceder los 255 caracteres")
        return value

    def validate(self, data):
        category = data.get('category')
        tx_type = data.get('type')
        if category and tx_type and category.type != tx_type:
            raise serializers.ValidationError({
                "category": f"La categoría debe ser de tipo '{tx_type}'."
            })
        return data

class BudgetSerializer(serializers.ModelSerializer):
    category_name = serializers.ReadOnlyField(source='category.name')

    class Meta:
        model = Budget
        fields = ('id', 'user', 'category', 'category_name', 'amount_limit', 'month', 'year', 'created_at')
        read_only_fields = ('id', 'user', 'created_at')
        extra_kwargs = {
            'month': {'min_value': 1, 'max_value': 12},
            'year': {'min_value': 2000, 'max_value': 2100},
        }

    def validate_amount_limit(self, value):
        if value <= 0:
            raise serializers.ValidationError('El presupuesto debe ser mayor que cero')
        return value

    def validate_category(self, value):
        if value.user_id != self.context['request'].user.id or value.type != 'expense':
            raise serializers.ValidationError('Elige una de tus categorías de gasto')
        return value

    def validate(self, data):
        period = {
            field: data.get(field, getattr(self.instance, field, None))
            for field in ('category', 'month', 'year')
        }
        repeated = Budget.objects.filter(user=self.context['request'].user, **period)
        if self.instance:
            repeated = repeated.exclude(pk=self.instance.pk)
        if repeated.exists():
            raise serializers.ValidationError({
                'category': 'Ya existe un presupuesto para esta categoría y mes'
            })
        return data
