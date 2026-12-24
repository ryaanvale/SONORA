import { refineDna } from "@/lib/ai/dna";
import { artistWithDna, saveDna } from "@/lib/catalog";
import { hasAI } from "@/lib/env";
import { toResponse } from "@/lib/errors";
import { spend, throttleByIp } from "@/lib/limits";
import { isFinalDna } from "@/lib/music/types";
import { getViewer, requireViewer } from "@/lib/supabase/server";

export const maxDuration = 90;
type Ctx = { params: Promise<{ mbid: string }> };

export async function GET(_: Request, { params }: Ctx) {
  try {
    await throttleByIp("dna", 60, 60);
    const { artist, dna } = await artistWithDna((await params).mbid);
    const refinavel = !isFinalDna(dna) && hasAI() && !!(await getViewer());
    return Response.json({ mbid: artist.mbid, name: artist.name, imageUrl: artist.imageUrl, dna, refinavel });
  } catch (e) {
    return toResponse(e);
  }
}

/** Refina o DNA com IA. O resultado fica no catálogo e serve a todos. */
export async function POST(_: Request, { params }: Ctx) {
  try {
    const viewer = await requireViewer();
    const { artist, dna } = await artistWithDna((await params).mbid);
    if (isFinalDna(dna)) return Response.json({ dna });
    const refund = await spend(viewer.id, "DNA");
    try {
      const refined = await refineDna(artist, dna);
      await saveDna(artist, refined);
      return Response.json({ dna: refined });
    } catch (e) {
      await refund();
      throw e;
    }
  } catch (e) {
    return toResponse(e);
  }
}
