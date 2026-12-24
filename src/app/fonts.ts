import localFont from "next/font/local";

/**
 * Os alfabetos latinos básicos entram com prioridade, para o título não mudar de
 * tamanho quando a fonte chega. Os demais caracteres (nomes tchecos, turcos,
 * vietnamitas…) vêm do pacote @fontsource, só quando aparecem.
 */
const titulo = localFont({
  src: "../../node_modules/@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "50% 150%" }],
  variable: "--fonte-titulo",
  display: "swap",
  adjustFontFallback: false,
});
const texto = localFont({
  src: "../../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2",
  weight: "400 700",
  variable: "--fonte-texto",
  display: "swap",
  adjustFontFallback: false,
});

export const fontes = `${titulo.variable} ${texto.variable}`;
