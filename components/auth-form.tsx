"use client";
import { useActionState } from "react";
import type { FormState } from "@/actions/auth";

export type Field = { name: string; label: string; type?: string; autoComplete?: string; hint?: string; max?: number; area?: boolean; value?: string };

export function ActionForm({ action, fields, submit, pendingLabel, next }: { action: (s: FormState, f: FormData) => Promise<FormState>; fields: Field[]; submit: string; pendingLabel: string; next?: string }) {
  const [state, run, pending] = useActionState(action, {});
  if (state.ok && !state.values) return <p role="status" className="rounded-md border border-linha bg-grafite px-4 py-4">{state.ok}</p>;
  return (
    <form action={run} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {fields.map((f) => {
        const p = { name: f.name, id: `f-${f.name}`, defaultValue: state.values?.[f.name] ?? f.value ?? "", maxLength: f.max, "aria-describedby": f.hint ? `h-${f.name}` : undefined, className: "campo min-h-11" };
        return (
          <div key={f.name}>
            <label htmlFor={p.id} className="mb-1.5 block font-medium">{f.label}</label>
            {f.area ? <textarea {...p} rows={4} /> : <input {...p} type={f.type ?? "text"} autoComplete={f.autoComplete} required />}
            {f.hint && <p id={`h-${f.name}`} className="mt-1 text-sm text-cinza">{f.hint}</p>}
          </div>
        );
      })}
      {state.error && <p role="alert" className="text-alerta">{state.error}</p>}
      {state.ok && <p role="status" className="text-lilas">{state.ok}</p>}
      <button disabled={pending} className="botao min-h-11 w-full">{pending ? pendingLabel : submit}</button>
    </form>
  );
}
