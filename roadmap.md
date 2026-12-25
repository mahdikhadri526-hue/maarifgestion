- [x] Autocontrôles : durées communes à tous les PDV, option administrateur uniquement ; quatre réglages existants conservés, refus réel non-admin vérifié, 21 tests réussis, affichage admin/manager et DLC commune vérifiés avec données simulées ; aucune ancienne DLC modifiée, non publié.
- [x] Groupes de planning : flèche afficher/masquer indépendante ; 19 tests réussis, groupes RH et postes Planning vérifiés, Ménage/Sécurité vérifiés avec collaborateurs simulés ; aucune sauvegarde, non publié.
- [x] Horaires du planning : plage compacte, saisie au toucher sans agrandir les lignes ; 9 tests réussis, ouverture/fermeture tactile et hauteur inchangée vérifiées dans RH avec Hassania, aucune donnée enregistrée, non publié.
- [x] Plannings : blanc/gris clair et menu Actions ; 25 tests réussis, navigation/reprise confirmée puis annulée et affichage lecture seule vérifiés dans Planning et RH, aucune donnée modifiée, non publié.
- [x] Tous les plannings : reprise confirmée de la semaine précédente, horaires et affectations conservés, droits respectés et jours déjà saisis préservés ; 22 tests réussis, confirmation/annulation et changement de semaine vérifiés dans RH connecté, aucune donnée réelle reprise, non publié.
- [x] Étiquettes : reconnexion automatique au PC Windows au moment d’imprimer (bouton actif même liaison coupée, imprimante conservée, aucun envoi si le PC reste injoignable) ; 30 tests réussis, non vérifié sur tablette/imprimante, non publié.
- [x] Paquet serveur du 21/11/2026 : version publiée sans RH, récapitulatif intégral depuis le 30/10, recettes/liaisons/regroupements inclus ; 118 tests ciblés, imports et conflits testés sur PostgreSQL local, installateur et connexion du paquet vérifiés ; aucun accès/installation sur le serveur réel, simulation obligatoire fournie.
# Roadmap
- [x] Corriger le glissement tactile : gestes légèrement diagonaux, courts ou posés acceptés ; zone tactile agrandie et geste horizontal réservé sans bloquer saisies/défilement vertical/tableaux. 16 tests réussis et reproduction puis correction vérifiées sur ordinateur/téléphone avec services simulés ; tablette réelle non testée, non publié.
- [x] Recherche dans les listes de collaborateurs/managers : mouvements, historique, stock, réquisitions, hebdo/transferts, autocontrôles/STUFFS, nettoyage, températures, étiquettes, réclamations, passation/caisse, technique, pointage et filtre RH. Listes du PDV, valeurs, droits et saisie libre préservés ; 145 tests réussis, Étiquettes et Passation vérifiées sur ordinateur/téléphone avec données simulées ; tablette réelle non vérifiée, non publié.
- [x] Photos Mise en place : Macarons préparés et Pâte à cornet sur fond blanc, remplaçables ; deux images chargées dans les boutons sur ordinateur/téléphone avec produits simulés, 49 tests réussis, durées et impression inchangées, non publié.
- [x] Passation PDV : écrit lu à l’ouverture individuelle, vocal lu au clic Écouter ; historique seul sans marquage, photos conservées et alerte actualisée. 30 tests et parcours ordinateur/téléphone avec services simulés vérifiés ; tablette réelle non vérifiée, non publié.
- [x] Navigation tactile entre tables principales : gauche = suivante, droite = précédente ; droits, saisies, fenêtres et défilement des tableaux préservés. 13 tests réussis et gestes tactiles ordinateur/téléphone vérifiés avec services simulés ; essai sur la tablette réelle non vérifié, non publié.
- [x] Réorganiser le Centre des anomalies : rubriques distinctes par table, lecture simple sur téléphone et détail de note à la demande ; filtres et ouverture contrôlés avec données simulées, calculs conservés, sans publication.
- [x] Coffre : choix libre Entrée/Sortie, nom et choix obligatoires ; 18 tests réussis, contrôle d’enregistrement appliqué en base sans réécrire les comptages ; essai sur tablette non vérifié, non publié.
- [x] Décoration : Cassate sicilienne reliée à N.F, lots propres au PDV uniquement sans repli Maarif ; validation refusée sans lot local ou avec un lot extérieur, 15 tests réussis, écran connecté non vérifié, non publié.
- [x] Pain de Savoie : ancienne photo enregistrée remplacée uniquement par la photo personnelle retouchée dans les 21 PDV ; relecture réelle et chargement de l’image dans le navigateur vérifiés, écran connecté non vérifié (session personnelle indisponible), aucun paramètre modifié, non publié.
- [x] Mise en place : paramètres d’étiquette indépendants par produit, base actuelle conservée et clé du même produit miroir réutilisée ; sauvegarde Miel isolée de Confiture et conservation des anciens réglages testées, 50 tests réussis, impression physique non vérifiée, non publié.
- [x] Étiquettes après reconnexion : aperçu/sauvegarde/impression attendent les réglages du PDV/compte/produit ; tous les réglages groupés sont récupérés avant le premier envoi. 48 tests réussis, rechargement avec délai vérifié dans le navigateur avec compte et services simulés ; aucune donnée réelle modifiée, impression physique et vraie reconnexion tablette non vérifiées, non publié.
- [x] Nouveau mouvement : recherche intégrée au choix du produit, filtrage et sélection vérifiés sur ordinateur et téléphone avec un compte d’essai ; aucun mouvement enregistré, règles de stock et droits inchangés, non publié.
- [x] Passation : rubrique accessible même sans accès au tableau de bord ; 19 tests réussis, ouverture du formulaire vérifiée sur ordinateur et téléphone dans Californie avec un compte temporaire, accès temporaires retirés ; données et droits existants conservés, sans publication.
- [x] Étiquettes Tartes : chaque produit conserve ses propres réglages et écritures libres, sans recopie vers les autres Tartes ; protection également appliquée à l’ancien enregistrement groupé pour les fenêtres déjà ouvertes, textes existants inchangés, synchronisation Maarif principal → Etiquettes conservée, non publié.
- [x] Températures conformes : boutons de recopie des min/max matériel ou produits vers les autres matériels du même PDV, positifs et négatifs séparés (congélateurs inclus), corrections individuelles avant enregistrement ; sans publication.
- [x] Températures négatives et positives : accepter les relevés plus froids que la borne basse ; seule la borne haute déclenche NC quand les deux bornes sont fixées, contrôles matériel/produits partagés, sans réécrire l’historique ni publier.
- [x] Étiquettes Mise en place : date de préparation du jour à la sélection et dans l’impression groupée, DLC recalculée selon la durée de chaque produit sans réécrire les dates enregistrées ; 54 tests réussis ; Jus de citron vérifié dans l’application avec un compte temporaire (préparation 14.12.2026, durée réelle 3 jours, DLC 17.12.2026), accès retiré ; impression physique non vérifiée, non publié.
- [x] Étiquettes : la case du nombre d’étiquettes est vide par défaut, sans 0 prérempli ; une case vide compte comme 0 et l’impression groupée reste inchangée ; 45 tests réussis, non publié.
- [x] Étiquettes Mise en place : ligne séparée Heure de préparation retirée des modèles HTML, heure après DLC et saisie conservées ; tests ciblés, sans publication.
- [x] Étiquettes : Jus de citron sec ajouté à Mise en place (5 jours) et photo Pain de Savoie remplacée par un gâteau rectangulaire sur blanc ; 52 tests réussis, photos et durée vérifiées dans l’application avec un compte temporaire, accès retirés, non publié.
- [x] Étiquettes : Pain de Savoie et Chocolat blanc ajoutés dans Mise en place du PDV Maarif avec conservation de 7 jours et photos sur blanc remplaçables ; 45 tests réussis, affichage vérifié avec compte temporaire, accès retirés, lots à renseigner, non publié.
- [x] Étiquettes : Jus de citron, Jus d’orange et Fruits Macédoine ajoutés à Mise en place du PDV Maarif avec conservation de 1 jour et photos sur blanc remplaçables ; 41 tests réussis, affichage vérifié avec compte temporaire, accès retirés, lots à renseigner, non publié.
- [x] Étiquettes : Café liégeois et Chocolat liégeois utilisent la nouvelle photo personnelle du 13/12 sur fond blanc ; deux photos chargées dans l’application avec un compte temporaire, accès retirés, textes inchangés, non publié.
- [x] Étiquettes : CAKE CITRON et CAKE MARBRÉ ajoutés à Mise en place du PDV Maarif principal avec conservation de 7 jours et photos sur fond blanc remplaçables ; 36 tests réussis, affichage et chargement vérifiés, non publié.
- [x] Étiquettes : photos du Café liégeois et du Chocolat liégeois remplacées par la version sur fond blanc ; chargement et affichage vérifiés dans l’application, textes et étiquettes inchangés, non publié.
- [x] Étiquettes : photo de la crème chantilly remplacée par la nouvelle photo fournie, détourée sur fond blanc ; 34 tests réussis et chargement vérifié dans l’application, non publié.
- [x] Étiquettes : CONFITURE et MIEL ajoutés à Mise en place du PDV Maarif principal avec conservation de 7 jours, photos sur fond blanc remplaçables ; 34 tests réussis, présence et chargement des images vérifiés dans l’application, non publié.
- [x] Étiquettes : photo de la crème chantilly ajoutée sur fond blanc, reliée au produit CREME CHANTILLY ; 20 tests réussis, non publié.
- [x] Étiquettes : collaborateur obligatoire avant impression normale ou de test ; refus sans choix, 12 tests réussis, impression physique non vérifiée, non publié.
- [x] Étiquettes : création d’un produit déplacée dans le menu Paramètres, absente de la première fenêtre ; 11 tests réussis, fenêtre vérifiée dans l’application avec un compte temporaire (0 bouton avant ouverture des paramètres, panneau ouvert), non publié.
- [x] Étiquettes : bouton de création regroupé en bas avec Paramètres ; collaborateur mis en évidence en bleu, affichage contrôlé sur téléphone avec un compte temporaire ; 10 tests réussis, droits de création inchangés, non publié.
- [x] Étiquettes : remise à zéro des quantités après l’envoi réussi de toute la sélection ; quantités conservées pendant l’envoi et en cas d’échec partiel, sans renvoi automatique ; 10 tests réussis, impression physique non vérifiée, non publié.
- [x] Étiquettes : toutes les quantités démarrent à zéro ; quantités positives sélectionnées automatiquement pour l’impression groupée, produits à zéro exclus, remise à zéro à la réouverture ; 9 tests réussis, impression physique non vérifiée, non publié.
- [x] Étiquettes : connexion QZ Tray automatique à l’ouverture, en arrière-plan sans bloquer les produits, avec secours manuel ; quantité par produit et sélection multiple imprimée avec les réglages propres à chaque catégorie ; 57 tests réussis, sélection ANANAS 2 + BISCUIT 3 vérifiée à l’écran avec un compte temporaire, connexion automatique observée ; impression physique non testée ici, sans publication.
- [x] Adresse QZ Tray Android adaptée au PC Windows 192.168.110.24 dans la connexion et le réglage Windows ; chemin localhost conservé, non publié. Test physique en attente du PC et du téléphone de l’utilisateur.
- [x] Étiquettes : photos personnelles Sirop blanc/Biscuit détourées sur blanc, illustrations et boutons Mise en place sur blanc ; remplacement conservé, 24 tests réussis, images contrôlées dans le navigateur sans session personnelle, non publié.
- [x] Étiquettes : 15 photos illustratives adaptées sur les boutons sans image, dont L’BASTA (glace entre deux gaufrettes) ; photos personnelles prioritaires et retrait conservé, 23 tests étiquettes réussis, compilation valide, affichage connecté non vérifié, non publié.
- [x] Paquet du 08/12 complété le 11/12, sans RH/Pointage/étiquettes : farine Pâte à crêpe et suggestions de lots des autocontrôles uniquement ; 9 tests, compilation isolée, empreintes et installateur sur faux dossier validés. Scripts de base/fonction de nettoyage inchangés ; ne pas rejouer la structure si le 08/12 est déjà installé. Livré sans publication ni accès au vrai serveur ; installation réelle non vérifiée.
- [x] Étiquettes MISE EN PLACE : la DLC affiche l’heure de préparation juste après la date (exemple 12.12.2026 à 15h30), la ligne Heure de préparation reprenant la même heure ; 47 tests réussis, aperçu et impression de test alignés, impression physique non vérifiée, non publié.
- [x] Étiquettes : catégories par PDV ajoutables, filtre et affectation enregistrée, 13 produits actuels classés dans Tartes en base ; catégorie exclue de l’aperçu et de l’impression, 41 tests réussis, impression physique non vérifiée, non publié.
- [x] Étiquettes : suppression confirmée des produits enregistrés, limitée au produit d’étiquette du PDV et aux comptes autorisés, sans toucher aux recettes ni aux stocks ; politique DELETE et droit base vérifiés, 11 tests réussis, non publié.
- [x] Étiquettes : liste déroulante des collaborateurs du PDV et code date du jour/initiales prénom+nom au format JJMM/INITIALES dans l’aperçu et l’impression (exemple confirmé 0912/EK) ; 47 tests d’étiquettes réussis, impression physique non vérifiée, non publié.
- [x] Étiquettes : police et taille indépendantes par ligne, aperçu immédiat et réglages conservés ; 33 tests réussis et parcours à l’écran avec service simulé vérifié, impression physique non vérifiée, non publié.
- [x] Étiquettes HTML : masquer séparément DLC/lot sans effacer les données, ajouter un logo personnel privé, régler sa largeur et sa position ; aperçu et relecture vérifiés avec services simulés, impression physique non vérifiable ici, sans publication.
- [x] Contrôle STUFF : ajout/suppression des horaires existants par PDV, historique accessible et conservé, gestion administrateur protégée ; tests ciblés réussis, non publié.
- [ ] Vérifier la gestion STUFF avec un compte connecté : session personnelle indisponible et compte temporaire refusé.
- [ ] QZ Tray Android via le PC Windows 192.168.110.22:8181 : connexion sécurisée distante sans modifier le chemin localhost sur PC, certificat localhost+IP et pare-feu privé documentés/scriptés ; validation réelle Android/Datamax subordonnée à l’exécution sur le PC et au téléphone de l’utilisateur.
- [x] Adresse QZ Tray Android portée à 192.168.110.22 (nouvelle adresse du PC Windows) dans la connexion et le test ; chemin localhost conservé, aucun réglage d’étiquette touché, non publié. Certificat root-ca.crt à régénérer pour localhost + 192.168.110.22 et à réinstaller sur chaque téléphone.
- [x] Impression étiquettes : connexion locale QZ Tray sécurisée avec confirmation, imprimantes Windows, copies, recettes et fiches production ; sans dimensions/marges/positions imposées, 21 tests ciblés réussis et compilation valide.
- [x] Préremplissage des allergènes à partir des informations de produits créés par l’utilisateur ; aucune déduction alimentaire automatique.
- [ ] Vérification connectée et physique QZ Tray/Datamax I-4208 : session personnelle indisponible, compte temporaire refusé et poste Windows 11 inaccessible ici ; parcours formulaire/envoi vérifié avec services simulés seulement.
- [x] Fiabiliser le chargement des permissions après connexion et l’actualisation sans verrouillage transitoire ; sauvegarde des cases contrôlée et rôle/permissions enregistrés ensemble. 18 tests réussis, compilation valide.
- [x] Appliquer le choix confirmé : refus individuels explicites prioritaires, autres droits hérités du PDV ; interface et contrôles en base alignés, droits hérités signalés « PDV » dans les permissions utilisateurs. Aucun droit enregistré ni donnée métier réécrit.
- [ ] Vérifier le parcours des permissions connecté : compte temporaire refusé ; test SQL de l’enregistrement bloqué par les droits du compte de vérification, transaction annulée.
- [x] Ajouter/retirer/restaurer des suivis indépendants par PDV au format Tartes, articles administrables ; création, saisie 10/7 et sortie 3, relecture après actualisation, retrait/restauration conservant les relevés et téléphone vérifiés avec l’admin ; 39 tests réussis, données de test retirées, non publié.
- [x] Ajouter des sites persistants dans Mouvement → Transfert : ajout admin protégé, liste partagée, destinations existantes conservées ; 3 tests réussis, ajout/relecture après actualisation vérifiés avec le compte admin sans mouvement, site temporaire retiré ; non publié.
- [x] Paquet serveur du 22/11/2026 livré : suppression protégée produits finis, déplacement Ventes, stock de départ toujours modifiable ; sans RH/source/import de données, 38 tests et PostgreSQL isolé validés, conservation des lignes et installateur testés, connexion ordinateur/mobile vérifiée. Installation et parcours connectés du vrai serveur non vérifiés ; technicien doit tester sur copie avec sauvegarde.
- [x] Garder le crayon actif Alimentaire/Emballage, dont Bac 2,5, dans tous les filtres, même après la première saisie ; corrections protégées par PDV et permissions, mouvements conservés. Vérification connectée refusée.
- [x] Ajouter le stock initial total de départ pour Alimentaire/Emballage en filtre Jour : saisie unique par PDV/article, droits edit_remaining_stock, date/opérateur, report post-départ sans réécrire mouvements ni recettes ; 62 tests réussis, compilation valide, aucune quantité existante modifiée, non publié.
- [ ] Vérifier la première saisie et sa relecture dans Stock restant connecté : aucune session personnelle disponible et compte temporaire refusé ; contrôle connecté bloqué.
- [x] Ajouter le déplacement haut/bas des produits dans Ventes des écarts ingrédients ; ordre conservé sur cet appareil par PDV, 16 tests réussis et déplacement/actualisation vérifiés connecté sans modifier les ventes ni calculs ; non publié.
- [x] Alléger Suivi hebdo/Tartes : ne construire que le tableau actif et indexer les entrées sans reparcourir l’historique par case ; 48 tests réussis, PDV principal connecté vérifié (56 articles, changements d’onglet 0,21–0,57 s, saisie 0,5 s), grand écran/téléphone contrôlés, aucune donnée enregistrée ni publication.
- [x] Ajouter Panachés de Tartes au détail et aux stocks GLACE à 0,750 kg/bac ; entrées et sorties toujours à zéro, seuls les stocks initial et final sont affichés ; saisies existantes confirmées en lecture seule, données intactes, sans publication.
- [ ] Vérifier Panachés dans Stock restant connecté : aucune session ne correspond au compte demandeur ; vérification à l’écran indisponible sans sa connexion.
- [x] Retirer Inventaire des menus et des permissions proposées, conserver les données et le catalogue partagé, sans publication.
- [x] Relier Recettes aux permissions effectives ; séparer edit_stock/edit_remaining_stock, respecter les cases individuelles décochées et les refus PDV, protéger les régularisations et la mise en place en base ; 17 tests ciblés réussis, aucune quantité ou recette modifiée, sans publication.
- [ ] Vérifier les permissions Recettes/Stock restant dans l’aperçu connecté : session personnelle indisponible et création du compte temporaire refusée ; attendre une connexion dans l’aperçu.
- [x] Conserver les trois décimales du Kg/bac (Nougat 3,727) dans le détail Stock restant ; 3727 g confirmés en base, 15 tests valident les conversions stock/écarts, aucune saisie modifiée, non publié ; contrôle connecté bloqué par la session indisponible ci-dessous.
- [x] Répercuter les Kg/bac enregistrés sur tous les parfums d’Écarts glace et actualiser les poids partagés et les caches stock ; préserver les quantités et les doses des ventes, tests ciblés réussis, non publié.
- [ ] Vérifier les changements de Kg/bac dans les tables connectées : compte temporaire de vérification refusé et session du demandeur indisponible.
- [x] Répercuter les retraits d’articles dans Stock restant et les écarts (glace/ingrédients), uniquement à l’affichage ; 26 tests réussis, article « sans sucre » déjà retiré vérifié dans les trois tables avec le compte admin ; données et calculs conservés, non publié.
- [x] Ajouter/supprimer/restaurer les articles Glaces, Fruits, Nettoyants et Tartes par PDV depuis le compte admin ; 14 tests réussis, ajout/rechargement/retrait/restauration et isolation avec Almaz vérifiés dans l’aperçu admin, article temporaire retiré ; historique intact, non publié.
- [x] Partager recettes et produits finis en consultation, réserver la gestion des recettes/produits/regroupements à khadri1982@gmail.com ; protections restrictives en base et actualisation partagée, 29 tests réussis, aucune donnée réécrite, non publié.
- [ ] Vérifier le partage entre comptes dans l’aperçu connecté : aucune session du demandeur disponible ; connexion dans l’aperçu nécessaire.
- [x] Partager les définitions de regroupements entre tous les PDV, gestion exclusivement admin ; identifiants et stocks PDV conservés, 21 tests réussis et politiques vérifiées, non publié ; contrôle connecté restant ci-dessus.
- [x] Verrouiller MEP g/directe au jour de comptage et isoler les saisies par PDV/semaine ; anciennes valeurs conservées sans report automatique, tests ciblés validés, non publié.
- [ ] Confirmer Bac 2,5 dans le compte connecté : aucune session automatique ne correspond au demandeur ; connexion dans l’aperçu nécessaire.
- [x] Corriger l’affichage immédiat de MEP pièces + MEP directement en pièces pour les emballages, même hors dimanche ; conserver la somme hebdomadaire après rechargement, 17 tests réussis, non publié.
- [x] Ajouter MEP directement en pièces après MEP (pièces) pour les emballages ; enregistrer leur somme en stock mise en place sans réécrire les saisies existantes ; 7 tests réussis, compilation valide, non publié.
- [ ] Vérifier la nouvelle saisie emballage dans le compte connecté : aucune session automatique ne correspond au demandeur ; connexion dans l’aperçu nécessaire.
- [x] Corriger les totaux Réf. de Nutella/Nestlé, Nespresso et Thé aromatisé avec la somme des conversions sources, partagée avec les regroupements personnalisés et le détail réel ; 27 tests réussis, compilation valide, données inchangées, non publié.
- [ ] Confirmer Nutella et les totaux Réf. dans le compte connecté : aucun compte ne correspond au demandeur pour ouvrir une session automatique ; attendre sa connexion dans l’aperçu.
- [x] Ajouter Écarts ingrédients et rendre les ajouts récents Stock restant / mise en place / regroupements / produits finis explicites dans la liste partagée des permissions utilisateurs et PDV, en conservant les clés et accès existants.
- [x] Laisser la saisie mise en place toujours déverrouillée en filtre Jour, sans changer les autorisations, les dates de comptage ni les cumuls de période.
- [x] Appliquer la saisie mise en place le dimanche ou le dernier jour du mois, rétablir le verrouillage hors comptage et aligner les totaux de période ; 38 tests réussis, compilation valide, aucune saisie modifiée, non publié.
- [ ] Vérifier visuellement le nouveau jour de saisie dans le compte connecté : aucune session ne correspond au demandeur ; attendre sa connexion dans l’aperçu.
- [x] Corriger le cumul de mise en place dans l’utilisation réelle et son détail pour les périodes, notamment Bande PP en août (20) ; 46 tests réussis, compilation valide, aucune saisie modifiée, non publié.
- [ ] Confirmer le détail réel de Bande PP en août dans le compte connecté : aucune session ne correspond au demandeur ; attendre sa connexion dans l’aperçu.
- [x] Corriger les utilisations réelles des regroupements : somme des Sorties total Réf. de chaque source, mêmes conversions et repli du regroupement que Stock restant ; aucun remplacement par les sorties natives sans conversion.
- [ ] Vérifier cette comparaison dans le compte connecté : aucune session automatique ne correspond au demandeur ; connexion dans l’aperçu nécessaire.
- [x] Ajouter des regroupements personnalisés dans Stock restant par PDV, sélection de produits de même unité, détails et somme des calculs sources ; sources inchangées.
- [x] Exporter les références sélectionnées vers les choix Recettes et les utilisations réelles des Écarts ingrédients ; 45 tests réussis, compilation valide, non publié.
- [ ] Vérifier la création, la sauvegarde après actualisation et l’export dans le compte connecté : aperçu sur la connexion, aucune session du demandeur disponible ; attendre sa connexion.
- [x] Ajouter au clic sur un ingrédient le détail théorique par produit, catégorie, ventes et dose de recette ; 21 tests réussis, calculs et données inchangés, compilation valide, non publié.
- [ ] Vérifier le clic et le détail théorique dans le compte connecté : aperçu sur la connexion et ouverture automatique indisponible pour le demandeur ; attendre sa connexion.
- [x] Corriger les chiffres GLACE avec le calcul quotidien partagé : stocks par parfum, lots cumulés, comptage du lendemain et report du dernier stock ; détail bacs/kg, grammage et dates ajouté ; 40 tests réussis, compilation valide, aucune saisie modifiée, non publié.
- [ ] Vérifier les chiffres et le détail GLACE dans le compte connecté : aperçu sur la connexion, aucune session automatique pour le demandeur ; attendre sa connexion.
- [x] Fiabiliser la sauvegarde des conversions/unités Réf. : requêtes désormais exécutées et contrôlées, saisies successives ordonnées, échecs conservés localement pour réessai ; 101 anciennes références présentes en base, aucune nouvelle saisie retrouvée en base, 17 tests réussis, non publié ; stocks inchangés.
- [ ] Confirmer sauvegarde/actualisation des conversions connecté et récupération éventuelle sur l’appareil de saisie : session du demandeur indisponible et stockage de son navigateur inaccessible ; attendre sa connexion dans l’aperçu.
- [x] Corriger la relecture des unités de Stock restant après actualisation, notamment Crème chantilly : LITRE confirmé en base, priorité aux unités sauvegardées et modification des unités agrégées autorisée sans déverrouiller les quantités ; 28 tests réussis, compilation valide, non publié.
- [ ] Confirmer visuellement la sauvegarde/relecture de Crème chantilly dans l’aperçu connecté : aperçu sur la connexion, aucune session ne correspond au demandeur ; attendre sa connexion.
- [x] Reprendre dans Écarts matières les unités natives déjà enregistrées des tartes/fruits lorsqu’il n’existe pas de conversion Réf. ; unités Pièce des tartes confirmées en lecture seule, 25 tests réussis et compilation valide, saisies préservées, non publié. Contrôle connecté couvert par la tâche de vérification des unités ci-dessous.
- [x] Aligner l’unité affichée de l’utilisation réelle sur Sorties total Réf., sans modifier quantités ni calculs ; 24 tests réussis et compilation valide, non publié.
- [ ] Vérifier les unités réelles dans Écarts matières connecté : aperçu sur la connexion et session automatique indisponible pour le demandeur ; attendre sa connexion.
- [x] Appliquer le chaînage quotidien du dernier Stock total aux catégories Tartes, Fruits, Glaces, Crème fraîche et Nettoyants ; 41 tests réussis et compilation valide, aucune saisie modifiée, non publié.
- [ ] Vérifier le report des totaux de ces catégories dans l’aperçu connecté : session du demandeur indisponible ; attendre sa connexion.
- [x] Ajouter le choix d'unité des articles Tartes, Fruits, Glaces, Crème fraîche et Nettoyants via les réglages stock existants du PDV ; quantités natives et calculs conservés, 34 tests réussis, compilation valide, non publié.
- [ ] Vérifier l'enregistrement/relecture d'une unité dans Stock restant connecté : session du demandeur indisponible ; attendre sa connexion dans l'aperçu.
- [x] Harmoniser les colonnes Stock restant de Tartes, Fruits, Glaces, Crème fraîche et Nettoyants avec Alimentaire/Emballage : conversions Réf., mise en place et totaux avec identifiants existants ; 34 tests réussis, compilation valide, données et commandes inchangées, non publié.
- [ ] Vérifier les nouvelles colonnes dans Stock restant connecté : aucune session ne correspond au demandeur ; attendre sa connexion dans l’aperçu.
- [x] Sorties matières : 105 références stock couvertes, regroupements hebdomadaires inclus, sorties sans recette visibles et conversions absentes signalées ; 36 tests réussis, aperçu connecté et mobile vérifiés, octobre comparé au Stock restant (Café 45, Sidi Ali 4 476, Macaron 610) ; saisies inchangées, non publié.
- [x] Regrouper les doublons des écarts matières par référence sans additionner les unités incompatibles ; Nespresso, Thé aromatisé et Nutella/Nestlé caramel proposés depuis Stock restant dans Recettes ; 20 tests réussis, trois choix et Amd.Crml unique vérifiés dans l’aperçu admin, aucune donnée réécrite, non publié.
- [x] Corriger le signe des sorties dans Stock total : café Brésil 7 + 0 et sorties total −8 donne −1 ; 15 tests réussis, compilation valide, saisies et sorties affichées conservées, non publié. Vérification connectée bloquée : aucun compte ne correspond au demandeur pour ouvrir une session automatique.
- [x] Appliquer Stock total = Stock initial total + Entrées - Sorties total et Sorties total = Sorties - Stock mise en place ; 32 tests réussis et compilation valide, aucune saisie modifiée, non publié.
- [ ] Vérifier les nouvelles formules dans Stock restant connecté : session automatique impossible pour le demandeur ; attendre sa connexion à l’aperçu.
- [x] Synchroniser les liaisons ingrédients vers Stock restant à l’enregistrement dans toutes les recettes courantes ; 17 tests réussis, quatre catégories vérifiées dans l’aperçu connecté, quantités/unités et version historique préservées, recettes temporaires supprimées, compilation valide, non publié.
- [x] Corriger les liens recettes Tartes/Fruits/Crème fraîche vers les références du Stock restant et ses agrégats par période ; anciens liens compatibles, sorties natives sans conversion inventée, choix Unité stock pour les lignes sans unité, 33 tests réussis et compilation valide ; aucune donnée modifiée ni publication.
- [ ] Vérifier les nouveaux liens et les écarts dans une recette de l’aperçu connecté : aperçu déconnecté et aucune session disponible pour le demandeur ; attendre sa connexion. Les unités kg/pièce doivent correspondre aux unités réelles du stock pour calculer un écart.
- [x] Ajouter Analyse des écarts matières : période et ventes sauvegardées par PDV, recettes courantes et sorties total Réf. ; 13 tests réussis, saisie/relecture et octobre (Sidi Ali 4 476) vérifiés dans l’aperçu connecté, test retiré ; liaisons absentes/unités incompatibles signalées sans inventer de correspondances, sans import Excel ni changement des modules actuels, non publié.
- [x] Ajouter les conversions Réf. de Sorties total, Stock mise en place et Stock total ; 29 tests réussis et conversions vérifiées sur 99 produits dans l’aperçu connecté ; données et calculs inchangés, non publié.
- [x] Recettes Excel : 133 recettes / 911 ingrédients importés et relus à l’identique (59 Sur place, 51 Emporter, 13 Tartes, 10 Autres) ; quatre produits manquants ajoutés, anciennes versions conservées, doses en unités d’achat sans conversion supposée, préparations non identifiées gardées avec leur nom exact ; quatre fiches vérifiées dans l’aperçu connecté, deux tests réussis, aucune publication. L’ancienne fiche hors fichier « PRIX TTC » reste conservée.
- [x] Séparer le planning par postes renseignés dans RH, uniquement pour les employés présents dans le périmètre du PDV ; données et droits inchangés, 8 tests réussis, compilation valide, sans publication.
- [ ] Vérifier le planning par poste dans l’aperçu connecté : session absente et connexion automatique au compte demandeur impossible ; attendre sa reconnexion.
- [x] Vidéos : chargement réel ~0,9 s, signalement ~0,2–0,3 s, relecture du tableau et lecture WebM vérifiées ; ancienne vidéo 8,2 Mo conservée à l’identique (empreinte vérifiée), fiche réduite de 10,9 Mo à 71 caractères ; miniatures sans préchargement, 16 tests réussis, cinq signalements de test supprimés. Lecture MP4 historique non vérifiable dans Chromium sans codec H264 ; aucune publication ni paquet préparé.
- [ ] Notifications Android du responsable technique à chaque signalement, site fermé : connexion Firebase non autorisée ; attendre le choix de l’utilisateur avant toute intégration.
- [x] Photos des réclamations dans la même ligne du PDF, miniatures cliquables vers une page agrandie avec retour ; trois photos réelles vérifiées, quatre pages inspectées sans chevauchement ni coupure, liens internes contrôlés, aucune donnée modifiée, sans publication ni paquet préparé.
- [x] Masquer les produits inactifs dans les tableaux par PDV (historique, stock, commande, réquisition, lots, rapports et inventaire) sans changer les données ni calculs ; masquage vérifié dans l’aperçu connecté, réactivation restaure l’affichage, données et autres PDV inchangés, 31 tests réussis ; non publié.
- [x] Ajouter Actif/Inactif dans Stock Initial → Produits par PDV : désactivation, persistance et réactivation testées avec le compte admin ; stocks, lots, mouvements, réquisitions et autres PDV inchangés, 32 tests réussis ; sans publication ni fichier préparé.
- [x] Corriger les sorties de Stock restant issues du Suivi hebdo : contexte du lendemain conservé, lots cumulés et articles indépendants ; 27 tests réussis, cornets/fruits/glaces/crème et cumul mensuel vérifiés avec le compte admin du PDV principal ; aucune saisie modifiée ni publication.
- [x] Ajouter la suppression confirmée des conditionnements existants pour l’administrateur ; paquet/carton désactivés sans effacer les conversions, produits et historique conservés ; neuf tests réussis, sans publication.
- [x] Séparer Fruits de Tartes dans Stock restant et Calcul de la commande ; données et formules inchangées, trois tests réussis, sans publication.
- [ ] Vérifier Fruits dans les deux tableaux de l’aperçu connecté : session absente et renouvellement automatique indisponible ; attendre une reconnexion de l’utilisateur.
- [x] Ajouter la modification administrateur des formats existants (paquet/carton et formats ajoutés), conserver les identifiants et l’historique ; sept tests réussis, protections en base confirmées, sans publication.
- [ ] Vérifier l’enregistrement et la suppression des conditionnements dans l’aperçu : session expirée, renouvellement automatique indisponible ; attendre une reconnexion de l’utilisateur.
- [x] Séparer les six fruits du suivi Tartes dans un suivi Fruits ; données et sources de commande conservées, calculs testés et deux vues vérifiées sur grand écran et téléphone, sans publication.
- [x] Signalement matériel : choix du traitement (responsable technique ou manager du PDV) ; le responsable choisi suit les mêmes étapes (intervenant, délai, suivi, validation), le manager confirme la réparation, le responsable technique garde l'accès à tous les dossiers ; fonctionnement actuel préservé, tests et affichage vérifiés.
- [x] Ajouter et sécuriser la rectification des deadlines (avancer ou repousser la date) uniquement pour le responsable technique ; deux corrections vérifiées avec son compte et historique conservé, intervention temporaire supprimée.
- [x] Corriger le transfert des numéros de lot cornets/tulipes/gaufrettes vers le suivi hebdo Tartes ; 12 lots manquants rétablis, tests et affichage vérifiés, autres fonctions inchangées.
- [ ] Remplacer le pointage facial par empreinte sur la tablette Samsung Galaxy Tab A11+ : bloqué par l'absence de lecteur d'empreintes compatible identifié ; préserver le pointage existant en attendant.
- [x] Alléger les répétitions de la table RH, sans changer les données ni les calculs, et vérifier la lecture.
- [x] Compléter et vérifier la mise à jour serveur du 17/10 avec les vrais fichiers audio de bienvenue, sans toucher aux données, au scan ni aux guides vocaux.
- [x] Corriger les fiches pâte : DLC, œuf sans lot et validation manager différée avec alerte.
- [x] Reconnaître le format 2007cgng/26 uniquement pour le FIFO glace et vérifier les calculs.
- [x] Séparer les validations manager/qualité du nettoyage, ajouter et vérifier la conformité qualité à droite.
- [x] Créer une présentation PowerPoint française des seules rubriques publiées, avec objectifs, éléments et captures.
- [x] Créer et vérifier la version arabe de la même présentation.
- [x] Aligner les tableaux Café Dubois et Sidi Ali sur la structure de l’écart glace, sans changer les calculs existants.

