ALTER TABLE public.weekly_tracking ADD COLUMN stock_initial_base numeric, ADD COLUMN stock_initial_decoration numeric;
ALTER TABLE public.weekly_tracking ADD CONSTRAINT weekly_decoration_nonnegative CHECK (stock_initial_decoration IS NULL OR stock_initial_decoration >= 0);
ALTER TABLE public.weekly_article_settings ADD COLUMN decoration_enabled boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.weekly_initial_decoration_total() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  IF NEW.stock_initial_base IS NOT NULL OR NEW.stock_initial_decoration IS NOT NULL THEN
   NEW.stock_initial := COALESCE(NEW.stock_initial_base, 0) + COALESCE(NEW.stock_initial_decoration, 0);
  END IF;
 ELSIF NEW.stock_initial_base IS DISTINCT FROM OLD.stock_initial_base OR NEW.stock_initial_decoration IS DISTINCT FROM OLD.stock_initial_decoration THEN
  IF NEW.stock_initial_base IS NULL AND OLD.stock_initial_base IS NULL AND NEW.stock_initial_decoration IS NOT NULL THEN
   NEW.stock_initial_base := COALESCE(OLD.stock_initial, 0) - COALESCE(OLD.stock_initial_decoration, 0);
  END IF;
  NEW.stock_initial := CASE WHEN NEW.stock_initial_base IS NULL AND NEW.stock_initial_decoration IS NULL THEN NULL ELSE COALESCE(NEW.stock_initial_base,0) + COALESCE(NEW.stock_initial_decoration,0) END;
 ELSIF NEW.stock_initial IS DISTINCT FROM OLD.stock_initial AND (NEW.stock_initial_base IS NOT NULL OR NEW.stock_initial_decoration IS NOT NULL) THEN
  NEW.stock_initial_base := CASE WHEN NEW.stock_initial IS NULL THEN NULL ELSE NEW.stock_initial - COALESCE(NEW.stock_initial_decoration,0) END;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER weekly_initial_decoration_total BEFORE INSERT OR UPDATE ON public.weekly_tracking FOR EACH ROW EXECUTE FUNCTION public.weekly_initial_decoration_total();