"""HU-02 and HU-03: record, edit and void a transaction."""
from datetime import datetime, timedelta, timezone

import pytest

TODAY = datetime.now(timezone.utc).date()


@pytest.fixture
def lunch(api, session):
    """The user has an expense of 45,000 in Leisure."""
    api.record('Ocio', '45000', TODAY.isoformat(), 'Almuerzo')
    session.open_transactions()
    session.wait_for_transaction('Almuerzo', '- $ 45.000')
    return session


# --- HU-02 ---

def test_record_an_expense(session, api):
    session.open_new_transaction()
    session.fill('0.00', '45000')
    session.choose_category('Alimentación')
    session.fill('Ej: Almuerzo de trabajo', 'Mercado')
    session.click('Guardar')

    session.wait_for_transaction('Mercado', '- $ 45.000')
    assert 'Alimentación' in session.transaction('Mercado')
    [saved] = api.transactions()
    assert (saved['amount'], saved['transaction_date']) == ('45000.00', TODAY.isoformat())


@pytest.mark.parametrize('amount', ['0', '-1'])
def test_save_stays_disabled_with_an_invalid_amount(session, amount):
    session.open_new_transaction()
    session.choose_category('Alimentación')
    session.fill('0.00', amount)
    assert not session.save_button().is_enabled()

    session.fill('0.00', '0.01')
    assert session.save_button().is_enabled()


def test_save_stays_disabled_without_a_category(session):
    session.open_new_transaction()
    session.fill('0.00', '45000')

    assert not session.save_button().is_enabled()


def test_a_future_date_is_not_saved(session, api):
    session.open_new_transaction()
    session.fill('0.00', '45000')
    session.choose_category('Alimentación')
    session.set_date((TODAY + timedelta(days=2)).isoformat())
    session.click('Guardar')

    assert session.date_field().get_property('validity')['rangeOverflow']
    assert api.transactions() == []


# --- HU-03 ---

def test_edit_the_amount(lunch):
    lunch.edit('Almuerzo')
    lunch.fill('0.00', '50000')
    lunch.click('Guardar')

    lunch.wait_for_transaction('Almuerzo', '- $ 50.000')


def test_change_the_category(lunch):
    month = TODAY.strftime('%Y-%m')
    lunch.open_summary(month)
    lunch.wait.until(lambda _: lunch.spending() == ['Ocio'])

    lunch.open_transactions()
    lunch.edit('Almuerzo')
    lunch.choose_category('Transporte')
    lunch.click('Guardar')
    lunch.wait_for_transaction('Almuerzo', 'Transporte')

    lunch.open_summary(month)
    lunch.wait.until(lambda _: lunch.spending() == ['Transporte'])


def test_void_after_confirming(lunch):
    lunch.delete('Almuerzo', confirm=True)
    lunch.wait_until_gone('Almuerzo')
    lunch.wait_for_empty_list()

    lunch.open_summary(TODAY.strftime('%Y-%m'))
    lunch.see('No expenses this month yet')
    lunch.wait_for_totals(income=0, expenses=0, balance=0)


def test_cancel_the_void(lunch, api):
    lunch.delete('Almuerzo', confirm=False)

    assert '- $ 45.000' in lunch.transaction('Almuerzo')
    assert len(api.transactions()) == 1
