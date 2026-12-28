// A busca da wiki das cartas: o que se digita acha a carta pelo nome, pelo que ela faz, pela família ou pela raridade
// (sem acento e sem maiúscula, as palavras em qualquer ordem). Um filtro de tipo e um de raridade de cada vez; de novo no
// mesmo, nenhum. O endereço acompanha, para mandar a alguém: ?q=veneno, ?tipo=escudo&raridade=rara. Uma carta pedida
// pelo endereço (#arma-magnum) acende. Um clique na carta a abre grande, sozinha; as setas passam para a próxima.
(function () {
  const wiki = document.querySelector(".wiki");
  if (!wiki) return;
  const busca = wiki.querySelector(".busca");
  const botoes = [...wiki.querySelectorAll(".filtro-carta")];
  const cartas = [...wiki.querySelectorAll(".wcarta")];
  const familias = [...wiki.querySelectorAll(".familia")];
  const secoes = [...wiki.querySelectorAll(".wiki-secao")];
  const total = wiki.querySelector(".total");
  const vazio = wiki.querySelector(".vazio-cartas");
  const extras = JSON.parse(wiki.dataset.extras);
  const sem = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const filtros = { tipo: "", raridade: "" };

  const textos = new Map(
    cartas.map((c) => {
      const d = c.dataset;
      const selos = [...c.querySelectorAll(".selo")].map((s) => s.textContent);
      const tudo = [c.querySelector(".wcarta-img").alt, d.familia, ...selos, d.raridade, extras[d.tipo]];
      return [c, { nome: sem(d.nome), familia: sem(d.familia), tudo: sem(tudo.join(" ")) }];
    })
  );
  const procurado = () => sem(busca.value).trim();

  // As que passam, na ordem em que aparecem, a mesma da procura do jogo (src/deck/seek.rs): as que se chamam assim, as
  // da família, as que só falam disso. No meio de uma palavra, só se nenhuma começa assim: quem procura "vida" não quer
  // a Gravidade Lunar.
  function achadas() {
    const quais = procurado().split(/\s+/).map((p) => p.replace(/[^a-z0-9]/g, "\\$&"));
    const acha = (antes) => {
      const cada = quais.map((p) => new RegExp(antes + p));
      return (texto) => cada.every((r) => r.test(texto));
    };
    const passa = cartas.filter((c) => Object.entries(filtros).every(([g, f]) => !f || c.dataset[g] === f));
    const comeca = acha("(^|[^a-z0-9])");
    const tem = passa.some((c) => comeca(textos.get(c).tudo)) ? comeca : acha("");
    const vez = ({ nome, familia }) => (nome.startsWith(procurado()) ? 0 : tem(nome) ? 1 : tem(familia) ? 2 : 3);
    const todas = passa.filter((c) => tem(textos.get(c).tudo));
    todas.forEach((c) => (c.style.order = vez(textos.get(c))));
    const tipo = (c) => secoes.findIndex((s) => s.contains(c));
    return todas.map((c) => [tipo(c), +c.style.order, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  }

  // (o que se procura e a carta aberta, no endereço; `como`: no lugar do de agora, ou mais um passo do navegador)
  function endereco(ancora, como = "replaceState") {
    const p = new URLSearchParams();
    if (busca.value.trim()) p.set("q", busca.value.trim());
    Object.entries(filtros).forEach(([g, f]) => f && p.set(g, f));
    const q = p.toString();
    // (aberta de uma pasta, sem servidor, há navegador que não deixa)
    try {
      history[como]({ aberta: Boolean(ancora) }, "", location.pathname + (q ? "?" + q : "") + (ancora ? "#" + ancora : ""));
    } catch {}
  }

  function conta(onde, vistas) {
    onde.hidden = vistas === 0;
    onde.querySelector(".n").textContent = vistas;
  }

  let vistas = cartas;
  function aplica() {
    vistas = achadas();
    const quais = new Set(vistas);
    cartas.forEach((c) => (c.hidden = !quais.has(c)));
    wiki.classList.toggle("filtrando", Boolean(procurado() || filtros.raridade));
    familias.forEach((f) => {
      const n = f.querySelectorAll(".wcarta:not([hidden])").length;
      conta(f, n);
      conta(wiki.querySelector(`.indice a[href="#${f.id}"]`), n);
    });
    secoes.forEach((s) => conta(s, s.querySelectorAll(".wcarta:not([hidden])").length));
    botoes.forEach((b) => b.setAttribute("aria-pressed", String(filtros[b.dataset.grupo] === b.dataset.filtro)));
    total.textContent = vistas.length;
    vazio.hidden = vistas.length > 0;
  }

  // (com a busca lá embaixo, o que se achou começa logo abaixo dela)
  function mexeu() {
    aplica();
    endereco();
    const topo = wiki.getBoundingClientRect().top + scrollY - 56;
    if (scrollY > topo) scrollTo({ top: topo });
  }

  busca.addEventListener("input", mexeu);
  botoes.forEach((b) =>
    b.addEventListener("click", () => {
      const { grupo, filtro } = b.dataset;
      filtros[grupo] = filtros[grupo] === filtro ? "" : filtro;
      mexeu();
    })
  );

  const pedido = new URLSearchParams(location.search);
  busca.value = pedido.get("q") || "";
  Object.keys(filtros).forEach((g) => {
    const f = pedido.get(g);
    if (botoes.some((b) => b.dataset.grupo === g && b.dataset.filtro === f)) filtros[g] = f;
  });
  if (location.search) aplica();

  function acende() {
    const pedida = location.hash && document.getElementById(location.hash.slice(1));
    if (!pedida || !pedida.classList.contains("wcarta")) return;
    pedida.classList.add("pedida");
    pedida.scrollIntoView({ block: "center" });
  }
  acende();
  addEventListener("hashchange", acende);

  // Um clique na carta: ela sozinha, grande, sobre o fundo; um clique ou Esc fecha. Aberta, ela é um passo do navegador:
  // no telefone, voltar fecha a carta, e não a página.
  const modal = document.createElement("div");
  modal.className = "modal-carta";
  modal.hidden = true;
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.tabIndex = -1;
  document.body.append(modal);
  let aberta = null;

  function abre(carta) {
    const mais = !aberta;
    aberta = carta;
    const face = carta.querySelector(".wcarta-face");
    const grande = document.createElement("div");
    grande.className = face.className;
    grande.style.cssText = face.style.cssText;
    face.querySelectorAll("img").forEach((i) => {
      const img = i.cloneNode();
      img.removeAttribute("loading");
      grande.append(img);
    });
    modal.replaceChildren(grande);
    modal.setAttribute("aria-label", face.querySelector(".wcarta-img").alt);
    modal.hidden = false;
    document.body.classList.add("com-modal");
    modal.focus({ preventScroll: true });
    if (mais) {
      // (ao voltar, a página fica onde está, e não onde estava)
      endereco();
      history.scrollRestoration = "manual";
    }
    endereco(carta.id, mais ? "pushState" : "replaceState");
  }

  function fecha() {
    if (history.state?.aberta) history.back();
    else fechada();
  }

  function fechada() {
    if (!aberta) return;
    modal.hidden = true;
    modal.replaceChildren();
    document.body.classList.remove("com-modal");
    // (só depois que o navegador acabar de voltar: ele ainda olha isto)
    setTimeout(() => (history.scrollRestoration = "auto"));
    const face = aberta.querySelector(".wcarta-face");
    aberta = null;
    face.scrollIntoView({ block: "nearest" });
    face.focus({ preventScroll: true });
  }
  addEventListener("popstate", fechada);

  wiki.addEventListener("click", (e) => {
    const face = e.target.closest(".wcarta-face");
    // (com Ctrl ou outra tecla, o link é um link: abre noutra aba, já na carta)
    if (!face || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    abre(face.closest(".wcarta"));
  });
  modal.addEventListener("click", fecha);
  document.addEventListener("keydown", (e) => {
    if (modal.hidden) return;
    if (e.key === "Escape") return fecha();
    const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    const outra = vistas[vistas.indexOf(aberta) + passo];
    if (outra) abre(outra);
  });
})();
