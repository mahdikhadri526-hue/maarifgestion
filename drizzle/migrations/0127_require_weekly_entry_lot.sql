CREATE FUNCTION public.require_weekly_entry_lot() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.pdv_id, NEW.fiche_type, NEW.article, NEW.entrees, NEW.lot_number, NEW.entree_temperature) IS NOT DISTINCT FROM (OLD.pdv_id, OLD.fiche_type, OLD.article, OLD.entrees, OLD.lot_number, OLD.entree_temperature) THEN RETURN NEW; END IF;
  ELSE
    -- An upsert of unchanged historical entry content must not require a backfill.
    IF EXISTS (SELECT 1 FROM public.weekly_tracking w WHERE w.id = NEW.id AND (w.pdv_id, w.fiche_type, w.article, w.entrees, w.lot_number, w.entree_temperature) IS NOT DISTINCT FROM (NEW.pdv_id, NEW.fiche_type, NEW.article, NEW.entrees, NEW.lot_number, NEW.entree_temperature)) THEN RETURN NEW; END IF;
  END IF;
  IF NEW.fiche_type = 'Mouvement glaces & tartes'
    AND (NEW.entrees IS NOT NULL OR NEW.entree_temperature IS NOT NULL)
    AND NULLIF(btrim(coalesce(NEW.lot_number, '')), '') IS NULL
    AND (NEW.article = ANY(ARRAY[
      'Nougat','Praliné','Vanille','Chocolat','Pistache','Caramel','Moka','Parfait','Fraise','Framboise','Orange','Mangue','Citron','Pêche','Banane','Citron menthe','Orange cannelle','Réglisse','Crème fraîche (mousse fouettée)',
      'Tarte 6','Tarte 8','Tarte 10','Tte Sp.','Tte.Sp 8','Tte Mac.','Tte Sor.','Tche Sor.','Tche Mac.','Tche Nap.','Bûche','Bûche Sp.','N.F','Demis','Maria Louisa','Maria mangue','Maria framboise','Maria reglisse','M.Loulou','Panachés','Mac.Chocolat P','Mac.Pistache P','Mac.Caramel P','Mac.Cfé P','Mac.Mng P','Mac.Cit P','Mac.Chocolat N','Mac.Pistache N','Mac.Caramel N','Mac.Cfé N','Mac.Mng N','Mac.Cit N','Chantilly,F,C','Cho.Logo','PJA','Cho.Blnc','Amd.Crml','Sirop.Blc','Sirop.Crml','Merg.trt','Merg.Pt KG','Merg.Pt SCH','Merg.Glacé','Org.Confit','Biscuit','Bigarreaux','Cake Chocolat','Cake.citron','Pain Savoi','Brownies.G','Brownies.Top','Amandes.Top','Noix.Top','Tulipes','Cornet','Gaufrette'
    ]) OR EXISTS (SELECT 1 FROM public.weekly_article_settings s WHERE s.pdv_id = NEW.pdv_id AND s.article = NEW.article AND s.category IN ('glace','tarte'))) THEN
    RAISE EXCEPTION 'Numéro de lot obligatoire pour l’article % : complétez chaque entrée avant d’enregistrer', NEW.article USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER weekly_entry_lot_insert BEFORE INSERT ON public.weekly_tracking FOR EACH ROW EXECUTE FUNCTION public.require_weekly_entry_lot();
CREATE TRIGGER weekly_entry_lot_update BEFORE UPDATE OF pdv_id, fiche_type, article, entrees, lot_number, entree_temperature ON public.weekly_tracking FOR EACH ROW EXECUTE FUNCTION public.require_weekly_entry_lot();