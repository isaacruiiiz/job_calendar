// Horas de la jornada semanal (lunes a viernes)
const HORAS_SEMANA = 39;
const JORNADA_DIA = HORAS_SEMANA / 5;

const dias = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"];
let horas = JSON.parse(localStorage.getItem("horas")) || {};
const formOverlay = document.getElementById("formOverlay");
const $ = id => document.getElementById(id);
let diaSeleccionado = null;

// --- Utilidades ---
const formatHM = totalHoras => {
  const min = Math.round(totalHoras * 60);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
};

function calcularMinutos(inicio, salida, descanso) {
  if (!inicio || !salida) return null;
  const [h1, m1] = inicio.split(":").map(Number);
  const [h2, m2] = salida.split(":").map(Number);
  let total = (h2 * 60 + m2) - (h1 * 60 + m1);
  if (total < 0) total += 24 * 60;
  return Math.max(0, total - descanso);
}

function semanaISO(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const inicioAño = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - inicioAño) / 86400000 + 1) / 7);
}

const hoy = new Date();
const hoyIndex = hoy.getDay() >= 1 && hoy.getDay() <= 5 ? hoy.getDay() - 1 : -1; // -1 = fin de semana

// --- Cabecera ---
function showToday() {
  const diasSemana = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

  const lunes = new Date(hoy);
  lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
  const viernes = new Date(lunes);
  viernes.setDate(lunes.getDate() + 4);
  const rango = lunes.getMonth() === viernes.getMonth()
    ? `${lunes.getDate()}–${viernes.getDate()} ${meses[viernes.getMonth()]}`
    : `${lunes.getDate()} ${meses[lunes.getMonth()]} – ${viernes.getDate()} ${meses[viernes.getMonth()]}`;

  $("weekLabel").textContent = `Semana ${semanaISO(hoy)} · ${rango}`;
  $("todayLabel").textContent = `${diasSemana[hoy.getDay()]} ${hoy.getDate()}`;
}
showToday();

if (hoyIndex >= 0) {
  document.querySelector(`.day[data-dia="${dias[hoyIndex]}"]`)?.classList.add("today");
  document.querySelectorAll("#weekBar i")[hoyIndex]?.classList.add("is-today");
} else {
  $("registrarHoy").textContent = "Registrar jornada";
}

// --- Vista ---
function actualizarVista() {
  const segmentos = document.querySelectorAll("#weekBar i");

  dias.forEach((d, i) => {
    const card = document.querySelector(`.day[data-dia="${d}"]`);
    const data = horas[d];
    const tiene = data && data.duracion !== "0:00h";

    card.querySelector(".hours").textContent = tiene ? data.duracion.replace(/h$/, "") : "+ Añadir";
    card.querySelector(".meta").textContent = tiene
      ? `${data.inicio} – ${data.salida}${data.descanso ? ` · ${data.descanso}′` : ""}`
      : "";
    if (tiene) card.setAttribute("data-has-content", "true");
    else card.removeAttribute("data-has-content");

    const h = data?.totalHoras || 0;
    segmentos[i].style.setProperty("--p", `${Math.min(h / JORNADA_DIA, 1) * 100}%`);
  });

  const total = Object.values(horas).reduce((acc, h) => acc + (h.totalHoras || 0), 0);
  $("totalHoras").textContent = formatHM(total);

  const resto = HORAS_SEMANA - total;
  const remaining = $("remaining");
  remaining.classList.toggle("done", resto <= 0);
  remaining.innerHTML = resto > 0
    ? `de ${HORAS_SEMANA} h · te faltan <strong>${formatHM(resto)} h</strong>`
    : `de ${HORAS_SEMANA} h · <strong>semana completa${resto < 0 ? ` (+${formatHM(-resto)} h)` : ""}</strong>`;
}
actualizarVista();
requestAnimationFrame(() => setTimeout(() => document.body.classList.add("loaded"), 700));

// --- Formulario ---
// --- Ruedas de hora ---
const FILA = 40; // alto de cada fila de la rueda (px), igual que en el CSS
const pad = n => String(n).padStart(2, "0");
const HORAS_LISTA = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTOS_LISTA = Array.from({ length: 12 }, (_, i) => pad(i * 5));

function crearRueda(el, valores, alCambiar) {
  const lista = document.createElement("div");
  lista.className = "wheel-list";
  valores.forEach((v, i) => {
    const item = document.createElement("div");
    item.className = "wheel-item";
    item.setAttribute("role", "option");
    item.textContent = v;
    item.addEventListener("click", () => ir(i, true));
    lista.appendChild(item);
  });
  el.replaceChildren(lista);
  const items = [...lista.children];
  let idx = 0, raf = 0;

  function marcar() {
    items.forEach((it, i) => {
      it.classList.toggle("sel", i === idx);
      it.setAttribute("aria-selected", i === idx);
    });
  }
  function ir(i, suave) {
    idx = Math.max(0, Math.min(items.length - 1, i));
    if (suave) el.scrollTo({ top: idx * FILA, behavior: "smooth" });
    else el.scrollTop = idx * FILA;
    marcar();
    alCambiar();
  }

  el.onscroll = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const n = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / FILA)));
      if (n !== idx) { idx = n; marcar(); alCambiar(); }
    });
  };
  el.onkeydown = e => {
    if (e.key === "ArrowDown") { ir(idx + 1, true); e.preventDefault(); }
    if (e.key === "ArrowUp") { ir(idx - 1, true); e.preventDefault(); }
  };

  return {
    get valor() { return valores[idx]; },
    poner(v) { ir(Math.max(0, valores.indexOf(v)), false); }
  };
}

