# Impression des étiquettes QZ Tray

- Accès : **Recettes des produits finis → Étiquettes**. Installer et démarrer QZ Tray sur le poste Windows 11 où l’imprimante Datamax-O’Neil I-4208 est installée.
- Accepter les demandes de QZ Tray : l’intégration utilise volontairement le mode non signé avec confirmation, pas l’impression silencieuse. Aucune clé privée n’est incluse. Ne pas désactiver la sécurité de QZ Tray ou du navigateur.
- Sur PC Windows comme sur Android, la connexion essaie d’abord **localhost** avec `qz.websocket.connect()` sans argument, puis, seulement si cette tentative échoue, l’adresse du PC `192.168.110.23` en WebSocket sécurisé, avec recherche des imprimantes Windows, choix explicite et quantité en copies. Une réussite confirme l’envoi à la file, pas la sortie physique du papier. Aucun renvoi automatique en cas d’erreur.
- Sur Android, la tentative localhost échoue forcément (rien n’écoute sur le téléphone) et l’application bascule aussitôt sur le PC Windows avec `wss://192.168.110.23:8181`. QZ Tray reste installé uniquement sur Windows, jamais sur Android. Il n’existe aucun repli HTTP/non chiffré.

## Configuration Windows pour Android

La procédure suit le déploiement « Print Server » officiel : https://qz.io/docs/print-server

1. Télécharger `/qz-tray/configurer-android.ps1` depuis le bloc **Impression depuis Android** de la fenêtre Étiquettes, puis l’exécuter en tant qu’administrateur sur le PC Windows. Ce script QZ Tray 2.2+ sauvegarde les fichiers de certificat repérés, exécute `qz-tray-console.exe certgen --hosts "localhost;192.168.110.23"` et autorise le TCP 8181 uniquement sur un profil réseau **Privé**, pour le **sous-réseau local**.
2. Le certificat couvre `localhost` et l’adresse du PC, car l’application tente d’abord localhost puis l’adresse du PC. Fermer complètement puis rouvrir QZ Tray après la génération, comme l’exige la documentation officielle.
3. Dans QZ Tray sur Windows, ouvrir **Advanced → Troubleshooting → Browse Shared Folder** et copier le nouveau `root-ca.crt` sur Android par un moyen de confiance. Ne copier ni publier aucune clé privée.
4. Sur Android, installer ce fichier comme **certificat d’autorité de certification** depuis les réglages de sécurité du téléphone (l’intitulé varie selon la marque). Installer uniquement le certificat provenant de ce PC. Ne pas activer l’option Chrome autorisant les origines non sécurisées.
5. Ouvrir le site habituel en HTTPS sur Android, puis **Recettes → Étiquettes → Connecter au PC Windows**. Sur le PC, accepter la demande d’accès QZ Tray pour le site. Sélectionner la Datamax et envoyer une étiquette d’essai.
6. En cas d’échec : vérifier que le téléphone et le PC sont sur le même Wi-Fi sans isolation des appareils, que le Wi-Fi Windows est **Privé**, que l’adresse du PC est toujours `192.168.110.23`, que QZ Tray est ouvert, puis contrôler le port 8181 et le certificat. Le message Android rappelle ces contrôles sans masquer l’erreur QZ d’origine.

Le certificat TLS `root-ca.crt` et l’autorisation de connexion QZ Tray sont deux éléments distincts : le premier sécurise le WebSocket ; la seconde autorise le site dans QZ Tray. Le mode non signé peut donc continuer à afficher une demande d’autorisation, y compris pour une demande venue d’Android.

## Données et modèle des étiquettes

- Nom et ingrédients viennent de la recette courante ; les emballages sont exclus. Les fiches d’autocontrôle sont lues seulement avec le droit existant, dans le PDV courant. La fiche de production est choisie explicitement ; correspondance par nom exact uniquement. Ses dates et son lot ne sont pas inventés. CTG réutilise son lot de production partagé.
- **Nouveau produit d’étiquette** permet à l’administrateur existant de créer ses produits et d’enregistrer leurs six informations dans `label_products`, séparément des recettes et des stocks. Les produits sont cloisonnés par PDV et leurs informations sont reprises automatiquement à la sélection. Le même formulaire permet de modifier puis réenregistrer un produit. Les dates et lots sont les valeurs enregistrées, à actualiser pour une nouvelle production ; aucune durée de conservation n’est inventée.
- Les allergènes proviennent des produits d’étiquette saisis par l’utilisateur, d’une ligne explicite `Allergènes : ...` dans les notes du produit de recette, ou d’une saisie validée dans le formulaire. Aucun allergène n’est déduit automatiquement du nom des ingrédients. Une DLC absente n’est pas calculée sans règle validée.
- Tous les champs sont nécessaires pour imprimer ; la DLC doit être au moins égale à la date de production.
- Le modèle HTML utilise le pilote Windows installé. Le modèle DPL est à fournir par l’utilisateur pour l’impression native Datamax. Variables disponibles : `{{nom}}`, `{{production}}`, `{{dlc}}`, `{{lot}}`, `{{ingredients}}`, `{{allergenes}}`. Dates affichées en français. En DPL, `\x02`/`\x03` représentent STX/ETX dans le modèle ; les caractères de commande sont neutralisés dans les valeurs substituées.
- Dimensions, marges, positions, densité et encodage du modèle sont laissés au pilote ou au modèle de l’utilisateur ; l’application ne définit aucune de ces options. Le modèle reste dans la session de cette fenêtre. Imprimer n’enregistre aucune modification ; le bouton d’enregistrement écrit seulement dans le catalogue indépendant des produits d’étiquette, jamais dans les recettes, stocks ou historiques.
- La vérification unitaire couvre les paramètres distants et la conservation exacte des paramètres PC. La connexion physique et l’impression Android → Windows → Datamax doivent être validées sur le matériel de l’utilisateur ; elles ne sont pas accessibles depuis l’environnement de développement.
