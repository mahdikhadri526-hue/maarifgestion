import * as React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

// Preserve existing native-select values and handlers when adding name search.
export function NameSelect({ children, value, onChange, disabled, className, id, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const options: React.ReactElement<{ value?: string; children?: React.ReactNode; disabled?: boolean }>[] = [];
  const collect = (nodes: React.ReactNode) => React.Children.forEach(nodes, node => {
    if (!React.isValidElement<{ value?: string; children?: React.ReactNode; disabled?: boolean }>(node)) return;
    if (node.type === "option") options.push(node); else collect(node.props.children);
  });
  collect(children);
  const empty = options.find(option => !option.props.value);
  return <Select value={String(value ?? "") || "__empty_name__"} disabled={disabled} onValueChange={next => {
    const selected = next === "__empty_name__" ? "" : next;
    const target = { value: selected, id } as HTMLSelectElement;
    onChange?.({ target, currentTarget: target } as React.ChangeEvent<HTMLSelectElement>);
  }}><SelectTrigger id={id} className={className} aria-label={props["aria-label"]} aria-labelledby={props["aria-labelledby"]}><SelectValue placeholder={empty?.props.children ?? "Choisir un nom…"} /></SelectTrigger><SelectContent searchable>{options.map((option, index) => <SelectItem key={option.key ?? index} value={String(option.props.value || "__empty_name__")} disabled={option.props.disabled}>{option.props.children}</SelectItem>)}</SelectContent></Select>;
}