- [x] Utiliser uniquement les cinq premières secondes de la musique fournie, une seule fois pendant l’introduction.

- [x] Afficher les photos de connexion en plein écran et remplacer la signature Oliveri par une voix masculine plus mûre.

- [x] Prolonger la dernière photo et le message de bienvenue ; jouer une introduction musicale douce pendant les photos, sans couvrir la voix off.

- [x] Permettre à l’admin principal d’ajouter, réordonner et retirer plusieurs photos affichées après le logo et le message de bienvenue, uniquement après connexion.
- [x] Afficher le logo Oliveri puis le message de bienvenue pendant environ 2 secondes après une connexion réussie, avant l'accès habituel.
- [x] Uniformiser le titre de chaque rubrique avec le logo Oliveri à gauche, sauf la caméra plein écran du pointage.
- [x] Afficher le logo sur les pages sans en-tête commun (mode kiosque, choix du PDV et page introuvable), sans perturber la caméra de pointage.
- [x] Planning managers : liste d'affectation avec 3 choix par PDV (Nom du PDV / Nom du PDV — Matin / Nom du PDV — Après-midi), pour tous les PDV.
- [x] Ajouter une aide vocale enregistrée par l’administrateur principal à chaque rubrique interne, écoutable par tous.
- [x] Ajouter les explications vocales aux cinq fiches du suivi hebdomadaire et aux transferts.
- [x] Appliquer les règles RH validées (fêtes, absences protégées, pointage corrigé tracé, congés, récupérations, compteur heures, récapitulatif mensuel).
- [x] Dépasser la question des dépassements managers dans le compteur : on garde le comportement actuel (non comptés).
- [x] Dépasser la question de l'indicateur 48 h/semaine : on ne l'affiche pas.
- [x] Retirer le bloc « Compteur d'heures supplémentaires » des rapports RH (la colonne H. sup. du tableau suffit) ; garder l'alerte plafond 80 h/an.

