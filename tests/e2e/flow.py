"""Percorre a SONORA como uma pessoa usaria, com dois usuários."""
import json, os, re, urllib.request
from playwright.sync_api import sync_playwright, expect

BASE = "http://127.0.0.1:3100"
OUT = os.environ.get("SHOTS", "/tmp/sonora-shots")
os.makedirs(OUT, exist_ok=True)
A = "11111111-1111-4111-8111-111111111111"
calls = lambda: json.load(urllib.request.urlopen("http://127.0.0.1:54400/__calls"))
step = lambda s: print("ok ", s, flush=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True, locale="pt-BR")
    pg = ctx.new_page()
    problems = []
    pg.on("pageerror", lambda e: problems.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and "coverartarchive" not in m.location.get("url", "") and "ERR_" not in m.text and problems.append(m.text))
    shot = lambda n, full=False: pg.screenshot(path=f"{OUT}/{n}.png", full_page=full)

    pg.goto(BASE); expect(pg.get_by_role("heading", level=1)).to_contain_text("Que música existe")
    expect(pg.get_by_text("Artista Alfa").first).to_be_visible(); pg.wait_for_timeout(500); shot("home", True); step("início com populares reais da API")

    # Abertura: cinco capítulos, controles que respondem, pausa que fica guardada
    expect(pg.locator(".abertura h2")).to_have_count(4); expect(pg.locator("[data-viva]")).to_have_count(1, timeout=15000)
    fusao = pg.locator(".abertura [aria-live=polite]"); expect(fusao).to_contain_text("Rock psicodélico com trap"); pg.get_by_label("Segundo gênero").select_option(label="Samba"); expect(fusao).to_contain_text("Rock psicodélico com samba")
    w = pg.get_by_label("Influência do primeiro gênero"); w.focus(); [pg.keyboard.press("ArrowLeft") for _ in range(25)]; expect(fusao).to_contain_text("Samba com rock psicodélico"); step("abertura refaz a fusão na hora")
    # Sem placa de vídeo a cena se aquieta sozinha, então o teste clica até a escolha ser "parado"
    while pg.evaluate("localStorage.getItem('sonora.movimento')") != "parado": pg.locator(".abertura").get_by_role("button", name=re.compile("as ondas")).click()
    pg.reload(); expect(pg.locator(".abertura").get_by_role("button", name="Mover as ondas")).to_be_visible(); step("ondas paradas continuam paradas")

    # O mix começa na própria página inicial
    pg.get_by_role("link", name="Pular abertura").click(); inicio = pg.locator("#comecar"); expect(inicio).to_be_in_viewport()
    for i, nome in enumerate(("primeiro", "segundo")):
        inicio.get_by_role("combobox", name=f"Nome do {nome} artista").fill(("Artista Alfa", "Artista Beta")[i]); inicio.get_by_role("option").first.click(timeout=15000)
    expect(inicio.get_by_text("Rock psicodélico com trap")).to_be_visible(timeout=15000); shot("home-mix"); inicio.get_by_role("link", name="Ver a fusão").click()
    expect(pg).to_have_url(f"{BASE}/mix"); expect(pg.get_by_role("heading", name="Rock psicodélico com trap")).to_be_visible(timeout=15000)
    pg.get_by_role("button", name="Tirar Artista Alfa").click(); pg.get_by_role("button", name="Tirar Artista Beta").click(); expect(pg.get_by_role("link", name=re.compile("Raul Seixas com Orochi"))).to_be_visible(); step("dois nomes na página inicial viram um mix")

    pg.goto(f"{BASE}/estudio"); expect(pg).to_have_url(re.compile("/entrar")); step("página privada exige login")

    pg.goto(f"{BASE}/explorar"); shot("explorar")
    pg.get_by_label("Buscar artistas").fill("rock psicodélico brasileiro"); expect(pg.get_by_text("Busca entendida como")).to_be_visible(); shot("busca"); step("busca por características")
    pg.get_by_label("Buscar artistas").fill("zzzz"); expect(pg.get_by_text("Nenhum artista encontrado")).to_be_visible(); step("busca vazia orienta")
    pg.get_by_label("Buscar artistas").fill("Artista Alfo"); expect(pg.get_by_text("Estes têm nomes parecidos")).to_be_visible(); expect(pg.get_by_role("link", name="Artista Alfa", exact=True)).to_be_visible(); step("erro de digitação sugere nomes parecidos")

    pg.goto(f"{BASE}/artistas/{A}", wait_until="networkidle"); expect(pg.get_by_text("Biografia fictícia")).to_have_count(1); expect(pg.get_by_text("Influência de Teste")).to_be_visible(); expect(pg.get_by_text("Faixa de Teste")).to_be_visible(); expect(pg.get_by_text("1963 a 1989")).to_be_visible()
    expect(pg.get_by_role("heading", name="Ouvidos juntos")).to_be_visible(); expect(pg.get_by_role("heading", name="Para onde ir daqui")).to_be_visible(); pg.wait_for_timeout(400); shot("artista", True); step("perfil completo, com recomendações")
    pg.goto(f"{BASE}/artistas/99999999-9999-4999-8999-999999999999"); expect(pg.get_by_text("Página não encontrada")).to_be_visible(); step("artista inexistente")

    # Mix sem conta: análise funciona, compor pede login
    pg.goto(f"{BASE}/mix?com=Artista%20Alfa%7CArtista%20Beta&de=BR%7CBR"); expect(pg.get_by_role("heading", name="Rock psicodélico com trap")).to_be_visible(timeout=15000)
    pg.get_by_role("button", name="Entrar e criar minha música").click(); expect(pg).to_have_url(re.compile("/entrar")); step("mix por nomes, análise sem conta")

    pg.get_by_role("link", name="Criar conta").last.click()
    pg.get_by_label("Nome artístico").fill("Ana Teste"); pg.get_by_label("Nome de usuário").fill("ana"); pg.get_by_label("E-mail").fill("ana@example.com"); pg.get_by_label("Senha").fill("curta")
    pg.locator("main").get_by_role("button", name="Criar conta").click(); expect(pg.get_by_role("alert").filter(has_text="A senha precisa ter")).to_be_visible(); expect(pg.get_by_label("E-mail")).to_have_value("ana@example.com")
    pg.get_by_label("Senha").fill("senha-forte-1"); pg.locator("main").get_by_role("button", name="Criar conta").click()
    expect(pg).to_have_url(f"{BASE}/mix"); step("cadastro volta ao mix com a mistura intacta")

    expect(pg.get_by_text("Refinando com IA")).to_have_count(0, timeout=15000); expect(pg.get_by_text("instrumentos alfa 1").first).to_be_visible(); step("DNA refinado por IA")
    s = pg.get_by_label("Influência de Artista Alfa"); s.focus()
    for _ in range(10): pg.keyboard.press("ArrowRight")
    expect(pg.get_by_label("Artista Alfa 60%, Artista Beta 40%")).to_be_visible(); step("controles somam 100")
    pg.get_by_text("Vida urbana", exact=True).click(); pg.get_by_text("Psicodélico", exact=True).click(); pg.get_by_label("Sua orientação").fill("no clima do Artista Alfa, com chuva"); pg.wait_for_timeout(400); shot("mix", True)
    pg.get_by_role("button", name="Pedir a leitura").click(); expect(pg.get_by_role("heading", name="Trap psicodélico de estrada")).to_be_visible(timeout=15000); shot("mix-ia"); step("leitura da IA antes da letra")
    pg.get_by_role("button", name="Criar minha música").click(); expect(pg).to_have_url(re.compile("/estudio/[0-9a-f-]{36}"), timeout=30000)
    ai = calls()["ai"]; letra = [c for c in ai if c["name"] in ("letra", "identidade_hibrida")]
    assert not any("Artista Alfa" in c["text"] or "Artista Beta" in c["text"] for c in letra), "nome de artista vazou para a composição"
    assert sum(c["name"] == "identidade_hibrida" for c in ai) == 1, "conceito não foi reaproveitado"
    assert "Vida urbana" in letra[-1]["text"] and "a referência, com chuva" in letra[-1]["text"]; step("composição criada, sem nomes de artistas no prompt")

    studio = pg.url
    title = pg.get_by_label("Título da música"); expect(title).to_have_value("Canção de teste 1"); pg.wait_for_timeout(500); shot("estudio", True)
    title.fill("Meu título"); v1 = pg.get_by_label("Letra: Verso 1"); v1.fill("Minha primeira linha\nMinha segunda linha"); expect(pg.get_by_text("Salvo", exact=True)).to_be_visible(timeout=8000)
    pg.reload(); expect(title).to_have_value("Meu título"); expect(v1).to_have_value("Minha primeira linha\nMinha segunda linha"); step("edição salva sozinha")
    item = pg.locator("li", has=pg.get_by_role("heading", name="Verso 1", exact=True)); item.get_by_role("button", name="Reescrever").click(); pg.get_by_role("button", name="Reescrever trecho").click()
    expect(v1).to_have_value(re.compile("Trecho novo"), timeout=10000); item.get_by_role("button", name="Desfazer").click(); expect(v1).to_have_value(re.compile("Minha primeira")); step("regenerar verso e desfazer")
    pg.get_by_role("button", name="Ver novos refrões").first.click(); pg.get_by_role("button", name="Usar este refrão").nth(1).click(timeout=10000); expect(pg.get_by_label("Letra: Refrão", exact=True)).to_have_value(re.compile("Refrão opção 2")); step("novos refrões")
    pg.get_by_role("button", name="Sugerir títulos").click(); pg.get_by_role("button", name="Título dois").click(timeout=10000); expect(title).to_have_value("Título dois"); step("títulos")
    pg.get_by_label("BPM").fill("90"); pg.get_by_label("Nome da versão").fill("Marco"); pg.get_by_role("button", name="Salvar versão").click(); expect(pg.get_by_text("Versão 2 salva.")).to_be_visible(timeout=8000); step("versão salva")
    pg.get_by_role("button", name="Criar versão alternativa").click(); pg.get_by_role("button", name="Escrever a versão").click(); expect(title).to_have_value("Canção de teste 2", timeout=15000)
    pg.get_by_role("button", name="Restaurar a versão 2").click(); expect(title).to_have_value("Título dois", timeout=10000); expect(pg.get_by_label("BPM")).to_have_value("90"); step("versão alternativa e restauração")
    for f in ("PDF", "TXT"):
        with pg.expect_download() as d: pg.get_by_role("button", name=f"Baixar {f}").click()
        d.value.save_as(f"{OUT}/letra.{f.lower()}")
    assert "Minha primeira linha" in open(f"{OUT}/letra.txt", encoding="utf-8-sig").read(); step("exportação PDF e TXT")
    pg.get_by_role("button", name="Produzir a música").click(); expect(pg.locator("audio")).to_be_visible(timeout=20000)
    au = calls()["audio"][0]; assert au["model_id"] == "music_v2" and all(3000 <= c["duration_ms"] <= 120000 for c in au["composition_plan"]["chunks"]) and "Artista" not in json.dumps(au, ensure_ascii=False) and au["composition_plan"]["chunks"][1]["positive_styles"] == ["english tag 1"]; step("áudio produzido em segundo plano")
    pg.get_by_role("button", name="Duplicar").click(); expect(title).to_have_value("Título dois (cópia)", timeout=10000); pg.goto(studio); step("duplicação")

    pg.get_by_role("button", name="Compartilhar").click(); pg.get_by_role("button", name="Sulcos").click(); pg.wait_for_timeout(300); shot("publicar"); pg.get_by_role("button", name="Publicar", exact=True).click()
    expect(pg.get_by_text("Publicada na comunidade.")).to_be_visible(timeout=10000); pub = pg.url.split("?")[0]; shot("publicacao", True); step("publicação")

    # Segunda pessoa
    c2 = b.new_context(viewport={"width": 1440, "height": 900}, locale="pt-BR"); q = c2.new_page()
    q.goto(f"{BASE}/cadastro"); q.get_by_label("Nome artístico").fill("Bia"); q.get_by_label("Nome de usuário").fill("ana"); q.get_by_label("E-mail").fill("bia@example.com"); q.get_by_label("Senha").fill("senha-forte-2")
    q.locator("main").get_by_role("button", name="Criar conta").click(); expect(q.get_by_text("já está em uso")).to_be_visible(); q.get_by_label("Nome de usuário").fill("bia"); q.get_by_label("Senha").fill("senha-forte-2"); q.locator("main").get_by_role("button", name="Criar conta").click(); expect(q).to_have_url(f"{BASE}/")
    q.goto(studio); expect(q.get_by_text("Página não encontrada")).to_be_visible(); step("projeto alheio é invisível")
    q.goto(pub); q.get_by_role("button", name="Curtir").click(); q.get_by_role("button", name="Salvar").click(); q.get_by_role("button", name="Seguir").click(); expect(q.get_by_role("button", name="Seguindo")).to_be_visible()
    q.get_by_label("Seu comentário").fill("Que fusão boa!"); q.get_by_role("button", name="Comentar").click(); expect(q.locator("li").get_by_text("Que fusão boa!")).to_be_visible()
    q.reload(); expect(q.get_by_role("button", name="Curtida (1)")).to_be_visible(); step("curtir, salvar, seguir e comentar")
    q.goto(f"{BASE}/comunidade?ver=seguindo"); expect(q.get_by_text("Título dois").first).to_be_visible(); q.goto(f"{BASE}/biblioteca"); expect(q.get_by_text("Título dois").first).to_be_visible()
    q.goto(f"{BASE}/comunidade"); expect(q.get_by_text("Artista Alfa + Artista Beta").last).to_be_visible(); q.screenshot(path=f"{OUT}/comunidade.png", full_page=True); step("ranking, seguindo e biblioteca")

    pg.goto(f"{BASE}/artistas/{A}"); pg.get_by_role("button", name="Favoritar").click(); expect(pg.get_by_role("button", name="Nos favoritos")).to_be_visible(); pg.wait_for_timeout(500); pg.goto(f"{BASE}/biblioteca"); expect(pg.get_by_role("heading", name="Artista Alfa")).to_be_visible(); step("favoritos")
    pg.goto(f"{BASE}/perfil"); pg.get_by_label("Apresentação").fill("Faço fusões."); pg.get_by_role("button", name="Salvar perfil").click(); expect(pg.get_by_text("Perfil salvo.")).to_be_visible(); pg.goto(f"{BASE}/criador/ana"); expect(pg.get_by_text("Faço fusões.")).to_be_visible(); expect(pg.get_by_text("1 seguidor")).to_be_visible(); step("perfil e página pública")
    pg.goto(BASE); expect(pg.locator(".abertura [data-pose]")).to_have_count(2); expect(pg.get_by_role("heading", name="Feito na SONORA")).to_be_visible(); pg.get_by_role("button", name="Ana Teste").click(); pg.get_by_role("link", name="Seu perfil").click(); expect(pg).to_have_url(f"{BASE}/perfil"); step("com conta, abertura curta e menu da conta")

    # Publicação só por link não aparece em listas, mas abre
    pg.goto(studio); pg.get_by_role("button", name="Atualizar publicação").click(); pg.get_by_text("Só quem tiver o link").click(); pg.get_by_role("button", name="Atualizar", exact=True).click(); expect(pg.get_by_text("Link criado")).to_be_visible(timeout=10000)
    anon = b.new_context().new_page(); anon.goto(f"{BASE}/comunidade"); expect(anon.get_by_text("Nenhuma música publicada ainda")).to_be_visible(); anon.goto(pub); expect(anon.get_by_role("heading", level=1)).to_have_text("Título dois"); step("publicação por link")

    # Artista sem gêneros e sem reconhecimento; grupo não reconhecido mantém a estimativa
    pg.goto(f"{BASE}/mix"); pg.get_by_role("button", name="Tirar Artista Beta").click(); pg.get_by_role("combobox").fill("Grupo Gama"); pg.get_by_role("option").first.click(); expect(pg.get_by_role("heading", name=re.compile("grunge", re.I))).to_be_visible(timeout=15000); step("grupo pouco conhecido usa os gêneros")
    pg.get_by_label("Sua orientação").fill("PROIBIDO"); pg.get_by_role("button", name="Criar minha música").click(); expect(pg.get_by_text("contém conteúdo que não é permitido")).to_be_visible(timeout=10000); step("moderação")

    m = b.new_context(viewport={"width": 390, "height": 844}, locale="pt-BR", storage_state=ctx.storage_state()).new_page()
    for n, u in (("home", "/"), ("mix", "/mix"), ("estudio", studio.replace(BASE, "")), ("artista", f"/artistas/{A}"), ("explorar", "/explorar"), ("publicacao", pub.replace(BASE, ""))):
        m.goto(BASE + u); m.wait_for_timeout(1500); m.screenshot(path=f"{OUT}/m-{n}.png"); w = m.evaluate("document.documentElement.scrollWidth"); assert w <= 390, f"{n} vaza na horizontal: {w}"
    step("celular sem rolagem lateral")
    mb = calls()["mb"]; gaps = [y["at"] - x["at"] for x, y in zip(mb, mb[1:])]; assert min(gaps) > 250, f"MusicBrainz rápido demais: {min(gaps)}ms"; assert "teste@example.com" in mb[0]["ua"]; step(f"limite do MusicBrainz respeitado ({len(mb)} chamadas)")
    print("problemas no console:", problems)
    b.close()
