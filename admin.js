
// CONFIGURACIÓN DE SUPABASE
const SUPABASE_URL = "https://ldenpbitrysdowkukiso.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_PgmmyC6-5pqHa6UGqZjJzw_wlzjeS44";

const client = window.supabase && SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_")
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
  : null;

const el = s => document.querySelector(s);

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));

let currentConfig = null;

// COMPROBAR ADMINISTRADOR
async function isAdmin() {
  const { data: { session } } = await client.auth.getSession();
  if (!session) return false;

  const { data, error } = await client
    .from("administradores")
    .select("id")
    .eq("id", session.user.id)
    .maybeSingle();

  return !error && !!data;
}

// ACTUALIZAR PANEL
async function refreshAuth() {
  if (!client) {
    el("#login-message").textContent = "Falta configurar la Publishable key en admin.js.";
    return;
  }

  const ok = await isAdmin();

  el("#login-panel").hidden = ok;
  el("#dashboard").hidden = !ok;

  if (ok) {
    await loadSettings();
    await loadProducts();
    await loadGallery();
    await loadAppointments();
  }
}

// INICIAR SESIÓN
el("#login-form").addEventListener("submit", async e => {
  e.preventDefault();

  const f = new FormData(e.currentTarget);

  const { error } = await client.auth.signInWithPassword({
    email: f.get("email"),
    password: f.get("password")
  });

  el("#login-message").textContent = error
    ? "No se pudo iniciar sesión. Comprueba tus datos y que el usuario esté autorizado."
    : "";

  await refreshAuth();
});

// CERRAR SESIÓN
el("#logout").addEventListener("click", async () => {
  await client.auth.signOut();
  await refreshAuth();
});

// CAMBIAR PESTAÑAS
document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(x =>
    x.classList.toggle("active", x === b)
  );

  document.querySelectorAll(".tab-panel").forEach(p =>
    p.hidden = p.id !== "tab-" + b.dataset.tab
  );

  if (b.dataset.tab === "gallery") {
    loadGallery();
  }
}));

