// Horas de una jornada completa (para la barra de progreso de cada día)
const JORNADA = 8;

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

// --- Cabecera ---
function showToday() {
  const d = new Date();
  const diasSemana = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const meses = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
  $("dayName").textContent = diasSemana[d.getDay()];
  $("dayDate").textContent = `${d.getDate()} ${meses[d.getMonth()]}`;
  $("weekLabel").textContent = `Semana ${semanaISO(d)}`;
}
showToday();

// --- Día actual ---
function resaltarDiaActual() {
  const hoyIndex = new Date().getDay();
  if (hoyIndex >= 1 && hoyIndex <= 5) {
    const i = hoyIndex - 1;
    document.querySelector(`.day[data-dia="${dias[i]}"]`)?.classList.add("today");
    document.querySelectorAll("#miniChart > div")[i]?.classList.add("is-today");
  }
}
resaltarDiaActual();

// --- Vista ---
function actualizarVista() {
  const barras = document.querySelectorAll("#miniChart i");

  dias.forEach((d, i) => {
    const card = document.querySelector(`.day[data-dia="${d}"]`);
    const data = horas[d];
    const tiene = data && data.duracion !== "0:00h";

    card.querySelector("span").textContent = data?.duracion?.replace(/h$/, "") || "--:--";
    card.querySelector(".meta").textContent = tiene
      ? `${data.inicio} → ${data.salida}${data.descanso ? ` · ${data.descanso}′ pausa` : ""}`
      : "Sin registrar";

    const h = data?.totalHoras || 0;
    card.style.setProperty("--p", `${Math.min(h / JORNADA, 1) * 100}%`);
    if (tiene) card.setAttribute("data-has-content", "true");
    else card.removeAttribute("data-has-content");

    // Mini gráfico (máx. 10h = 36px)
    barras[i].style.setProperty("--h", `${Math.max(4, Math.min(h / 10, 1) * 36)}px`);
    barras[i].classList.toggle("on", !!tiene);
  });

  const total = Object.values(horas).reduce((acc, h) => acc + (h.totalHoras || 0), 0);
  $("totalHoras").textContent = `${formatHM(total)}h`;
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
  actualizarPreview();
  formOverlay.classList.add("active");
}

const cerrarForm = () => formOverlay.classList.remove("active");

document.querySelectorAll(".day").forEach(dayEl =>
  dayEl.addEventListener("click", () => abrirForm(dayEl.dataset.dia)));

$("closeForm").addEventListener("click", cerrarForm);
formOverlay.addEventListener("click", e => { if (e.target === formOverlay) cerrarForm(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") cerrarForm(); });

["inicio", "salida", "descanso"].forEach(id => $(id).addEventListener("input", actualizarPreview));

document.querySelectorAll(".chip").forEach(chip =>
  chip.addEventListener("click", e => {
    e.preventDefault();
    $("descanso").value = chip.dataset.min;
    actualizarPreview();
  }));

// Guardar datos
$("confirm").addEventListener("click", () => {
  const inicio = $("inicio").value;
  const salida = $("salida").value;
  const descanso = parseInt($("descanso").value) || 0;
  const totalMin = calcularMinutos(inicio, salida, descanso);

  if (totalMin === null) {
    const form = document.querySelector(".time-row");
    form.classList.remove("shake");
    void form.offsetWidth;
    form.classList.add("shake");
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

  const card = document.querySelector(`.day[data-dia="${diaSeleccionado}"]`);
  card?.classList.add("saved-flash");
  setTimeout(() => card?.classList.remove("saved-flash"), 700);
});

// Reset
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
