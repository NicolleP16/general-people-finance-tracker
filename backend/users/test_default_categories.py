"""HU-01: a new account starts with its default categories."""
import pytest
from rest_framework.test import APIClient

from finances.models import Category

URL = '/api/auth/register/'


def register(email):
    return APIClient().post(URL, {'name': 'Laura', 'email': email, 'password': 'Password123!'})


@pytest.mark.django_db
def test_signup_creates_the_default_categories():
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {register('laura@example.com').data['access']}")

    categories = client.get('/api/finances/categories/').data

    assert {c['name'] for c in categories if c['type'] == 'expense'} == {
        'Alimentación', 'Transporte', 'Vivienda', 'Servicios', 'Salud', 'Ocio', 'Otros gastos',
    }
    assert {c['name'] for c in categories if c['type'] == 'income'} == {'Salario', 'Otros ingresos'}


@pytest.mark.django_db
def test_each_account_gets_its_own_categories():
    register('laura@example.com')
    register('pedro@example.com')

    assert Category.objects.filter(user__email='laura@example.com').count() == 9
    assert Category.objects.filter(user__email='pedro@example.com').count() == 9


@pytest.mark.django_db
def test_rejected_signup_creates_no_categories():
    register('laura@example.com')

    assert register('laura@example.com').status_code == 400
    assert Category.objects.count() == 9
