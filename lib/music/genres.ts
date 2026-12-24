import type { TraitId, Vector } from "./types";

export type GenreProfile = {
  id: string; // nome em inglês usado pelo MusicBrainz
  nome: string;
  familia: string;
  vetor: Vector;
  bpm: [number, number, number];
  tracos: Record<TraitId, string[]>;
};

const T: TraitId[] = ["ritmo", "instrumentos", "atmosfera", "composicao", "tematicas", "melodia", "culturais"];

/** Traços separados por "|", itens separados por ";". Ordem: ritmo, instrumentos, atmosfera, composição, temáticas, melodia, culturais. */
function g(id: string, nome: string, familia: string, vetor: Vector, bpm: [number, number, number], t: string): GenreProfile {
  const parts = t.split("|").map((p) => p.split(";").map((s) => s.trim()));
  return { id, nome, familia, vetor, bpm, tracos: Object.fromEntries(T.map((k, i) => [k, parts[i] ?? []])) as GenreProfile["tracos"] };
}

//            energia, dança, orgânico, graves, melodia, harmonia, palavra, introsp., experim., aspereza
export const GENRES: GenreProfile[] = [
  g("rock", "Rock", "rock", [74, 48, 72, 52, 66, 48, 46, 46, 42, 64], [96, 124, 150], "backbeat firme em 4/4; viradas de bateria|guitarra elétrica; baixo elétrico; bateria acústica|enérgica; direta|riff como motor da canção; refrão expansivo|rebeldia; liberdade; juventude|pentatônica; power chords|matriz blues e country"),
  g("psychedelic rock", "Rock psicodélico", "rock", [60, 36, 70, 48, 64, 62, 40, 70, 86, 62], [80, 110, 136], "grooves hipnóticos; mudanças de andamento|guitarra com fuzz e wah; órgão; efeitos de fita|onírica; expansiva|seções longas; colagens sonoras|consciência; misticismo; utopia|modos mixolídio e dórico; drones|contracultura dos anos 60"),
  g("progressive rock", "Rock progressivo", "rock", [60, 22, 62, 48, 62, 90, 40, 64, 84, 52], [70, 112, 150], "compassos compostos; mudanças de métrica|sintetizador; órgão; guitarra elétrica; baixo elétrico|grandiosa; narrativa|suítes em movimentos; temas recorrentes|ficção; filosofia; sociedade|modulações; harmonia estendida|diálogo com a música erudita"),
  g("hard rock", "Hard rock", "rock", [88, 44, 68, 60, 64, 42, 42, 28, 30, 80], [100, 126, 156], "backbeat pesado; levada reta|guitarra distorcida; baixo elétrico; bateria acústica|poderosa; festiva|riff central; solo de guitarra|estrada; desejo; liberdade|pentatônica menor; refrão em coro|blues elétrico amplificado"),
  g("heavy metal", "Heavy metal", "rock", [94, 24, 62, 70, 50, 56, 46, 44, 46, 94], [100, 138, 190], "bumbo duplo; palhetada galopante|guitarra distorcida; bateria acústica; baixo elétrico|épica; sombria|riffs encadeados; solos virtuosos|mitologia; conflito; morte|modos frígio e eólio; trítono|classe operária industrial"),
  g("punk", "Punk", "rock", [94, 38, 66, 48, 44, 16, 58, 26, 28, 90], [150, 176, 208], "batida reta e veloz; ataque constante|guitarra distorcida; baixo elétrico; bateria acústica|urgente; crua|canções curtas; três acordes|protesto; tédio; cotidiano urbano|melodia gritada; power chords|faça você mesmo"),
  g("grunge", "Grunge", "rock", [78, 22, 68, 62, 58, 38, 42, 80, 44, 86], [84, 114, 140], "dinâmica calmo–explosivo; levada arrastada|guitarra distorcida; baixo elétrico; bateria acústica|angustiada; densa|contraste entre verso contido e refrão intenso|alienação; dor; desencanto|melodias descendentes; acordes modais|cena alternativa de Seattle"),
  g("alternative rock", "Rock alternativo", "rock", [68, 38, 62, 52, 64, 52, 46, 62, 54, 62], [90, 120, 148], "backbeat com síncopes; dinâmica em camadas|guitarra elétrica; baixo elétrico; bateria acústica; sintetizador|inquieta; atmosférica|texturas de guitarra; refrão emocional|identidade; relações; desajuste|acordes suspensos; melodia angular|circuito universitário e independente"),
  g("indie rock", "Indie rock", "rock", [60, 44, 66, 42, 64, 52, 48, 62, 54, 48], [96, 122, 150], "levada solta; palmas e pandeiro|guitarra limpa; baixo elétrico; bateria acústica|íntima; espirituosa|observação cotidiana; estrutura flexível|juventude; cidade; nostalgia|melodia conversada; arpejos|produção independente"),
  g("post-punk", "Pós-punk", "rock", [62, 52, 50, 60, 46, 42, 46, 72, 62, 54], [110, 136, 160], "bateria motorik; baixo à frente|baixo melódico; guitarra com chorus; sintetizador|fria; tensa|minimalismo; repetição|alienação urbana; política; angústia|linhas menores; voz grave|pós-industrialismo europeu"),
  g("brazilian rock", "Rock brasileiro", "rock", [72, 46, 68, 48, 66, 48, 62, 52, 42, 56], [100, 126, 152], "backbeat com sotaque brasileiro; levada pop|guitarra elétrica; baixo elétrico; bateria acústica; teclado|direta; geracional|letra em primeiro plano; refrão de coro|juventude; política; cidade|melodia silábica; acordes abertos|redemocratização e cultura urbana brasileira"),
  g("pop", "Pop", "pop", [66, 72, 38, 52, 82, 42, 46, 38, 26, 22], [92, 114, 130], "batida constante; groove sintético|sintetizador; bateria eletrônica; voz em camadas|brilhante; imediata|gancho cedo; pré-refrão que cresce|amor; autoafirmação; festa|melodia cantável; quatro acordes|cultura de massa global"),
  g("synth-pop", "Synth-pop", "pop", [64, 72, 10, 54, 76, 48, 40, 54, 46, 24], [100, 118, 132], "caixa eletrônica marcada; arpejos em semicolcheias|sintetizador; drum machine; baixo sintetizado|neon; nostálgica|ostinatos de sintetizador; refrão etéreo|noite; solidão urbana; tecnologia|modo menor luminoso; arpejos|estética dos anos 80"),
  g("dance-pop", "Dance-pop", "pop", [80, 90, 14, 64, 74, 34, 42, 22, 24, 22], [112, 122, 130], "bumbo em quatro tempos; palmas|sintetizador; bateria eletrônica; baixo sintetizado|eufórica; noturna|tensão e drop; refrão repetitivo|dança; desejo; liberdade|gancho curto; progressão cíclica|pista de dança"),
  g("indie pop", "Indie pop", "pop", [52, 56, 48, 40, 74, 52, 48, 60, 46, 24], [92, 112, 130], "levada leve; percussão miúda|guitarra limpa; sintetizador; teclado|delicada; ensolarada|detalhes confessionais; refrão contido|afeto; memória; cotidiano|melodia sussurrada; acordes com sétima|cena independente"),
  g("k-pop", "K-pop", "pop", [80, 84, 14, 64, 74, 54, 58, 24, 48, 30], [96, 122, 140], "trocas de groove; batida eletrônica|sintetizador; bateria eletrônica; baixo 808|vibrante; teatral|seções contrastantes; alternância de rap e canto|autoafirmação; amor; juventude|modulação; harmonias vocais|indústria pop coreana"),
  g("hip hop", "Hip-hop", "rap", [64, 66, 24, 74, 26, 36, 90, 46, 42, 42], [80, 92, 106], "boom bap; levada com swing|sampler; bateria eletrônica; baixo grave; scratches|urbana; assertiva|rimas multissilábicas; storytelling|rua; superação; sociedade|loops de sample; refrão falado|cultura de rua do Bronx"),
  g("rap", "Rap", "rap", [66, 58, 22, 74, 24, 32, 94, 48, 38, 44], [80, 94, 140], "flow sobre batida em loop; pausas de impacto|bateria eletrônica; sampler; baixo grave|urbana; direta|métrica densa; punchlines|rua; identidade; desigualdade|melodia mínima; refrão gancho|oralidade urbana"),
  g("trap", "Trap", "rap", [68, 68, 6, 92, 44, 28, 76, 44, 40, 48], [120, 140, 156], "hi-hats em tercinas; caixa no terceiro tempo|808; sintetizador; bateria eletrônica; pads escuros|noturna; densa|flow melódico com ad-libs; refrão hipnótico|ambição; vida urbana; vulnerabilidade|escala menor harmônica; autotune|sul dos Estados Unidos e periferias globais"),
  g("conscious hip hop", "Rap consciente", "rap", [58, 52, 36, 66, 28, 46, 96, 70, 46, 36], [82, 92, 104], "boom bap; groove de jazz sampleado|sampler; baixo; piano elétrico; bateria|reflexiva; combativa|narrativa em primeira pessoa; metáforas extensas|racismo; desigualdade; espiritualidade|samples de soul e jazz|movimento negro"),
  g("drill", "Drill", "rap", [76, 58, 6, 94, 22, 26, 82, 40, 36, 58], [138, 142, 150], "caixa deslocada; hi-hats sincopados|808 com slides; piano escuro; bateria eletrônica|ameaçadora; fria|versos secos; repetição de frase|território; sobrevivência; lealdade|linhas menores curtas|juventude periférica"),
  g("baile funk", "Funk", "rap", [88, 96, 10, 84, 30, 12, 66, 12, 46, 54], [126, 134, 150], "tamborzão; levada sincopada de atabaque|bateria eletrônica; atabaque sampleado; vocais recortados|festiva; provocadora|refrão-comando; chamada e resposta|festa; dança; orgulho de favela|melodia curta e percussiva|bailes das favelas cariocas"),
  g("r&b", "R&B", "soul", [46, 66, 40, 62, 82, 70, 50, 62, 34, 14], [64, 88, 108], "groove arrastado; caixa atrasada|piano elétrico; baixo; bateria; voz em camadas|sensual; íntima|melismas; dinâmica vocal|desejo; intimidade; ruptura|acordes com nona; harmonias vocais|tradição negra norte-americana"),
  g("contemporary r&b", "R&B contemporâneo", "soul", [48, 66, 18, 70, 78, 62, 50, 66, 46, 20], [62, 92, 120], "bateria eletrônica espaçada; meio tempo|sintetizador; 808; pads|noturna; sedutora|vocais etéreos; refrão flutuante|desejo; excesso; solidão|acordes estendidos; falsete|R&B filtrado pela eletrônica"),
  g("soul", "Soul", "soul", [62, 66, 80, 54, 86, 66, 44, 50, 26, 28], [72, 100, 124], "backbeat com metais; pandeiro no contratempo|metais; órgão; baixo elétrico; bateria acústica|calorosa; catártica|crescendo emocional; coro de resposta|amor; dignidade; esperança|melismas gospel; sétimas|igreja e movimento por direitos civis"),
  g("funk", "Funk norte-americano", "soul", [80, 92, 72, 80, 48, 58, 36, 18, 44, 40], [96, 108, 120], "ênfase no primeiro tempo; dezesseis avos sincopados|baixo com slap; guitarra rítmica; metais; clavinete|suada; festiva|vamp sobre um acorde; chamada e resposta|corpo; festa; orgulho|acordes de nona; riffs de metais|afirmação negra dos anos 70"),
  g("disco", "Disco", "soul", [82, 96, 54, 66, 74, 58, 30, 14, 24, 14], [112, 120, 128], "bumbo em quatro tempos; chimbal aberto no contratempo|cordas; baixo em oitavas; guitarra rítmica; metais|glamourosa; eufórica|construção em camadas; refrão coletivo|noite; liberdade; amor|progressões por quartas; coro|clubes negros, latinos e LGBTQ+"),
  g("gospel", "Gospel", "soul", [66, 54, 78, 46, 90, 72, 44, 56, 16, 18], [66, 92, 126], "palmas no contratempo; crescendo final|órgão; piano; coro; bateria acústica|elevada; comunitária|solista e coro; modulação ascendente|fé; gratidão; superação|acordes de passagem; harmonias em bloco|igrejas afro-americanas"),
  g("blues", "Blues", "blues", [48, 42, 90, 46, 62, 42, 48, 66, 18, 50], [60, 88, 126], "shuffle ternário; andamento arrastado|guitarra elétrica; gaita; baixo; piano|crua; melancólica|doze compassos; verso AAB|perda; estrada; resistência|blue notes; pergunta e resposta|sul rural norte-americano"),
  g("jazz", "Jazz", "jazz", [50, 44, 92, 42, 60, 96, 14, 58, 70, 20], [70, 126, 210], "swing; condução no prato|saxofone; piano; contrabaixo; bateria acústica|sofisticada; livre|tema e improviso; interação do grupo|noite; liberdade; memória|harmonia estendida; substituição de acordes|Nova Orleans e diáspora africana"),
  g("bossa nova", "Bossa nova", "brasil", [20, 38, 94, 28, 74, 94, 44, 74, 40, 4], [64, 82, 128], "batida sincopada de violão; escovinhas|violão de nylon; piano; contrabaixo; bateria leve|serena; solar|voz contida; economia de elementos|mar; amor; contemplação|acordes alterados; melodia cromática|zona sul carioca dos anos 50 e 60"),
  g("mpb", "MPB", "brasil", [40, 44, 86, 36, 80, 84, 66, 68, 46, 12], [68, 92, 122], "síncope brasileira; levadas variadas|violão de nylon; percussão; piano; baixo|poética; calorosa|metáfora elaborada; melodia que segue a palavra|amor; país; memória; resistência|modulações; empréstimo modal|canção brasileira pós-festivais"),
  g("tropicália", "Tropicália", "brasil", [62, 54, 66, 42, 68, 70, 60, 48, 92, 46], [80, 108, 136], "colagem de ritmos; baião eletrificado|guitarra elétrica; berimbau; orquestra; violão|irônica; caleidoscópica|colagem; paródia; contraste|Brasil moderno e arcaico; liberdade|encontros entre o popular e a vanguarda|antropofagia cultural"),
  g("samba", "Samba", "brasil", [68, 88, 98, 46, 74, 64, 56, 42, 18, 12], [88, 100, 136], "síncope do tamborim; surdo no segundo tempo|surdo; pandeiro; cavaquinho; violão de sete cordas|comunitária; agridoce|refrão em coro; verso narrativo|morro; amor; malandragem; saudade|cadências menores; melodia sinuosa|herança africana no Rio de Janeiro"),
  g("pagode", "Pagode", "brasil", [62, 84, 92, 46, 80, 60, 50, 36, 12, 8], [80, 94, 116], "partido alto; repique de mão|cavaquinho; banjo; tantã; pandeiro|romântica; de roda|refrão fácil; coro de resposta|paixão; roda de amigos; ciúme|terças vocais; dominantes secundárias|quintais do subúrbio carioca"),
  g("choro", "Choro", "brasil", [60, 48, 98, 34, 78, 90, 0, 44, 36, 4], [72, 96, 132], "síncope característica; baixaria|flauta; violão de sete cordas; cavaquinho; bandolim; pandeiro|virtuosa; brejeira|forma rondó; contraponto|saudade; galhofa|modulações rápidas; arpejos|Rio de Janeiro do século XIX"),
  g("sertanejo", "Sertanejo", "brasil", [58, 62, 66, 44, 82, 38, 54, 42, 8, 14], [76, 104, 138], "vaneira; arrocha; levada de violão|viola caipira; sanfona; violão; bateria|passional; festiva|duas vozes em terças; refrão explosivo|desamor; bar; interior|terças paralelas; tonalidade maior|Brasil rural e agroindustrial"),
  g("forró", "Forró", "brasil", [76, 94, 90, 46, 70, 42, 50, 30, 14, 14], [88, 112, 148], "baião; xote; triângulo contínuo|sanfona; zabumba; triângulo|dançante; saudosa|refrão curto; mote e glosa|sertão; saudade; festa junina|modo mixolídio; quarta aumentada|Nordeste brasileiro"),
  g("axé", "Axé", "brasil", [92, 96, 62, 58, 68, 36, 42, 8, 16, 18], [110, 130, 152], "samba-reggae; bloco percussivo|percussão baiana; guitarra baiana; metais|carnavalesca; solar|refrão coreográfico; chamada e resposta|carnaval; Bahia; alegria|melodia aberta; tons maiores|afoxés e blocos afro de Salvador"),
  g("manguebeat", "Manguebeat", "brasil", [82, 72, 58, 72, 40, 40, 70, 40, 78, 66], [92, 106, 130], "maracatu eletrificado; alfaias pesadas|alfaia; guitarra distorcida; sampler; baixo|lamacenta; elétrica|embolada e rap; riff percussivo|mangue; desigualdade; tecnologia|modos nordestinos; riffs|Recife dos anos 90"),
  g("reggae", "Reggae", "reggae", [48, 76, 74, 82, 68, 38, 48, 52, 22, 14], [66, 76, 92], "one drop; guitarra no contratempo|baixo profundo; guitarra skank; órgão bubble; bateria|relaxada; militante|refrão-mantra; harmonias em trio|resistência; fé; união|dois a quatro acordes; melodia pentatônica|Jamaica e movimento rastafári"),
  g("dancehall", "Dancehall", "reggae", [84, 94, 10, 84, 36, 22, 72, 12, 32, 38], [88, 98, 110], "riddim digital 3-3-2; caixa seca|bateria eletrônica; baixo sintetizado; sirenes|quente; provocadora|toasting; refrão percussivo|festa; dança; bravata|melodia curta sobre um acorde|sound systems de Kingston"),
  g("ska", "Ska", "reggae", [84, 86, 78, 52, 60, 40, 42, 20, 26, 34], [116, 136, 170], "contratempo acelerado; baixo caminhante|metais; guitarra no contratempo; baixo|saltitante; irônica|riff de metais; refrão coral|juventude; crítica social; festa|tons maiores; linhas de sopro|Jamaica dos anos 60"),
  g("reggaeton", "Reggaeton", "latina", [82, 96, 6, 82, 54, 24, 62, 20, 22, 26], [86, 94, 104], "dembow; bumbo em quatro|bateria eletrônica; baixo sintetizado; sintetizador|sensual; noturna|refrão insistente; flow melódico|desejo; festa; ruptura|tons menores; gancho vocal|Porto Rico e Panamá"),
  g("salsa", "Salsa", "latina", [84, 96, 90, 60, 66, 72, 42, 22, 24, 14], [160, 184, 212], "clave 2-3; montuno de piano|congas; timbales; metais; piano|ardente; coletiva|coro e pregón; seção de montuno|bairro; amor; migração|montuno; tensões de metais|Cuba, Porto Rico e Nova York"),
  g("tango", "Tango", "latina", [52, 60, 94, 34, 78, 78, 46, 78, 26, 18], [58, 66, 132], "marcação em quatro; arrastres|bandoneón; violino; piano; contrabaixo|dramática; elegante|rubato; contraste legato e staccato|perda; cidade; destino|menor com cromatismos|Rio da Prata"),
  g("cumbia", "Cúmbia", "latina", [70, 94, 76, 58, 58, 32, 38, 24, 22, 16], [80, 92, 108], "guacharaca em galope; baixo sincopado|acordeão; gaita colombiana; percussão; baixo|hipnótica; popular|ostinato; refrão coletivo|terra; amor; festa|menor pentatônica; frases curtas|costa caribenha colombiana"),
  g("afrobeat", "Afrobeat", "africana", [80, 90, 78, 72, 42, 52, 46, 30, 56, 30], [100, 112, 126], "polirritmia; bateria contínua|metais; guitarra tenor; percussão; órgão|incendiária; coletiva|longos vamps; discurso político|poder; corrupção; ancestralidade|riffs modais; chamada e resposta|Lagos dos anos 70"),
  g("afrobeats", "Afrobeats", "africana", [68, 94, 28, 70, 66, 38, 48, 26, 28, 12], [98, 106, 118], "clave sincopada; shaker constante|sintetizador; percussão; guitarra dedilhada; 808|solar; fluida|refrão melódico curto; vocais em camadas|amor; celebração; abundância|melodia pentatônica; dois acordes|África Ocidental contemporânea"),
  g("electronic", "Eletrônica", "eletronica", [66, 72, 4, 68, 40, 44, 10, 44, 66, 38], [100, 124, 140], "pulsação programada; camadas em loop|sintetizador; drum machine; sequenciador|imersiva; futurista|evolução de textura; tensão e soltura|noite; máquina; transe|arpejos; ostinatos|clubes e estúdios caseiros"),
  g("house", "House", "eletronica", [76, 96, 12, 74, 46, 48, 14, 24, 34, 16], [118, 124, 130], "bumbo em quatro tempos; chimbal no contratempo|drum machine; piano; baixo sintetizado|calorosa; hipnótica|loops em camadas; breaks|união; noite; corpo|acordes de sétima em bloco|clubes de Chicago"),
  g("techno", "Techno", "eletronica", [82, 88, 2, 82, 14, 20, 2, 44, 66, 60], [124, 132, 146], "bumbo reto e pesado; percussão mecânica|drum machine; sintetizador; sequenciador|industrial; hipnótica|repetição com microvariação|máquina; futuro; transe|atonal; textura como tema|Detroit e Berlim"),
  g("drum and bass", "Drum and bass", "eletronica", [92, 82, 6, 94, 32, 36, 12, 34, 56, 56], [168, 174, 180], "breakbeats acelerados; meio tempo no baixo|breaks sampleados; sub-bass; sintetizador|veloz; noturna|drops; contraste entre atmosfera e batida|cidade; velocidade; escape|pads jazzísticos; reese bass|Reino Unido dos anos 90"),
  g("ambient", "Ambient", "eletronica", [8, 4, 24, 34, 36, 60, 0, 92, 78, 10], [50, 66, 90], "pulso quase ausente; tempo suspenso|sintetizador; pads; gravações de campo|contemplativa; suspensa|evolução lenta; espaço|paisagem; silêncio; memória|drones; acordes sustentados|minimalismo e música de mobiliário"),
  g("trip hop", "Trip hop", "eletronica", [36, 42, 26, 74, 54, 58, 36, 84, 62, 32], [70, 84, 100], "breakbeat lento; groove enfumaçado|sampler; baixo; piano elétrico; cordas|sombria; cinematográfica|voz etérea; samples de vinil|melancolia; desejo; paranoia|menor com nonas|Bristol dos anos 90"),
  g("lo-fi", "Lo-fi", "eletronica", [22, 34, 38, 50, 46, 62, 12, 80, 40, 22], [68, 80, 92], "bateria com swing; ruído de fita|piano elétrico; sampler; guitarra limpa|aconchegante; nostálgica|loops curtos; imperfeição proposital|noite; estudo; lembrança|sétimas maiores; melodia simples|produção caseira"),
  g("classical", "Música clássica", "erudita", [44, 12, 100, 32, 82, 94, 4, 66, 42, 6], [54, 92, 144], "rubato; métrica escrita|cordas; piano; madeiras; metais orquestrais|solene; dramática|desenvolvimento temático; forma sonata|natureza; o sagrado; drama humano|contraponto; cadências funcionais|tradição de concerto europeia"),
  g("opera", "Ópera", "erudita", [58, 6, 100, 34, 98, 90, 46, 60, 30, 6], [50, 84, 140], "andamento conduzido pela cena; recitativo livre|orquestra; voz lírica; coro|teatral; monumental|ária e recitativo; leitmotiv|paixão; destino; sacrifício|bel canto; clímax agudo|teatro musical europeu"),
  g("folk", "Folk", "folk", [30, 26, 98, 18, 72, 40, 72, 76, 14, 8], [72, 100, 130], "dedilhado constante; pulso leve|violão de aço; gaita; banjo|intimista; campestre|narrativa em estrofes; refrão simples|estrada; povo; memória|melodia modal; acordes abertos|tradição oral"),
  g("country", "Country", "folk", [54, 58, 84, 34, 78, 36, 66, 48, 10, 16], [80, 108, 140], "train beat; two-step|violão de aço; pedal steel; rabeca; bateria|sincera; estradeira|história com virada no refrão|casa; coração partido; trabalho|tríades maiores; nasalidade|sul rural dos Estados Unidos"),
  g("singer-songwriter", "Cantautor", "folk", [26, 20, 92, 18, 76, 52, 78, 88, 20, 6], [66, 94, 124], "pulso do próprio violão; dinâmica livre|violão; piano; voz|confessional; próxima|letra em primeira pessoa; arranjo mínimo|intimidade; perda; autodescoberta|melodia conversada; inversões de acorde|canção autoral"),
  g("experimental", "Experimental", "experimental", [48, 14, 40, 50, 18, 60, 12, 66, 100, 70], [50, 96, 170], "métrica instável; ruptura de pulso|objetos sonoros; eletrônica; instrumentos preparados|estranha; provocadora|processos e acaso; colagem|percepção; ruído; linguagem|atonalidade; microtons|vanguardas do século XX"),
  g("instrumental", "Instrumental", "jazz", [48, 36, 76, 42, 74, 68, 0, 60, 46, 22], [70, 104, 140], "groove a serviço do tema|guitarra; piano; baixo; bateria|cinematográfica; evocativa|tema, variação e retorno|paisagem; viagem|melodia principal instrumental|virtuosismo de conjunto"),
];

