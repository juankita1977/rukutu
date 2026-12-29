import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const cfg = window.APP_CONFIG;
const supabase = createClient(cfg.supabase.url, cfg.supabase.anonKey);

const params = new URLSearchParams(window.location.search);
let numeroMesa = Math.max(1, Number(params.get("mesa")) || 1);

document.getElementById("titulo-marca").textContent = cfg.marca || "Rukutú";

const selectorMesa = document.getElementById("selector-mesa");
const subtituloMesa = document.getElementById("subtitulo-mesa");
const filtrosEl = document.getElementById("filtros-categoria");
const listaEl = document.getElementById("lista-platos");
const cantEl = document.getElementById("cant-items");
const totalEl = document.getElementById("total-estimado");
const msgEl = document.getElementById("mensaje-estado");
const btnEnviar = document.getElementById("btn-enviar");
const confirmacionPedido = document.getElementById("confirmacion-pedido");
const confirmacionNombre = document.getElementById("confirmacion-nombre");
const confirmacionNumero = document.getElementById("confirmacion-numero");
const confirmacionMesa = document.getElementById("confirmacion-mesa");
const confirmacionItems = document.getElementById("confirmacion-items");
const confirmacionTotal = document.getElementById("confirmacion-total");
const confirmacionCerrar = document.getElementById("confirmacion-cerrar");

// 1) Referencias DOM del lightbox
const lightboxEl = document.getElementById("lightbox-plato");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxCat = document.getElementById("lightbox-cat");
const lightboxTitulo = document.getElementById("lightbox-titulo");
const lightboxPrecio = document.getElementById("lightbox-precio");
const lightboxDesc = document.getElementById("lightbox-desc");
const lightboxCerrar = document.getElementById("lightbox-cerrar");

const FALLBACK_FOTOS = {
  "tigrillo-cafe": "../assets/menu/tigrillo-cafe.jpg",
  "bolon-verde-huevo": "../assets/menu/bolon-verde-huevo.jpg",
  "sopa-atun": "../assets/menu/sopa-atun.jpg",
  "ceviche-mixto": "../assets/menu/ceviche-mixto.jpg",
  "camarones-parrilla": "../assets/menu/camarones-parrilla.jpg",
  "corvina-frita": "../assets/menu/pescado-frito.jpg",
  "arroz-marinero": "../assets/menu/arroz-marinero.jpg",
  "encocado-camaron": "../assets/menu/encocado-camaron.jpg",
  "cazuela-mariscos": "../assets/menu/cazuela-mariscos.jpg",
  "coctel-tropical": "../assets/menu/coctel-tropical.jpg"
};