- [x] Catégories Stock initial : ajout, renommage, retrait/restauration par PDV, affectation produits du même type, synchronisation Stock restant/Commande/Mouvements/Historiques et alertes ; données opérationnelles préservées, 62 tests réussis, non publié.
- [ ] Vérifier les catégories dans le compte administrateur connecté : session personnelle indisponible et création du compte de test refusée.
- [x] Création et modification de produits d’étiquette avec nom, production, DLC, lot, ingrédients et allergènes enregistrés par PDV dans un catalogue indépendant ; préremplissage à la sélection, droits de gestion recettes réutilisés, recettes/stocks/historiques inchangés, tests de saisie et relecture simulée réussis.
- [x] Passation du PDV en haut du tableau de bord : écrite ou vocale, manager du PDV, date/heure, audio privé supprimé après 15 jours en conservant les informations de la passation ; droits manager/admin, 7 tests, enregistrement/relecture, téléphone et nettoyage réel vérifiés, données de test supprimées, non publié.
- [x] Connexion QZ Tray : localhost d'abord (qz.websocket.connect() sans argument), puis l'adresse du PC 192.168.110.23 en WebSocket sécurisé si localhost échoue ; sans certificat ni signature, impression Datamax inchangée.
- [x] Liste déroulante des produits d’étiquette : uniquement les produits enregistrés ; les autres produits ne sont plus proposés, aperçu et impression conservés.
- [x] Passation du PDV : bouton « Nouvelle passation » visible pour tous les comptes rattachés au PDV (politiques base élargies, migration 0078), chaque PDV ne voyant que ses propres passations ; nom du manager écrit à la main si la liste du PDV est vide ; 16 tests, non publié.
- [x] Températures : plages conformes par matériel et par PDV fixées par l’admin (matériel + produits), NC automatique hors plage, température des produits saisie en cas de NC, historique et PDF complétés ; essai réel fait sans enregistrer de relevé, non publié.
- [x] Températures conformes : accepter les bornes minimales/maximales saisies dans l’ordre inverse et les remettre automatiquement dans l’ordre numérique ; enregistrement et réouverture vérifiés dans l’application, données d’essai retirées, non publié.
- [x] Températures : refuser l’enregistrement individuel ou groupé d’un relevé NC sans température des produits numérique, avant toute écriture ; conserver les relevés conformes sans température produit ; 8 tests réussis, vérification connectée indisponible pendant la maintenance, non publié.
- [x] Rétablir les listes d’étiquettes Tartes et Mise en place dans tous les PDV hors Maarif principal par recopie indépendante des produits et catégories ; 13 Tartes et 30 Mise en place vérifiés dans chaque PDV, affichage réel contrôlé dans Californie, accès d’essai retirés, non publié.
- [x] Ajouter les photos personnelles sur fond blanc d’Amande caramélisé, Orange confit et Bigarreaux, puis créer les illustrations sur fond blanc de Pâte à crêpe et Pâte à gauffre ; 35 produits Mise en place avec image chargée vérifiés dans l’application, 49 contrôles réussis, accès d’essai retirés, non publié.
- [x] Étiquettes : le PDV « Etiquettes » suit automatiquement Maarif principal (produits, catégories, logo, mise en page) à chaque enregistrement ; création, modification et suppression vérifiées en base avec un produit d’essai retiré, non vérifié sur la tablette, non publié.
- [x] Étiquettes : paramètres masqués derrière le code du pointage, redemandé à chaque ouverture ; mauvais code refusé, 15 contrôles réussis, non publié.

