import { roundStockQuantity } from "@/lib/stockData";

/**
 * Formules d'affichage des colonnes totales, partagées entre Stock restant,
 * les fiches hebdomadaires, les regroupements et l'analyse des écarts matières.
 * Module sans accès à la base : il ne dépend que de l'arrondi des quantités.
 */

/** Stock total affiché = Stock restant + Stock mise en place. */
export function stockTotalFromRemaining(stockRestant: number, miseEnPlace: number) {
  return roundStockQuantity((Number(stockRestant) || 0) + (Number(miseEnPlace) || 0));
}

/**
 * Sorties total affiché = Stock initial total + Entrées − Stock total.
 * Le stock total reste Stock restant + Stock mise en place. Quand le stock
 * initial total ou le stock total manque, on retombe sur Sorties − Stock mise
 * en place afin de ne jamais inventer une valeur.
 */
export function sortiesTotalFromBalance(
  initialTotal: number | undefined,
  purchases: number,
  stockTotal: number | undefined,
  fallbackOutputs = 0,
  fallbackMiseEnPlace = 0,
) {
  if (initialTotal === undefined || stockTotal === undefined) {
    return roundStockQuantity((Number(fallbackOutputs) || 0) - (Number(fallbackMiseEnPlace) || 0));
  }
  return roundStockQuantity((Number(initialTotal) || 0) + (Number(purchases) || 0) - (Number(stockTotal) || 0));
}
