import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache, Suspense } from "react";
import { AddToMix, ArtistCard, ArtistImage, CardGrid, GridSkeleton } from "@/components/artist-card";
import { DimensionChart } from "@/components/dimension-chart";
import { DiscCover } from "@/components/disc-cover";
import { FavoriteButton } from "@/components/toggles";
import { Notice, Page, Section } from "@/components/ui";
import { FusionWave } from "@/components/wave";
import { artistWithDna, heardTogether, sameScene } from "@/lib/catalog";
import { countryName } from "@/lib/catalog/countries";
import { noteFor } from "@/lib/catalog/note";
import type { Artist } from "@/lib/catalog/types";
import { AppError } from "@/lib/errors";
import { genreHints, type GenreHint } from "@/lib/music/affinity";
import { genreLabel } from "@/lib/music/genres";
import { TRAITS } from "@/lib/music/types";
import { getViewer, userClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ mbid: string }> };
const load = cache(artistWithDna);
const similar = cache((mbid: string) => heardTogether(mbid).catch(() => []));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const { artist } = await load((await params).mbid);
    return { title: artist.name, description: `DNA musical, discografia e artistas relacionados de ${artist.name}.` };
  } catch {
    return { title: "Artista" };
  }
}

const TYPES: Record<string, string> = { Person: "Artista solo", Group: "Grupo", Orchestra: "Orquestra", Choir: "Coro", Character: "Personagem" };
const WIKI: Record<string, string> = { pt: "português", en: "inglês", es: "espanhol" };
const LINKS: Record<string, string> = { "official homepage": "Site oficial", bandcamp: "Bandcamp", soundcloud: "SoundCloud", youtube: "YouTube", "last.fm": "Last.fm", discogs: "Discogs", "free streaming": "Ouvir", streaming: "Ouvir" };
const year = (d: string | null) => (d ? d.slice(0, 4) : null);

function activity(a: Artist) {
  if (a.activeFrom) return `${a.activeFrom} a ${a.activeTo ?? (a.ended ? (year(a.end) ?? "data desconhecida") : "hoje")}`;
  return null;
}

