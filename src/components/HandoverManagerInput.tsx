import { useState } from "react";
import { Anchor } from "@radix-ui/react-popover";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent } from "@/components/ui/popover";

export function HandoverManagerInput({ id, value, onChange, managers }: {
  id: string; value: string; onChange: (name: string) => void; managers: string[];
}) {
  const [open, setOpen] = useState(false);
  const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const filtered = managers.filter(name => normalize(name).includes(normalize(value)));
  return <Popover open={open && managers.length > 0} onOpenChange={setOpen}>
    <Anchor asChild><div className="relative">
      <Input id={id} value={value} role="combobox" aria-autocomplete="list" aria-expanded={open && managers.length > 0} aria-controls={`${id}-options`} autoComplete="off"
        placeholder="Choisir ou écrire le nom" className="pr-9"
        onClick={() => setOpen(true)} onFocus={() => setOpen(true)} onChange={(event) => { onChange(event.target.value); setOpen(true); }}
        onKeyDown={(event) => { if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); } if (event.key === "Escape") setOpen(false); }} />
      {managers.length > 0 && <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-muted-foreground" />}
    </div></Anchor>
    <PopoverContent align="start" className="max-h-60 w-[var(--radix-popover-trigger-width)] min-w-56 overflow-y-auto p-1 !animate-none" onOpenAutoFocus={(event) => event.preventDefault()} onCloseAutoFocus={(event) => event.preventDefault()}>
      <div id={`${id}-options`} role="listbox" aria-label="Managers du PDV">
        {filtered.map((name) => <Button key={name} type="button" role="option" aria-selected={value === name} variant="ghost" className="h-auto min-h-10 w-full justify-start whitespace-normal text-left" onClick={() => { onChange(name); setOpen(false); }}>{name}</Button>)}
        {!filtered.length && <p className="p-3 text-sm text-muted-foreground">Aucun nom trouvé. Vous pouvez écrire le nom.</p>}
      </div>
    </PopoverContent>
  </Popover>;
}