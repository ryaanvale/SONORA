
export type LocalArtist = {
  id: string;
  name: string;
  aliases: string[];
  country: string;
  type: "person" | "group";
  genres: string[];
  begin: string | null;
  end: string | null;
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
    musicbrainzId: null,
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
    musicbrainzId: null,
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
    musicbrainzId: null,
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
    musicbrainzId: null,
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
    musicbrainzId: null,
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
    musicbrainzId: null,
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
    musicbrainzId: null,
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
    musicbrainzId: null,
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
    musicbrainzId: null,
  },
  {
    id: "sepultura",
    name: "Sepultura",
    aliases: [],
    country: "BR",
    type: "group",
    genres: ["heavy metal", "thrash metal", "death metal"],
    begin: "1984",
    end: null,
    musicbrainzId: null,
  },
];