- [x] Table Étiquettes séparée des recettes, paramètres et impressions réutilisés sans modification ; 51 tests réussis et navigation vérifiée avec compte temporaire et données simulées, aucune sauvegarde ; impression physique non vérifiée, non publié.

- [x] Autocontrôles : durées par type de fiche et PDV, prochaines DLC calculées sans recalcul historique ; 20 tests réussis et réglages vérifiés dans l’aperçu avec un compte temporaire et réponses simulées ; enregistrement réel sur les appareils non vérifié, non publié.

- [x] Étiquettes : deuxième imprimante iDPRT (Wi-Fi) par la fenêtre d’impression de la tablette, mêmes étiquettes et mises en page, Datamax inchangée ; 39 contrôles réussis, essai réel sur tablette à faire, non publié.
- iDPRT iE4P (58 × 40 mm, 192.168.110.95) : impression via le PC Windows — en attente du « OK » de l’utilisateur.

- [x] Autocontrôles pâtes et Cornet/Tulipe/Gaufrette : unités par ingrédient administrables et communes à tous les PDV ; unité conservée dans les nouvelles fiches et leur historique/PDF, anciens lots et quantités inchangés ; politiques administrateur vérifiées, 27 tests ciblés réussis ; parcours réel entre tablettes non vérifié, non publié.

