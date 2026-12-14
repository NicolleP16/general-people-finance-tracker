"""HU-05 Set a monthly budget and HU-06 Alert when the budget is exceeded."""
from datetime import date
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from finances.models import Budget, Category, Transaction

URL = '/api/finances/budgets/'
STATUS_URL = '/api/finances/dashboard/budget-status/?month=11&year=2026'
TRANSACTIONS_URL = '/api/finances/transactions/'


def new_user(email):
    return get_user_model().objects.create_user(email=email, name='User', password='StrongPassword123!')


@pytest.fixture
def user(db):
    return new_user('budgets@example.com')


@pytest.fixture
def client(user):
    api = APIClient()
    api.force_authenticate(user=user)
    return api


@pytest.fixture
def fun(user):
    return Category.objects.create(user=user, name='Ocio', type='expense', color='#FB8C00')


@pytest.fixture
def budget(user, fun):
    return Budget.objects.create(
        user=user, category=fun, amount_limit=Decimal('100000'), month=11, year=2026
    )


def spend(user, category, amount):
    return Transaction.objects.create(
        user=user, category=category, amount=Decimal(amount), type='expense',
        transaction_date=date(2026, 11, 15),
    )


def payload(category, **changes):
    return {'category': category.id, 'amount_limit': '400000', 'month': 11, 'year': 2026, **changes}


def status_of(client):
    return client.get(STATUS_URL).data[0]['status']


# ---------- HU-05 ----------

def test_create_budget_shows_it_in_the_month(client, user, fun):
    response = client.post(URL, payload(fun))

    assert response.status_code == 201
    assert Budget.objects.get().user == user
    row = client.get(STATUS_URL).data[0]
    assert (row['id'], row['name'], row['limit']) == (response.data['id'], 'Ocio', 400000)


def test_progress_150_of_200_is_75_percent(client, user, fun):
    client.post(URL, payload(fun, amount_limit='200000'))
    spend(user, fun, '150000')

    assert client.get(STATUS_URL).data[0]['used_pct'] == 75.0


@pytest.mark.parametrize('amount,expected', [('-1', 400), ('0', 400), ('0.01', 201)])
def test_budget_amount_must_be_positive(client, fun, amount, expected):
    response = client.post(URL, payload(fun, amount_limit=amount))

    assert response.status_code == expected
    if expected == 400:
        assert response.data['amount_limit'] == ['El presupuesto debe ser mayor que cero']


@pytest.mark.parametrize('period', [{'month': 0}, {'month': 13}, {'year': 1999}, {'year': 2101}])
def test_invalid_period_is_rejected(client, fun, period):
    assert client.post(URL, payload(fun, **period)).status_code == 400


def test_rejects_two_budgets_for_the_same_category_and_month(client, fun, budget):
    response = client.post(URL, payload(fun))

    assert response.status_code == 400
    assert response.data['category'] == ['Ya existe un presupuesto para esta categoría y mes']
    assert client.post(URL, payload(fun, month=12)).status_code == 201


def test_rejects_income_and_foreign_categories(client, user):
    income = Category.objects.create(user=user, name='Salario', type='income', color='#43A047')
    foreign = Category.objects.create(
        user=new_user('other@example.com'), name='Ocio', type='expense', color='#FB8C00'
    )

    assert client.post(URL, payload(income)).status_code == 400
    assert client.post(URL, payload(foreign)).status_code == 400


def test_edit_and_delete_own_budget(client, budget):
    assert client.patch(f'{URL}{budget.id}/', {'amount_limit': '250000'}).status_code == 200
    budget.refresh_from_db()
    assert budget.amount_limit == 250000

    assert client.delete(f'{URL}{budget.id}/').status_code == 204


def test_another_users_budget_returns_404(budget):
    other_client = APIClient()
    other_client.force_authenticate(user=new_user('other@example.com'))

    assert other_client.get(URL).data == []
    assert other_client.patch(f'{URL}{budget.id}/', {'amount_limit': '1'}).status_code == 404
    assert other_client.delete(f'{URL}{budget.id}/').status_code == 404


# ---------- HU-06: boundary values on a budget of 100,000 ----------

@pytest.mark.parametrize('spent,expected', [
    ('79990', 'ok'), ('80000', 'warning'), ('99990', 'warning'), ('99999.99', 'warning'),
    ('100000', 'exceeded'), ('150000', 'exceeded'),
])
def test_status_by_spending(client, user, fun, budget, spent, expected):
    spend(user, fun, spent)

    assert status_of(client) == expected


def test_editing_an_expense_recalculates_the_status(client, user, fun, budget):
    expense = spend(user, fun, '120000')
    assert status_of(client) == 'exceeded'

    client.patch(f'{TRANSACTIONS_URL}{expense.id}/', {'amount': '85000'})
    assert status_of(client) == 'warning'


def test_voiding_an_expense_recalculates_the_status(client, user, fun, budget):
    expense = spend(user, fun, '120000')

    client.delete(f'{TRANSACTIONS_URL}{expense.id}/')
    assert status_of(client) == 'ok'


def test_category_without_budget_generates_no_alert(client, user, fun):
    spend(user, fun, '999999')

    assert client.get(STATUS_URL).data == []
