// ========= Helpers =========
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function clampInt(n) {
  const x = Number(n);
  if (!Number.isFinite(x) || x < 0) return 0;
  return Math.floor(x);
}

function formatDias(n) {
  const v = Math.max(0, Math.floor(n));
  return `${v.toLocaleString("pt-BR")} dia${v === 1 ? "" : "s"}`;
}

// Conversões padrão: 1 ano=365, 1 mês=30
function ymdToDays(y, m, d) {
  return clampInt(y) * 365 + clampInt(m) * 30 + clampInt(d);
}
function daysToYmd(totalDays) {
  const days = clampInt(totalDays);
  const years = Math.floor(days / 365);
  const rem1 = days % 365;
  const months = Math.floor(rem1 / 30);
  const rem2 = rem1 % 30;
  return { years, months, days: rem2 };
}

// ========= Drawer / Navegação =========
const btnMenu = $("#btnMenu");
const drawer = $("#drawer");
const backdrop = $("#backdrop");

let drawerOpen = false;

function setBackdrop(on) {
  // No desktop (sidebar fixa), o backdrop fica escondido pelo CSS
  backdrop.hidden = !on;
}
function openDrawer() {
  // Se calculadora estiver aberta, fecha
  closeCalculator();

  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
  btnMenu?.setAttribute("aria-expanded", "true");
  drawerOpen = true;
  setBackdrop(true);
}
function closeDrawer() {
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
  btnMenu?.setAttribute("aria-expanded", "false");
  drawerOpen = false;
  setBackdrop(false);
}
function toggleDrawer() {
  drawerOpen ? closeDrawer() : openDrawer();
}

btnMenu?.addEventListener("click", toggleDrawer);
backdrop.addEventListener("click", () => {
  // Backdrop fecha o que estiver aberto
  if (drawerOpen) closeDrawer();
  if (!$("#calcModal").hidden) closeCalculator();
});


// No PC: clicar no input date abre o calendário (Chrome/Edge)
const mqDesktopDate = window.matchMedia("(min-width: 900px)");

document.querySelectorAll("input[type='date']").forEach((inp) => {
  inp.addEventListener("click", () => {
    if (!mqDesktopDate.matches) return;

    // showPicker existe no Chrome/Edge
    if (typeof inp.showPicker === "function") {
      try { inp.showPicker(); } catch {}
    }
  });
});

// Troca de telas (views)
const viewConversor = $("#view-conversor");
const viewFracao = $("#view-fracao");
const viewDatas = $("#view-datas");
const viewSubtrair = $("#view-subtrair");

// Desktop: reorganiza layout em 2 colunas (sem buraco)
const mainEl = document.querySelector(".main");
const desktopMQ = window.matchMedia("(min-width: 900px)");

let deskWrap = null;
let colLeft = null;
let colRight = null;

function applyDesktopColumns() {
  if (!desktopMQ.matches) {
    // volta ao layout normal (mobile)
    if (deskWrap) {
      // devolve as sections para o main na ordem original
      mainEl.insertBefore(viewConversor, deskWrap);
      mainEl.insertBefore(viewFracao, deskWrap);
      mainEl.insertBefore(viewDatas, deskWrap);
      mainEl.insertBefore(viewSubtrair, deskWrap);

      deskWrap.remove();
      deskWrap = null;
      colLeft = null;
      colRight = null;
    }
    return;
  }

  // cria a estrutura 2 colunas se ainda não existir
  if (!deskWrap) {
    deskWrap = document.createElement("div");
    deskWrap.className = "deskCols";

    colLeft = document.createElement("div");
    colLeft.className = "deskCol deskCol--left";

    colRight = document.createElement("div");
    colRight.className = "deskCol deskCol--right";

    deskWrap.appendChild(colLeft);
    deskWrap.appendChild(colRight);
    mainEl.appendChild(deskWrap);
  }

  // Coluna esquerda: Conversor -> Datas e dias -> Subtrair datas
  colLeft.appendChild(viewConversor);
  colLeft.appendChild(viewDatas);
  colLeft.appendChild(viewSubtrair);

  // Coluna direita: Fração e porcentagem
  colRight.appendChild(viewFracao);
}

