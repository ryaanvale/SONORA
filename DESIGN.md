---
name: SONORA
description: Laboratório de fusão musical em que o DNA de cada artista é uma onda
colors:
  preto: "#000000"
  grafite: "#131217"
  fumo: "#1e1c25"
  linha: "#34303f"
  borda: "#6d6780"
  prata: "#f0eef5"
  cinza: "#a8a3b6"
  violeta-escuro: "#6b3df0"
  violeta: "#8a5bff"
  violeta-claro: "#b494ff"
  lilas: "#cdbbff"
  ultravioleta: "#1a0b3d"
  alerta: "#ff9db0"
  artista-1: "#9a6bff"
  artista-2: "#f27bd8"
  artista-3: "#6e9bff"
  artista-4: "#dccfff"
  artista-5: "#ff9a8f"
typography:
  display:
    fontFamily: "Anybody Variable, Instrument Sans Variable, sans-serif"
    fontSize: "clamp(1.9rem, 5.5vw, 6rem)"
    fontWeight: 720
    lineHeight: 0.98
    letterSpacing: "-0.03em"
    fontVariation: "'wdth' 135"
  headline:
    fontFamily: "Anybody Variable, Instrument Sans Variable, sans-serif"
    fontSize: "clamp(1.375rem, 3.6vw, 2.9rem)"
    fontWeight: 640
    lineHeight: 1.04
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 108"
  numero:
    fontFamily: "Anybody Variable, sans-serif"
    fontWeight: 600
    fontFeature: "tnum"
    fontVariation: "'wdth' 90"
  body:
    fontFamily: "Instrument Sans Variable, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
spacing:
  margem-celular: "16px"
  margem: "32px"
  secao-celular: "112px"
  secao: "176px"
components:
  botao:
    backgroundColor: "{colors.violeta-escuro}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 16px"
  botao-hover:
    backgroundColor: "{colors.violeta}"
  botao-quieto:
    textColor: "{colors.prata}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 14px"
  campo:
    backgroundColor: "{colors.preto}"
    textColor: "{colors.prata}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
---

# Design System: SONORA

## Overview

**Creative North Star: "A corda"**

Tudo na SONORA é uma corda esticada num palco preto. Parada, ela é uma linha. Quando recebe o DNA de um artista, vibra: cada uma das dez dimensões é a amplitude de um harmônico. Duas cordas somadas dão a terceira, mais clara, que é a fusão. A mesma linha separa seções, sublinha campos, vira gráfico, letra e capa.

O preto é fundo de estúdio, não decoração. A cor aparece onde há som: violeta e orquídea são sempre o primeiro e o segundo artista, em qualquer tela. O título é largo como uma onda grave e carrega a personalidade; o texto de apoio fica quieto.

**Key Characteristics:**
- Preto puro, linhas finas, nenhuma sombra.
- Letras largas (135%) nos momentos de marca, normais nas telas de trabalho.
- Ondas sempre calculadas a partir de dados.
- Um único momento de espetáculo, na abertura; o resto do produto é rápido e silencioso.

## Colors

Preto e cinzas frios com uma família violeta. As cores dos artistas são dados, não enfeite.

