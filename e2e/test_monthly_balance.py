"""HU-07: monthly balance report."""
import pytest


@pytest.fixture
def summary(api, session):
    """Income of 2,000,000 and expenses of 1,500,000 in November; only expenses in October."""
    api.record('Salario', '2000000', '2026-11-01')
    api.record('Vivienda', '900000', '2026-11-15')
    api.record('Alimentación', '600000', '2026-11-30')
    api.record('Ocio', '70000', '2026-10-31')
    return session


def test_balance_of_the_month(summary):
    summary.open_summary('2026-11')

    summary.wait_for_totals(income=2_000_000, expenses=1_500_000, balance=500_000)


def test_changing_the_month_recalculates_the_totals(summary):
    summary.open_summary('2026-11')
    summary.wait_for_totals(income=2_000_000, expenses=1_500_000, balance=500_000)

    summary.open_summary('2026-10')
    summary.wait_for_totals(income=0, expenses=70_000, balance=-70_000)


def test_a_negative_balance_is_red(summary):
    summary.open_summary('2026-10')
    summary.wait_for_totals(income=0, expenses=70_000, balance=-70_000)

    balance = summary.total('balance')
    assert balance.text.startswith('-')
    assert balance.value_of_css_property('color') == 'rgba(217, 56, 41, 1)'


def test_a_month_without_transactions_shows_zeros(summary):
    summary.open_summary('2026-09')

    summary.see('No expenses this month yet')
    summary.wait_for_totals(income=0, expenses=0, balance=0)
