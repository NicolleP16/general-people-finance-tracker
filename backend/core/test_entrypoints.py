"""The entry points of the project: manage.py, WSGI, ASGI and the demo data script."""
import random
import sys
from datetime import date

import pytest
from django.contrib.auth import get_user_model
from django.core.handlers.asgi import ASGIHandler
from django.core.handlers.wsgi import WSGIHandler

import manage
import seed_data
from core import asgi, wsgi
from finances.models import Budget, Transaction


def test_servers_load_the_django_application():
    assert isinstance(wsgi.application, WSGIHandler)
    assert isinstance(asgi.application, ASGIHandler)


def test_manage_runs_a_command(monkeypatch, capsys):
    monkeypatch.setattr(sys, 'argv', ['manage.py', 'check'])

    manage.main()

    assert 'no issues' in capsys.readouterr().out


def test_manage_explains_when_django_is_missing(monkeypatch):
    monkeypatch.setitem(sys.modules, 'django.core.management', None)

    with pytest.raises(ImportError, match="Couldn't import Django"):
        manage.main()


@pytest.mark.django_db
def test_seed_creates_valid_demo_data_and_can_be_repeated():
    random.seed(1)
    seed_data.seed()
    total = Transaction.objects.count()
    seed_data.seed()

    user = get_user_model().objects.get()
    assert user.check_password('Password123!')
    assert user.categories.count() == 11
    assert Transaction.objects.count() == total
    assert Budget.objects.filter(user=user).count() == 3
    for transaction in Transaction.objects.select_related('category'):
        assert transaction.amount > 0
        assert transaction.transaction_date <= date.today()
        assert transaction.type == transaction.category.type
