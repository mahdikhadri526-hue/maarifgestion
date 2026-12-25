import photo0 from "@/assets/label-products/biscuit-personnel.asset.json";
import photo1 from "@/assets/label-products/brownie-white.asset.json";
import photo2 from "@/assets/label-products/cafe-liegeois-white.asset.json";
import photo3 from "@/assets/label-products/macaron-cafe-white.asset.json";
import photo4 from "@/assets/label-products/macaron-caramel-white.asset.json";
import photo5 from "@/assets/label-products/macaron-chocolat-white.asset.json";
import photo6 from "@/assets/label-products/macaron-citron-white.asset.json";
import photo7 from "@/assets/label-products/macaron-mangue-white.asset.json";
import photo8 from "@/assets/label-products/macaron-pistache-white.asset.json";
import photo9 from "@/assets/label-products/nestle-caramel-white.asset.json";
import photo10 from "@/assets/label-products/nutella-white.asset.json";
import photo11 from "@/assets/label-products/peche-conserve-white.asset.json";
import photo12 from "@/assets/label-products/sirop-caramel-white.asset.json";
import photo13 from "@/assets/label-products/sirop-chocolat-white.asset.json";
import photo14 from "@/assets/label-products/lbasta-personnel-blanc.asset.json";

import siropBlanc from "@/assets/label-products/sirop-blanc.asset.json";
import cremeChantilly from "@/assets/label-products/creme-chantilly-2.asset.json";
import confiture from "@/assets/label-products/confiture.asset.json";
import miel from "@/assets/label-products/miel.asset.json";
import cakeCitron from "@/assets/label-products/cake-citron.asset.json";
import cakeMarbre from "@/assets/label-products/cake-marbre.asset.json";
import jusCitron from "@/assets/label-products/jus-citron.asset.json";
import jusOrange from "@/assets/label-products/jus-orange.asset.json";
import fruitsMacedoine from "@/assets/label-products/fruits-macedoine.asset.json";
import painSavoie from "@/assets/label-products/pain-savoie-personnel-blanc.asset.json";
import chocolatBlanc from "@/assets/label-products/chocolat-blanc.asset.json";
import amandeCaramelisee from "@/assets/label-products/amande-caramelisee.asset.json";
import orangeConfit from "@/assets/label-products/orange-confit.asset.json";
import bigarreaux from "@/assets/label-products/bigarreaux.asset.json";
import pateCrepe from "@/assets/label-products/pate-crepe.asset.json";
import pateGaufre from "@/assets/label-products/pate-gaufre.asset.json";
import smarties from "@/assets/label-products/smarties.asset.json";
import noixTopping from "@/assets/label-products/noix-topping.asset.json";
import amandeTopping from "@/assets/label-products/amande-topping.asset.json";
import poudreCacao from "@/assets/label-products/poudre-cacao.asset.json";
import trancheSorbet from "@/assets/label-products/tranche-sorbet-personnel.asset.json";
import cornet from "@/assets/label-products/cornet.asset.json";
import tulipe from "@/assets/label-products/tulipe.asset.json";
import gaufrette from "@/assets/label-products/gaufrette-ronde.asset.json";
import macaronsPrepares from "@/assets/label-products/macarons-prepares.asset.json";
import pateCornet from "@/assets/label-products/pate-cornet.asset.json";

const normalize = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’]/g, "'").trim().toUpperCase();
const photos: Record<string, string> = {
  "MACARONS PREPARES": macaronsPrepares.url,
  "MACARON PREPARE": macaronsPrepares.url,
  "PATE A CORNET": pateCornet.url,
  "CORNET": cornet.url,
  "TULIPE": tulipe.url,
  "GAUFRETTE": gaufrette.url,
  "BISCUIT": photo0.url,
  "SIROP BLANC": siropBlanc.url,
  "BROWNIE": photo1.url,
  "CAFE LIEGOIS": photo2.url,
  "CAFE LIEGEOIS": photo2.url,
  "MACARON CAFE": photo3.url,
  "MACARON CARAMEL": photo4.url,
  "MACARON CHOCOLAT": photo5.url,
  "MACARON CITRON": photo6.url,
  "MACARON MANGUE": photo7.url,
  "MACARON PISTACHE": photo8.url,
  "NESTLE CARAMEL": photo9.url,
  "NUTELLA": photo10.url,
  "PECHE CONSERVE": photo11.url,
  "PECHE EN CONSERVE": photo11.url,
  "SIROP CARAMEL": photo12.url,
  "SIROP CHOCOLAT": photo13.url,
  "L'BASTA": photo14.url,
  "CREME CHANTILLY": cremeChantilly.url,
  "CONFITURE": confiture.url,
  "MIEL": miel.url,
  "CAKE CITRON": cakeCitron.url,
  "CAKE MARBRE": cakeMarbre.url,
  "JUS DE CITRON": jusCitron.url,
  "JUS DE CITRON SEC": jusCitron.url,
  "JUS D'ORANGE": jusOrange.url,
  "FRUITS MACEDOINE": fruitsMacedoine.url,
  "FRUITS EN MACEDOINE": fruitsMacedoine.url,
  "PAIN DE SAVOIE": painSavoie.url,
  "CHOCOLAT BLANC": chocolatBlanc.url,
  "AMANDE CARAMELISE": amandeCaramelisee.url,
  "AMANDE CARAMELISEE": amandeCaramelisee.url,
  "ORANGE CONFIT": orangeConfit.url,
  "ORANGE CONFITE": orangeConfit.url,
  "BIGARREAUX": bigarreaux.url,
  "PATE A CREPE": pateCrepe.url,
  "PATE A GAUFFRE": pateGaufre.url,
  "PATE A GAUFRE": pateGaufre.url,
  "SMARTIES": smarties.url,
  "NOIX TOPPING": noixTopping.url,
  "AMANDE TOPPING": amandeTopping.url,
  "AMANDES TOPPING": amandeTopping.url,
  "POUDRE DE CACAO": poudreCacao.url,
  "POUDRE CACAO": poudreCacao.url,
  "TRANCHE SORBET": trancheSorbet.url,
  "TRC SORBET": trancheSorbet.url,
};

/** Personal photos win; an empty string explicitly hides the illustrative photo. */
export function labelButtonPhoto(product: { name: string; photo?: string | null }): string | null {
  return product.photo ?? photos[normalize(product.name)] ?? null;
}
