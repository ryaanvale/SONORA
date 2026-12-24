import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Studio } from "@/components/studio";
import { hasAudio, hasDatabase } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { getProject } from "@/lib/projects";
import { getViewer, userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Estúdio" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase()) redirect("/estudio");
  if (!(await getViewer())) redirect(`/entrar?next=/estudio/${id}`);
  let project;
  try {
    project = await getProject(id);
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  }
  const { data: pub } = await (await userClient()).from("publications").select("id,visibility,cover").eq("project_id", id).maybeSingle();
  return <Studio key={project.id} project={project} publication={pub as never} audioReady={hasAudio()} />;
}
