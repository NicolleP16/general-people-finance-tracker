"""HU-01: sign up and log in."""
import pytest
from selenium.webdriver.support.ui import Select

EXPENSE_CATEGORIES = {
    'Alimentación', 'Transporte', 'Vivienda', 'Servicios', 'Salud', 'Ocio', 'Otros gastos',
}


def test_successful_sign_up(app, user):
    app.sign_up(user)
    app.wait_for_path('/movimientos')

    app.open_new_transaction()
    app.choose_category('Alimentación')
    options = Select(app.find('//select[@aria-label="Categoría"]')).options
    assert {option.text for option in options[1:]} == EXPENSE_CATEGORIES


def test_email_already_registered(app, api, user):
    app.sign_up(user)

    app.see('Email:')
    app.wait_for_path('/login')


def test_password_of_7_characters_is_rejected(app, user):
    user.password = user.password[:7]
    app.sign_up(user)

    app.see('Contraseña:')
    app.wait_for_path('/login')


def test_successful_login(app, api, user):
    app.log_in(user.email, user.password)
    app.wait_for_path('/movimientos')

    app.open('/resumen')
    app.see('Buenos días, Laura')


@pytest.mark.parametrize('wrong', ['email', 'password'])
def test_invalid_credentials_do_not_reveal_which_one_failed(app, api, user, wrong):
    setattr(user, wrong, f'wrong.{getattr(user, wrong)}')
    app.log_in(user.email, user.password)

    app.see('La combinación de credenciales no tiene una cuenta activa')
    app.wait_for_path('/login')


@pytest.mark.parametrize('path', ['/resumen', '/movimientos', '/presupuestos', '/categorias'])
def test_a_protected_page_without_a_session_redirects_to_login(app, path):
    app.open(path)

    app.wait_for_path('/login')


def test_the_session_ends_when_its_data_is_cleared(session):
    session.close_session()
    session.open('/resumen')

    session.wait_for_path('/login')
