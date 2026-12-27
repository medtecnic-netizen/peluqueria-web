// Configuración pública de Supabase. La publishable key puede estar en el navegador.
// La seguridad real depende de las políticas RLS configuradas en Supabase.
const SUPABASE_URL = "https://ldenpbitrysdowkukiso.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_PgmmyC6-5pqHa6UGqZjJzw_wlzjeS44";
const db = window.supabase && SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_")
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
  : null;

const $ = (selector) => document.querySelector(selector);
const safeText = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

async function loadPublicContent() {
  if (!db) {
    $("#product-grid").innerHTML = '<p class="empty-state">La web está preparada. Falta configurar la clave pública de Supabase.</p>';
    return;
  }
  const { data: config } = await db.from("configuracion").select("*").eq("id",1).maybeSingle();
  if (config) {
    if (config.nombre) $("#brand-name").textContent = config.nombre.toUpperCase();
    if (config.descripcion) $("#hero-description").textContent = config.descripcion;
    if (config.portada_url) $("#hero-image").style.backgroundImage = `linear-gradient(90deg,rgba(0,0,0,.88),rgba(0,0,0,.48),rgba(0,0,0,.18)),url("${config.portada_url}")`;
    if (config.telefono) $("#contact-phone").textContent = config.telefono;
    if (config.direccion) $("#contact-address").textContent = config.direccion;
    if (config.logo_url) {
      const brand = document.querySelector(".brand");
      brand.querySelector(".brand-mark").innerHTML = `<img src="${safeText(config.logo_url)}" alt="Logo" style="width:39px;height:39px;object-fit:contain">`;
    }
  }
  const { data: products, error } = await db.from("productos").select("id,nombre,descripcion,precio,imagen_url").eq("activo",true).order("created_at",{ascending:false});
  if (error) {
    $("#product-grid").innerHTML = '<p class="empty-state">No se pudieron cargar los productos.</p>';
    return;
  }
  if (!products?.length) {
    $("#product-grid").innerHTML = '<p class="empty-state">Próximamente publicaremos nuestros productos.</p>';
    return;
  }
  $("#product-grid").innerHTML = products.map(p => `
    <article class="product-card">
      <img src="${safeText(p.imagen_url || "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=800&q=80")}" alt="${safeText(p.nombre)}" loading="lazy">
      <div class="product-info">
        <h3>${safeText(p.nombre)}</h3>
        <p>${safeText(p.descripcion || "")}</p>
        <span class="product-price">${Number(p.precio || 0).toFixed(2).replace(".",",")} €</span>
      </div>
    </article>`).join("");
}

async function submitBooking(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = $("#booking-message");
  if (!db) { message.textContent = "La reserva online todavía no está configurada."; return; }
  const values = Object.fromEntries(new FormData(form).entries());
  if (values.fecha < new Date().toISOString().slice(0,10)) {
    message.textContent = "Selecciona una fecha futura.";
    return;
  }
  const { error } = await db.from("citas").insert({
    nombre_cliente: values.nombre.trim(),
    telefono: values.telefono.trim(),
    fecha: values.fecha,
    hora: values.hora,
    observaciones: values.observaciones.trim() || null
  });
  if (error) {
    message.textContent = "No se pudo enviar la solicitud. Comprueba los datos e inténtalo de nuevo.";
    return;
  }
  form.reset();
  message.textContent = "Solicitud enviada. La peluquería contactará contigo para confirmar la cita.";
}
$("#booking-form").addEventListener("submit", submitBooking);
$("#booking-date").min = new Date().toISOString().slice(0,10);
$("#year").textContent = new Date().getFullYear();
loadPublicContent();
