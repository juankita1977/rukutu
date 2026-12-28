import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const cfg = window.APP_CONFIG;
const supabase = createClient(cfg.supabase.url, cfg.supabase.anonKey);

const params = new URLSearchParams(window.location.search);
const numeroMesa = Math.max(1, Number(params.get("mesa")) || 1);

document.getElementById("titulo-marca").textContent = cfg.marca || "Restaurante";
document.getElementById("badge-mesa").textContent = `Mesa ${numeroMesa}`;
document.getElementById("subtitulo-mesa").textContent = `Pedido directo desde Mesa ${numeroMesa}`;

const listaEl = document.getElementById("lista-platos");
const cantEl = document.getElementById("cant-items");
const totalEl = document.getElementById("total-estimado");
const msgEl = document.getElementById("mensaje-estado");
const btnEnviar = document.getElementById("btn-enviar");

const carrito = new Map(); // plato_id -> { plato, cantidad, nota }
const fmt = (n) => `$${(Number(n) || 0).toFixed(2)}`;

function mostrarMensaje(texto, esError = false) {
  msgEl.textContent = texto;
  msgEl.className = esError ? "estado error" : "estado";
  msgEl.style.display = "block";
}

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

async function init() {
  const { data: platos, error } = await supabase
    .from("platos")
    .select("id, nombre, descripcion, precio, categoria")
    .eq("disponible", true)
    .order("orden", { ascending: true });

  if (error) {
    listaEl.innerHTML = `<p>Error cargando carta: ${error.message}</p>`;
    return;
  }

  if (!platos?.length) {
    listaEl.innerHTML = "<p>No hay platos disponibles por ahora.</p>";
    return;
  }

  listaEl.innerHTML = "";
  platos.forEach((plato) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div style="flex:1;">
        <h3>${plato.nombre}</h3>
        <p>${plato.descripcion || ""}</p>
        <div class="precio">${fmt(plato.precio)}</div>
        <input class="nota-input" type="text" placeholder="Nota del plato (ej. sin ají)" data-nota="${plato.id}" />
      </div>
      <div class="controls">
        <button class="btn-qty" type="button" data-menos="${plato.id}">-</button>
        <strong data-qty="${plato.id}">0</strong>
        <button class="btn-qty" type="button" data-mas="${plato.id}">+</button>
      </div>
    `;
    card.querySelector(`[data-menos="${plato.id}"]`).addEventListener("click", () => cambiarCantidad(plato, -1));
    card.querySelector(`[data-mas="${plato.id}"]`).addEventListener("click", () => cambiarCantidad(plato, 1));
    card.querySelector(`[data-nota="${plato.id}"]`).addEventListener("input", (e) => {
      const actual = carrito.get(plato.id);
      if (actual) actual.nota = e.target.value;
    });
    listaEl.appendChild(card);
  });
}

btnEnviar.addEventListener("click", async () => {
  if (carrito.size === 0) {
    mostrarMensaje("Selecciona al menos un plato antes de enviar.", true);
    return;
  }

  btnEnviar.disabled = true;
  btnEnviar.textContent = "Enviando...";

  const items = Array.from(carrito.values()).map((entry) => {
    const notaInput = document.querySelector(`[data-nota="${entry.plato.id}"]`);
    return {
      plato_id: entry.plato.id,
      cantidad: entry.cantidad,
      nota: (notaInput?.value || entry.nota || "").trim()
    };
  });

  const { data, error } = await supabase.rpc("crear_comanda", {
    p_mesa_numero: numeroMesa,
    p_cliente_nombre: document.getElementById("cliente-nombre").value.trim() || null,
    p_notas_generales: document.getElementById("notas-generales").value.trim() || null,
    p_items: items
  });

  btnEnviar.disabled = false;
  btnEnviar.textContent = "Enviar comanda";

  if (error) {
    mostrarMensaje(`No se pudo enviar: ${error.message}`, true);
    return;
  }

  const folio = data?.[0];
  carrito.clear();
  document.querySelectorAll("[data-qty]").forEach((el) => (el.textContent = "0"));
  document.querySelectorAll("[data-nota]").forEach((el) => (el.value = ""));
  renderResumen();

  mostrarMensaje(
    `Comanda #${folio?.numero_comanda ?? ""} enviada a cocina. Total estimado: ${fmt(folio?.total_estimado)}.`
  );
});

init();