const SVG_PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="#292524"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#d6d3d1" font-family="system-ui,sans-serif" font-size="18">Rukutú · Brasa</text>
    </svg>`
  );

let todosLosPlatos = [];
let categoriaActiva = "Todos";
const carrito = new Map(); // plato_id -> { plato, cantidad, nota }
const fmt = (n) => `$${(Number(n) || 0).toFixed(2)}`;

function obtenerEtiquetaMesaActual() {
  const opcion = selectorMesa.selectedOptions?.[0];
  return (opcion?.textContent || `Mesa ${numeroMesa}`).trim();
}

function aplicarMesaUI(mesaNum) {
  numeroMesa = Math.max(1, Number(mesaNum) || 1);
  selectorMesa.value = String(numeroMesa);
  subtituloMesa.textContent = obtenerEtiquetaMesaActual();

  const url = new URL(window.location.href);
  url.searchParams.set("mesa", String(numeroMesa));
  window.history.replaceState({}, "", url);
}

async function cargarMesas() {
  const mesasRespaldo = [
    { numero: 1, etiqueta: "Mesa 1" },
    { numero: 2, etiqueta: "Mesa 2" },
    { numero: 3, etiqueta: "Mesa 3" },
    { numero: 4, etiqueta: "Terraza 4" }
  ];

  const { data, error } = await supabase
    .from("mesas")
    .select("numero, etiqueta")
    .eq("activa", true)
    .order("numero", { ascending: true });

  const mesas = !error && data?.length ? data : mesasRespaldo;

  if (!mesas.some((m) => Number(m.numero) === numeroMesa)) {
    mesas.push({ numero: numeroMesa, etiqueta: `Mesa ${numeroMesa}` });
    mesas.sort((a, b) => Number(a.numero) - Number(b.numero));
  }

  selectorMesa.innerHTML = mesas
    .map((m) => `<option value="${m.numero}">${m.etiqueta || `Mesa ${m.numero}`}</option>`)
    .join("");

  aplicarMesaUI(numeroMesa);
}

selectorMesa.addEventListener("change", (e) => {
  aplicarMesaUI(e.target.value);
});

function resolverFoto(plato) {
  if (plato.imagen_url && plato.imagen_url.trim()) return plato.imagen_url.trim();
  if (plato.slug && FALLBACK_FOTOS[plato.slug]) return FALLBACK_FOTOS[plato.slug];
  return SVG_PLACEHOLDER;
}

function mostrarMensaje(texto, esError = false) {
  msgEl.textContent = texto;
  msgEl.className = esError ? "estado error" : "estado";
  msgEl.style.display = "block";
}

// 2) Funciones y listeners del lightbox
let focoAntesDelLightbox = null;

function abrirLightbox(plato, fotoSrc) {
  focoAntesDelLightbox = document.activeElement;
  lightboxImg.src = fotoSrc;
  lightboxImg.alt = plato.nombre;
  lightboxCat.textContent = plato.categoria || "Carta";
  lightboxTitulo.textContent = plato.nombre;
  lightboxPrecio.textContent = fmt(plato.precio);
  lightboxDesc.textContent = plato.descripcion || "";
  lightboxEl.classList.add("abierto");
  lightboxEl.setAttribute("aria-hidden", "false");
  lightboxCerrar.focus();
}

function cerrarLightbox() {
  lightboxEl.classList.remove("abierto");
  lightboxEl.setAttribute("aria-hidden", "true");
  if (focoAntesDelLightbox instanceof HTMLElement && focoAntesDelLightbox.isConnected) {
    focoAntesDelLightbox.focus();
  }
}

lightboxCerrar.addEventListener("click", cerrarLightbox);
lightboxEl.addEventListener("click", (e) => {
  if (e.target === lightboxEl) cerrarLightbox();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && lightboxEl.classList.contains("abierto")) cerrarLightbox();
});

function abrirConfirmacionPedido(pedido) {
  confirmacionNombre.textContent = pedido.cliente ? `, ${pedido.cliente}` : "";
  confirmacionNumero.textContent = pedido.numero ? `#${pedido.numero}` : "Confirmado";
  confirmacionMesa.textContent = pedido.mesa;
  confirmacionItems.replaceChildren();

  pedido.items.forEach((item) => {
    const li = document.createElement("li");
    li.className = "pedido-dialog__item";

    const descripcion = document.createElement("span");
    descripcion.textContent = `${item.nombre} × ${item.cantidad}`;

    const subtotal = document.createElement("strong");
    subtotal.textContent = fmt(item.precio * item.cantidad);

    li.append(descripcion, subtotal);

    if (item.nota) {
      const nota = document.createElement("small");
      nota.textContent = `Nota: ${item.nota}`;
      li.appendChild(nota);
    }

    confirmacionItems.appendChild(li);
  });

  confirmacionTotal.textContent = fmt(pedido.total);
  if (!confirmacionPedido.open) confirmacionPedido.showModal();
}

confirmacionCerrar.addEventListener("click", () => confirmacionPedido.close());

function renderResumen() {
  let cant = 0;
  let total = 0;
  carrito.forEach((item) => {
    cant += item.cantidad;
    total += item.cantidad * Number(item.plato.precio);
  });
  cantEl.textContent = String(cant);
  totalEl.textContent = fmt(total);
}

function cambiarCantidad(plato, delta) {
  const actual = carrito.get(plato.id) || { plato, cantidad: 0, nota: "" };
  const nuevaCant = actual.cantidad + delta;
  if (nuevaCant <= 0) {
    carrito.delete(plato.id);
  } else {
    actual.cantidad = nuevaCant;
    carrito.set(plato.id, actual);
  }
  const qtySpan = document.querySelector(`[data-qty="${plato.id}"]`);
  if (qtySpan) qtySpan.textContent = String(Math.max(0, nuevaCant));
  renderResumen();
}

