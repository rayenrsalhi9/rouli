.PHONY: setup run test seed reset

PYTHON := server/.venv/bin/python

setup:
	if [ ! -x "$(PYTHON)" ]; then python3 -m venv server/.venv; fi
	$(PYTHON) -m pip install -r server/requirements.txt
	if [ ! -f server/.env ]; then \
		cp server/.env.example server/.env; \
		$(PYTHON) -c 'from pathlib import Path; from django.core.management.utils import get_random_secret_key; p = Path("server/.env"); p.write_text(p.read_text().replace("DJANGO_SECRET_KEY=change-me", f"DJANGO_SECRET_KEY={get_random_secret_key()}"))'; \
	fi
	cd server && .venv/bin/python manage.py migrate
	cd server && .venv/bin/python manage.py seed_demo

run:
	cd server && .venv/bin/python manage.py runserver

test:
	cd server && .venv/bin/python manage.py test

seed:
	cd server && .venv/bin/python manage.py seed_demo

reset:
	@echo "WARNING: this deletes server/db.sqlite3 and all local database data."
	rm -f server/db.sqlite3
	cd server && .venv/bin/python manage.py migrate
	cd server && .venv/bin/python manage.py seed_demo
