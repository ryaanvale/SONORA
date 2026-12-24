"use client";
import { useId } from "react";

/** Grupo de opções de escolha única, com a possibilidade de escrever a própria. */
export function Choice({ legend, options, value, onChange, auto, custom }: {
  legend: string; options: { value: string; label: string }[]; value: string; onChange: (v: string) => void; auto?: string;
  custom?: { label: string; placeholder: string; max: number; open: boolean; setOpen: (o: boolean) => void };
}) {
  const id = useId();
  const chip = (v: string, label: string, on: boolean, pick: () => void) => (
    <label key={v || "auto"} className={`cursor-pointer rounded-md border px-3 py-1.5 text-sm pointer-coarse:py-[0.7rem] font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-lilas ${on ? "border-violeta bg-violeta-escuro text-white" : "border-linha text-cinza hover:border-borda hover:text-prata"}`}>
      <input type="radio" name={id} checked={on} onChange={pick} className="sr-only" />{label}
    </label>
  );
  const open = custom?.open ?? false;
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {auto && chip("", auto, !open && !value, () => { custom?.setOpen(false); onChange(""); })}
        {options.map((o) => chip(o.value, o.label, !open && value === o.value, () => { custom?.setOpen(false); onChange(o.value); }))}
        {custom && chip("custom", custom.label, open, () => { custom.setOpen(true); onChange(""); })}
      </div>
      {custom && open && <input value={value} maxLength={custom.max} onChange={(e) => onChange(e.target.value)} placeholder={custom.placeholder} aria-label={`${legend}: ${custom.label}`} autoFocus className="campo mt-2.5" />}
    </fieldset>
  );
}
