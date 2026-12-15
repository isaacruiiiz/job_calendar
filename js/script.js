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
function actualizarPreview() {
  const min = calcularMinutos($("inicio").value, $("salida").value, parseInt($("descanso").value) || 0);
  const preview = document.querySelector(".preview");
  $("preview").textContent = min === null ? "--:--h" : `${formatHM(min / 60)}h`;
  preview.classList.toggle("invalid", min === null);

  const descanso = $("descanso").value;
  document.querySelectorAll(".chip").forEach(c =>
    c.classList.toggle("active", descanso !== "" && c.dataset.min === String(parseInt(descanso))));
}

function abrirForm(dia) {
  diaSeleccionado = dia;
  const data = horas[dia];
  $("formTitle").textContent = dia;
  $("inicio").value = data?.inicio || "";
  $("salida").value = data?.salida || "";
  $("descanso").value = data?.descanso ?? "";
  $("borrarDia").hidden = !data;
  actualizarPreview();
  formOverlay.classList.add("active");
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

["inicio", "salida", "descanso"].forEach(id => $(id).addEventListener("input", actualizarPreview));

document.querySelectorAll(".chip").forEach(chip =>
  chip.addEventListener("click", () => {
    $("descanso").value = chip.dataset.min;
    actualizarPreview();
  }));

// Guardar
$("confirm").addEventListener("click", () => {
  const inicio = $("inicio").value;
  const salida = $("salida").value;
  const descanso = parseInt($("descanso").value) || 0;
  const totalMin = calcularMinutos(inicio, salida, descanso);

  if (totalMin === null) {
    const row = document.querySelector(".time-row");
    row.classList.remove("shake");
    void row.offsetWidth;
    row.classList.add("shake");
    return;
  }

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
