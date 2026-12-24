export default function Loading() {
  return <div className="grid gap-9 margem pt-8 md:grid-cols-[17rem_minmax(0,1fr)] md:items-end" role="status" aria-label="Carregando o artista"><div className="esqueleto aspect-square max-w-72" /><div><div className="esqueleto h-16 max-w-xl" /><div className="esqueleto mt-4 h-5 w-64" /><p className="mt-6 text-sm text-cinza">Reunindo discografia, biografia e DNA musical. Na primeira visita leva alguns segundos.</p></div></div>;
}
