import Link from "next/link";
import { plural, type PubCard as P } from "@/lib/community";
import { CoverArt } from "./cover";

export function PubCard({ p }: { p: P }) {
  return (
    <article className="min-w-0">
      <Link href={`/comunidade/${p.id}`} tabIndex={-1} aria-hidden><CoverArt cover={p.cover} artists={p.artists} className="aspect-square w-full" title={p.title} /></Link>
      <h3 className="mt-2 font-semibold"><Link href={`/comunidade/${p.id}`} className="block truncate py-1 hover:text-lilas">{p.title}</Link></h3>
      <p className="truncate text-sm">{p.artists.map((a) => a.name).join(" + ")}</p>
      <p className="truncate text-sm text-cinza"><Link href={`/criador/${p.author_username}`} className="inline-block py-1 hover:text-prata">{p.author_name}</Link>{p.like_count > 0 && `, ${plural(p.like_count, "curtida", "curtidas")}`}</p>
    </article>
  );
}
export const PubGrid = ({ items }: { items: P[] }) => <div className="grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-3 xl:grid-cols-5">{items.map((p) => <PubCard key={p.id} p={p} />)}</div>;