const byId = new Map(GENRES.map((x) => [x.id, x]));

/** Nomes que existem no MusicBrainz e caem num dos perfis acima. */
const MB_ALIASES: Record<string, string> = {
  "hardcore hip hop": "rap", "gangsta rap": "rap", "boom bap": "hip hop", "east coast hip hop": "hip hop", "west coast hip hop": "hip hop", "pop rap": "hip hop", "g-funk": "hip hop", "abstract hip hop": "hip hop",
  "cloud rap": "trap", "emo rap": "trap", "trap metal": "trap", "trap soul": "trap", "trap latino": "trap", "political hip hop": "conscious hip hop", "jazz rap": "conscious hip hop",
  "funk carioca": "baile funk", "funk brasileiro": "baile funk", "funk ostentação": "baile funk", "funk mandelão": "baile funk", "funk melody": "baile funk", "funk de bh": "baile funk", "funk proibidão": "baile funk", "brega funk": "baile funk", "arrocha funk": "baile funk", "eletrofunk": "baile funk", "tecnofunk": "baile funk", "rasteirinha": "baile funk", "brazilian phonk": "baile funk",
  "acid rock": "psychedelic rock", "psychedelic": "psychedelic rock", "psychedelic pop": "psychedelic rock", "neo-psychedelia": "psychedelic rock",
  "art rock": "progressive rock", "symphonic rock": "progressive rock",
  "metal": "heavy metal", "thrash metal": "heavy metal", "death metal": "heavy metal", "black metal": "heavy metal", "power metal": "heavy metal", "groove metal": "heavy metal", "nu metal": "heavy metal", "alternative metal": "heavy metal", "metalcore": "heavy metal", "doom metal": "heavy metal",
  "punk rock": "punk", "hardcore punk": "punk", "pop punk": "punk", "skate punk": "punk", "rap rock": "alternative rock", "funk metal": "alternative rock", "arena rock": "hard rock", "glam rock": "hard rock", "classic rock": "rock", "rock and roll": "rock", "pop rock": "rock", "soft rock": "rock", "folk rock": "folk", "blues rock": "blues", "electric blues": "blues", "delta blues": "blues", "rockabilly": "rock",
  "britpop": "indie rock", "shoegaze": "alternative rock", "new wave": "post-punk", "gothic rock": "post-punk", "dream pop": "indie pop", "bedroom pop": "indie pop",
  "synthpop": "synth-pop", "electropop": "synth-pop", "synthwave": "synth-pop", "teen pop": "pop", "art pop": "pop", "pop soul": "soul", "latin pop": "pop", "j-pop": "pop", "city pop": "disco",
  "rhythm & blues": "r&b", "alternative r&b": "contemporary r&b", "new jack swing": "contemporary r&b", "neo soul": "r&b", "motown": "soul", "boogie": "disco", "samba soul": "soul", "samba-rock": "samba", "p-funk": "funk", "funk rock": "funk",
  "bebop": "jazz", "swing": "jazz", "cool jazz": "jazz", "hard bop": "jazz", "jazz fusion": "jazz", "vocal jazz": "jazz", "free jazz": "jazz", "latin jazz": "jazz", "smooth jazz": "jazz", "big band": "jazz",
  "samba-canção": "samba", "samba-enredo": "samba", "samba de roda": "samba", "sambalanço": "samba", "partido alto": "pagode", "sambass": "drum and bass",
  "sertanejo universitário": "sertanejo", "sertanejo raiz": "sertanejo", "funknejo": "sertanejo", "baião": "forró", "xote": "forró", "piseiro": "forró", "forró eletrônico": "forró", "repente": "forró", "brega": "sertanejo", "brega calypso": "axé", "tecnobrega": "baile funk", "arrocha": "sertanejo", "frevo": "axé", "samba-reggae": "axé", "lambada": "axé", "carimbó": "cumbia", "maracatu": "manguebeat", "mangue beat": "manguebeat", "tropicanibalismo": "tropicália",
  "roots reggae": "reggae", "dub": "reggae", "reggae fusion": "reggae", "rocksteady": "reggae", "ragga": "dancehall", "ska punk": "ska", "latin trap": "trap", "bolero": "tango", "mambo": "salsa", "son cubano": "salsa", "merengue": "salsa", "bachata": "cumbia", "flamenco": "tango", "highlife": "afrobeat", "amapiano": "afrobeats", "afropop": "afrobeats", "afrobeats (west african urban/pop music)": "afrobeats",
  "edm": "electronic", "electronica": "electronic", "electro": "electronic", "idm": "electronic", "dubstep": "drum and bass", "jungle": "drum and bass", "brazilian bass": "house", "deep house": "house", "tech house": "house", "progressive house": "house", "trance": "techno", "eurodance": "dance-pop", "downtempo": "trip hop", "new age": "ambient", "lo-fi hip hop": "lo-fi", "industrial": "techno",
  "baroque": "classical", "romantic classical": "classical", "symphony": "classical", "orchestral": "classical", "chamber music": "classical", "contemporary classical": "experimental", "film score": "classical", "soundtrack": "classical",
  "acoustic": "singer-songwriter", "contemporary folk": "folk", "indie folk": "folk", "americana": "country", "bluegrass": "country", "alt-country": "country", "world": "folk", "traditional folk": "folk",
  "ccm": "gospel", "christian": "gospel", "contemporary christian": "gospel", "worship": "gospel",
  "avant-garde": "experimental", "noise": "experimental", "musique concrète": "experimental", "post-rock": "instrumental", "instrumental rock": "instrumental",
};

