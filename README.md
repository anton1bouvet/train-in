# SAE Alternance

## Présentation

Application web de suivi des activités sportives, composée de deux parties :

- **Frontend** : React, TypeScript et Vite.
- **Backend** : Python, Django et Django REST Framework.

Le frontend communique avec le backend via une API REST. Le backend gère les données de l'application et leur stockage dans une base de données.

## Structure du projet

```text
SAE_alternance/
├── README.md
├── .gitignore
├── backend/
│   └── backend/
│       ├── manage.py
│       ├── requirements.txt
│       ├── config/
│       └── trainin/
└── sae_alternance/
    ├── package.json
    ├── package-lock.json
    └── src/
```

## Prérequis

Avant de commencer, installer :

- [Git](https://git-scm.com/)
- [Python](https://www.python.org/)
- [Node.js et npm](https://nodejs.org/)

## 1. Récupérer le projet

Cloner le dépôt Git :

```bash
git clone URL_DU_DEPOT
cd SAE_alternance
```

Remplacer `URL_DU_DEPOT` par l'adresse du dépôt Git.

## 2. Installer le backend

Se placer dans le dossier contenant `manage.py` :

```bash
cd backend/backend
```

### Créer un environnement virtuel

```bash
python -m venv .venv
```

Activer l'environnement virtuel.

**Windows — PowerShell :**

```powershell
.venv\Scripts\Activate.ps1
```

**Windows — Git Bash :**

```bash
source .venv/Scripts/activate
```

**Linux / macOS :**

```bash
source .venv/bin/activate
```

### Installer les dépendances

```bash
python -m pip install -r requirements.txt
```

### Configurer la clé secrète Django

Le fichier `.env` contenant la clé secrète n'est pas fourni dans le dépôt pour des raisons de sécurité. Chaque développeur doit créer son propre fichier.

Depuis le dossier contenant `manage.py`, générer une clé secrète avec :

```bash
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

Créer ensuite un fichier nommé `.env` dans ce même dossier :

```dotenv
DJANGO_SECRET_KEY=COLLER_LA_CLE_GENEREE_ICI
```

Remplacer `COLLER_LA_CLE_GENEREE_ICI` par la clé générée à l'étape précédente.

Ne jamais publier ce fichier `.env` sur Git.

### Préparer la base de données

```bash
python manage.py migrate
```

Cette commande crée les tables nécessaires à partir des migrations du projet.

## 3. Lancer le backend

Depuis le dossier contenant `manage.py` :

```bash
python manage.py runserver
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
python manage.py createsuperuser
```

Suivre les instructions affichées dans le terminal.

## 8. Commandes utiles

### Backend

Appliquer les migrations :

```bash
python manage.py migrate
```

Lancer le serveur :

```bash
python manage.py runserver
```

Créer un compte administrateur :

```bash
python manage.py createsuperuser
```

### Frontend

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

## 9. Dépannage

### La clé secrète Django est manquante

Vérifier que le fichier `.env` existe dans le dossier contenant `manage.py` et qu'il contient la variable `DJANGO_SECRET_KEY`.

Vérifier également que `python-dotenv` est installé et que `settings.py` charge bien les variables du fichier `.env`.

### Les dépendances Python sont manquantes

Vérifier que l'environnement virtuel est activé, puis exécuter :

```bash
python -m pip install -r requirements.txt
```

### Les dépendances JavaScript sont manquantes

Depuis le dossier du frontend, exécuter :

```bash
npm ci
```

### Les tables de la base de données n'existent pas

Depuis le dossier contenant `manage.py`, exécuter :

```bash
python manage.py migrate
```

### Le frontend ne communique pas avec le backend

Vérifier que Django est lancé et que l'URL de l'API est correcte. Vérifier également la configuration CORS si le navigateur signale une erreur CORS.

## Sécurité

- Ne jamais publier le fichier `.env`.
- Ne jamais publier de mots de passe, de clés secrètes ou d'identifiants privés.
- Utiliser une clé secrète différente pour chaque environnement.
- Ne pas utiliser les paramètres de développement tels quels en production.
