
export type LocalArtist = {
  id: string;
  name: string;
  aliases: string[];
  country: string;
  type: "person" | "group";
  genres: string[];
  begin: string | null;
  end: string | null;
  /** Identificador conferido no MusicBrainz. Sem ele a entrada não aparece: mix, favoritos e DNA dependem dele. */
  musicbrainzId: string | null;
};

export const LOCAL_ARTISTS: LocalArtist[] = [
  {
    id: "raul-seixas",
    name: "Raul Seixas",
    aliases: ["Raulzito", "Maluco Beleza"],
    country: "BR",
    type: "person",
    genres: ["rock", "rock brasileiro", "mpb"],
    begin: "1945",
    end: "1989",
    musicbrainzId: "c4efd92a-5692-41d5-91bb-b23d4b75e735",
  },
  {
    id: "legiao-urbana",
    name: "Legião Urbana",
    aliases: ["Legiao Urbana"],
    country: "BR",
    type: "group",
    genres: ["rock", "rock brasileiro", "post-punk"],
    begin: "1982",
    end: "1996",
    musicbrainzId: "47685be0-926f-4be9-b1ae-e32da47a3b99",
  },
  {
    id: "rita-lee",
    name: "Rita Lee",
    aliases: ["Rainha do Rock Brasileiro"],
    country: "BR",
    type: "person",
    genres: ["rock", "mpb", "tropicalia"],
    begin: "1947",
    end: "2023",
    musicbrainzId: "3f962bf0-42a0-45a0-830f-07b66301d35f",
  },
  {
    id: "tim-maia",
    name: "Tim Maia",
    aliases: [],
    country: "BR",
    type: "person",
    genres: ["soul", "funk", "mpb"],
    begin: "1942",
    end: "1998",
    musicbrainzId: "446ac261-09ae-43f4-a7e1-2c753c0813ce",
  },
  {
    id: "caetano-veloso",
    name: "Caetano Veloso",
    aliases: [],
    country: "BR",
    type: "person",
    genres: ["mpb", "tropicalia", "samba"],
    begin: "1942",
    end: null,
    musicbrainzId: "f07dbc2f-317b-470f-bad4-5f1b0eb6faf1",
  },
  {
    id: "gilberto-gil",
    name: "Gilberto Gil",
    aliases: [],
    country: "BR",
    type: "person",
    genres: ["mpb", "tropicalia", "reggae"],
    begin: "1942",
    end: null,
    musicbrainzId: "cf6b70f6-2616-481c-912c-0263cabfc974",
  },
  {
    id: "chico-buarque",
    name: "Chico Buarque",
    aliases: [],
    country: "BR",
    type: "person",
    genres: ["mpb", "samba"],
    begin: "1944",
    end: null,
    musicbrainzId: "3a5d1cc7-627e-48ea-aba3-fdd20d782c33",
  },
  {
    id: "djavan",
    name: "Djavan",
    aliases: [],
    country: "BR",
    type: "person",
    genres: ["mpb", "samba", "jazz"],
    begin: "1949",
    end: null,
    musicbrainzId: "751e517d-9663-4692-8c20-942e16d484c5",
  },
  {
    id: "milton-nascimento",
    name: "Milton Nascimento",
    aliases: [],
    country: "BR",
    type: "person",
    genres: ["mpb", "jazz", "clube da esquina"],
    begin: "1942",
    end: null,
    musicbrainzId: "1bfa27e3-0376-4206-a772-4586e25a64f5",
  },
  {
    id: "sepultura",
    name: "Sepultura",
    aliases: [],
    country: "BR",
    type: "group",
    genres: ["heavy metal", "thrash metal", "death metal"],
    begin: "1984",
    end: "2026",
    musicbrainzId: "1d93c839-22e7-4f76-ad84-d27039efc048",
  },
];
