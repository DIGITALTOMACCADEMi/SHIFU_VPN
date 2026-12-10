# Procédure pour créer le Panel Admin SHIFU VPN

Le panel permet d'activer les clients, d'envoyer des configs SSH verrouillées, de gérer quotas / dates d'expiration, et de pousser de nouveaux serveurs.

---

## 1. Prérequis

- Compte Google
- Projet Firebase (Firestore + Authentication Google)
- Node.js 18+ et npm
- (Optionnel) Hébergement pour le build web (Firebase Hosting, Vercel, Netlify, VPS…)

---

## 2. Créer le projet Firebase

1. Allez sur https://console.firebase.google.com/
2. **Ajouter un projet** → nommez-le par ex. `shifu-vpn`
3. Désactivez Analytics si vous n'en avez pas besoin
4. Dans le projet :
   - **Build → Authentication → Sign-in method** → activez **Google**
   - **Build → Firestore Database** → **Créer une base de données**
     - Mode production
     - Choisissez une région proche (ex. `europe-west` ou `us-central`)

---

## 3. Règles Firestore

Dans Firestore → Règles, utilisez un modèle du type (adaptez les emails admin) :

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAdmin() {
      return request.auth != null
        && request.auth.token.email in [
          'votre-email-admin@gmail.com'
        ];
    }

    match /vpn_clients/{clientId} {
      // Le client mobile lit son propre document via l'API REST + clé API
      // (lecture publique limitée) — en production préférez Auth côté app.
      allow read: if true;
      allow write: if isAdmin();
    }

    match /{document=**} {
      allow read, write: if isAdmin();
    }
  }
}
```

Publiez les règles. Une version plus stricte est dans `firestore.rules` du projet.

---

## 4. Configurer les emails administrateurs

Dans `src/components/VpsAdminPanel.tsx`, trouvez le tableau :

```ts
const ADMIN_EMAILS = [
  'votre-email-admin@gmail.com',
];
```

Ajoutez **exactement** les comptes Google autorisés à ouvrir le panel.

---

## 5. Brancher Firebase dans le code web

1. Firebase Console → ⚙️ Paramètres du projet → Vos applications → **Web**
2. Copiez la config dans `src/firebase.ts` :

```ts
const firebaseConfig = {
  apiKey: "...",
  authDomain: "shifu-vpn.firebaseapp.com",
  projectId: "shifu-vpn",
  // ...
};
```

3. Côté **app Flutter** (`lib/main.dart`), mettez à jour :

```dart
static const String _panelProjectId = "shifu-vpn";
static const String _panelDatabaseId = "(default)"; // ou l'ID de votre DB nommée
static const String _panelApiKey = "AIza..."; // clé API Web
```

L'app lit le document :
`projects/{projectId}/databases/{databaseId}/documents/vpn_clients/{installationId}`

---

## 6. Lancer le panel en local

```bash
cd SHIFU_VPN
npm install
npm run dev
```

Ouvrez http://localhost:3000 → connectez-vous avec un email listé dans `ADMIN_EMAILS`.

---

## 7. Activer un client

1. L'utilisateur ouvre **SHIFU VPN**, copie son **ID appareil** (ex. `SHIFU-XXXX-XXXX`)
2. Il vous l'envoie (WhatsApp +237654145540 ou Telegram https://t.me/SHIFU_VPN2)
3. Dans le panel :
   - **Ajouter un client** / coller l'ID
   - Renseigner host SSH, port, user, pass, payload, quota, date d'expiration
   - Status = **active**, locked = true
   - Enregistrer
4. Sur le téléphone : menu ⋮ → **Actualiser mon compte** (ou attendre le sync auto)
5. Le client appuie sur **START**

### Alternative : token manuel

Depuis le panel (ou un script), générez un token :

```
shifu://config/<BASE64_JSON>
```

JSON exemple :

```json
{
  "remark": "Serveur Douala",
  "sshHost": "vpn.example.com",
  "sshPort": 80,
  "udpgwPort": 7300,
  "sshUser": "user1",
  "sshPass": "pass1",
  "payload": "GET / HTTP/1.1[crlf]Host: [host][crlf][crlf]",
  "limit": 1,
  "locked": true,
  "expire_date": "2026-12-31",
  "dataQuotaBytes": 5368709120
}
```

L'utilisateur : menu ⋮ → **Importer le token admin** → coller → Importer.

---

## 8. Déployer le panel

```bash
npm run build
```

Le dossier `dist/` peut être déployé sur :

- **Firebase Hosting** : `firebase init hosting` puis `firebase deploy`
- Vercel / Netlify (pointez sur `dist`)
- Nginx sur un VPS

Ajoutez le domaine autorisé dans Firebase Authentication → Settings → Authorized domains.

---

## 9. Broadcast & mises à jour (optionnel)

- `public/broadcast.json` — changez `id` + `message`, commit/push → notif à tous
- `public/app-update.json` — incrémentez `currentVersion` pour proposer le téléchargement

Hébergez ces fichiers (GitHub raw ou votre CDN) et mettez à jour les URLs `_broadcastUrl` / `_updateUrl` dans `lib/main.dart`.

---

## 10. Checklist sécurité

- [ ] Emails admin limités
- [ ] Règles Firestore restrictives en écriture
- [ ] Clé API limitée par HTTP referrer / IP si possible
- [ ] Ne jamais committer de vrais mots de passe SSH de production dans le dépôt public
- [ ] Rotation régulière des comptes SSH

---

**Support SHIFU VPN**  
WhatsApp : +237654145540  
Telegram : https://t.me/SHIFU_VPN2