// SUBIR IMÁGENES A SUPABASE STORAGE
async function upload(bucket, file) {
  if (!file) return null;

  if (!["image/jpeg", "image/png", "image/webp", "image/svg+xml"].includes(file.type)) {
    throw new Error("Formato de imagen no permitido.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Cada imagen debe pesar como máximo 5 MB.");
  }

  const ext = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "img";
  const path = `${crypto.randomUUID()}.${ext}`;

  const { error } = await client.storage.from(bucket).upload(path, file, {
    upsert: false,
    contentType: file.type
  });

  if (error) throw error;

  return client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

// CONFIGURACIÓN DE LA WEB
async function loadSettings() {
  const { data } = await client
    .from("configuracion")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  currentConfig = data || {};

  const f = el("#settings-form");

  ["nombre", "descripcion", "telefono", "direccion"].forEach(k => {
    f.elements[k].value = currentConfig[k] || "";
  });
}

el("#settings-form").addEventListener("submit", async e => {
  e.preventDefault();

  const f = e.currentTarget;
  const msg = el("#settings-message");

  msg.textContent = "Guardando…";

  try {
    const payload = {
      id: 1,
      nombre: f.elements.nombre.value.trim(),
      descripcion: f.elements.descripcion.value.trim(),
      telefono: f.elements.telefono.value.trim(),
      direccion: f.elements.direccion.value.trim()
    };

    const portada = await upload("portada", f.elements.portada.files[0]);
    const logo = await upload("portada", f.elements.logo.files[0]);

    if (portada) payload.portada_url = portada;
    if (logo) payload.logo_url = logo;

    const { error } = await client
      .from("configuracion")
      .upsert(payload, { onConflict: "id" });

    if (error) throw error;

    msg.textContent = "Configuración guardada correctamente.";
    await loadSettings();

  } catch (err) {
    msg.textContent = "Error: " + err.message;
  }
});

// PRODUCTOS
async function loadProducts() {
  const { data, error } = await client
    .from("productos")
    .select("*")
    .order("created_at", { ascending: false });

  const box = el("#admin-products");

  if (error) {
    box.textContent = "No se pudieron cargar los productos.";
    return;
  }

  box.innerHTML = (data || []).map(p => `
    <div class="admin-item">
      <img src="${esc(p.imagen_url || "")}" alt="">
      <div>
        <strong>${esc(p.nombre)}</strong>
        <small>${Number(p.precio || 0).toFixed(2)} € · ${p.activo ? "Publicado" : "Oculto"}</small>
      </div>
      <div class="admin-actions">
        <button data-edit="${esc(p.id)}">Editar</button>
        <button class="danger" data-delete="${esc(p.id)}">Eliminar</button>
      </div>
    </div>
  `).join("") || '<p class="muted">Todavía no hay productos.</p>';

  box.querySelectorAll("[data-edit]").forEach(b => {
    b.onclick = () => editProduct(data.find(p => String(p.id) === b.dataset.edit));
  });

  box.querySelectorAll("[data-delete]").forEach(b => {
    b.onclick = () => deleteProduct(b.dataset.delete);
  });
}

function editProduct(p) {
  const f = el("#product-form");

  f.elements.id.value = p.id;
  f.elements.nombre.value = p.nombre;
  f.elements.descripcion.value = p.descripcion || "";
  f.elements.precio.value = p.precio;

  window.scrollTo({
    top: f.getBoundingClientRect().top + scrollY - 30,
    behavior: "smooth"
  });
}

el("#cancel-edit").onclick = () => el("#product-form").reset();

el("#product-form").addEventListener("submit", async e => {
  e.preventDefault();

  const f = e.currentTarget;
  const msg = el("#product-message");

  msg.textContent = "Guardando…";

  try {
    const payload = {
      nombre: f.elements.nombre.value.trim(),
      descripcion: f.elements.descripcion.value.trim(),
      precio: Number(f.elements.precio.value),
      activo: true
    };

    const image = await upload("productos", f.elements.imagen.files[0]);
    if (image) payload.imagen_url = image;

    const result = f.elements.id.value
      ? await client.from("productos").update(payload).eq("id", f.elements.id.value)
      : await client.from("productos").insert(payload);

    if (result.error) throw result.error;

    f.reset();
    msg.textContent = "Producto guardado.";

    await loadProducts();

  } catch (err) {
    msg.textContent = "Error: " + err.message;
  }
});

async function deleteProduct(id) {
  if (!confirm("¿Eliminar este producto?")) return;

  const { error } = await client
    .from("productos")
    .delete()
    .eq("id", id);

  if (error) {
    alert("No se pudo eliminar: " + error.message);
  }

  await loadProducts();
}

// =====================================
// GALERÍA DE CORTES
// =====================================

// MOSTRAR FOTOGRAFÍAS
async function loadGallery() {
  const box = el("#admin-gallery");

  box.textContent = "Cargando fotografías…";

  const { data, error } = await client
    .from("galeria")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    box.textContent = "No se pudieron cargar las fotografías: " + error.message;
    return;
  }

  box.innerHTML = (data || []).map(p => `
    <div class="admin-item">
      <img src="${esc(p.imagen_url || "")}" alt="${esc(p.nombre)}">
      <div>
        <strong>${esc(p.nombre)}</strong>
        <small>Fotografía de la galería</small>
      </div>
      <div class="admin-actions">
        <button type="button" class="danger" data-gallery-delete="${esc(p.id)}">
          Eliminar
        </button>
      </div>
    </div>
  `).join("") || '<p class="muted">Todavía no hay fotografías en la galería.</p>';

  box.querySelectorAll("[data-gallery-delete]").forEach(b => {
    b.onclick = () => deleteGalleryPhoto(b.dataset.galleryDelete);
  });
}

