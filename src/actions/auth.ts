"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { AppError, userMessage } from "@/lib/errors";
import { throttleByIp } from "@/lib/limits";
import { safeNext } from "@/lib/safe-next";
import { requireViewer, userClient } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: string; values?: Record<string, string> };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const email = z.email();
const username = /^[a-z0-9_]{3,24}$/;
const back = () => `${env.siteUrl()}/auth/confirm`;

export async function signIn(_: FormState, f: FormData): Promise<FormState> {
  const values = { email: text(f, "email") };
  try {
    await throttleByIp("entrar", 10, 300);
    const db = await userClient();
    const { error } = await db.auth.signInWithPassword({ email: values.email, password: String(f.get("password") ?? "") });
    if (error) {
      if (error.code === "email_not_confirmed") throw new AppError("Confirme seu e-mail pelo link que enviamos antes de entrar.");
      if (error.status === 429) throw new AppError("Muitas tentativas. Espere alguns minutos.");
      if (error.status && error.status >= 500) throw error;
      throw new AppError("E-mail ou senha incorretos.");
    }
  } catch (e) {
    return { error: userMessage(e), values };
  }
  revalidatePath("/", "layout");
  redirect(safeNext(text(f, "next")));
}

export async function signUp(_: FormState, f: FormData): Promise<FormState> {
  const values = { email: text(f, "email"), display_name: text(f, "display_name"), username: text(f, "username").toLowerCase() };
  const password = String(f.get("password") ?? "");
  let logged = false;
  try {
    await throttleByIp("cadastro", 6, 3600);
    if (!values.display_name || values.display_name.length > 60) throw new AppError("Informe o nome que vai aparecer nas suas músicas, com até 60 caracteres.");
    if (!username.test(values.username)) throw new AppError("O nome de usuário precisa ter de 3 a 24 letras minúsculas, números ou _.");
    if (!email.safeParse(values.email).success) throw new AppError("Confira o e-mail digitado.");
    if (password.length < 8) throw new AppError("A senha precisa ter pelo menos 8 caracteres.");
    const db = await userClient();
    const { data: taken } = await db.from("profiles").select("id").eq("username", values.username).maybeSingle();
    if (taken) throw new AppError("Esse nome de usuário já está em uso.");
    const { data, error } = await db.auth.signUp({ email: values.email, password, options: { data: { username: values.username, display_name: values.display_name }, emailRedirectTo: back() } });
    if (error) {
      if (error.code === "user_already_exists") throw new AppError("Já existe uma conta com esse e-mail. Entre ou recupere a senha.");
      if (error.code === "weak_password") throw new AppError("Escolha uma senha mais forte, misturando letras, números e símbolos.");
      if (error.status === 429) throw new AppError("Muitos cadastros agora. Tente de novo em alguns minutos.");
      throw error;
    }
    logged = !!data.session;
  } catch (e) {
    return { error: userMessage(e), values };
  }
  if (logged) {
    revalidatePath("/", "layout");
    redirect(safeNext(text(f, "next")));
  }
  return { ok: `Enviamos um link de confirmação para ${values.email}. Abra-o para ativar a conta.` };
}

export async function signOut() {
  const db = await userClient();
  await db.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function requestReset(_: FormState, f: FormData): Promise<FormState> {
  const values = { email: text(f, "email") };
  try {
    await throttleByIp("senha", 5, 3600);
    if (!email.safeParse(values.email).success) throw new AppError("Confira o e-mail digitado.");
    const db = await userClient();
    const { error } = await db.auth.resetPasswordForEmail(values.email, { redirectTo: `${back()}?next=/nova-senha` });
    if (error) console.error("[sonora] recuperação:", error.message);
    // Mesma resposta exista ou não a conta, para não revelar quem tem cadastro.
    return { ok: "Se houver uma conta com esse e-mail, o link para criar uma nova senha chega em instantes." };
  } catch (e) {
    return { error: userMessage(e), values };
  }
}

export async function setPassword(_: FormState, f: FormData): Promise<FormState> {
  try {
    await requireViewer();
    const password = String(f.get("password") ?? "");
    if (password.length < 8) throw new AppError("A senha precisa ter pelo menos 8 caracteres.");
    const db = await userClient();
    const { error } = await db.auth.updateUser({ password });
    if (error) {
      if (error.code === "same_password") throw new AppError("A nova senha precisa ser diferente da atual.");
      if (error.code === "weak_password") throw new AppError("Escolha uma senha mais forte.");
      throw error;
    }
  } catch (e) {
    return { error: userMessage(e) };
  }
  redirect("/perfil?senha=1");
}

export async function updateProfile(_: FormState, f: FormData): Promise<FormState> {
  const values = { display_name: text(f, "display_name"), username: text(f, "username").toLowerCase(), bio: text(f, "bio") };
  try {
    const v = await requireViewer();
    if (!values.display_name || values.display_name.length > 60) throw new AppError("O nome precisa ter de 1 a 60 caracteres.");
    if (!username.test(values.username)) throw new AppError("O nome de usuário precisa ter de 3 a 24 letras minúsculas, números ou _.");
    if (values.bio.length > 400) throw new AppError("A apresentação pode ter até 400 caracteres.");
    const db = await userClient();
    const { error } = await db.from("profiles").update(values).eq("id", v.id);
    if (error?.code === "23505") throw new AppError("Esse nome de usuário já está em uso.");
    if (error) throw error;
    revalidatePath("/", "layout");
    return { ok: "Perfil salvo.", values };
  } catch (e) {
    return { error: userMessage(e), values };
  }
}
