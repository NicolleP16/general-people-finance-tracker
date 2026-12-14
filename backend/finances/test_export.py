"""HU-10 Export transactions to CSV."""
import csv
import io
from datetime import date

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from finances.models import Category, Transaction

URL = '/api/finances/transactions/export/'
HEADERS = ['fecha', 'tipo', 'categoría', 'descripción', 'monto']


def new_user(email):
    return get_user_model().objects.create_user(email=email, name='User', password='StrongPassword123!')


@pytest.fixture
def user(db):
    return new_user('export@example.com')


@pytest.fixture
def client(user):
    api = APIClient()
    api.force_authenticate(user=user)
    return api


@pytest.fixture
def transport(user):
    return Category.objects.create(user=user, name='Transporte', type='expense', color='#FB8C00')


@pytest.fixture
def salary(user):
    return Category.objects.create(user=user, name='Salario', type='income', color='#43A047')


def record(category, day, description='', amount='1000'):
    return Transaction.objects.create(
        user=category.user, category=category, type=category.type, amount=amount,
        transaction_date=day, description=description,
    )


def rows(response):
    assert response.status_code == 200
    return list(csv.reader(io.StringIO(response.content.decode('utf-8-sig'))))


def test_csv_has_expected_headers_and_columns(client, salary):
    record(salary, date(2026, 11, 1), 'Nómina', '2000000')

    response = client.get(URL)

    assert response['Content-Type'] == 'text/csv; charset=utf-8'
    assert rows(response) == [HEADERS, ['2026-11-01', 'Ingreso', 'Salario', 'Nómina', '2000000.00']]


def test_csv_without_transactions_has_only_headers(client):
    assert rows(client.get(URL)) == [HEADERS]


def test_csv_respects_date_and_category_filters(client, transport, salary):
    for day in (date(2026, 9, 30), date(2026, 10, 1), date(2026, 10, 31), date(2026, 11, 1)):
        record(transport, day)
    record(salary, date(2026, 10, 15))

    response = client.get(
        URL, {'category': transport.id, 'start_date': '2026-10-01', 'end_date': '2026-10-31'}
    )

    assert [row[0] for row in rows(response)[1:]] == ['2026-10-31', '2026-10-01']
    assert 'filename="movimientos_2026-10.csv"' in response['Content-Disposition']


def test_csv_respects_type_and_search(client, transport, salary):
    record(transport, date(2026, 10, 1), 'Taxi al aeropuerto')
    record(transport, date(2026, 10, 2), 'Gasolina')
    record(salary, date(2026, 10, 3), 'Taxi reembolsado')

    response = client.get(URL, {'type': 'expense', 'search': 'taxi'})

    assert [row[3] for row in rows(response)[1:]] == ['Taxi al aeropuerto']


def test_csv_without_date_filter_is_named_after_the_current_month(client):
    month = date.today().strftime('%Y-%m')

    assert f'movimientos_{month}.csv' in client.get(URL)['Content-Disposition']


def test_csv_escapes_commas_and_quotes_in_description(client, transport):
    record(transport, date(2026, 10, 1), 'Bus, metro y "taxi"')

    response = client.get(URL)

    assert '"Bus, metro y ""taxi"""' in response.content.decode()
    assert rows(response)[1][3] == 'Bus, metro y "taxi"'


def test_csv_is_not_paginated(client, transport):
    for _ in range(25):
        record(transport, date(2026, 10, 1))

    assert len(rows(client.get(URL))) == 26


def test_csv_only_includes_users_transactions(client):
    foreign = Category.objects.create(
        user=new_user('other@example.com'), name='Transporte', type='expense', color='#FB8C00'
    )
    record(foreign, date(2026, 10, 1))

    assert rows(client.get(URL)) == [HEADERS]


@pytest.mark.parametrize('query', [
    'start_date=abc', 'end_date=2026-99-99', 'category=abc', 'start_date=2026-10-31&end_date=2026-10-01',
])
def test_invalid_filters_return_400_in_list_and_export(client, query):
    assert client.get(f'{URL}?{query}').status_code == 400
    assert client.get(f'/api/finances/transactions/?{query}').status_code == 400


def test_export_requires_authentication():
    assert APIClient().get(URL).status_code == 401
