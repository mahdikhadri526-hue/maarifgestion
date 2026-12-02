# AGENTS.md
<!-- LOVABLE:BEGIN -->
- Custom stock groups are PDV-scoped; sum existing source calculations without modifying sources, reject mixed native units, and expose exported identities to recipes/material actuals without inventing recipe doses or rewriting history.
<!-- LOVABLE:END -->
- RH balances share headings; report totals appear once and history expands.
- Packaging edits retain option IDs and base-unit history; deleting base formats disables choices without erasing conversions. Admin-only UI/database guards protect formats without blocking unrelated stock/name edits.
- Weekly, Stock and Order Fruits/Tartes use display subsets only; retain historical article identities and weekly/transfer fiche keys, and preserve stock-specific tartes entries and formulas.
- Cleaning quality checks are stored per task in cleaning_logs.quality_tasks and written only through the set_cleaning_quality function (quality account only, trigger-guarded) so manager C/NC stay untouched.
- La page « Inventaire hebdomadaire » a été supprimée (30/09/2026) à la demande de l'utilisateur : ne pas la réintroduire. La table `mise_en_place_weekly` et ses données restent en base (l'utilisateur a refusé le DROP TABLE).
- StockTable computes total columns with calculateStockTotals independently of stored movements; total stock deducts the magnitude of signed total outputs while preserving their displayed sign; missing previous totals remain unavailable. Weekly mise en place uses `mise_en_place_stocks` / `useMiseEnPlace` and `week_start`: independent weekly entries, day-filter values only on counting day, legacy fallback only for the current week without an entry. MEP edits share canEditMiseEnPlace (any day in day mode, read-only otherwise); day-mode entries are stored per day (week_start = day, entry_date = day) and every reader dates rows with mepRowDate (entry_date, else legacy counting day). Packaging MEP columns follow the « stock mise en place » toggle, not Réf.
- Total-stock initialization uses one correctable, PDV/product-scoped stock_total_openings row under edit_remaining_stock in all filters; scoped updates change only quantity/date/operator. Replay only movements/counts from its opening date, leaving ordinary stock, prior history, recipes and outputs untouched. Derived groups remain sums of source totals, not independently initialized.
- Weekly stock categories, combined aggregates and TOPPINGS history use normalized daily stocks in `stockWeeklyAggregates.ts`: root-row counts, all lot receipts, adjacent next-day counts as calculation context, and independent article state keep sorties aligned with the weekly sheet without rewriting data; order-specific calculations stay separate.
- Report mise en place : en filtre jour/mois/période, si la veille du début de période est un jour de comptage, la saisie mise en place de ce jour est ajoutée au Stock initial et au Stock restant affichés (SI du lendemain = Stock total) ; la vue « Tout » reste inchangée.
- Voice guides attach to stable visible section headings, including weekly sheet and transfer headings, so guide keys do not change with dates; audio stays private in `voice-guides` and only admins manage it.
- Voice generation shares the configured voice; bulk preserves microphone recordings and Welcome. Read nested AGENTS.md before edits.
- Keep the logo in standard/kiosk headers and standalone PDV selection; main modules use the shared title (logo left, title right). Fullscreen attendance stays camera-only and header-free.
- Trigger the welcome transition only from a successful password sign-in attempt and let the existing PDV gate decide the destination afterward, so restored sessions and PDV changes never replay it.
- Store login welcome photos in a private bucket with an ordered database list; only the two designated admin accounts manage them.

- Welcome music/voice-over are static bundled audio: music plays once from the first photo, ducked under voice, stops before the message.
- Keep product discrepancy views separate from ice-cream logic and persist their existing prefixed sections in ecart_lines, so presentation changes preserve historical data and calculations.
- Self-hosted copies: voice guides and welcome photos fall back to /stockage/<bucket>/<path> shipped beside the built app when storage signing or playback fails, so offline-server packages play without a storage service.
- Photo-scan reading in `supabase/functions/scan-stock-entry` picks its provider by secret: `GOOGLE_API_KEY` (model from `GEMINI_MODEL`) on self-hosted servers, otherwise the built-in Lovable AI service.
- Voice-guide generation in `supabase/functions/voice-tts` uses the built-in Lovable AI service when its key exists and falls back to Google AI Studio with `GOOGLE_API_KEY` (model from `GEMINI_TTS_MODEL`), so offline servers can generate voices without the Lovable service.
- Catalog writes use the PDV-scoped client; null-PDV rows are obsolete. product_catalog.active filters all displayed product rows, never getProducts or stock/history calculations; the management list retains inactive products for reactivation.
- Zones désactivées par PDV (nettoyage `cleaning_zone_off:<zone>`, température `fridge_zone_off:<zone>`) vivent dans pdv_permissions (absence = active), pour garder les zones par défaut et survivre au changement de rôle PDV ; « supprimer » une zone par défaut pose ce drapeau (restaurable). Les zones ajoutées par PDV vivent dans pdv_custom_zones (tâches nettoyage en jsonb) ; leur suppression efface la ligne sans toucher l’historique.
- Supplier claims: per-PDV, private photos, quality writes, quality/admin reads. PDFs embed row thumbnails linked to full-page images via imageSections; refresh signed URLs and report failures.
- Ice/tart FIFO uses lot dates with explicit ice context for compact codes; keep other products unchanged.
- Share pâte validation across creation/completion; store DLC in autocontrols and reuse pending-visa alerts.
- CTG uses getCtgProductionLot for fiches and weekly entries, never legacy inputs.
- Tech deadlines: invoker RPC + trigger + audit for technical-account corrections; manager issues use Agenda PEP and show in PDV Tech only when closed; canHandleTechIssue/canHandlePepRepair and guard_manager_repair_actions enforce roles without blocking deadline corrections.
- Bundle welcome MP3s (no /__l5e); store tech videos privately before writes, keep legacy playback, no list preload.
- Material actuals cover PDV stock IDs and shared weekly sorties; group recipe units without mixing, show unlinked outputs and flag native fallback for missing conversions.
- fetchAllRows orders pages by a unique column (default id) so totals stay stable.
- Retiring Inventory removes its tab, lazy import and permission selectors only; retain its stored records and shared product-catalog code to avoid affecting stock and recipes.
- Finished-product removal archives via active=false under existing recipe edit guards; the recipe list shows active products only, preserving recipes, ingredient links and production history.
- Material sales display ordering is local per PDV, independent of period and quantity records; arrow moves swap visible neighbours without changing recipes or calculations.
- Project Tartes Panachés counts through buildGlaceStockDetails for GLACE stocks and drill-down: entries and outputs stay zero on the Panachés line; the global GLACE total outputs follow initial + entries - final (sumGlaceStockDetails); never rewrite Tartes records or calculations.
- WeeklyTracking renders only the active movement table and indexes receipts by week/day/article once per rows change; keep full FIFO history and formulas intact while avoiding repeated history scans per cell.
- Server-update packages are assembled and built in /tmp, omit RH and source files, require the existing runtime server configuration, and import catalogs additively with conflict reports; never replace operational rows or run installation against Cloud.
- Transfer destinations merge built-ins with shared transfer_locations; authenticated reads and admin-only inserts preserve movement history.
- Custom weekly followups are extra Stock restant/Commande categories reading only their own fiche rows.
- Built-in weekly tabs hide per PDV via pdv_permissions `weekly_followup_off:<tab>`; data kept.

- Stock display categories use PDV-scoped stock_categories and product_catalog.stock_category_key; retain native alimentaire/emballage types for units, lots and calculations, archive categories without rewriting operational records.
