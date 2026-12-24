"use client";
import { useEffect } from "react";
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return <div className="margem pt-10"><h1 className="titulo text-4xl">Esta página não carregou</h1><p className="mt-2 text-cinza">Pode ser uma falha passageira do servidor ou da sua conexão.</p><button onClick={reset} className="botao mt-6">Carregar de novo</button></div>;
}
