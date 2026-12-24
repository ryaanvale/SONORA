const P = {
  casa: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z",
  busca: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm5-2 4.500 4.500",
  mix: "M6 4v9m0 4v3M12 4v3m0 4v9M18 4v11m0 4v1M4 15h4M10 9h4M16 17h4",
  estudio: "M4 20h16M6 16l10-10 3 3L9 19H6z",
  gente: "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zm-6 9c0-3.500 2.700-6 6-6s6 2.500 6 6M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500c1.900.9 3 2.900 3 5.500",
  biblioteca: "M5 4v16M10 4v16M14.500 4.600l4.500 15",
  mais: "M12 5v14M5 12h14",
  fechar: "M6 6l12 12M18 6 6 18",
  check: "M5 12.500l4.500 4.500L19 7",
  coracao: "M12 20s-7.500-4.600-7.500-10A4.300 4.300 0 0 1 12 7.300 4.300 4.300 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z",
  marcador: "M6 4h12v16l-6-4.500L6 20z",
  balao: "M4 5h16v11H11l-4.500 4v-4H4z",
  girar: "M19 12a7 7 0 1 1-2-4.900M19 4v4h-4",
  cima: "M12 19V6M6 11l6-6 6 6",
  baixo: "M12 5v13M6 13l6 6 6-6",
  lixo: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  abrir: "M7 10l5 5 5-5",
  link: "M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1",
  dado: "M5 5h14v14H5zM9 9h.01M15 15h.01M12 12h.01",
} as const;
export type IconName = keyof typeof P;

export function Icon({ name, size = 18, fill = false }: { name: IconName; size?: number; fill?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      <path d={P[name]} />
    </svg>
  );
}