/** Como as pessoas escrevem no Brasil. Servem para entender buscas, não para consultar o MusicBrainz. */
const PT_ALIASES: Record<string, string> = {
  "hip-hop": "hip hop", "rap brasileiro": "rap", "rap nacional": "rap", "brazilian hip hop": "rap", "trap brasileiro": "trap", "trap nacional": "trap", "brazilian trap": "trap", "melodic rap": "trap",
  "funk mandelao": "baile funk", "brazilian funk": "baile funk", "funk automotivo": "baile funk", "rock psicodélico": "psychedelic rock", "prog rock": "progressive rock", "rock progressivo": "progressive rock",
  "rock nacional": "brazilian rock", "rock brasileiro": "brazilian rock", "brock": "brazilian rock", "alternative": "alternative rock", "rock & roll": "rock", "indie": "indie rock", "independente": "indie rock",
  "rnb": "r&b", "rhythm and blues": "r&b", "pbr&b": "contemporary r&b", "neo-soul": "r&b", "brazilian soul": "soul", "samba rock": "samba", "soul funk": "funk",
  "bossa": "bossa nova", "música popular brasileira": "mpb", "musica popular brasileira": "mpb", "nova mpb": "mpb", "tropicalia": "tropicália", "tropicalismo": "tropicália", "chorinho": "choro",
  "sertanejo de raiz": "sertanejo", "caipira": "sertanejo", "música caipira": "sertanejo", "forro": "forró", "axe": "axé", "mangue bit": "manguebeat", "mangue": "manguebeat", "urbano latino": "reggaeton",
  "eletrônica": "electronic", "eletronica": "electronic", "drum & bass": "drum and bass", "chillout": "ambient",
  "clássica": "classical", "música clássica": "classical", "musica classica": "classical", "erudita": "classical", "classical period": "classical", "ópera": "opera",
  "regional": "forró", "folclórica": "folk", "folclore": "folk", "religiosa": "gospel", "louvor": "gospel",
};
const ALIASES: Record<string, string> = { ...PT_ALIASES, ...MB_ALIASES };