- [x] Volet existant déplacé dans la table Passation, retiré du tableau de bord ; données, fonctions et accès PDV conservés, 19 tests réussis (navigation, absence de doublon, écrit/vocal et historique), compilation valide ; parcours sur tablette réelle non vérifié, non publié.

- [x] Passation du fond de roulement : comptage 1/2/5/10/20/50, grands billets en montant total (choix utilisateur encore ouvert), deux managers, crédits avec désignation obligatoire, historique par PDV et écriture manager/admin protégée ; 29 tests réussis, sauvegarde réelle et relecture après actualisation avec compte temporaire vérifiées, affichage mobile vérifié ; données de test et accès temporaires retirés, passations existantes conservées, non publié.

- [x] Coffre : arrivée et sortie distinctes chaque jour, un comptage de chaque par PDV ; anciennes passations conservées, 16 tests réussis, structure et protection des doublons vérifiées en base ; parcours tablette réel non vérifié, non publié.

- [x] Coffre : première saisie entrée, deuxième sortie automatiques sans choix manuel ; bleu/vert et totaux contrastés, 20 tests réussis, ordinateur/téléphone vérifiés avec compte temporaire et données simulées ; aucun comptage réel créé, non publié.

- [x] Passations : filtre par jour dans les deux historiques et effacement du filtre ; requêtes filtrées avant pagination, tests ciblés réussis et affichage téléphone vérifié avec compte/données d’essai ; aucune passation réelle modifiée, non publié.

