# Mémo — mes mots

Partage les beaux mots que tu découvres avec tes amis, et apprends les leurs.

- **Ajouter** : un mot, ta définition simple et, si tu veux, l'endroit où tu l'as trouvé. Tu l'envoies à tous tes amis ou seulement à certains.
- **Reçus** : les mots de tes amis. « Je l'ai appris ! » les range dans ton inventaire. Tu peux laisser un commentaire.
- **Inventaire** : tes mots partagés (avec le nombre d'amis qui les ont appris grâce à toi) et tes mots appris (« appris grâce à Clara »). Recherche et filtres.
- **Quiz** : retrouve le bon mot ou la bonne définition parmi 4 choix, à partir de ton inventaire.
- **Partager en image** : une carte blanche et bleue à envoyer sur WhatsApp ou en story.
- **Comptes** : juste un pseudo unique. À la création, l'appli donne un **code de récupération** qui permet de retrouver son carnet sur un autre téléphone. Il faut le noter.

Tant que Firebase n'est pas branché, l'appli marche en **mode démo** : tout reste sur le téléphone, avec une amie fictive pour essayer.

---

## 1. Base de données Firebase

**Déjà fait** : le projet Firebase `memo` (identifiant `memo-d02cb`) est créé et configuré, avec la connexion activée, la base Firestore à Paris, les règles de sécurité publiées et le domaine `millazph9.github.io` autorisé. Sa configuration est déjà dans `firebase-config.js`. Les étapes ci-dessous servent seulement si tu dois tout refaire un jour.

### Refaire la configuration (environ 10 minutes)

1. Va sur **console.firebase.google.com** et connecte-toi avec ton compte Google.
2. **Créer un projet** → nom : `memo` → tu peux désactiver Google Analytics (inutile ici) → **Créer le projet**.
3. **Connexion des utilisateurs** : menu de gauche **Créer → Authentication** → **Commencer** → onglet **Méthode de connexion** → **E-mail/Mot de passe** → active le **premier** interrupteur seulement → **Enregistrer**.
4. **Base de données** : menu **Créer → Firestore Database** → **Créer une base de données** → emplacement en Europe (par exemple `europe-west9`, Paris) → **mode production** → **Créer**.
5. **Règles de sécurité** : dans Firestore Database, onglet **Règles** → efface tout → colle le contenu du fichier `firestore.rules` → **Publier**.
6. **Récupérer la configuration** : roue dentée en haut à gauche → **Paramètres du projet** → en bas, **Vos applications** → icône **`</>`** (Web) → nom : `memo` → ne coche pas Hosting → **Enregistrer l'application**. Firebase affiche un bloc `const firebaseConfig = { apiKey: "...", authDomain: "...", ... };`.
7. Ouvre `firebase-config.js` et remplace `null` par ce bloc entre accolades. Le fichier doit ressembler à ça :

```js
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "memo-xxxx.firebaseapp.com",
  projectId: "memo-xxxx",
  storageBucket: "memo-xxxx.firebasestorage.app",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

Tu peux aussi m'envoyer ce bloc, et je remplis le fichier pour toi. Cette configuration n'est pas secrète : elle est faite pour être visible dans une appli web. Ce sont les règles de l'étape 5 qui protègent les données.

8. **Autoriser ton site** : **Authentication → Paramètres → Domaines autorisés → Ajouter un domaine** → `millazph9.github.io`.

## 2. Mettre l'appli en ligne avec GitHub Pages

1. Sur GitHub, crée un dépôt **public** nommé `memo`.
2. **Add file → Upload files** → glisse tous les fichiers → **Commit changes**.
3. **Settings → Pages** → Branch `main`, dossier `/ (root)` → **Save**.
4. Après 1 à 2 minutes, l'appli est sur **https://millazph9.github.io/memo/**

## 3. L'installer sur le téléphone

- **iPhone** : ouvre le lien dans **Safari** → Partager → **Sur l'écran d'accueil**.
- **Android** : ouvre le lien dans **Chrome** → ⋮ → **Ajouter à l'écran d'accueil**.

## Ce qu'il faut savoir

- **Pas de notification** quand un ami t'envoie un mot : il faut ouvrir l'appli (un point rose indique les nouveaux mots). Les notifications demandent un serveur, on pourra les ajouter plus tard.
- **Le code de récupération est indispensable** pour changer de téléphone. Sans lui, impossible de récupérer le compte.
- **Le plan gratuit de Firebase** suffit largement pour un groupe d'amis.
- Avant de publier un jour sur le Play Store, il faudra une politique de confidentialité, un moyen de supprimer son compte et un moyen de signaler un contenu (RGPD).
