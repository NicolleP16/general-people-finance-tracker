import os
import secrets
from pathlib import Path
from types import SimpleNamespace

import pytest
from selenium import webdriver

from app import Api, App

BASE_URL = os.getenv('E2E_BASE_URL', 'http://localhost:8090')
SCREENSHOTS = Path(__file__).parent / 'screenshots'


@pytest.fixture
def driver(request):
    options = webdriver.ChromeOptions()
    if os.getenv('E2E_HEADLESS', '1') != '0':
        options.add_argument('--headless=new')
    options.add_argument('--window-size=1440,1000')
    browser = webdriver.Chrome(options=options)
    yield browser
    if getattr(request.node, 'failed', False):
        SCREENSHOTS.mkdir(exist_ok=True)
        browser.save_screenshot(str(SCREENSHOTS / f'{request.node.name}.png'))
    browser.quit()


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item):
    """Tells the driver fixture whether the test failed, to save a screenshot."""
    report = (yield).get_result()
    if report.failed:
        item.failed = True


@pytest.fixture
def app(driver):
    return App(driver, BASE_URL)


@pytest.fixture
def user():
    """A different person in each test, so the tests do not depend on each other."""
    return SimpleNamespace(
        name='Laura Prueba',
        email=f'e2e.{secrets.token_hex(6)}@example.com',
        password=secrets.token_urlsafe(12),
    )


@pytest.fixture
def api(user):
    """Creates the account of the user and prepares its data."""
    return Api(BASE_URL, user)


@pytest.fixture
def session(app, api, user):
    """The user is logged in."""
    app.log_in(user.email, user.password)
    app.wait_for_path('/movimientos')
    return app