- [x] Coffre : option admin par PDV « deux caisses » (Emporter / Salle), Entrée et Sortie par caisse ; 33 tests réussis, affichage téléphone vérifié avec données simulées ; enregistrement réel à deux caisses non vérifié, non publié.

- [x] Coffre : option Salle/Emporter retirée, coffre unique Entrée/Sortie ; anciens comptages conservés, 26 tests réussis et écran téléphone vérifié avec compte/données d’essai, aucun comptage réel créé, non publié.

- [x] Coffre : plusieurs passations par jour, y compris du même type ; 25 tests réussis, quatre enregistrements réels et relecture après actualisation vérifiés avec un compte temporaire, données et accès d’essai retirés ; nom/choix obligatoires et droits conservés, non publié.

- [x] Passations : managers ajoutés depuis Listes de noms disponibles dans les deux champs au clic ; 23 tests réussis, ajout réel dans Californie et apparition sur un deuxième écran téléphone vérifiés, noms et droits temporaires retirés ; isolation PDV conservée, non publié.

- [x] Passation caisse : troisième choix indépendant, mêmes comptages que le coffre et liste caissiers admin par PDV ; 36 tests réussis, ajout admin et trois saisies réelles vérifiés, historique séparé du coffre, affichage téléphone et refus réel d’ajout opérateur vérifiés ; données d’essai retirées, non publié.

