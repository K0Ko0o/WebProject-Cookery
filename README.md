# Cookery / Mandja Web Application

A Django and Django REST Framework web application for managing recipes, ingredients, kitchen inventories, and fridges, with a hybrid React/Vite frontend (`FridgeDashboard.jsx`) embedded inside Django templates and styled with Bootstrap 5 (`crispy-bootstrap5`).

## Live Deployment

- **Deployed App:** `http://16.171.168.205` (AWS EC2 Ubuntu 24.04 ARM/Graviton, PostgreSQL, Gunicorn Unix socket via systemd `RuntimeDirectory`, Nginx reverse proxy)

## Features

- **Recipe Management:** Create, edit, view, and organize culinary recipes.
- **Ingredient Tracking:** Manage ingredients, track caloric content per 100g, and associate items with preferred supermarkets.
- **Dynamic Search & Filtering:** Filter ingredients by supermarket and categories through Django forms.
- **Fridge & Kitchen Dashboard:** Manage fridges (including deletion) and interact with the React/Vite dashboard (`frontend/`) over DRF + JWT authentication.
- **Responsive UI:** Built with Bootstrap 5 and `django-crispy-forms` (`crispy-bootstrap5`).
- **Environment-Based Configuration:** Managed via `.env` using `python-dotenv`.

## Tech Stack

- **Backend:** Python 3.13+ (tested with 3.13 / 3.14), Django 6.1.4, Django REST Framework 3.18.3, SimpleJWT 5.5.1, `django-cors-headers`
- **Frontend:** React + Vite (`frontend/`), HTML5, CSS3, Bootstrap 5, `crispy-bootstrap5`
- **Database:** PostgreSQL (`psycopg` / `psycopg-binary`; local dev uses `cookery`, production uses `mandja_db` with `mandja_user`)
- **Production Server:** Gunicorn 27.0.1 (`/run/gunicorn/gunicorn.sock`) + Nginx + systemd

## Project Structure

```text
WebProject-Cookery/
├── accounts/          # Auth, JWT/session views, serializers, user models
├── common/            # Shared views, context processors, utilities
├── djangoproject/     # Core Django settings, URLs, WSGI/ASGI config
├── fridge/            # Fridge models, API endpoints, dashboard integration
├── frontend/          # React + Vite source (e.g., FridgeDashboard.jsx)
├── ingredients/       # Ingredient models, forms, views
├── recipes/           # Recipe management logic and templates
├── staticfiles/       # Collected static & built frontend assets (generated)
├── templates/         # Global templates and shared layouts
├── .env.example       # Environment variable template
├── manage.py          # Django management CLI
└── requirements.txt   # Python dependencies