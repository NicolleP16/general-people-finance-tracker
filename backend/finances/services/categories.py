"""Categorías con las que empieza una cuenta nueva (HU-01)."""
from finances.models import Category

DEFAULT_CATEGORIES = (
    ('Alimentación', 'expense', '#D93829'),
    ('Transporte', 'expense', '#E67E22'),
    ('Vivienda', 'expense', '#8E44AD'),
    ('Servicios', 'expense', '#2980B9'),
    ('Salud', 'expense', '#16A085'),
    ('Ocio', 'expense', '#D9A441'),
    ('Otros gastos', 'expense', '#7F8C8D'),
    ('Salario', 'income', '#274E2A'),
    ('Otros ingresos', 'income', '#2ECC71'),
)


def create_default_categories(user):
    """Son del usuario: las puede editar o eliminar como cualquier otra."""
    Category.objects.bulk_create(
        Category(user=user, name=name, type=kind, color=color)
        for name, kind, color in DEFAULT_CATEGORIES
    )
