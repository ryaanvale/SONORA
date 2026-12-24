import Link from "next/link";

export function Page({ title, intro, action, children }: { title: string; intro?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="margem pt-8 lg:pt-12">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="titulo text-[clamp(1.9rem,3.6vw,2.9rem)]">{title}</h1>
          {intro && <p className="mt-2 max-w-[62ch] text-cinza">{intro}</p>}
        </div>
        {action}
      </header>
      {children}
    </div>
  );
}

export function Section({ title, note, action, children, className = "" }: { title: string; note?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`mt-12 ${className}`}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="titulo text-[1.375rem]">{title}</h2>
        {action}
      </div>
      {note && <p className="-mt-2 mb-5 max-w-[68ch] text-sm text-cinza">{note}</p>}
      {children}
    </section>
  );
}

export function Empty({ title, children, href, cta }: { title: string; children?: React.ReactNode; href?: string; cta?: string }) {
  return (
    <div className="rounded-lg border border-linha px-6 py-10">
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="mt-1 max-w-[58ch] text-cinza">{children}</div>}
      {href && cta && <Link href={href} className="botao mt-5">{cta}</Link>}
    </div>
  );
}

export const Notice = ({ children }: { children: React.ReactNode }) => <p role="note" className="rounded-md border border-alerta/50 px-4 py-3 text-sm text-alerta">{children}</p>;