// SUBIR UNA FOTOGRAFÍA
el("#gallery-form").addEventListener("submit", async e => {
  e.preventDefault();

  const f = e.currentTarget;
  const msg = el("#gallery-message");

  msg.textContent = "Subiendo fotografía…";

  try {
    const nombre = f.elements.nombre.value.trim();
    const file = f.elements.imagen.files[0];

    if (!file) {
      throw new Error("Selecciona una fotografía.");
    }

    const imagenUrl = await upload("galeria", file);

    const { error } = await client
      .from("galeria")
      .insert({
        nombre: nombre,
        imagen_url: imagenUrl
      });

    if (error) throw error;

    f.reset();
    msg.textContent = "¡Fotografía subida correctamente!";

    await loadGallery();

  } catch (err) {
    msg.textContent = "Error: " + err.message;
  }
});

// OBTENER LA RUTA DE UNA IMAGEN EN STORAGE
function getGalleryStoragePath(url) {
  try {
    const parsed = new URL(url);
    const marker = "/storage/v1/object/public/galeria/";

    if (!parsed.pathname.includes(marker)) return null;

    return decodeURIComponent(parsed.pathname.split(marker)[1]);
  } catch {
    return null;
  }
}

// ELIMINAR FOTOGRAFÍA
async function deleteGalleryPhoto(id) {
  if (!confirm("¿Seguro que quieres eliminar esta fotografía de la galería?")) {
    return;
  }

  const { data, error: readError } = await client
    .from("galeria")
    .select("id, imagen_url")
    .eq("id", id)
    .maybeSingle();

  if (readError || !data) {
    alert("No se pudo encontrar la fotografía.");
    return;
  }

  const path = getGalleryStoragePath(data.imagen_url);

  if (path) {
    const { error: storageError } = await client.storage
      .from("galeria")
      .remove([path]);

    if (storageError) {
      alert("No se pudo eliminar la imagen: " + storageError.message);
      return;
    }
  }

  const { error } = await client
    .from("galeria")
    .delete()
    .eq("id", id);

  if (error) {
    alert("No se pudo eliminar el registro: " + error.message);
    return;
  }

  await loadGallery();
}

// =====================================
// CITAS RESERVADAS
// =====================================

// ELIMINAR CITA AL PULSAR TERMINAR
async function finishAppointment(id) {
  const seguro = confirm(
    "¿Seguro que quieres terminar esta cita?\n\nLa cita se eliminará definitivamente del registro."
  );

  if (!seguro) return;

  const { error } = await client
    .from("citas")
    .delete()
    .eq("id", id);

  if (error) {
    alert("No se pudo eliminar la cita: " + error.message);
    return;
  }

  alert("Cita terminada y eliminada correctamente.");

  await loadAppointments();
}

// CARGAR CITAS
async function loadAppointments() {
  const hoy = new Date();

  const fechaHoy =
    hoy.getFullYear() + "-" +
    String(hoy.getMonth() + 1).padStart(2, "0") + "-" +
    String(hoy.getDate()).padStart(2, "0");

  const { data, error } = await client
    .from("citas")
    .select("*")
    .gte("fecha", fechaHoy)
    .order("fecha", { ascending: true })
    .order("hora", { ascending: true });

  const box = el("#admin-appointments");

  if (error) {
    box.textContent = "No se pudieron cargar las citas.";
    return;
  }

  box.innerHTML = (data || []).map(c => `
    <div class="admin-item">
      <div>
        <strong>${esc(c.nombre_cliente)} · ${esc(c.telefono)}</strong>
        <small>
          ${esc(c.fecha)} · ${esc(String(c.hora).slice(0, 5))}
          · ${esc(c.observaciones || "Sin comentario")}
        </small>
      </div>

      <div class="admin-actions">
        <span class="status-select">
          ${c.estado === "confirmada" ? "Confirmada" : esc(c.estado)}
        </span>

        <button
          type="button"
          class="danger"
          data-finish="${esc(c.id)}">
          TERMINAR
        </button>
      </div>
    </div>
  `).join("") || '<p class="muted">Todavía no hay citas.</p>';

  box.querySelectorAll("[data-finish]").forEach(b => {
    b.onclick = () => finishAppointment(b.dataset.finish);
  });
}

// LIMPIAR FORMULARIO DE GALERÍA
el("#cancel-gallery-edit").onclick = () => {
  el("#gallery-form").reset();
  el("#gallery-message").textContent = "";
};

// INICIAR PANEL
if (client) refreshAuth();