- [x] Passation caisse : Matin/Intermédiaire/Soir et Fond de caisse ; 38 tests réussis, trois enregistrements réels et historique vérifiés avec compte d’essai puis supprimés, coffre inchangé, non publié.

- [x] Coffre : boutons Comptage 1/2 et comptages supplémentaires configurables par PDV uniquement par admin ; 33 tests réussis ; ajout, sauvegarde et retrait testés sur téléphone avec compte d’essai, refus opérateur vérifié, données et accès d’essai retirés, historique conservé, non publié.

- [x] Noms libres et choix ajoutables/retirables/restaurables par admin pour coffre et caisse ; 31 tests réussis, renommage et sauvegarde des deux parcours vérifiés sur téléphone avec compte d’essai, nom historique conservé, données d’essai retirées, non publié.

- [x] Commandes clients/traiteurs : saisie et modification par PDV, produits/quantités, livraison/paiement et alerte du jour de récupération sur le tableau de bord ; 22 tests réussis, sauvegarde et relecture réelles, alerte puis retrait après livraison, téléphone et refus réel de modification lecteur vérifiés avec compte d’essai ; données et accès temporaires retirés, non publié.

- [x] Commandes : choix Livraison/Récupération sur place enregistré, statuts Livré/Récupéré adaptés sans changer paiement/alerte ; 25 tests réussis, sauvegarde des deux modes et relecture après actualisation vérifiées avec compte temporaire, téléphone contrôlé, non publié.
- [x] Commandes : filtre par date de récupération retiré du haut de la page ; 25 tests réussis, alerte du tableau de bord ouvrant la liste complète vérifiée avec un compte d'essai, données d'essai supprimées, non publié.

