
const SUPABASE_URL = "https://ldenpbitrysdowkukiso.supabase.co";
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

// CARGAR CONFIGURACIÓN Y PRODUCTOS
async function loadPublicContent() {
  const { data: config } = await db
    .from("configuracion")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (config) {
    if (config.nombre && $("#brand-name")) {
      $("#brand-name").textContent = config.nombre.toUpperCase();
    }

    if (config.descripcion && $("#hero-description")) {
      $("#hero-description").textContent = config.descripcion;
    }

    if (config.portada_url && $("#hero-image")) {
      $("#hero-image").style.backgroundImage =
        `linear-gradient(90deg,rgba(0,0,0,.88),rgba(0,0,0,.48),rgba(0,0,0,.18)),url("${config.portada_url}")`;
    }

    if (config.telefono && $("#contact-phone")) {
      $("#contact-phone").textContent = config.telefono;
    }

    if (config.direccion && $("#contact-address")) {
      $("#contact-address").textContent = config.direccion;
    }

    if (config.logo_url) {
      const mark = document.querySelector(".brand .brand-mark");

      if (mark) {
        mark.innerHTML =
          `<img src="${safeText(config.logo_url)}" alt="Logo" style="width:39px;height:39px;object-fit:contain">`;
      }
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
  } else if (!products?.length) {
    $("#product-grid").innerHTML =
      '<p class="empty-state">Próximamente publicaremos nuestros productos.</p>';
  } else {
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
}

// =====================================
// GALERÍA PÚBLICA
// =====================================

async function loadPublicGallery() {
  const box = $("#gallery-grid");

  if (!box) return;

  box.innerHTML =
    '<p class="gallery-empty">Cargando fotografías…</p>';

  const { data, error } = await db
    .from("galeria")
    .select("id,nombre,imagen_url")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error cargando galería:", error);

    box.innerHTML =
      '<p class="gallery-empty">No se pudieron cargar las fotografías.</p>';

    return;
  }

  if (!data || data.length === 0) {
    box.innerHTML =
      '<p class="gallery-empty">Próximamente publicaremos nuestros cortes.</p>';

    return;
  }

  box.innerHTML = data.map(photo => `
    <article class="gallery-card">
      <img
        src="${safeText(photo.imagen_url)}"
        alt="${safeText(photo.nombre)}"
        loading="lazy">
      <h3>${safeText(photo.nombre)}</h3>
    </article>
  `).join("");
}

// GENERAR TURNOS DE MEDIA HORA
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

// CARGAR HORAS DISPONIBLES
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

// ENVIAR RESERVA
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
    "¡Tu cita está confirmada! ¡Te esperamos!";

  await loadAvailableHours();
}

// EVENTOS
$("#booking-form").addEventListener("submit", submitBooking);
$("#booking-date").min = localDate();
$("#booking-date").addEventListener("change", loadAvailableHours);

$("#year").textContent = new Date().getFullYear();

// CARGAR CONTENIDO
loadPublicContent();
loadPublicGallery();
