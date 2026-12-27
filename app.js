
const SUPABASE_URL = "https://ldenpbitrysdowkukiso.supabase.co";

// CONSERVA AQUÍ TU CLAVE PÚBLICA ACTUAL:
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_PgmmyC6-5pqHa6UGqZjJzw_wlzjeS44";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

const $ = selector => document.querySelector(selector);

const safeText = value =>
  String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

function localDate() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function loadPublicContent() {
  const { data: config } = await db
    .from("configuracion")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (config) {
    if (config.nombre)
      $("#brand-name").textContent = config.nombre.toUpperCase();

    if (config.descripcion)
      $("#hero-description").textContent = config.descripcion;

    if (config.portada_url)
      $("#hero-image").style.backgroundImage =
        `linear-gradient(90deg,rgba(0,0,0,.88),rgba(0,0,0,.48),rgba(0,0,0,.18)),url("${config.portada_url}")`;

    if (config.telefono)
      $("#contact-phone").textContent = config.telefono;

    if (config.direccion)
      $("#contact-address").textContent = config.direccion;

    if (config.logo_url) {
      document.querySelector(".brand")
        .querySelector(".brand-mark").innerHTML =
        `<img src="${safeText(config.logo_url)}" alt="Logo" style="width:39px;height:39px;object-fit:contain">`;
    }
  }

  const { data: products, error } = await db
    .from("productos")
    .select("id,nombre,descripcion,precio,imagen_url")
    .eq("activo", true)
    .order("created_at", { ascending: false });

  if (error) {
    $("#product-grid").innerHTML =
      '<p class="empty-state">No se pudieron cargar los productos.</p>';
    return;
  }

  if (!products?.length) {
    $("#product-grid").innerHTML =
      '<p class="empty-state">Próximamente publicaremos nuestros productos.</p>';
    return;
  }

  $("#product-grid").innerHTML = products.map(p => `
    <article class="product-card">
      <img src="${safeText(p.imagen_url || "")}"
           alt="${safeText(p.nombre)}" loading="lazy">
      <div class="product-info">
        <h3>${safeText(p.nombre)}</h3>
        <p>${safeText(p.descripcion || "")}</p>
        <span class="product-price">
          ${Number(p.precio || 0).toFixed(2).replace(".", ",")} €
        </span>
      </div>
    </article>
  `).join("");
}

// Genera los turnos de media hora.
function generateSlots() {
  const slots = [];

  function addRange(start, end) {
    let minutes = start;

    while (minutes + 30 <= end) {
      const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
      const minute = String(minutes % 60).padStart(2, "0");

      slots.push(`${hour}:${minute}`);
      minutes += 30;
    }
  }

  addRange(9 * 60, 14 * 60);
  addRange(16 * 60, 22 * 60);

  return slots;
}

// Carga solamente las horas que siguen disponibles.
async function loadAvailableHours() {
  const date = $("#booking-date").value;
  const select = $("#booking-time");
  const message = $("#booking-message");

  select.innerHTML = '<option value="">Cargando horarios...</option>';
  select.disabled = true;

  if (!date) {
    select.innerHTML =
      '<option value="">Primero selecciona una fecha</option>';
    return;
  }

  if (date < localDate()) {
    select.innerHTML =
      '<option value="">Fecha no válida</option>';
    message.textContent = "Selecciona una fecha de hoy o futura.";
    return;
  }

  const { data: occupied, error } = await db.rpc(
    "horas_ocupadas",
    { p_fecha: date }
  );

  if (error) {
    select.innerHTML =
      '<option value="">No se pudieron cargar los horarios</option>';
    message.textContent =
      "Error al consultar la disponibilidad. Inténtalo de nuevo.";
    return;
  }

  const busy = new Set(
    (occupied || []).map(item => String(item.hora).slice(0, 5))
  );

  const now = new Date();
  const today = localDate();

  const available = generateSlots().filter(hour => {
    if (busy.has(hour)) return false;

    if (date === today) {
      const [h, m] = hour.split(":").map(Number);
      const slotDate = new Date();
      slotDate.setHours(h, m, 0, 0);

      if (slotDate <= now) return false;
    }

    return true;
  });

  select.innerHTML = "";

  if (!available.length) {
    select.innerHTML =
      '<option value="">No quedan horas disponibles</option>';
    message.textContent = "Prueba con otra fecha.";
  } else {
    select.innerHTML =
      '<option value="">Selecciona una hora</option>' +
      available.map(hour =>
        `<option value="${hour}">${hour}</option>`
      ).join("");

    message.textContent = "";
    select.disabled = false;
  }
}

// Enviar reserva.
async function submitBooking(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const message = $("#booking-message");
  const values = Object.fromEntries(new FormData(form).entries());

  message.textContent = "Enviando solicitud...";

  if (!values.hora) {
    message.textContent = "Selecciona una hora disponible.";
    return;
  }

  if (values.fecha < localDate()) {
    message.textContent = "No puedes reservar una fecha pasada.";
    return;
  }

 const { error } = await db.from("citas").insert({
    nombre_cliente: values.nombre.trim(),
    telefono: values.telefono.trim(),
    fecha: values.fecha,
    hora: values.hora,
    observaciones: values.observaciones.trim() || null,
    estado: "confirmada"
});

  if (error) {
    message.textContent =
      error.message.includes("reservado") ||
      error.message.includes("apertura")
        ? "Ese horario ya no está disponible. Selecciona otro."
        : "No se pudo enviar la solicitud. Inténtalo de nuevo.";

    await loadAvailableHours();
    return;
  }

  form.reset();
  message.textContent =
    "¡Solicitud enviada! La peluquería contactará contigo para confirmar la cita.";

  await loadAvailableHours();
}

$("#booking-form").addEventListener("submit", submitBooking);
$("#booking-date").min = localDate();
$("#booking-date").addEventListener("change", loadAvailableHours);

$("#year").textContent = new Date().getFullYear();

loadPublicContent();
