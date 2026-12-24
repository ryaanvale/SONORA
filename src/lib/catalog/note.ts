import { countryName } from "./countries";
import type { ArtistCard } from "./types";

/** Uma linha que ajuda a distinguir homônimos. */
export const noteFor = (a: ArtistCard) => a.disambiguation || [a.tags[0], countryName(a.country) ?? a.area].filter(Boolean).join(", ") || null;