function renderFiltros() {
  const categorias = ["Todos", ...new Set(todosLosPlatos.map((p) => p.categoria || "Carta"))];
  filtrosEl.innerHTML = "";
  categorias.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chip ${cat === categoriaActiva ? "activa" : ""}`;
    btn.textContent = cat;
    btn.addEventListener("click", () => {
      categoriaActiva = cat;
      renderFiltros();
      renderPlatos();
    });
    filtrosEl.appendChild(btn);
  });
}

function renderPlatos() {
  const visibles =
    categoriaActiva === "Todos"
      ? todosLosPlatos
      : todosLosPlatos.filter((p) => (p.categoria || "Carta") === categoriaActiva);

  if (!visibles.length) {
    listaEl.innerHTML = "<p>No hay platos disponibles en esta categoría.</p>";
    return;
  }

  listaEl.innerHTML = "";
  visibles.forEach((plato) => {
    const actual = carrito.get(plato.id);
    const qtyActual = actual ? actual.cantidad : 0;
    const notaActual = actual ? actual.nota : "";
    const fotoSrc = resolverFoto(plato);

    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <div class="thumb-wrap">
        <img src="${fotoSrc}" alt="${plato.nombre}" loading="lazy" />
      </div>
      <div class="card-body">
        <div class="card-top">
          <div>
            <div class="cat">${plato.categoria || "Carta"}</div>
            <h3>${plato.nombre}</h3>
          </div>
          <div class="precio">${fmt(plato.precio)}</div>
        </div>
        <p class="desc">${plato.descripcion || ""}</p>
        <input class="nota-input" type="text" placeholder="Nota del plato (ej. sin ají)" value="${notaActual.replace(/"/g, "&quot;")}" data-nota="${plato.id}" />
        <div class="card-foot">
          <small style="color:#78716c;">Disponible en mesa</small>
          <div class="controls">
            <button class="btn-qty" type="button" data-menos="${plato.id}">-</button>
            <strong data-qty="${plato.id}">${qtyActual}</strong>
            <button class="btn-qty" type="button" data-mas="${plato.id}">+</button>
          </div>
        </div>
      </div>
    `;

    const img = card.querySelector("img");
    img.addEventListener("error", () => {
      if (img.src !== SVG_PLACEHOLDER) img.src = SVG_PLACEHOLDER;
    });

    // 3) Clic en la foto para ampliar
    const thumbWrap = card.querySelector(".thumb-wrap");
    thumbWrap.addEventListener("click", () => abrirLightbox(plato, img.currentSrc || img.src));

    card.querySelector(`[data-menos="${plato.id}"]`).addEventListener("click", () => cambiarCantidad(plato, -1));
    card.querySelector(`[data-mas="${plato.id}"]`).addEventListener("click", () => cambiarCantidad(plato, 1));
    card.querySelector(`[data-nota="${plato.id}"]`).addEventListener("input", (e) => {
      const entry = carrito.get(plato.id);
      if (entry) entry.nota = e.target.value;
    });
    listaEl.appendChild(card);
  });
}

async function init() {
  await cargarMesas();

  const { data: platos, error } = await supabase
    .from("platos")
    .select("id, slug, nombre, descripcion, precio, categoria, imagen_url")
    .eq("disponible", true)
    .order("orden", { ascending: true });

  if (error) {
    listaEl.innerHTML = `<p>Error cargando carta: ${error.message}</p>`;
    return;
  }

  todosLosPlatos = platos || [];
  renderFiltros();
  renderPlatos();
}

btnEnviar.addEventListener("click", async () => {
  if (carrito.size === 0) {
    mostrarMensaje("Selecciona al menos un plato antes de enviar el pedido.", true);
    return;
  }

  btnEnviar.disabled = true;
  btnEnviar.textContent = "Enviando...";

  const resumen = Array.from(carrito.values()).map((entry) => {
    const notaInput = document.querySelector(`[data-nota="${entry.plato.id}"]`);
    return {
      plato_id: entry.plato.id,
      nombre: entry.plato.nombre,
      precio: Number(entry.plato.precio) || 0,
      cantidad: entry.cantidad,
      nota: (notaInput?.value || entry.nota || "").trim()
    };
  });
  const clienteNombre = document.getElementById("cliente-nombre").value.trim();
  const mesaEtiqueta = obtenerEtiquetaMesaActual();
  const items = resumen.map(({ plato_id, cantidad, nota }) => ({ plato_id, cantidad, nota }));

  const { data, error } = await supabase.rpc("crear_comanda", {
    p_mesa_numero: numeroMesa,
    p_cliente_nombre: clienteNombre || null,
    p_notas_generales: document.getElementById("notas-generales").value.trim() || null,
    p_items: items
  });

  btnEnviar.disabled = false;
  btnEnviar.textContent = "Enviar pedido";

  if (error) {
    mostrarMensaje(`No se pudo enviar el pedido: ${error.message}`, true);
    return;
  }

  const folio = data?.[0] || {};
  const totalServidor = Number(folio.total_estimado);
  const totalResumen = resumen.reduce((total, item) => total + item.precio * item.cantidad, 0);

  carrito.clear();
  renderPlatos();
  renderResumen();
  msgEl.style.display = "none";

  abrirConfirmacionPedido({
    numero: folio.numero_comanda,
    mesa: mesaEtiqueta,
    cliente: clienteNombre,
    items: resumen,
    total: Number.isFinite(totalServidor) ? totalServidor : totalResumen
  });
});

init();