### Primary
- **Violeta escuro** (#6b3df0): fundo da ação principal, com texto branco.
- **Violeta** (#8a5bff): hover da ação principal, item ativo, barras do espectro.
- **Violeta claro** (#b494ff): o primeiro artista quando ele é texto sobre preto.
- **Lilás** (#cdbbff): links, foco do teclado, refrões.

### Secondary
- **Artistas 1 a 5** (#9a6bff, #f27bd8, #6e9bff, #dccfff, #ff9a8f): na ordem em que foram escolhidos, em ondas, controles e nomes.

### Tertiary
- **Ultravioleta** (#1a0b3d): fundo da capa padrão e da faixa da descoberta do dia.

### Neutral
- **Preto** (#000000), **Grafite** (#131217) e **Fumo** (#1e1c25): página, superfície e superfície ativa.
- **Linha** (#34303f) e **Borda** (#6d6780): separadores e contornos. Borda nunca é cor de texto.
- **Prata** (#f0eef5) e **Cinza** (#a8a3b6): texto e texto de apoio.

### Named Rules
**The Voz Rule.** A primeira cor é do primeiro artista e a segunda, do segundo. Não usar orquídea como destaque genérico.

**The Soma Rule.** A linha prata é a fusão. Ela só aparece quando existe fusão.

## Typography

**Display Font:** Anybody (variável em peso e largura). **Body Font:** Instrument Sans.

A largura da letra se comporta como o som: abre no título, fecha nos números.

### Hierarchy
- **Display** (`titulo-largo`: 720, 135%, 0.98): abertura, seções da página inicial, nome do artista, título da música.
- **Headline** (`titulo`: 640, 108%, 1.04): títulos das telas de trabalho e das seções internas.
- **Número** (`numero`: 600, 90%, algarismos tabulares): BPM, afinidade, porcentagens.
- **Body** (Instrument Sans 400, 15px, 1.5; 16 a 18px na página inicial): no máximo 66 caracteres por linha.

## Layout

Uma margem lateral única (`margem`): 16px no celular, 32px a partir de 1024px, e conteúdo limitado a 104rem em telas muito largas. Topo, abertura, seções e rodapé alinham por ela.

Navegação no topo (64px) no computador; no celular, topo de 56px e barra de seis itens embaixo. A bandeja da mistura fica presa ao pé da tela sempre que há artista escolhido e a tela não mostra a mistura de outro jeito (`data-mistura`).

A página inicial respira: 112px entre seções no celular, 176px no computador. As telas de trabalho usam 48px.

## Elevation & Depth

Sem sombras e sem desfoque decorativo. A profundidade vem de camadas de cinza e, na abertura, de foco de lente: cordas longe do plano de foco abrem e perdem luz.

## Shapes

Cantos discretos: 6px em controles, 8px em fotos e painéis. Capas de música têm cantos retos. Separadores são linhas de 1px que vão de margem a margem.

## Components

### Buttons
Diretos e baixos. Principal em violeta escuro com texto branco; `botao-quieto` com contorno de linha; `botao-texto` só texto em cinza. 40px de altura no mouse, 44px no toque. Foco com contorno lilás de 2px.

### Inputs
`campo`: fundo preto, contorno fino, borda lilás no foco. No console da página inicial, o campo é uma linha com o nome em letra grande.

### Navigation
Texto em cinza; o item ativo fica prata com um traço violeta embaixo. Sobre a abertura o topo perde o fundo.

### Fader
Controle de influência: trilho de 4px, cursor retangular de 12 por 26px, cada lado na cor do seu artista.

### Signature Component: a corda
`src/lib/music/wave.ts` é a única fonte das ondas. `FusionWave`, `Glyph`, `Strip`, `Ripple`, `CoverArt` e a abertura usam os mesmos harmônicos, fases e ganhos.

### Signature Component: a abertura
`src/components/opening`. Uma cena em WebGL presa à tela enquanto os textos rolam no fluxo normal da página. Cinco poses: hélice, dimensões, soma, letra e capa. Os rótulos são HTML, e a cena lê a posição deles. As linhas se apagam atrás do texto. Quem tem conta vê a versão de dois capítulos.

## Do's and Don'ts

### Do:
- **Do** calcular qualquer onda nova com `wave()` e o vetor de dez dimensões.
- **Do** escrever título, depois explicação. O nome da seção basta.
- **Do** manter as ondas paráveis: componentes com movimento próprio usam `useStill()`.
- **Do** sublinhar links dentro de texto (`ligacao`).

### Don't:
- **Don't** pôr rótulo pequeno acima do título, numerar seções ou usar gradiente em texto.
- **Don't** usar fonte monoespaçada para parecer técnico; números usam `numero`.
- **Don't** animar a entrada de cada seção. O espetáculo é a abertura.
- **Don't** usar brilho, vidro ou sombra para destacar algo.
- **Don't** exibir foto de artista sem o crédito na página dele.
