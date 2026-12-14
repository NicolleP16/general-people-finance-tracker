"""What a person can do in the application, so the tests read like the user stories."""
import json
import urllib.request

from selenium.common.exceptions import StaleElementReferenceException
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

TIMEOUT = 15


class App:
    def __init__(self, driver, base_url):
        self.driver = driver
        self.base_url = base_url
        self.wait = WebDriverWait(driver, TIMEOUT, ignored_exceptions=[StaleElementReferenceException])

    # --- Basic actions ---

    def open(self, path):
        self.driver.get(f'{self.base_url}{path}')

    def find(self, xpath):
        return self.wait.until(EC.visibility_of_element_located((By.XPATH, xpath)))

    def click(self, text):
        self.wait.until(
            EC.element_to_be_clickable((By.XPATH, f'//button[normalize-space()="{text}"]'))
        ).click()

    def fill(self, placeholder, value):
        field = self.find(f'//input[@placeholder="{placeholder}"]')
        field.clear()
        field.send_keys(value)

    def see(self, text):
        """Waits for a text, in the smallest element that contains all of it."""
        match = f'contains(normalize-space(.), "{text}")'
        self.find(f'//body//*[{match}][not(*[{match}])]')

    def wait_for_path(self, path):
        self.wait.until(lambda driver: driver.current_url == f'{self.base_url}{path}')

    # --- HU-01: account ---

    def sign_up(self, user):
        self.open('/login')
        self.click('Crear cuenta')
        self.fill('Laura Álvarez', user.name)
        self._fill_credentials(user.email, user.password)
        self.click('Registrarme')

    def log_in(self, email, password):
        self.open('/login')
        self._fill_credentials(email, password)
        self.click('Ingresar a mi cuenta')

    def _fill_credentials(self, email, password):
        self.fill('laura@ejemplo.com', email)
        self.fill('Mínimo 8 caracteres', password)

    def close_session(self):
        """The application has no log out button yet, so this clears the saved session."""
        self.driver.execute_script('localStorage.clear()')

    # --- HU-02 and HU-03: transactions ---

    def open_transactions(self):
        self.open('/movimientos')
        self.find('//h1[normalize-space()="Movimientos"]')

    def open_new_transaction(self):
        self.open_transactions()
        self.click('Añadir movimiento')
        self.find('//h2[normalize-space()="Añadir movimiento"]')

    def choose_category(self, name):
        option = f'//select[@aria-label="Categoría"]/option[normalize-space()="{name}"]'
        self.wait.until(EC.presence_of_element_located((By.XPATH, option)))
        Select(self.find('//select[@aria-label="Categoría"]')).select_by_visible_text(name)

    def set_date(self, value):
        """Sets the date as the calendar does; typing it depends on the browser language."""
        self.driver.execute_script(
            """const [input, value] = arguments;
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
            input.dispatchEvent(new Event('input', { bubbles: true }));""",
            self.date_field(), value,
        )

    def date_field(self):
        return self.find('//form//input[@type="date"]')

    def save_button(self):
        return self.find('//button[normalize-space()="Guardar"]')

    def transaction(self, description):
        """Text of a row of the list, such as '- $ 45.000'."""
        row = self.find(f'//button[@aria-label="Editar {description}"]/ancestor::div[3]')
        return row.text.replace(' ', ' ')

    def wait_for_transaction(self, description, text):
        self.wait.until(lambda _: text in self.transaction(description))

    def wait_until_gone(self, description):
        self.wait.until(
            EC.invisibility_of_element_located((By.XPATH, f'//button[@aria-label="Editar {description}"]'))
        )

    def wait_for_empty_list(self):
        self.see('No hay movimientos para estos filtros')

    def edit(self, description):
        self.find(f'//button[@aria-label="Editar {description}"]').click()
        self.find('//h2[normalize-space()="Editar movimiento"]')

    def delete(self, description, confirm):
        self.find(f'//button[@aria-label="Eliminar {description}"]').click()
        dialog = self.wait.until(EC.alert_is_present())
        if confirm:
            dialog.accept()
        else:
            dialog.dismiss()

    # --- HU-07: monthly balance ---

    def open_summary(self, month):
        self.open('/resumen')
        Select(self.find('//select[@id="summary-month"]')).select_by_value(month)

    def wait_for_totals(self, income, expenses, balance):
        expected = {'income': income, 'expenses': expenses, 'balance': balance}
        self.wait.until(lambda _: self._totals() == expected, f'the totals should be {expected}')

    def _totals(self):
        return {
            name: float(self.total(name).get_attribute('data-value'))
            for name in ('income', 'expenses', 'balance')
        }

    def total(self, name):
        return self.find(f'//*[@data-testid="summary-{name}"]')

    def spending(self):
        rows = self.driver.find_elements(By.XPATH, '//*[@data-testid="category-row"]')
        return [row.get_attribute('data-category') for row in rows]


class Api:
    """Prepares the "Given" data of a scenario without repeating the steps on the screen."""

    def __init__(self, base_url, user):
        self.base_url = base_url
        self.token = None
        account = {'name': user.name, 'email': user.email, 'password': user.password}
        self.token = self._send('/api/auth/register/', account)['access']
        self.categories = {c['name']: c for c in self._send('/api/finances/categories/')}

    def record(self, category, amount, date, description=''):
        return self._send('/api/finances/transactions/', {
            'type': self.categories[category]['type'],
            'category': self.categories[category]['id'],
            'amount': amount,
            'transaction_date': date,
            'description': description,
        })

    def transactions(self):
        return self._send('/api/finances/transactions/')['results']

    def _send(self, path, body=None):
        headers = {'Content-Type': 'application/json'}
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'
        request = urllib.request.Request(
            self.base_url + path, json.dumps(body).encode() if body else None, headers
        )
        with urllib.request.urlopen(request, timeout=15) as response:
            return json.load(response)