- [x] Commandes : cases obligatoires avant enregistrement, noms/téléphones rappelés depuis les commandes du PDV par type ; 41 tests réussis et blocage de chaque case/sélection client et traiteur vérifiés à l’écran avec compte temporaire et services simulés ; aucune commande réelle créée, non publié.

- [x] Permissions d’affichage Passation et Commande clients & traiteurs ajoutées aux listes utilisateurs/PDV ; menus, contenus et alerte respectent leurs propres droits ; 30 tests réussis, autres droits enregistrés non modifiés, sans publication.

- [x] Fond de roulement : code demandé à chaque ouverture, réglage admin commun aux PDV ; service déployé, autorisations par compte/PDV/version contrôlées en base, 44 tests réussis, ordinateur/téléphone avec services simulés et refus réel non-admin/non-connecté vérifiés ; autres passations et données conservées, non publié.
- [ ] Première configuration du code fond de roulement par l’administrateur dans Passation → Changer le code du fond de roulement ; aucun code réel défini par l’agent, validation complète en conditions réelles après cette configuration.

- [x] Centre des anomalies : boutons par table avec compteurs, anomalies de la table choisie et retour Toutes les tables ; détection, note et droits inchangés, 16 tests réussis, ordinateur et téléphone vérifiés avec compte d’essai et services simulés ; aucune donnée réelle modifiée, non publié.

- [x] Stock restant : toute la ligne d’en-tête figée en haut pendant le défilement dans le tableau, avec/sans Réf., Emballage, Glaces et regroupements ; ordinateur/téléphone vérifiés avec compte et données d’essai, 47 tests de stock réussis, calculs et Commande inchangés ; aucune donnée réelle modifiée, non publié.

- [x] Stock restant : bouton indépendant Comptage mise en place (MEP g, pièces et directement en pièces), Réf./totaux conservés ; affichage seul/combiné et masquage ordinateur/téléphone vérifiés avec compte et données d’essai, 35 tests réussis, données/calculs/droits inchangés, sans publication.

- [x] Commandes clients/traiteurs : heure de récupération obligatoire à la saisie et affichée dans les commandes ; alerte sur la première table 24 h avant, heure du Maroc, maintenue jusqu’à remise. Anciennes commandes sans heure préservées avec alerte du jour ; 55 tests réussis, 8 cas réels du calcul dont seuil exact et Ramadan vérifiés avec compte temporaire, formulaire ordinateur/téléphone et ouverture depuis l’alerte contrôlés avec données simulées ; aucune commande réelle modifiée, non publié.

- [x] Étiquettes Tarte sur iDPRT : taille propre aux Tartes (67 %) appliquée uniquement à l'iDPRT, les autres catégories et la Datamax inchangées ; vérifié avec les réglages réels du PDV (Tarte 0,67, Mise en place 1,00), 35 tests réussis, non publié.
- [x] Écritures des Tartes remontées sur iDPRT à 2 mm du haut ; taille conservée, lignes du bas et deux copies vérifiées dans le navigateur avec données d’essai, 36 tests réussis ; Mise en place et Datamax inchangées, impression physique non vérifiée, non publié.
- [x] Logo OLIVERI fourni ajouté en haut à gauche sur chaque copie iDPRT ; chargement réel et textes sous le logo vérifiés dans le navigateur sur Tartes/Mise en place et 3 copies, 38 tests réussis, refus si logo indisponible ; paramètres enregistrés et Datamax inchangés, impression physique non vérifiée, non publié.
- [x] Étiquettes Mise en place : Cornet, Tulipe et Gaufrette ajoutés aux catalogues PDV (copie Étiquettes préservée), conservation de 20 jours et trois photos IA sur blanc ; 63 lignes vérifiées, 70 tests réussis, affichage et chargement des photos contrôlés dans le navigateur. Lot initial « À renseigner », paramètres et autres produits inchangés, non publié.

- [x] Alerte des passations PDV non lues sur la première table, compteur par compte/PDV, actualisation chaque minute et ouverture de Passation ; tests ciblés et affichage simulé, sans publication.

- [x] Toutes les alertes de la première table repliées avec titre, signal et Afficher / Masquer indépendant ; 12 tests réussis, première table vérifiée sur ordinateur et téléphone avec données simulées, règles et accès conservés, non publié.

- [x] Un bouton portant le nom et le signal de chaque alerte remplace Afficher séparé ; ouverture/fermeture indépendante, 10 tests réussis, ordinateur et téléphone vérifiés avec données simulées, non publié.

- [x] Alertes en petits boutons/cartes en grille comme les produits Étiquettes, signal en haut et nom dessous, détail sous la grille au clic ; 10 tests réussis et ordinateur/téléphone vérifiés avec données simulées, non publié.

- [x] Photos illustratives IA sur les boutons d’alerte ; signal et détail au clic conservés, photos chargées sur ordinateur/téléphone avec données simulées, 10 tests réussis, non publié.

- [x] Alertes : boutons sans photo, texte bleu lisible et couleurs sobres ; signal et ouverture indépendante conservés, 10 tests réussis, ordinateur/téléphone vérifiés avec données simulées, non publié.

- [x] Alertes : informations dans une fenêtre séparée au clic, plus sous la grille ; fermeture et liens conservés, 10 tests ciblés et ordinateur/téléphone avec données simulées vérifiés, non publié.

- [x] Passation PDV : jusqu’à 6 photos privées (10 Mo chacune), aperçu/retrait avant sauvegarde et consultation en fenêtre dans l’historique ; 28 tests ciblés et ordinateur/téléphone avec services simulés vérifiés ; règles privées en place, envoi réel sur tablette non vérifié, non publié.
