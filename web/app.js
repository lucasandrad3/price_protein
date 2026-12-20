const view = document.querySelector("#view");

const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

const moneyShort = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const amount = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

const routes = {
  calcular: { title: "Questionário", render: renderForm },
  lista: { title: "Lista", render: renderList },
  barata: { title: "Mais barata", render: renderCheapest },
};

const fieldCopy = {
  sample_weight: "O peso da porção",
  sample_weight_protein: "A proteína na porção",
  total_weight: "O peso da embalagem",
  price_total: "O preço pago",
};

let renderToken = 0;

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of [].concat(children)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function routeName() {
  const name = location.hash.replace(/^#\/?/, "");
  return routes[name] ? name : "calcular";
}

function setView(node) {
  view.replaceChildren(node);
}

function parseDecimal(value) {
  const cleaned = String(value ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (!cleaned) return NaN;
  return Number(cleaned);
}

function totalProtein(protein) {
  return (protein.total_weight / protein.sample_weight) * protein.sample_weight_protein;
}

function priceOf(protein) {
  return Number(protein.price_per_gram);
}

async function show(name) {
  const token = ++renderToken;
  const route = routes[name];
  document.title = `${route.title} · Por grama`;
  for (const link of document.querySelectorAll("[data-route]")) {
    if (link.dataset.route === name) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  await route.render(token);
}

function still(token) {
  return token === renderToken;
}

async function fetchProteins() {
  const response = await fetch("/protein/list");
  if (!response.ok) throw new Error("Não foi possível carregar as proteínas.");
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("A lista veio em um formato inesperado.");
  return data;
}

function loading(text) {
  return el("p", { class: "loading", role: "status" }, text);
}

function failure(token, message) {
  return el("section", { class: "page" }, [
    el("div", { class: "empty-state" }, [
      el("h2", {}, "A lista não carregou"),
      el("p", {}, message),
      el("button", { class: "primary", type: "button", onclick: () => show(routeName()) }, "Tentar de novo"),
    ]),
  ]);
}

function renderForm() {
  const error = el("div", { class: "banner error", role: "alert", hidden: true });
  const success = el("div", { class: "banner ok", hidden: true });
  const previewBody = el("div");
  const submit = el("button", { class: "primary", type: "submit" }, "Salvar proteína");

  const form = el("form", { class: "panel", novalidate: true }, [
    el("div", { class: "form-grid" }, [
      field({
        name: "name_protein",
        label: "Nome do produto",
        placeholder: "Ex.: Whey concentrado 900 g",
        help: "Identifica o produto na lista. Cada nome só pode aparecer uma vez.",
        span: true,
      }),
      field({
        name: "sample_weight",
        label: "Peso da porção",
        unit: "g",
        placeholder: "30",
        help: "A porção escrita no rótulo.",
      }),
      field({
        name: "sample_weight_protein",
        label: "Proteína na porção",
        unit: "g",
        placeholder: "24",
        help: "Quantos gramas de proteína essa porção tem.",
      }),
      field({
        name: "total_weight",
        label: "Peso da embalagem",
        unit: "g",
        placeholder: "900",
        help: "O peso líquido total do produto.",
      }),
      field({
        name: "price_total",
        label: "Preço pago",
        unit: "R$",
        placeholder: "100,00",
        help: "O valor da embalagem inteira.",
      }),
    ]),
    el("div", { class: "actions" }, [submit]),
  ]);

  form.addEventListener("input", () => updatePreview(form, previewBody));
  form.addEventListener("submit", (event) => submitProtein(event, form, error, success, submit));
  updatePreview(form, previewBody);

  setView(
    el("section", { class: "page" }, [
      el("header", { class: "page-head" }, [
        el("p", { class: "kicker" }, "Questionário"),
        el("h1", {}, "Quanto custa cada grama?"),
        el("p", { class: "lead" }, "Use os números do rótulo e o preço que você pagou. O resultado é o custo de 1 g de proteína, não o preço do pote."),
      ]),
      error,
      success,
      el("div", { class: "split" }, [
        form,
        el("aside", { class: "panel preview" }, [
          el("p", { class: "kicker" }, "Prévia"),
          el("h2", {}, "Antes de salvar"),
          previewBody,
        ]),
      ]),
    ]),
  );
}

function field({ name, label, help, unit, placeholder, span, value, readOnly }) {
  const input = el("input", {
    name,
    placeholder,
    value: value == null ? null : String(value),
    inputmode: unit ? "decimal" : "text",
    autocomplete: "off",
    required: true,
    readonly: readOnly ? true : null,
  });
  const control = el("div", { class: "control" }, [input, unit ? el("em", {}, unit) : null]);
  return el("label", { class: span ? "field span-2" : "field" }, [
    el("span", { class: "name" }, label),
    control,
    el("small", {}, help),
  ]);
}

function readForm(form) {
  const data = new FormData(form);
  return {
    name_protein: String(data.get("name_protein") || "").trim(),
    sample_weight: parseDecimal(data.get("sample_weight")),
    sample_weight_protein: parseDecimal(data.get("sample_weight_protein")),
    total_weight: parseDecimal(data.get("total_weight")),
    price_total: parseDecimal(data.get("price_total")),
  };
}

function validate(payload) {
  if (!payload.name_protein) return "Informe o nome do produto.";
  for (const [key, label] of Object.entries(fieldCopy)) {
    if (!Number.isFinite(payload[key]) || payload[key] <= 0) {
      return `${label} precisa ser um número maior que zero.`;
    }
  }
  if (payload.sample_weight_protein > payload.sample_weight) {
    return "A proteína da porção não pode ser maior que o peso da porção.";
  }
  if (payload.sample_weight > payload.total_weight) {
    return "O peso da porção não pode ser maior que o peso da embalagem.";
  }
  return "";
}

function quote(protein) {
  const portions = protein.total_weight / protein.sample_weight;
  const proteinTotal = portions * protein.sample_weight_protein;
  return {
    portions,
    proteinTotal,
    pricePerGram: protein.price_total / proteinTotal,
  };
}

function updatePreview(form, previewBody) {
  const payload = readForm(form);
  const numbers = [payload.sample_weight, payload.sample_weight_protein, payload.total_weight, payload.price_total];
  const anyValue = Boolean(payload.name_protein) || numbers.some((value) => Number.isFinite(value));
  if (!anyValue) {
    previewBody.replaceChildren(el("p", { class: "formula" }, "Preencha o questionário para ver o custo por grama."));
    return;
  }
  const problem = validate(payload);
  if (problem) {
    const waiting = !payload.name_protein || numbers.some((value) => !Number.isFinite(value));
    const invalidNumber = numbers.some((value) => Number.isFinite(value) && value <= 0);
    const relation = problem.includes("não pode");
    previewBody.replaceChildren(
      el("p", { class: "formula" }, !waiting || invalidNumber || relation ? problem : "Continue preenchendo para ver o custo por grama."),
    );
    return;
  }
  const result = quote(payload);
  previewBody.replaceChildren(
    el("dl", { class: "stats" }, [
      stat("Porções na embalagem", amount.format(result.portions)),
      stat("Proteína total", `${amount.format(result.proteinTotal)} g`),
      stat("Preço por grama", money.format(result.pricePerGram)),
      stat("100 g de proteína", moneyShort.format(result.pricePerGram * 100)),
    ]),
    el("p", { class: "formula" }, "Proteína total = (peso da embalagem ÷ peso da porção) × proteína da porção. O preço por grama é o valor pago dividido por essa proteína total."),
  );
}

function stat(label, value) {
  return el("div", {}, [el("dt", {}, label), el("dd", {}, value)]);
}

async function submitProtein(event, form, error, success, submit) {
  event.preventDefault();
  const payload = readForm(form);
  const problem = validate(payload);
  success.hidden = true;
  if (problem) {
    showBanner(error, problem);
    return;
  }
  error.hidden = true;
  submit.disabled = true;
  submit.textContent = "Salvando…";
  try {
    const response = await fetch("/protein/price", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      showBanner(error, messageFrom(data));
      return;
    }
    success.replaceChildren(
      el("p", { class: "kicker" }, "Salvo"),
      el("h2", {}, data.name_protein),
      el("p", {}, ["Cada grama de proteína ficou em ", el("strong", {}, money.format(data.price_per_gram)), "."]),
      el("div", { class: "actions" }, [
        el("a", { class: "button", href: "#/lista" }, "Ver na lista"),
        el("a", { class: "button ghost", href: "#/barata" }, "Ver a mais barata"),
      ]),
    );
    success.hidden = false;
    success.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch {
    showBanner(error, "Não foi possível falar com a API. Confira se ela está no ar.");
  } finally {
    submit.disabled = false;
    submit.textContent = "Salvar proteína";
  }
}

function showBanner(banner, message) {
  banner.textContent = message;
  banner.hidden = false;
}

function messageFrom(data) {
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.detail)) {
    const text = data.detail
      .map((item) => String(item.msg || ""))
      .find((msg) => msg.length > 0);
    if (text) return text.replace(/^Value error,\s*/i, "");
  }
  return "Não foi possível salvar essa proteína.";
}

async function renderList(token) {
  setView(loading("Carregando proteínas…"));
  try {
    const proteins = await fetchProteins();
    if (!still(token)) return;
    setView(listPage(proteins));
  } catch (error) {
    if (!still(token)) return;
    setView(failure(token, error.message));
  }
}

function listPage(proteins) {
  const board = el("div", { class: "stack" });
  const error = el("div", { class: "banner error", role: "alert", hidden: true });
  let editingName = null;
  const count = el("p", { class: "count" }, countLabel(proteins.length));
  const search = el("input", {
    class: "search",
    type: "search",
    placeholder: "Buscar pelo nome",
    "aria-label": "Buscar proteína pelo nome",
  });

  const paint = () => {
    const query = search.value.trim().toLowerCase();
    const visible = proteins.filter((protein) => protein.name_protein.toLowerCase().includes(query));
    count.textContent = query ? `${visible.length} de ${proteins.length}` : countLabel(proteins.length);
    if (proteins.length === 0) {
      board.replaceChildren(empty("Nenhuma proteína cadastrada", "O questionário guarda o primeiro produto.", "#/calcular", "Cadastrar proteína"));
      return;
    }
    if (visible.length === 0) {
      board.replaceChildren(el("p", { class: "empty" }, "Nenhuma proteína com esse nome."));
      return;
    }
    const max = Math.max(...visible.map(priceOf));
    board.replaceChildren(
      ...visible.map((protein) =>
        proteinCard(protein, proteins.findIndex((item) => item.name_protein === protein.name_protein) + 1, max, {
          editing: protein.name_protein === editingName,
          onEdit: () => {
            editingName = editingName === protein.name_protein ? null : protein.name_protein;
            error.hidden = true;
            paint();
            if (editingName) board.querySelector(".editor input:not([readonly])")?.focus();
          },
          onCancel: () => {
            editingName = null;
            error.hidden = true;
            paint();
          },
          onSave: (event, form, item, button) => saveProtein(event, form, item, button, proteins, () => {
            editingName = null;
            error.hidden = true;
            paint();
          }),
          onDelete: (item, button) => removeProtein(item, button, proteins, paint, error),
        }),
      ),
    );
  };

  search.addEventListener("input", paint);
  paint();

  return el("section", { class: "page" }, [
    el("header", { class: "page-head" }, [
      el("p", { class: "kicker" }, "Lista"),
      el("h1", {}, "Proteínas salvas"),
      el("p", { class: "lead" }, "A ordem segue o preço por grama de proteína, da mais barata para a mais cara."),
    ]),
    el("div", { class: "toolbar" }, [search, count]),
    error,
    board,
  ]);
}

async function removeProtein(protein, button, proteins, paint, error) {
  const confirmed = window.confirm(`Apagar ${protein.name_protein} da lista?`);
  if (!confirmed) return;
  button.disabled = true;
  try {
    const response = await fetch(`/protein/${encodeURIComponent(protein.name_protein)}`, { method: "DELETE" });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      showBanner(error, typeof data.detail === "string" ? data.detail : "Não foi possível apagar essa proteína.");
      button.disabled = false;
      return;
    }
    const index = proteins.findIndex((item) => item.name_protein === protein.name_protein);
    if (index >= 0) proteins.splice(index, 1);
    error.hidden = true;
    paint();
  } catch {
    showBanner(error, "Não foi possível falar com a API. Confira se ela está no ar.");
    button.disabled = false;
  }
}

function countLabel(total) {
  if (total === 0) return "Nenhuma proteína";
  if (total === 1) return "1 proteína";
  return `${total} proteínas`;
}

function inputNumber(value) {
  return String(value).replace(".", ",");
}

async function saveProtein(event, form, protein, button, proteins, done) {
  event.preventDefault();
  const payload = readForm(form);
  const formError = form.querySelector(".editor-error");
  const problem = validate(payload);
  if (problem) {
    showBanner(formError, problem);
    return;
  }
  button.disabled = true;
  button.textContent = "Salvando…";
  try {
    const response = await fetch(`/protein/${encodeURIComponent(protein.name_protein)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const fallback = response.status === 404 && payload.name_protein !== protein.name_protein
        ? "A edição encontra o produto pelo nome atual."
        : "Não foi possível salvar a edição.";
      showBanner(formError, typeof data.detail === "string" && payload.name_protein === protein.name_protein ? data.detail : fallback);
      button.disabled = false;
      button.textContent = "Salvar edição";
      return;
    }
    try {
      const fresh = await fetchProteins();
      proteins.splice(0, proteins.length, ...fresh);
    } catch {
      const index = proteins.findIndex((item) => item.name_protein === protein.name_protein);
      if (index >= 0) proteins[index] = { ...protein, ...data };
      proteins.sort((a, b) => priceOf(a) - priceOf(b));
    }
    done();
  } catch {
    showBanner(formError, "Não foi possível falar com a API. Confira se ela está no ar.");
    button.disabled = false;
    button.textContent = "Salvar edição";
  }
}

function proteinCard(protein, rank, max, actions) {
  const best = rank === 1;
  const proteinTotal = totalProtein(protein);
  const purity = (protein.sample_weight_protein / protein.sample_weight) * 100;
  const width = max > 0 ? Math.max(8, (priceOf(protein) / max) * 100) : 100;
  const editAttrs = {
    class: "icon-button edit",
    type: "button",
    title: "Editar",
    "aria-label": `Editar ${protein.name_protein}`,
    onclick: () => actions.onEdit(protein),
  };
  if (actions.editing) editAttrs["aria-pressed"] = "true";
  const edit = el("button", editAttrs, [pencilIcon()]);
  const remove = el(
    "button",
    {
      class: "icon-button",
      type: "button",
      title: "Apagar",
      "aria-label": `Apagar ${protein.name_protein}`,
      onclick: () => actions.onDelete(protein, remove),
    },
    [trashIcon()],
  );
  return el("article", { class: actions.editing ? "card editing" : "card" }, [
    el("div", { class: best ? "rank best" : "rank" }, String(rank)),
    el("div", {}, [
      el("h2", {}, [protein.name_protein, best ? el("span", { class: "badge" }, "mais barata") : null]),
      el("p", { class: "meta" }, `${amount.format(protein.total_weight)} g na embalagem · ${amount.format(purity)}% de proteína na porção · ${amount.format(proteinTotal)} g de proteína no total · ${moneyShort.format(protein.price_total)}`),
    ]),
    el("div", { class: "card-end" }, [
      el("div", { class: "price" }, [
        el("strong", {}, money.format(priceOf(protein))),
        el("span", {}, "por grama"),
      ]),
      el("div", { class: "icon-actions" }, [edit, remove]),
    ]),
    actions.editing ? editorForm(protein, actions.onSave, actions.onCancel) : el("div", { class: "meter", "aria-hidden": "true" }, [
      el("span", { class: best ? "best" : "", style: `width: ${width}%` }),
    ]),
  ]);
}

function editorForm(protein, onSave, onCancel) {
  const save = el("button", { class: "primary", type: "submit" }, "Salvar edição");
  const form = el("form", { class: "editor" }, [
    el("p", { class: "editor-error", role: "alert", hidden: true }),
    el("div", { class: "form-grid" }, [
      field({
        name: "name_protein",
        label: "Nome do produto",
        value: protein.name_protein,
        readOnly: true,
        span: true,
        help: "A edição encontra o produto por este nome.",
      }),
      field({
        name: "sample_weight",
        label: "Peso da porção",
        unit: "g",
        value: inputNumber(protein.sample_weight),
      }),
      field({
        name: "sample_weight_protein",
        label: "Proteína na porção",
        unit: "g",
        value: inputNumber(protein.sample_weight_protein),
      }),
      field({
        name: "total_weight",
        label: "Peso da embalagem",
        unit: "g",
        value: inputNumber(protein.total_weight),
      }),
      field({
        name: "price_total",
        label: "Preço pago",
        unit: "R$",
        value: inputNumber(protein.price_total),
      }),
    ]),
    el("div", { class: "actions" }, [
      save,
      el("button", { class: "ghost", type: "button", onclick: onCancel }, "Cancelar"),
    ]),
  ]);
  form.addEventListener("submit", (event) => onSave(event, form, protein, save));
  return form;
}

function pencilIcon() {
  return strokeIcon(["M12 20h9", "M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"]);
}

function trashIcon() {
  return strokeIcon([
    "M4 7h16",
    "M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2",
    "M6.5 7l.8 12.2a1 1 0 0 0 1 .8h7.4a1 1 0 0 0 1-.8L17.5 7",
    "M10 11v5",
    "M14 11v5",
  ]);
}

function strokeIcon(paths) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  for (const d of paths) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

function empty(title, text, href, label) {
  return el("div", { class: "empty-state" }, [
    el("h2", {}, title),
    el("p", {}, text),
    href ? el("a", { class: "button", href }, label) : null,
  ]);
}

async function renderCheapest(token) {
  setView(loading("Procurando a mais barata…"));
  try {
    const proteins = await fetchProteins();
    if (!still(token)) return;
    setView(cheapestPage(proteins));
  } catch (error) {
    if (!still(token)) return;
    setView(failure(token, error.message));
  }
}

function cheapestPage(proteins) {
  if (proteins.length === 0) {
    return el("section", { class: "page" }, [
      el("header", { class: "page-head" }, [
        el("p", { class: "kicker" }, "Mais barata"),
        el("h1", {}, "Ainda não há um vencedor"),
      ]),
      empty("Nenhuma proteína para comparar", "Cadastre ao menos um produto no questionário.", "#/calcular", "Ir para o questionário"),
    ]);
  }

  const lowest = Math.min(...proteins.map(priceOf));
  const winners = proteins.filter((protein) => Math.abs(priceOf(protein) - lowest) < 1e-9);
  const winner = winners[0];
  const dearest = proteins[proteins.length - 1];
  const packageWinner = [...proteins].sort((a, b) => a.price_total - b.price_total)[0];
  const gramsPerReal = 1 / priceOf(winner);
  const names = winners.map((protein) => protein.name_protein).join(" e ");

  const page = el("section", { class: "page" }, [
    el("header", { class: "hero" }, [
      el("p", { class: "kicker" }, winners.length > 1 ? "Empate no menor preço" : "Mais barata agora"),
      el("h1", {}, names),
      el("p", { class: "hero-price" }, [money.format(priceOf(winner)), " ", el("span", {}, "por grama de proteína")]),
      el("p", {}, `Cada real compra ${amount.format(gramsPerReal)} g de proteína ${winners.length > 1 ? "nesses produtos" : "nesse produto"}.`),
    ]),
    el("div", { class: "facts" }, [
      fact("Embalagem", moneyShort.format(winner.price_total), `${amount.format(winner.total_weight)} g`),
      fact("Proteína no pote", `${amount.format(totalProtein(winner))} g`, "somando todas as porções"),
      fact("100 g de proteína", moneyShort.format(priceOf(winner) * 100), "neste preço por grama"),
    ]),
  ]);

  if (packageWinner.name_protein !== winner.name_protein) {
    page.append(
      el("aside", { class: "note" }, [
        el("strong", {}, "O pote mais barato não é o melhor custo."),
        el("p", {}, `${packageWinner.name_protein} tem a embalagem mais barata (${moneyShort.format(packageWinner.price_total)}), mas ${winner.name_protein} entrega a proteína mais em conta.`),
      ]),
    );
  }

  if (proteins.length > 1 && priceOf(dearest) > priceOf(winner)) {
    const gap = priceOf(dearest) - priceOf(winner);
    page.append(
      el("aside", { class: "note" }, [
        el("strong", {}, `${money.format(gap)} a menos por grama`),
        el("p", {}, `Na comparação com ${dearest.name_protein}, a mais cara da lista. Em 100 g de proteína, a diferença passa de ${moneyShort.format(gap * 100)}.`),
      ]),
    );
  }

  const ranking = el("div", { class: "ranking" }, [el("h2", {}, "Todas, do menor para o maior custo")]);
  proteins.forEach((protein, index) => {
    ranking.append(
      el("div", { class: "rank-row" }, [
        el("div", { class: index === 0 ? "rank best" : "rank" }, String(index + 1)),
        el("strong", {}, protein.name_protein),
        el("span", {}, `${money.format(priceOf(protein))} / g`),
      ]),
    );
  });
  page.append(ranking);
  return page;
}

function fact(title, value, detail) {
  return el("article", {}, [el("p", { class: "kicker" }, title), el("strong", {}, value), el("p", {}, detail)]);
}

window.addEventListener("hashchange", () => show(routeName()));
show(routeName());