/** Etiquetas do MusicBrainz que representam um perfil quando o nome dele não basta. */
const SEARCH_TAGS: Record<string, string[]> = {
  "baile funk": ["funk carioca", "funk brasileiro", "funk ostentação", "funk mandelão", "baile funk"],
  manguebeat: ["mangue beat", "manguebeat"],
  rap: ["rap", "hip hop"],
  "conscious hip hop": ["conscious hip hop", "political hip hop"],
  "r&b": ["r&b", "rhythm and blues"],
  gospel: ["gospel", "contemporary christian", "worship"],
};
export const searchTags = (genre: string) => SEARCH_TAGS[genre] ?? [genre];

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** Encontra o perfil de um gênero: nome exato, apelido ou o termo conhecido mais longo contido nele. */
export function resolveGenre(name: string): { profile: GenreProfile; exact: boolean } | null {
  const n = norm(name);
  const direct = byId.get(n) ?? GENRES.find((x) => norm(x.nome) === n);
  if (direct) return { profile: direct, exact: true };
  if (ALIASES[n]) return { profile: byId.get(ALIASES[n])!, exact: true };
  const padded = ` ${n.replace(/-/g, " ")} `;
  let best: { key: string; p: GenreProfile } | null = null;
  const consider = (key: string, p: GenreProfile) => {
    if (padded.includes(` ${key.replace(/-/g, " ")} `) && (!best || key.length > best.key.length)) best = { key, p };
  };
  for (const x of GENRES) consider(x.id, x);
  for (const [k, id] of Object.entries(ALIASES)) consider(k, byId.get(id)!);
  const found = best as { key: string; p: GenreProfile } | null;
  return found ? { profile: found.p, exact: false } : null;
}

export const FAMILIES: Record<string, string> = {
  rock: "Rock", pop: "Pop", rap: "Rap, trap e funk", soul: "Soul, funk e R&B", blues: "Blues", jazz: "Jazz e instrumental", brasil: "Música brasileira",
  reggae: "Reggae e Jamaica", latina: "Latina", africana: "África", eletronica: "Eletrônica", erudita: "Clássica", folk: "Folk, country e canção", experimental: "Experimental",
};

/** Nome em português para exibir um gênero vindo do MusicBrainz. */
export function genreLabel(name: string): string {
  const p = byId.get(norm(name));
  if (p) return p.nome;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export { ALIASES as GENRE_ALIASES, MB_ALIASES, PT_ALIASES };
