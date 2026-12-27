import { useState } from "react";
import { ArrowLeft, Building2, LogOut, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, Pdv } from "@/contexts/AuthContext";
import { SupplierClaims } from "@/components/SupplierClaims";
import { QualityTemperatureAlert } from "@/components/QualityTemperatureAlert";
import { QUALITY_ACCOUNT_EMAIL } from "@/lib/cleaningData";
import logo from "@/assets/logo.jpeg";

const HIDDEN_PDVS = ["admin mohammedia", "mohammedia", "miramar", "mansouria"];
const HIDDEN_ACCOUNTS = ["oliverimohammedia2016", "oliverimohammedia2026", "gestion-mohammedia", "gestion-miramar", "gestion-mansouria"];

export function PdvSelector() {
  const { pdvs, pdvLoading, selectPdv, signOut, user } = useAuth();
  const [pending, setPending] = useState<Pdv | null>(null);
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);

  const emailPrefix = (user?.email ?? "").toLowerCase().split("@")[0];
  const isHiddenAccount = HIDDEN_ACCOUNTS.includes(emailPrefix);
  const isQualityAccount = (user?.email ?? "").toLowerCase() === QUALITY_ACCOUNT_EMAIL;
  const visiblePdvs = isHiddenAccount
    ? pdvs
    : pdvs.filter((p) => !HIDDEN_PDVS.includes(p.name.trim().toLowerCase()));

  const submitCode = async () => {
    if (!pending || !code.trim()) return;
    setChecking(true);
    const { data, error } = await (supabase as any).rpc("verify_pdv_code", {
      _pdv_id: pending.id,
      _code: code.trim(),
    });
    setChecking(false);
    if (error) {
      toast.error("Erreur : " + error.message);
      return;
    }
    if (data === true) {
      selectPdv(pending.id);
    } else {
      toast.error("Code incorrect");
      setCode("");
    }
  };

  if (pending) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <img src={logo} alt="Logo Oliveri" className="w-14 h-14 rounded-full object-cover mb-2" />
            <CardTitle className="flex items-center gap-2 text-lg">
              <Lock className="h-5 w-5 text-primary" />
              {pending.name}
            </CardTitle>
            <p className="text-sm text-muted-foreground">Saisir le code d'accès du point de vente</p>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              autoFocus
              type="password"
              inputMode="numeric"
              placeholder="Code d'accès"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitCode()}
            />
            <Button className="w-full" onClick={submitCode} disabled={checking || !code.trim()}>
              {checking ? "Vérification…" : "Entrer"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                setPending(null);
                setCode("");
              }}
            >
              <ArrowLeft className="h-4 w-4 mr-2" /> Retour
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <div className={`w-full ${isQualityAccount ? "max-w-5xl" : "max-w-md"} space-y-4`}>
      {isQualityAccount && <div role="group" aria-label="Alertes" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"><QualityTemperatureAlert /></div>}
      {isQualityAccount && <SupplierClaims standalone />}
      <Card className={`w-full ${isQualityAccount ? "max-w-md mx-auto" : "max-w-md"}`}>
        <CardHeader>
          <img src={logo} alt="Logo Oliveri" className="w-14 h-14 rounded-full object-cover mb-2" />
          <CardTitle className="flex items-center gap-2 text-lg">
            <Building2 className="h-5 w-5 text-primary" />
            Choisir un point de vente
          </CardTitle>
          <p className="text-sm text-muted-foreground">{user?.email}</p>
        </CardHeader>
        <CardContent className="space-y-2">
          {pdvLoading ? (
            <p className="text-sm text-muted-foreground">Chargement…</p>
          ) : visiblePdvs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucun point de vente disponible. Contactez un administrateur.
            </p>
          ) : (
            visiblePdvs.map((p) => (
              <Button
                key={p.id}
                variant="outline"
                className="w-full justify-start h-auto py-3"
                onClick={() => selectPdv(p.id)}
              >
                <Building2 className="h-4 w-4 mr-3 text-primary" />
                <span className="text-left">
                  <span className="block font-medium">{p.name}</span>
                  <span className="block text-xs text-muted-foreground">{p.code}</span>
                </span>
              </Button>
            ))
          )}
          <Button variant="ghost" size="sm" className="w-full mt-2" onClick={signOut}>
            <LogOut className="h-4 w-4 mr-2" /> Se déconnecter
          </Button>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
