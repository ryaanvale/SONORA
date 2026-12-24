const CODES =
  "BR US GB PT AO MZ CV AR UY PY CL CO VE PE EC BO MX CU DO PR HT JM TT CA FR IT ES DE AT CH BE NL IE SE NO DK FI IS PL CZ HU RO GR TR RU UA RS HR IL LB EG MA DZ TN ML SN NG GH CM CD ET KE ZA ZW IN PK IR CN JP KR TW ID PH TH VN AU NZ".split(" ");

const names = new Intl.DisplayNames(["pt-BR"], { type: "region" });

export const countryName = (code: string | null | undefined) => {
  if (!code || !/^[A-Z]{2}$/.test(code)) return null;
  // Códigos especiais do MusicBrainz
  if (code === "XW") return "Mundo";
  if (code === "XE") return "Europa";
  return names.of(code) ?? code;
};

export const COUNTRIES = CODES.map((code) => ({ code, nome: names.of(code) ?? code })).sort((a, b) => (a.code === "BR" ? -1 : b.code === "BR" ? 1 : a.nome.localeCompare(b.nome, "pt")));
