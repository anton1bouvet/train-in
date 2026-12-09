# SAE Alternance

## Présentation

Application web de suivi des activités sportives, composée de deux parties :

- **Frontend** : React, TypeScript et Vite.
- **Backend** : Python, Django et Django REST Framework.

Le frontend communique avec le backend via une API REST. Le backend gère les données de l'application et leur stockage dans une base de données.

## Structure du projet

```text
sae_trainin/
├── README.md
├── .gitignore
├── backend/
│   ├── manage.py
│   ├── pyproject.toml
│   ├── uv.lock
│   ├── .env.example
│   ├── config/
│   └── trainin/
└── sae_alternance/
    ├── package.json
    ├── package-lock.json
    └── src/
```

## Prérequis

Avant de commencer, installer :

- [Git](https://git-scm.com/)
- [Python](https://www.python.org/) 3.14 ou plus récent
- [uv](https://docs.astral.sh/uv/)
- [Node.js et npm](https://nodejs.org/)

## 1. Récupérer le projet

Cloner le dépôt Git :

```bash
git clone URL_DU_DEPOT
cd sae_trainin
```

Remplacer `URL_DU_DEPOT` par l'adresse du dépôt Git.

## 2. Installer le backend

Se placer dans le dossier du backend :

```bash
cd backend
```

### Installer les dépendances avec uv

Le projet utilise [uv](https://docs.astral.sh/uv/) pour gérer les dépendances Python : elles sont déclarées dans `pyproject.toml` et leurs versions exactes sont verrouillées dans `uv.lock`.

Depuis le dossier `backend`, installer les dépendances :

```bash
uv sync
```

Cette commande crée automatiquement un environnement virtuel `.venv` et y installe les dépendances. Aucune activation manuelle n'est nécessaire : les commandes Django s'exécutent avec `uv run` (voir plus bas).

### Configurer le fichier `.env`

Le fichier `.env` contenant la clé secrète n'est pas fourni dans le dépôt pour des raisons de sécurité. Un fichier modèle `.env.example` liste les variables attendues : chaque développeur le copie et crée son propre fichier.

Depuis le dossier `backend`, copier le modèle :

**Windows — PowerShell :**

```powershell
Copy-Item .env.example .env
```

**Windows — Git Bash / Linux / macOS :**

```bash
cp .env.example .env
```

Générer ensuite une clé secrète :

```bash
uv run python -c "import secrets; print(secrets.token_urlsafe(50))"
```

Ouvrir le fichier `.env` et coller la clé générée :

```dotenv
DJANGO_SECRET_KEY=COLLER_LA_CLE_GENEREE_ICI
```

Le modèle contient également la variable `DJANGO_DEBUG` (désactivée par défaut) ; elle peut être mise à `true` en développement, jamais en production.

Ne jamais publier le fichier `.env` sur Git. Seul le fichier modèle `.env.example`, sans valeur réelle, est versionné.

### Préparer la base de données

```bash
uv run python manage.py migrate
```

Cette commande crée les tables nécessaires à partir des migrations du projet.

## 3. Lancer le backend

Depuis le dossier `backend` :

```bash
uv run python manage.py runserver
```

Le backend est accessible par défaut à l'adresse :

http://127.0.0.1:8000/

Garder ce terminal ouvert.

## 4. Installer le frontend

Ouvrir un deuxième terminal et revenir à la racine du projet.

Se placer dans le dossier du frontend :

```bash
cd sae_alternance
```

Installer les dépendances :

```bash
npm ci
```

## 5. Lancer le frontend

Depuis le dossier `sae_alternance` :

```bash
npm run dev
```

Vite affiche l'adresse locale du frontend, généralement :

http://localhost:5173/

Garder ce terminal ouvert également.

## 6. Utiliser l'application

Pour utiliser l'application, les deux serveurs doivent fonctionner simultanément :

- Frontend : `http://localhost:5173/`
- Backend : `http://127.0.0.1:8000/`

Si le frontend ne parvient pas à communiquer avec le backend, vérifier l'adresse de l'API dans la configuration du frontend ainsi que les paramètres CORS de Django.

## 7. Créer un compte administrateur Django

Si nécessaire, créer un compte administrateur avec :

```bash
uv run python manage.py createsuperuser
```

Suivre les instructions affichées dans le terminal.

## 8. Charger des données de démonstration

Le backend fournit une commande qui remplit la base avec un jeu de données de test : profil, activités réalisées, séances prévues, notes, repas, coach, amis, messages, équipes, événements et notifications.

Depuis le dossier `backend` :

```bash
uv run python manage.py seed_data
```

La commande crée des comptes de démonstration (`thomas`, `lea`, `paul`, `emma`, `lucas`) avec le mot de passe `test1234`. Par exemple, se connecter avec `thomas` / `test1234` pour explorer l'application.

La commande peut être relancée sans risque : les comptes déjà existants ne sont pas modifiés.

## 9. Commandes utiles

### Backend

Depuis le dossier `backend` :

Appliquer les migrations :

```bash
uv run python manage.py migrate
```

Lancer le serveur :

```bash
uv run python manage.py runserver
```

Créer un compte administrateur :

```bash
uv run python manage.py createsuperuser
```

Charger les données de démonstration :

```bash
uv run python manage.py seed_data
```

### Frontend

Depuis le dossier `sae_alternance` :

Installer les dépendances :

```bash
npm ci
```

Lancer le serveur de développement :

```bash
npm run dev
```

Construire la version de production :

```bash
npm run build
```

Lancer les vérifications de lint :

```bash
npm run lint
```

## 10. Dépannage

### La clé secrète Django est manquante

Vérifier que le fichier `.env` existe dans le dossier `backend` (celui contenant `manage.py`) et qu'il contient la variable `DJANGO_SECRET_KEY`. En cas de doute, comparer son contenu avec le fichier modèle `.env.example`.

### Les dépendances Python sont manquantes

Depuis le dossier `backend`, exécuter :

```bash
uv sync
```

### Les dépendances JavaScript sont manquantes

Depuis le dossier du frontend, exécuter :

```bash
npm ci
```

### Les tables de la base de données n'existent pas

Depuis le dossier `backend`, exécuter :

```bash
uv run python manage.py migrate
```

### Le frontend ne communique pas avec le backend

Vérifier que Django est lancé et que l'URL de l'API est correcte. Vérifier également la configuration CORS si le navigateur signale une erreur CORS.

## Sécurité

- Ne jamais publier le fichier `.env`.
- Ne jamais publier de mots de passe, de clés secrètes ou d'identifiants privés.
- Utiliser une clé secrète différente pour chaque environnement.
- Le mode debug est désactivé par défaut (`DJANGO_DEBUG` non défini) ; ne jamais l'activer en production.
- Ne pas utiliser les paramètres de développement tels quels en production.
