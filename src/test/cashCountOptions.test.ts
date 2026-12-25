import { expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client",()=>({supabase:{}}));
import { validateNumberedCashHandover, numberedCountLabel } from "@/lib/cashCountOptions";
import { emptyCashCounts, type CashHandoverInput } from "@/lib/cashHandovers";
const input:CashHandoverInput={count_number:3,count_type:"arrival",incoming_manager:"Adil",occurred_at:"2026-12-25T10:00",denominations:emptyCashCounts(),denominations_in_dirhams:true,large_notes_amount:0,credits:[]};
it("permet un comptage ajouté par admin",()=>{expect(validateNumberedCashHandover(input,[{pdv_id:"p",number:3,active:true}])).toBeNull();});
it("bloque un bouton retiré même pour un formulaire déjà ouvert",()=>{expect(validateNumberedCashHandover(input,[{pdv_id:"p",number:3,active:false}])).toBe("Choisissez un comptage disponible.");});
it("ne propose aucun repli quand tous les boutons sont retirés",()=>{expect(validateNumberedCashHandover(input,[])).toBe("Choisissez un comptage disponible.");});
it("conserve le numéro enregistré après retrait",()=>{expect(numberedCountLabel(3,"arrival")).toBe("Comptage 3");expect(numberedCountLabel(null,"departure")).toBe("Comptage 2");});