let currentView = "conversor";

function applyViewMode() {
  const allViews = [viewConversor, viewFracao, viewDatas, viewSubtrair];

  if (desktopMQ.matches) {
    // PC: tudo junto
    allViews.forEach(v => v.hidden = false);
    return;
  }

  // Mobile: só uma tela
  allViews.forEach(v => v.hidden = true);

  const map = {
    conversor: viewConversor,
    fracao: viewFracao,
    datas: viewDatas,
    subtrair: viewSubtrair
  };

  map[currentView].hidden = false;
}

function showView(name) {
  currentView = name;
  applyViewMode();

  if (!desktopMQ.matches) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    closeDrawer();
  } else {
    // PC: se clicar no menu (mesmo escondido), rola até a seção
    const el = document.getElementById(`view-${name}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

desktopMQ.addEventListener("change", () => {
    applyDesktopColumns();
    applyViewMode();
});


$$(".drawer__item[data-view]").forEach(btn => {
  btn.addEventListener("click", () => showView(btn.dataset.view));
});

// ========= Conversor =========
const convMode = $("#convMode");
const convSubtitle = $("#convSubtitle");
const groupYmd = $("#group-ymd");
const groupDays = $("#group-days");

const inpYears = $("#years");
const inpMonths = $("#months");
const inpDaysYMD = $("#daysYMD");
const inpDaysOnly = $("#daysOnly");

const btnCalcConv = $("#btnCalcConv");
const convResult = $("#convResult");

const btnClearConv = document.querySelector("#btnClearConv");

function clearConversorInputs() {
  inpYears.value = "";
  inpMonths.value = "";
  inpDaysYMD.value = "";
  inpDaysOnly.value = "";
  convResult.textContent = "—";
}

btnClearConv.addEventListener("click", clearConversorInputs);


function syncConvUI() {
  const mode = convMode.value;

  if (mode === "ymd_to_days") {
    groupYmd.hidden = false;
    groupDays.hidden = true;
    convSubtitle.textContent = "Convertendo anos, meses e dias para dias";
    convResult.textContent = "—";
  } else {
    groupYmd.hidden = true;
    groupDays.hidden = false;
    convSubtitle.textContent = "Convertendo dias para anos, meses e dias";
    convResult.textContent = "—";
  }
}

convMode.addEventListener("change", syncConvUI);

function calcConversor() {
  const mode = convMode.value;

  if (mode === "ymd_to_days") {
    const total = ymdToDays(inpYears.value, inpMonths.value, inpDaysYMD.value);
    convResult.textContent = formatDias(total);
  } else {
    const { years, months, days } = daysToYmd(inpDaysOnly.value);
    const parts = [
      `${years} ano${years === 1 ? "" : "s"}`,
      `${months} mês${months === 1 ? "" : "es"}`,
      `${days} dia${days === 1 ? "" : "s"}`
    ];
    convResult.textContent = parts.join(" · ");
  }
}

btnCalcConv.addEventListener("click", calcConversor);

// Botões de limpar (bolinha com X)
$$(".clearBtn").forEach(btn => {
  btn.addEventListener("click", () => {
    const id = btn.dataset.clear;
    const el = $("#" + id);
    if (el) {
      el.value = "";
      el.focus();
    }
  });
});

// ========= Fração / Porcentagem =========
const fracDays = $("#fracDays");
const btnCalcFrac = $("#btnCalcFrac");
const fractionsGrid = $("#fractionsGrid");
const percentGrid = $("#percentGrid");

const FRACTIONS = [
  { label: "1/6",  num: 1,  den: 6  },
  { label: "1/5",  num: 1,  den: 5  },
  { label: "1/4",  num: 1,  den: 4  },
  { label: "1/3",  num: 1,  den: 3  },
  { label: "3/8",  num: 3,  den: 8  },
  { label: "2/5",  num: 2,  den: 5  },
  { label: "5/12", num: 5,  den: 12 },
  { label: "11/24",num: 11, den: 24 },
  { label: "1/2",  num: 1,  den: 2  },
  { label: "3/5",  num: 3,  den: 5  },
  { label: "2/3",  num: 2,  den: 3  },
];


const PERCENTS = [16, 20, 25, 30, 40, 50, 60, 70];

function renderFractions(total) {
  fractionsGrid.innerHTML = "";
  FRACTIONS.forEach(f => {
    const days = Math.floor((total * f.num) / f.den);
    const card = document.createElement("div");
    card.className = "frCard";
    card.innerHTML = `
      <div class="frTitle">${f.label}</div>
      <div class="frValue">${formatDias(days)}</div>
      <div class="smallMuted">de ${formatDias(total)}</div>
    `;
    fractionsGrid.appendChild(card);
  });
}

function formatDiasDecimal(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return "—";

  // até 2 casas e remove zeros finais
  let s = x.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");

  // remove o zero à esquerda quando < 1 (0.80 -> .8)
  if (s.startsWith("0.")) s = s.slice(1);

  return `${s} dia${x === 1 ? "" : "s"}`;
}


function renderPercents(total) {
  percentGrid.innerHTML = "";
  const T = clampInt(total);

  PERCENTS.forEach(p => {
    const days = (T * p) / 100; // sem floor -> permite decimal

    const card = document.createElement("div");
    card.className = "pCard";
    card.innerHTML = `
      <div class="donut" style="--p:${p}">
        <div class="donutLabel">${p}%</div>
      </div>
      <div class="pDays">${formatDiasDecimal(days)}</div>
      <div class="pTotal">de ${formatDias(T)}</div>
    `;
    percentGrid.appendChild(card);
  });
}



function calcFracPorcent() {
  const total = clampInt(fracDays.value);
  renderFractions(total);
  renderPercents(total);
}

btnCalcFrac.addEventListener("click", calcFracPorcent);

// Tabs
const tabButtons = $$(".tab");
const tabFractions = $("#tab-fractions");
const tabPercent = $("#tab-percent");

tabButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    tabButtons.forEach(b => b.classList.remove("tab--active"));
    btn.classList.add("tab--active");

    const tab = btn.dataset.tab;
    const isFractions = tab === "fractions";
    tabFractions.hidden = !isFractions;
    tabPercent.hidden = isFractions;
  });
});
// ========= Datas (UTC seguro) =========
const baseDate = $("#baseDate");
const deltaDays = $("#deltaDays");
const opAdd = $("#opAdd");
const opSub = $("#opSub");
const datasSubtitle = $("#datasSubtitle");
const btnCalcDates = $("#btnCalcDates");
const btnClearDates = $("#btnClearDates");
const datesResult = $("#datesResult");

const dateA = $("#dateA");
const dateB = $("#dateB");
const btnCalcDiff = $("#btnCalcDiff");
const btnClearDiff = $("#btnClearDiff");
const diffResult = $("#diffResult");

let dateOp = "add"; // add | sub

function parseYMDtoUTCms(val) {
  // val: "YYYY-MM-DD"
  if (!val || typeof val !== "string") return null;
  const parts = val.split("-").map(Number);
  if (parts.length !== 3) return null;
  const [y, m, d] = parts;
  if (!y || !m || !d) return null;
  return Date.UTC(y, m - 1, d);
}

function formatUTCms(ms) {
  return new Date(ms).toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

function setDateOp(op) {
  dateOp = op;
  opAdd.classList.toggle("segBtn--active", op === "add");
  opSub.classList.toggle("segBtn--active", op === "sub");
  datasSubtitle.textContent = op === "add"
    ? "Somando dias de uma data"
    : "Subtraindo dias de uma data";
  datesResult.textContent = "—";
}

opAdd.addEventListener("click", () => setDateOp("add"));
opSub.addEventListener("click", () => setDateOp("sub"));

btnCalcDates.addEventListener("click", () => {
  const ms = parseYMDtoUTCms(baseDate.value);
  const n = clampInt(deltaDays.value);

  if (ms == null) {
    datesResult.textContent = "Informe a data.";
    return;
  }
  const delta = (dateOp === "add" ? 1 : -1) * n * 86400000;
  const out = ms + delta;
  datesResult.textContent = formatUTCms(out);
});

btnClearDates.addEventListener("click", () => {
  baseDate.value = "";
  deltaDays.value = "";
  datesResult.textContent = "—";
  setDateOp("add");
});

// Diferença entre datas
btnCalcDiff.addEventListener("click", () => {
  const ms1 = parseYMDtoUTCms(dateA.value);
  const ms2 = parseYMDtoUTCms(dateB.value);

  if (ms1 == null || ms2 == null) {
    diffResult.textContent = "Informe as duas datas.";
    return;
  }

  const diff = Math.round((ms2 - ms1) / 86400000);
  const sign = diff < 0 ? "-" : "";
  const abs = Math.abs(diff);

  diffResult.textContent = `${sign}${abs.toLocaleString("pt-BR")} dia${abs === 1 ? "" : "s"}`;
});

btnClearDiff.addEventListener("click", () => {
  dateA.value = "";
  dateB.value = "";
  diffResult.textContent = "—";
});

// ========= Calculadora Geral (modal) =========
//const btnOpenCalc = $("#btnOpenCalc");
//const btnOpenCalc2 = $("#btnOpenCalc2");
const btnCloseCalc = $("#btnCloseCalc");
const calcModal = $("#calcModal");
const calcPanel = $(".modal__panel", calcModal);
const calcDisplay = $("#calcDisplay");

let expr = "";

function openCalculator() {
  // Se menu estiver aberto, fecha
  if (drawerOpen) closeDrawer();

  calcModal.hidden = false;
  setBackdrop(true);
  expr = "";
  calcDisplay.textContent = "0";
}

function closeCalculator() {
  calcModal.hidden = true;
  // Só desliga o backdrop se o drawer também estiver fechado
  if (!drawerOpen) setBackdrop(false);
}

function toggleCalculator() {
  if (calcModal.hidden) openCalculator();
  else closeCalculator();
}
// Qualquer botão com data-open-calc abre/fecha a calculadora
document.querySelectorAll("[data-open-calc]").forEach(btn => {
  btn.addEventListener("click", toggleCalculator);
});

// FAB agora alterna (abre/fecha)
//btnOpenCalc.addEventListener("click", toggleCalculator);
//btnOpenCalc2.addEventListener("click", toggleCalculator);

// Botão X fecha
btnCloseCalc.addEventListener("click", closeCalculator);

// Clique fora do painel (na área escura do modal) fecha
calcModal.addEventListener("click", (e) => {
  // Se clicou no “fundo” do modal (e não no painel), fecha
  if (e.target === calcModal) closeCalculator();
});

// Se abrir o menu e a calculadora estiver aberta: fecha (pedido)
btnMenu?.addEventListener("click", () => {
  if (!calcModal.hidden) closeCalculator();
});

// ESC fecha calculadora e menu
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!calcModal.hidden) closeCalculator();
    if (drawerOpen) closeDrawer();
  }
});


// Parser seguro (sem eval): + - * / e números decimais
function tokenize(s) {
  const tokens = [];
  let num = "";
  for (const ch of s) {
    if ("0123456789.".includes(ch)) {
      num += ch;
      continue;
    }
    if (num) { tokens.push(num); num = ""; }
    if ("+-*/()".includes(ch)) tokens.push(ch);
  }
  if (num) tokens.push(num);
  return tokens;
}

function toRPN(tokens) {
  const out = [];
  const ops = [];
  const prec = { "+": 1, "-": 1, "*": 2, "/": 2 };
  const isOp = (t) => Object.prototype.hasOwnProperty.call(prec, t);

  for (const t of tokens) {
    if (!Number.isNaN(Number(t))) {
      out.push(t);
    } else if (isOp(t)) {
      while (ops.length) {
        const top = ops[ops.length - 1];
        if (isOp(top) && prec[top] >= prec[t]) out.push(ops.pop());
        else break;
      }
      ops.push(t);
    } else if (t === "(") {
      ops.push(t);
    } else if (t === ")") {
      while (ops.length && ops[ops.length - 1] !== "(") out.push(ops.pop());
      if (ops.length && ops[ops.length - 1] === "(") ops.pop();
    }
  }
  while (ops.length) out.push(ops.pop());
  return out;
}

function evalRPN(rpn) {
  const st = [];
  for (const t of rpn) {
    if (!Number.isNaN(Number(t))) {
      st.push(Number(t));
    } else {
      const b = st.pop();
      const a = st.pop();
      if (a === undefined || b === undefined) return NaN;
      if (t === "+") st.push(a + b);
      if (t === "-") st.push(a - b);
      if (t === "*") st.push(a * b);
      if (t === "/") st.push(b === 0 ? NaN : a / b);
    }
  }
  return st.length ? st[0] : NaN;
}

function safeEvalExpression(s) {
  try {
    const tokens = tokenize(s);
    const rpn = toRPN(tokens);
    return evalRPN(rpn);
  } catch {
    return NaN;
  }
}

function updateDisplay() {
  calcDisplay.textContent = expr || "0";
}

function appendKey(k) {
  if (k === "C") {
    expr = "";
    updateDisplay();
    return;
  }
  if (k === "%") {
    // simples: transforma em /100
    expr += "/100";
    updateDisplay();
    return;
  }
  if (k === "=") {
    const val = safeEvalExpression(expr);
    if (!Number.isFinite(val)) {
      calcDisplay.textContent = "Erro";
      expr = "";
      return;
    }
    // reduz casas decimais sem ficar feio
    const pretty = Math.abs(val) < 1e12 ? Number(val.toFixed(10)).toString() : val.toString();
    expr = pretty;
    updateDisplay();
    return;
  }

  // evita sequência inválida de operadores
  const ops = "+-*/";
  const last = expr.slice(-1);

  if (ops.includes(k)) {
    if (!expr) return; // não começa com operador
    if (ops.includes(last)) {
      expr = expr.slice(0, -1) + k;
      updateDisplay();
      return;
    }
  }
  if (k === ".") {
    // evita dois pontos no mesmo número
    const parts = expr.split(/[+\-*/]/);
    const lastNum = parts[parts.length - 1] || "";
    if (lastNum.includes(".")) return;
    if (!lastNum) expr += "0";
  }

  expr += k;
  updateDisplay();
}

$$(".calcBtn").forEach(btn => {
  btn.addEventListener("click", () => appendKey(btn.dataset.key));
});

// Placeholder fake para inputs de data (type="date")
document.querySelectorAll(".inputWrap--date input[type='date']").forEach((inp) => {
  const wrap = inp.closest(".inputWrap--date");

  function sync() {
    wrap.classList.toggle("has-value", !!inp.value);
  }

  inp.addEventListener("change", sync);
  inp.addEventListener("input", sync);
  sync();
});


// ========= Inicialização =========
closeCalculator();   // garante calculadora fechada ao iniciar
applyDesktopColumns(); 
closeDrawer();       // garante menu fechado ao iniciar
showView("conversor");
syncConvUI();
calcFracPorcent();
applyViewMode();
      // monta listas com total 0

