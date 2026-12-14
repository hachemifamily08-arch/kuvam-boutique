# Boutique Kuvam Décorations : mise en ligne

La boutique tourne sur **Cloudflare Workers** (gratuit pour démarrer), avec une base **D1** pour les produits, les commandes et les réglages.

## Ce que contient le projet

| Fichier | Rôle |
|---|---|
| `src/worker.js` | Le serveur : commandes (prix recalculés côté serveur), tableau de bord, transporteurs, pixels côté serveur, landing pages `/p/...` |
| `public/index.html` | La boutique et le tableau de bord (`/#admin`) |
| `public/form.js` | Le formulaire de commande ajouté aux landing pages |
| `public/px.js` | Les pixels Meta, TikTok, Snapchat et Google |
| `wrangler.jsonc` | La configuration Cloudflare |

## Mise en ligne (une seule fois)

1. **Base de données.** Sur dash.cloudflare.com : *Stockage et bases de données › D1 › Créer*. Nommez-la `kuvam-boutique`. Copiez son identifiant (Database ID) et collez-le dans `wrangler.jsonc` à la place de `REMPLACER_PAR_ID_D1`.
2. **Code sur GitHub.** Mettez ce dossier dans un dépôt GitHub privé (par exemple `kuvam-boutique`).
3. **Créer le Worker.** *Workers et Pages › Créer › Importer un dépôt*, choisissez le dépôt, puis *Déployer*. Les tables de la base se créent toutes seules à la première visite.
4. **Mot de passe du tableau de bord.** Ouvrez `/#admin` : à la première visite, vous choisissez votre mot de passe (il est enregistré haché dans la base). Option : une variable secrète `ADMIN_PASSWORD` sur Cloudflare le remplace.
5. **Votre domaine.** Dans le Worker : *Paramètres › Domaines et itinéraires › Ajouter › Domaine personnalisé* : `kuvam-decoration.com`, puis la même chose pour `www.kuvam-decoration.com`.

Chaque modification envoyée sur GitHub est remise en ligne automatiquement.

## Premiers réglages (dans `kuvam-decoration.com/#admin`)

1. **Produits** : ajoutez vos produits et leurs photos.
2. **Tarifs livraison** : vos vrais tarifs par wilaya (les tarifs affichés au départ sont des exemples).
3. **Transporteurs** : collez vos clés API, cliquez « Tester la connexion », choisissez le transporteur par défaut.
4. **Pixels** : identifiants et jetons Meta, TikTok, Snapchat, Google.
5. **Landing pages** : créez une page par produit, avec l'adresse `/p/nom-de-la-page`.
6. **Réglages** : textes, téléphone, WhatsApp.

## Landing pages

- Collez le HTML complet de la page (ou chargez le fichier `.html`).
- **Formulaire en bas de page** : il est ajouté automatiquement avant la fin de la page.
- **Formulaire à un endroit précis** : écrivez `{{FORMULAIRE}}` dans votre HTML, à l'endroit voulu.
- Un bouton « Commander » de la page peut pointer vers `#commander` ou `#kuvam-form`.
- Couleur du bouton : ajoutez `style="--kv-accent:#c8643b"` autour du formulaire si besoin.
- Taille maximale d'une page : 1,8 Mo. Envoyez les images avec « Images pour vos pages », puis utilisez l'adresse obtenue, plutôt que des images intégrées au HTML.

## Pixels et Conversions API

- Événements envoyés depuis le navigateur : PageView, ViewContent, InitiateCheckout, Purchase (PlaceAnOrder sur TikTok).
- Si vous ajoutez les jetons Meta et TikTok, l'achat est **aussi** envoyé depuis le serveur, avec le même identifiant (le numéro de commande). Meta et TikTok ne le comptent donc qu'une fois.
- Pour tester : mettez le « code de test » de Meta ou de TikTok, passez une commande, vérifiez dans le Gestionnaire d'événements, puis **videz le code de test**.
- Dans chaque commande, la ligne « Pixels serveur » indique si l'envoi a réussi.

## Transporteurs : état des intégrations

| Transporteur | Envoi du colis | Étiquette | Suivi | Remarque |
|---|---|---|---|---|
| DHD et autres Ecotrack | Oui | Oui | Oui | DHD : https://platform.dhd-dz.com. Pour un autre transporteur Ecotrack, changez seulement l'adresse |
| Yalidine | Oui | Oui | Oui | Livraison au bureau : saisir le code du bureau (stop desk) |
| ZR Express | Oui | Non (espace ZR) | Oui | Ancienne API Procolis |
| Noest | Oui | Non (espace Noest) | Non | À valider avec un premier colis de test |
| Maystro | Oui | Oui | Oui | Demande l'ID de la commune ; à valider avec un premier colis de test |

Faites toujours **un premier colis de test** avec chaque transporteur. Si l'envoi échoue, le message d'erreur du transporteur s'affiche dans la commande.

## Sécurité

- Les clés API et les jetons des pixels sont enregistrés dans la base et ne sont jamais envoyés aux visiteurs.
- Les prix, les frais de livraison et les remises sont recalculés par le serveur : un client ne peut pas modifier son total.
- Une même commande envoyée deux fois en moins de 15 minutes n'est enregistrée qu'une fois.