// Las listas de minutos van de 5 en 5; si un registro antiguo tiene otro minuto, se añade a la lista
const minutosCon = m => MINUTOS_LISTA.includes(m) ? MINUTOS_LISTA : [...MINUTOS_LISTA, m].sort();

let ruedas = {};
function montarRuedas(inicio, salida) {
  const [ih, im] = inicio.split(":");
  const [sh, sm] = salida.split(":");
  ruedas = {
    ih: crearRueda($("inicioH"), HORAS_LISTA, actualizarPreview),
    im: crearRueda($("inicioM"), minutosCon(im), actualizarPreview),
    sh: crearRueda($("salidaH"), HORAS_LISTA, actualizarPreview),
    sm: crearRueda($("salidaM"), minutosCon(sm), actualizarPreview)
  };
  ruedas.ih.poner(ih); ruedas.im.poner(im);
  ruedas.sh.poner(sh); ruedas.sm.poner(sm);
}

const leerInicio = () => `${ruedas.ih.valor}:${ruedas.im.valor}`;
const leerSalida = () => `${ruedas.sh.valor}:${ruedas.sm.valor}`;

// --- Descanso ---
const DESCANSOS = [0, 15, 30, 45, 60];
let descansoSel = 0;

function pintarChips() {
  const opciones = DESCANSOS.includes(descansoSel) ? DESCANSOS : [...DESCANSOS, descansoSel].sort((a, b) => a - b);
  $("chips").replaceChildren(...opciones.map(m => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (m === descansoSel ? " active" : "");
    b.textContent = `${m}′`;
    b.setAttribute("aria-pressed", m === descansoSel);
    b.addEventListener("click", () => { descansoSel = m; pintarChips(); actualizarPreview(); });
    return b;
  }));
}

// --- Formulario ---
function actualizarPreview() {
  if (!ruedas.ih) return;
  const min = calcularMinutos(leerInicio(), leerSalida(), descansoSel);
  $("preview").textContent = `${formatHM(min / 60)}h`;
}

// Valores de partida para un día vacío: el último día registrado antes que él, o 08:00–17:00 con 30′
function valoresPorDefecto(dia) {
  const previos = dias.slice(0, dias.indexOf(dia)).reverse();
  const ref = horas[previos.find(d => horas[d])] || Object.values(horas)[0];
  return ref ? { inicio: ref.inicio, salida: ref.salida, descanso: ref.descanso || 0 }
             : { inicio: "08:00", salida: "17:00", descanso: 30 };
}

function abrirForm(dia) {
  diaSeleccionado = dia;
  const data = horas[dia] || valoresPorDefecto(dia);
  $("formTitle").textContent = dia;
  $("borrarDia").hidden = !horas[dia];
  formOverlay.classList.add("active");
  descansoSel = parseInt(data.descanso) || 0;
  pintarChips();
  ruedas = {};
  montarRuedas(data.inicio, data.salida);
  actualizarPreview();
}

const cerrarForm = () => formOverlay.classList.remove("active");

function flash(dia) {
  const card = document.querySelector(`.day[data-dia="${dia}"]`);
  card?.classList.add("saved-flash");
  setTimeout(() => card?.classList.remove("saved-flash"), 800);
}

document.querySelectorAll(".day").forEach(dayEl =>
  dayEl.addEventListener("click", () => abrirForm(dayEl.dataset.dia)));

// Hoy entre semana; en fin de semana, el primer día sin registrar
$("registrarHoy").addEventListener("click", () => {
  const dia = hoyIndex >= 0 ? dias[hoyIndex] : (dias.find(d => !horas[d]) || dias[0]);
  abrirForm(dia);
});

$("closeForm").addEventListener("click", cerrarForm);
formOverlay.addEventListener("click", e => { if (e.target === formOverlay) cerrarForm(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") cerrarForm(); });

// Guardar
$("confirm").addEventListener("click", () => {
  const inicio = leerInicio();
  const salida = leerSalida();
  const descanso = descansoSel;
  const totalMin = calcularMinutos(inicio, salida, descanso);

  const horasTrab = Math.floor(totalMin / 60);
  const minutos = totalMin % 60;
  horas[diaSeleccionado] = {
    inicio,
    salida,
    descanso,
    duracion: `${horasTrab}:${String(minutos).padStart(2, "0")}h`,
    totalHoras: horasTrab + minutos / 60
  };
  localStorage.setItem("horas", JSON.stringify(horas));

  cerrarForm();
  actualizarVista();
  flash(diaSeleccionado);
});

// Borrar un solo día
$("borrarDia").addEventListener("click", () => {
  delete horas[diaSeleccionado];
  localStorage.setItem("horas", JSON.stringify(horas));
  cerrarForm();
  actualizarVista();
});

// Borrar la semana
$("reset").addEventListener("click", () => {
  if (confirm("¿Borrar todas las horas de la semana?")) {
    horas = {};
    localStorage.removeItem("horas");
    actualizarVista();
  }
});

// Service Worker
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(err => console.log("Error SW:", err));
}
