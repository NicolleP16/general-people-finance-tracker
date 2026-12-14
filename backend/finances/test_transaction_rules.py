"""HU-02 and HU-03: the category, type and date rules of a transaction."""
from datetime import date, timedelta

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from finances.models import Category, Transaction

URL = '/api/finances/transactions/'


def new_user(email):
    return get_user_model().objects.create_user(email=email, name='User', password='StrongPassword123!')


def new_category(user, name, kind='expense'):
    return Category.objects.create(user=user, name=name, type=kind, color='#FB8C00')


@pytest.fixture
def user(db):
    return new_user('owner@example.com')


@pytest.fixture
def client(user):
    api = APIClient()
    api.force_authenticate(user=user)
    return api


@pytest.fixture
def foreign(db):
    return new_category(new_user('other@example.com'), 'Privada')


@pytest.fixture
def expense(user):
    return Transaction.objects.create(
        user=user, category=new_category(user, 'Ocio'), amount=100, type='expense',
        transaction_date=date(2026, 10, 1),
    )


def test_rejects_another_users_category_when_creating(client, foreign):
    response = client.post(URL, {
        'category': foreign.id, 'amount': '100', 'type': 'expense', 'transaction_date': '2026-10-01',
    })

    assert response.status_code == 400
    assert response.data['category'] == ['Elige una de tus categorías']
    assert 'Privada' not in response.content.decode()
    assert not Transaction.objects.exists()


def test_rejects_another_users_category_when_editing(client, expense, foreign):
    assert client.patch(f'{URL}{expense.id}/', {'category': foreign.id}).status_code == 400
    expense.refresh_from_db()
    assert expense.category.name == 'Ocio'


@pytest.mark.parametrize('field', ['category', 'type'])
def test_editing_one_field_keeps_type_and_category_consistent(client, user, expense, field):
    salary = new_category(user, 'Salario', 'income')
    change = {'category': salary.id} if field == 'category' else {'type': 'income'}

    response = client.patch(f'{URL}{expense.id}/', change)

    assert response.status_code == 400
    assert 'category' in response.data
    expense.refresh_from_db()
    assert (expense.type, expense.category.name) == ('expense', 'Ocio')


def test_changing_type_and_category_together_is_allowed(client, user, expense):
    salary = new_category(user, 'Salario', 'income')

    response = client.patch(f'{URL}{expense.id}/', {'type': 'income', 'category': salary.id})

    assert response.status_code == 200


def test_editing_other_fields_still_works(client, expense):
    assert client.patch(f'{URL}{expense.id}/', {'amount': '250'}).status_code == 200


def test_rejects_a_future_date(client, expense):
    tomorrow = date.today() + timedelta(days=1)

    response = client.patch(f'{URL}{expense.id}/', {'transaction_date': tomorrow.isoformat()})

    assert response.status_code == 400
    assert response.data['transaction_date'] == ['Fecha no válida']


def test_category_shows_its_name_and_type(expense):
    assert str(expense.category) == 'Ocio (expense)'
