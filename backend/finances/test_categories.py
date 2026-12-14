"""HU-09 Manage my categories."""
from datetime import date

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from finances.models import Budget, Category, Transaction

URL = '/api/finances/categories/'


def new_user(email):
    return get_user_model().objects.create_user(email=email, name='User', password='StrongPassword123!')


@pytest.fixture
def user(db):
    return new_user('categories@example.com')


@pytest.fixture
def other_user(db):
    return new_user('other@example.com')


@pytest.fixture
def client(user):
    api = APIClient()
    api.force_authenticate(user=user)
    return api


@pytest.fixture
def fun(user):
    return Category.objects.create(user=user, name='Ocio', type='expense', color='#FB8C00')


def payload(**changes):
    return {'name': 'Mascotas', 'type': 'expense', 'color': '#3F6B3A', **changes}


def test_category_is_linked_to_authenticated_user(client, user, other_user):
    response = client.post(URL, payload())

    assert response.status_code == 201
    assert Category.objects.get().user == user

    other_client = APIClient()
    other_client.force_authenticate(user=other_user)
    assert other_client.get(URL).data == []


@pytest.mark.parametrize('name', ['Ocio', 'ocio', ' Ocio '])
def test_category_name_unique_per_user_and_type(client, fun, name):
    response = client.post(URL, payload(name=name))

    assert response.status_code == 400
    assert response.data['name'] == ['La categoría ya existe']
    assert Category.objects.count() == 1


def test_same_name_allowed_for_another_type_or_user(client, fun, other_user):
    Category.objects.create(user=other_user, name='Mascotas', type='expense', color='#FB8C00')

    assert client.post(URL, payload(name='Ocio', type='income')).status_code == 201
    assert client.post(URL, payload()).status_code == 201


def test_invalid_color_is_rejected(client):
    assert client.post(URL, payload(color='rojo')).status_code == 400


def test_renaming_a_category_updates_its_transactions(client, user, fun):
    Transaction.objects.create(
        user=user, category=fun, amount=100, type='expense', transaction_date=date(2026, 10, 1)
    )

    assert client.patch(f'{URL}{fun.id}/', {'name': 'Entretenimiento'}).status_code == 200

    transactions = client.get('/api/finances/transactions/').data['results']
    assert transactions[0]['category_name'] == 'Entretenimiento'


def test_rename_keeps_own_name_and_rejects_a_repeated_one(client, user, fun):
    Category.objects.create(user=user, name='Salud', type='expense', color='#FB8C00')

    assert client.patch(f'{URL}{fun.id}/', {'name': 'Ocio', 'color': '#000000'}).status_code == 200
    assert client.patch(f'{URL}{fun.id}/', {'name': 'Salud'}).status_code == 400


def test_type_changes_only_while_the_category_is_unused(client, user, fun):
    Budget.objects.create(user=user, category=fun, amount_limit=100, month=10, year=2026)
    assert client.patch(f'{URL}{fun.id}/', {'type': 'income'}).status_code == 400

    Budget.objects.all().delete()
    assert client.patch(f'{URL}{fun.id}/', {'type': 'income'}).status_code == 200


def test_delete_unused_category(client, fun):
    assert client.delete(f'{URL}{fun.id}/').status_code == 204
    assert not Category.objects.exists()


@pytest.mark.parametrize('linked', ['transaction', 'budget'])
def test_rejects_deleting_category_in_use(client, user, fun, linked):
    if linked == 'transaction':
        Transaction.objects.create(
            user=user, category=fun, amount=100, type='expense', transaction_date=date(2026, 10, 1)
        )
    else:
        Budget.objects.create(user=user, category=fun, amount_limit=100, month=10, year=2026)

    response = client.delete(f'{URL}{fun.id}/')

    assert response.status_code == 409
    assert response.data['error'] == 'No puedes eliminar una categoría con movimientos asociados'
    assert Category.objects.filter(pk=fun.id).exists()
    assert Budget.objects.count() == (1 if linked == 'budget' else 0)


def test_another_users_category_returns_404(client, other_user):
    foreign = Category.objects.create(user=other_user, name='Ocio', type='expense', color='#FB8C00')

    assert client.patch(f'{URL}{foreign.id}/', {'name': 'Mía'}).status_code == 404
    assert client.delete(f'{URL}{foreign.id}/').status_code == 404
    foreign.refresh_from_db()
    assert foreign.name == 'Ocio'