export default async function ArtistPage({ params }: Props) {
  const { mbid } = await params;
  let data;
  try {
    data = await load(mbid);
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound();
    if (e instanceof AppError) return <Page title="Artista"><Notice>{e.message}</Notice></Page>;
    throw e;
  }
  const { artist: a, dna } = data;
  // Cadastros unidos no MusicBrainz e endereços alternativos levam ao perfil definitivo.
  if (a.mbid !== mbid) redirect(`/artistas/${a.mbid}`);
  const hints = dna && genreHints(dna);
  const viewer = await getViewer();
  let favorite = false;
  if (viewer) {
    const { data: f } = await (await userClient()).from("favorite_artists").select("artist_mbid").eq("user_id", viewer.id).eq("artist_mbid", mbid).maybeSingle();
    favorite = !!f;
  }
  const solo = !["Group", "Orchestra", "Choir"].includes(a.type ?? "");
  const facts: [string, string | null][] = [
    ["Origem", [a.area, countryName(a.country)].filter((x, i, l) => x && l.indexOf(x) === i).join(", ") || null],
    ["Atividade", activity(a)],
    [solo ? "Nascimento" : "Formação", year(a.begin)],
    [solo ? "Morte" : "Fim", a.ended ? year(a.end) : null],
    ["Formato", a.type ? (TYPES[a.type] ?? a.type) : null],
    ["Instrumentos", a.instruments.join(", ") || null],
  ];
  const studio = a.albums.filter((x) => x.primaryType === "Album" && !x.secondaryTypes.length);
  const rest = a.albums.filter((x) => !studio.includes(x));
  const mm = (ms: number | null) => { const s = Math.round((ms ?? 0) / 1000); return s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : ""; };

  return (
    <div className="margem pt-6 lg:pt-10">
      <header className="grid gap-6 md:grid-cols-[17rem_minmax(0,1fr)] md:items-end lg:gap-9">
        <figure>
          <ArtistImage name={a.name} src={a.imageUrl} tags={a.weightedTags.slice(0, 4).map((t) => t.name)} className="aspect-square w-full max-w-72 rounded-lg bg-grafite" />
          {a.imageUrl && <figcaption className="mt-1.5 text-xs text-cinza">Foto: {a.imageCredit ?? "autoria na página do arquivo"}{a.imageLicense && `, ${a.imageLicense}`}{a.imageSourceUrl && <>, <a href={a.imageSourceUrl} rel="noreferrer" target="_blank" className="underline hover:text-prata">Wikimedia Commons</a></>}</figcaption>}
        </figure>
        <div className="min-w-0 md:pb-6">
          <h1 className="titulo-largo text-[clamp(2.1rem,5.4vw,4.6rem)] [overflow-wrap:anywhere]">{a.name}</h1>
          {a.disambiguation && <p className="mt-2 text-cinza">{a.disambiguation}</p>}
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1">{a.weightedTags.slice(0, 6).map((t) => <li key={t.name}><Link href={`/explorar?genero=${encodeURIComponent(t.name)}`} className="ligacao inline-block py-1">{genreLabel(t.name)}</Link></li>)}</ul>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <AddToMix big artist={{ mbid: a.mbid, name: a.name, imageUrl: a.imageUrl, note: noteFor(a) }} />
            <FavoriteButton mbid={a.mbid} initial={favorite} />
          </div>
        </div>
      </header>
      {a.missing.length > 0 && (
        <div className="mt-6">
          <Notice>Algumas fontes não responderam agora ({a.missing.join(", ")}). Recarregue em alguns minutos para ver o restante.</Notice>
        </div>
      )}
      <Section title="DNA musical" note={dna ? (dna.fonte === "ia" ? "Interpretação feita por inteligência artificial a partir dos metadados e do conhecimento público sobre a obra. Pode conter imprecisões." : "Estimativa calculada a partir dos gêneros registrados no MusicBrainz. Ao usar o artista no Artist Mix com sua conta, a IA refina esta leitura.") : undefined}>
        {dna ? (
          <>
            <FusionWave className="h-32 w-full lg:h-40" sources={[]} fused={dna.vetor} label={`Onda do DNA de ${a.name}`} />
            <div className="mt-6 grid gap-10 xl:grid-cols-2 xl:gap-16">
              <DimensionChart series={[{ name: a.name, vector: dna.vetor }]} />
              <dl className="space-y-4">
                {TRAITS.filter((t) => dna.tracos[t.id].length).map((t) => <div key={t.id} className="grid gap-x-5 sm:grid-cols-[10rem_minmax(0,1fr)]"><dt className="text-cinza">{t.nome}</dt><dd>{list(dna.tracos[t.id])}</dd></div>)}
                <div className="grid gap-x-5 sm:grid-cols-[10rem_minmax(0,1fr)]"><dt className="text-cinza">Andamento usual</dt><dd>{dna.bpm.min} a {dna.bpm.max} BPM</dd></div>
              </dl>
            </div>
          </>
        ) : <p className="text-cinza">O MusicBrainz ainda não tem gêneros registrados para {a.name}. Com a IA ativada, o Artist Mix tenta montar o DNA a partir de outras informações.</p>}
      </Section>

      <div className="grid gap-x-12 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-x-16">
        <div>
          <Section title="Biografia">
            {a.bio ? <><div className="max-w-[70ch] space-y-3 text-base leading-relaxed">{a.bio.split(/\n+/).map((p, i) => <p key={i}>{p}</p>)}</div>
              <p className="mt-3 text-sm text-cinza">Texto da <a href={a.bioUrl!} target="_blank" rel="noreferrer" className="underline hover:text-prata">Wikipédia em {WIKI[a.bioLang ?? "pt"]}</a>, licença CC BY-SA 4.0.</p></>
              : <p className="text-cinza">Não há biografia na Wikipédia ligada a este artista.</p>}
          </Section>
          {dna?.contexto && <Section title="Contexto histórico" note="Escrito por inteligência artificial."><p className="max-w-[70ch] text-base leading-relaxed">{dna.contexto}</p></Section>}
          {a.tracks.length > 0 && (
            <Section title="Principais músicas" note="Ordenadas pelas escutas registradas no ListenBrainz.">
              <ol className="divide-y divide-linha border-y border-linha">{a.tracks.map((t, i) => (
                <li key={t.mbid} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-baseline gap-3 py-2.5"><span className="numero text-cinza">{i + 1}</span><span className="min-w-0"><span className="block truncate font-medium">{t.title}</span>{t.release && <span className="block truncate text-sm text-cinza">{t.release}</span>}</span><span className="numero text-sm text-cinza">{mm(t.lengthMs)}</span></li>
              ))}</ol>
            </Section>
          )}
          {a.albums.length > 0 && (
            <Section title="Discografia">
              {studio.length > 0 && <Discs title="Álbuns" items={studio} />}
              {rest.length > 0 && <details className="mt-6"><summary className="py-2 font-medium text-lilas">Singles, EPs, ao vivo e coletâneas ({rest.length})</summary><div className="mt-4"><Discs items={rest} /></div></details>}
              {a.albumTotal > a.albums.length && <p className="mt-5 text-sm text-cinza">Aqui estão {a.albums.length} de {a.albumTotal.toLocaleString("pt-BR")} lançamentos. <a href={`https://musicbrainz.org/artist/${a.mbid}`} target="_blank" rel="noreferrer" className="underline hover:text-prata">Ver todos no MusicBrainz</a></p>}
            </Section>
          )}
        </div>
        <aside aria-label="Ficha e links">
          <Section title="Ficha">
            <dl className="space-y-2.5">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3"><dt className="text-cinza">{k}</dt><dd>{v}</dd></div>)}</dl>
          </Section>
          {a.influences.length > 0 && <Section title="Influências"><ul className="space-y-1.5">{a.influences.map((x) => <li key={x.wikidata}><Link href={`/explorar?q=${encodeURIComponent(x.name)}`} className="inline-block py-0.5 hover:text-lilas">{x.name}</Link></li>)}</ul></Section>}
          {a.relations.length > 0 && <Section title="Artistas relacionados"><ul className="space-y-2.5">{a.relations.slice(0, 18).map((r) => <li key={r.mbid + r.relation}><Link href={`/artistas/${r.mbid}`} className="font-medium hover:text-lilas">{r.name}</Link><span className="block text-sm text-cinza">{r.relation}</span></li>)}</ul></Section>}
          <Section title="Fontes e links">
            <ul className="space-y-1.5"><li><a href={`https://musicbrainz.org/artist/${a.mbid}`} target="_blank" rel="noreferrer" className="inline-block py-0.5 hover:text-lilas">MusicBrainz</a></li>{a.links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer nofollow" className="inline-block py-0.5 hover:text-lilas">{LINKS[l.tipo] ?? l.tipo}</a></li>)}</ul>
          </Section>
        </aside>
      </div>
      {hints && (
        <Section title="Para onde ir daqui" note="Gêneros comparados com este DNA. O número é a afinidade, de 0 a 100, na mesma régua do Artist Mix.">
          <dl className="divide-y divide-linha border-y border-linha">
            <Hints title="Perto deste som" items={hints.proximos} />
            <Hints title="Contraste para misturar" items={hints.contrastes} />
          </dl>
        </Section>
      )}
      <Suspense fallback={<Section title="Ouvidos juntos"><GridSkeleton n={6} /></Section>}><HeardTogether artist={a} /></Suspense>
      <Suspense fallback={<Section title="Da mesma cena"><GridSkeleton n={6} /></Section>}><Scene artist={a} /></Suspense>
    </div>
  );
}

const Hints = ({ title, items }: { title: string; items: GenreHint[] }) => (
  <div className="grid gap-x-8 gap-y-1 py-3.5 md:grid-cols-[15rem_minmax(0,1fr)]">
    <dt className="text-cinza">{title}</dt>
    <dd className="flex flex-wrap gap-x-5 gap-y-1">{items.map((g) => <Link key={g.id} href={`/explorar?genero=${encodeURIComponent(g.id)}`} className="py-1.5 hover:text-lilas pointer-coarse:py-[0.7rem]">{g.nome} <span className="numero text-sm text-cinza">{g.afinidade}</span></Link>)}</dd>
  </div>
);

async function HeardTogether({ artist }: { artist: Artist }) {
  const list = await similar(artist.mbid);
  if (!list.length) return null;
  return <Section title="Ouvidos juntos" note={`Quem aparece nas mesmas sessões de escuta que ${artist.name}, segundo o ListenBrainz.`}><CardGrid>{list.map((x) => <ArtistCard key={x.mbid} artist={x} />)}</CardGrid></Section>;
}

async function Scene({ artist }: { artist: Artist }) {
  const others = await similar(artist.mbid);
  const list = await sameScene(artist, others.map((x) => x.mbid)).catch(() => []);
  if (!list.length) return null;
  return <Section title="Da mesma cena" note="Artistas com os mesmos gêneros principais no MusicBrainz, dos mais aos menos próximos no DNA."><CardGrid>{list.map((x) => <ArtistCard key={x.mbid} artist={x} />)}</CardGrid></Section>;
}

const list = (xs: string[]) => { const s = xs.join(", "); return s.charAt(0).toUpperCase() + s.slice(1); };

function Discs({ title, items }: { title?: string; items: Artist["albums"] }) {
  const T: Record<string, string> = { Single: "Single", EP: "EP", Album: "Álbum", Live: "Ao vivo", Compilation: "Coletânea", Soundtrack: "Trilha", Remix: "Remix", Demo: "Demo" };
  return (
    <>
      {title && <h3 className="mb-3 font-semibold">{title}</h3>}
      <ul className="grid grid-cols-2 gap-x-4 gap-y-5 xs:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-5">{items.map((d) => (
        <li key={d.mbid} className="min-w-0">
          <DiscCover mbid={d.mbid} title={d.title} />
          <span className="mt-2 line-clamp-2 font-medium leading-snug">{d.title}</span>
          <span className="text-sm text-cinza">{[year(d.date), !title && (T[d.secondaryTypes[0] ?? d.primaryType ?? ""] ?? d.primaryType)].filter(Boolean).join(", ")}</span>
        </li>
      ))}</ul>
    </>
  );
}
