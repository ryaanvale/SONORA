# SONORA

Laboratório de fusão musical: a pessoa escolhe de dois a cinco artistas reais, a SONORA combina o DNA musical deles e compõe uma letra inédita, com proposta de arranjo, para editar, versionar, publicar e transformar em áudio.

Next.js 16, TypeScript, Tailwind CSS 4, Supabase (PostgreSQL e Auth), OpenAI, MusicBrainz, ListenBrainz, Wikidata, Wikipédia e Wikimedia Commons.

## 1. Ver funcionando agora, sem nenhuma chave

Precisa do Node 20.9 ou mais novo.

```bash
npm install
npm run dev
```

Abra http://localhost:3000. Busca, perfis e a análise da fusão já funcionam com dados reais. Contas, letras e comunidade pedem os passos seguintes.

## 2. Supabase: contas, projetos e comunidade

1. Crie um projeto em supabase.com.
2. Em **SQL Editor**, rode os quatro arquivos de `supabase/migrations`, na ordem do nome. (Com a CLI do Supabase, `supabase db push` faz o mesmo.)
3. Copie `.env.example` para `.env.local` e preencha com os valores de **Settings > API Keys**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (nunca exponha; só o servidor lê)
4. Em **Authentication > URL Configuration**, defina o Site URL e inclua `http://localhost:3000/auth/confirm**` e o endereço de produção equivalente em Redirect URLs.
5. Em **Authentication > Email Templates**, troque os links para funcionarem em qualquer aparelho:
   - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/nova-senha`

O envio de e-mail padrão do Supabase tem limite baixo. Para produção, configure um SMTP próprio.

## 3. Inteligência artificial

Preencha `OPENAI_API_KEY`. Por padrão, `gpt-6.2-sol` escreve as letras e `gpt-6.1-terra` faz as análises. Dá para trocar por `OPENAI_MODEL_LYRICS` e `OPENAI_MODEL_ANALYSIS`.

As cotas diárias por usuário ficam em `LIMIT_COMPOSE`, `LIMIT_EDIT`, `LIMIT_DNA` e `LIMIT_AUDIO`. Defina também um teto de gasto no painel da OpenAI.

## 4. Fontes do catálogo

- `MUSICBRAINZ_CONTACT`: um e-mail ou site real. O MusicBrainz exige identificação.
- `LISTENBRAINZ_TOKEN` (opcional): grátis em listenbrainz.org/settings. A lista de principais músicas só aparece com ele; populares e “Ouvidos juntos” funcionam sem token.

Quando o MusicBrainz não responde, a busca usa o último resultado guardado e, na falta dele, o catálogo local de `src/lib/catalog/artists.ts`, sempre com aviso na tela. Cada entrada desse arquivo precisa do MBID conferido em musicbrainz.org.

“Ouvidos juntos”, no perfil, vem da API experimental do ListenBrainz (`labs.api.listenbrainz.org`). Se ela sair do ar, a seção some e o resto da página continua.

## 5. Áudio (opcional)

Com `ELEVENLABS_API_KEY`, o estúdio ganha o botão **Produzir a música**, que gera voz, melodia e arranjo pelo Eleven Music e guarda o arquivo num bucket privado. Sem a chave, o estúdio mostra o roteiro de produção para usar em outro lugar.

Para usar outro serviço, implemente a interface `AudioProvider` em `src/lib/audio/index.ts`. Letra e áudio são módulos separados.

## 6. Publicar na internet

Use uma hospedagem que rode Next.js e permita funções de até 300 segundos (a composição e o áudio são demorados). Cadastre as variáveis de ambiente **antes** do build e aponte `NEXT_PUBLIC_SITE_URL` para o domínio final.

## Como a fusão funciona

1. **DNA musical** (`src/lib/music/dna.ts`): dez dimensões de 0 a 100, faixa de BPM e sete grupos de traços. Nasce dos gêneros votados no MusicBrainz, cruzados com 63 perfis de gênero, e depois é refinado pela IA uma única vez por artista.
2. **Fusão** (`fusion.ts`): média ponderada das dimensões, traços disputados por influência, encontros entre o que cada lado tem de exclusivo e cálculo de afinidade. O BPM é escolhido em oitavas rítmicas, porque 70 e 140 são o mesmo pulso; quando duas leituras empatam, fica a mais perto de 100.
3. **Onda** (`wave.ts`): cada dimensão é a amplitude de um harmônico. A onda da fusão é, matematicamente, a soma ponderada das ondas dos artistas.
4. **Identidade** e **letra** (`src/lib/ai/compose.ts`): a IA define a proposta híbrida, escreve a letra, e o código confere estrutura, repetição e nomes. Se algo falhar, a letra volta para revisão uma vez.

**Originalidade.** O modelo que compõe não recebe os nomes dos artistas, só "Referência A (60%)" e características gerais. Se a pessoa citar um dos artistas escolhidos na descrição, o nome é retirado. Isso reduz muito o risco de imitação, mas não substitui a revisão humana: nenhuma ferramenta garante que um verso nunca coincida com outro existente.

## Página inicial

A abertura (`src/components/opening`) conta o produto com um só objeto, desenhado em WebGL sem biblioteca: dois DNAs em hélice, as dez dimensões, a soma, a letra e a capa. Os textos são HTML comum e rolam com a página. Quem prefere menos movimento, ou usa **Parar as ondas**, vê uma imagem parada por capítulo; em aparelho sem placa de vídeo isso acontece sozinho. Sem WebGL ou sem JavaScript, entram `public/abertura-larga.webp` e `public/abertura.webp`. Quem está com a conta aberta vê uma versão mais curta.

- Textos dos capítulos: `src/components/opening/opening.tsx`.
- Combinações sugeridas: `src/lib/ideas.ts`. A prévia usa o gênero principal de cada artista; ao abrir, a conta é refeita com os dados do catálogo.
- Produto e sistema visual: `PRODUCT.md` e `DESIGN.md`, no formato que o Impeccable lê antes de mexer na interface.

## Mapa do código

| Pasta | O que tem |
| --- | --- |
| `src/app` | Páginas e rotas de API |
| `src/components` | Interface (`opening`: abertura; `home`: seções da página inicial) |
| `src/actions` | Ações do servidor: conta, biblioteca, projetos |
| `src/lib/catalog` | Busca, perfis, cache e limite de 1 requisição por segundo ao MusicBrainz |
| `src/lib/music` | DNA, fusão e onda, sem dependência de servidor |
| `src/lib/ai`, `src/lib/audio` | Composição e produção |
| `supabase/migrations` | Tabelas, funções e regras de acesso (RLS) |

Para aceitar mais de cinco artistas, mude `MAX_ARTISTS` em `fusion.ts` e acrescente cores em `COLORS`.

## Testes

```bash
npm run typecheck
npm test
```

O teste de ponta a ponta (`tests/e2e/run.sh`) sobe a aplicação com um Postgres local e percorre cadastro, mix, composição, estúdio, publicação e comunidade com dois usuários. Precisa de Postgres e Playwright para Python. Os serviços externos são simulados, então ele **não** confirma que as APIs reais estão respondendo.

## Limites conhecidos

- O MusicBrainz aceita cerca de uma requisição por segundo por servidor. O cache absorve boa parte, mas com muita gente buscando ao mesmo tempo haverá fila. A saída é um espelho próprio, apontado em `MUSICBRAINZ_BASE_URL`.
- Artistas sem registro no MusicBrainz não aparecem na busca. Qualquer pessoa pode cadastrá-los lá.
- Fotos vêm do Wikimedia Commons, com crédito na página do artista. Quem não tem foto livre aparece com a própria onda.
- O PDF cobre alfabetos latinos ocidentais. Para os demais, use TXT.

## Antes de abrir ao público

Faltam decisões que são do negócio: termos de uso e política de privacidade (LGPD), exclusão de conta pelo usuário, canal de denúncia na comunidade e a política de direitos sobre as letras geradas. Vale consultar um advogado sobre o uso de nomes de artistas como referência.

## Licenças dos dados

MusicBrainz: dados principais em CC0; gêneros e etiquetas em CC BY-NC-SA 3.0, o que **exige acordo com a MetaBrainz para uso comercial**. Wikidata: CC0. Wikipédia: CC BY-SA 4.0. Fotos: a licença de cada arquivo no Commons. Capas de discos: Cover Art Archive, com direitos dos titulares.
