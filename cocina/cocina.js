import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const cfg = window.APP_CONFIG;
const supabase = createClient(cfg.supabase.url, cfg.supabase.anonKey);

const loginForm = document.getElementById("login-form");
const kdsApp = document.getElementById("kds-app");
const gridEl = document.getElementById("grid-comandas");
const errEl = document.getElementById("login-error");

let canal = null;

async function cargarYRenderizar() {
  const { data, error } = await supabase
    .from("pedidos")
    .select(`
      id, numero_comanda, estado, cliente_nombre, notas_generales, total_estimado, creado_en,
      mesas ( numero, etiqueta ),
      pedido_items ( id, nombre_snapshot, cantidad, nota )
    `)
    .in("estado", ["nuevo", "preparando", "listo", "entregado"])
    .eq("pagado", false)
    .order("creado_en", { ascending: true });

  if (error) {
    gridEl.innerHTML = `<p>Error: ${error.message}</p>`;
    return;
  }

  if (!data?.length) {
    gridEl.innerHTML = "<p>No hay comandas activas en este momento.</p>";
    return;
  }

  gridEl.innerHTML = "";
  data.forEach((p) => {
    const ticket = document.createElement("article");
    ticket.className = "ticket";
    ticket.dataset.estado = p.estado;

    const itemsHtml = (p.pedido_items || [])
      .map((i) => `<li><strong>${i.cantidad}x</strong> ${i.nombre_snapshot}${i.nota ? ` <em>(${i.nota})</em>` : ""}</li>`)
      .join("");

    ticket.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong>#${p.numero_comanda} · ${p.mesas?.etiqueta || `Mesa ${p.mesas?.numero ?? ""}`}</strong>
        <span style="text-transform:uppercase;font-size:.78rem;">${p.estado}</span>
      </div>
      ${p.cliente_nombre ? `<div style="font-size:.85rem;opacity:.8;margin-top:4px;">Cliente: ${p.cliente_nombre}</div>` : ""}
      <ul>${itemsHtml}</ul>
      ${p.notas_generales ? `<div style="font-size:.85rem;color:#fde047;">Nota: ${p.notas_generales}</div>` : ""}
      <div style="margin-top:8px;font-weight:700;">Total: $${Number(p.total_estimado || 0).toFixed(2)}</div>
      <div class="acciones">
          <button class="btn-estado" data-estado="preparando">Preparando</button>
          <button class="btn-estado" data-estado="listo">Listo</button>
          <button class="btn-estado" data-estado="entregado">Entregado</button>
          <button class="btn-pagado" data-id="${p.id}">Pagado</button>
        </div>
    `;

    ticket.querySelectorAll("[data-estado]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await supabase.from("pedidos").update({ estado: btn.dataset.estado }).eq("id", p.id);
        cargarYRenderizar();
      });
    });
const btnPagado = ticket.querySelector(".btn-pagado");
  if (btnPagado) {
    btnPagado.addEventListener("click", async () => {
      const { error } = await supabase
        .from("pedidos")
        .update({
          pagado: true,
          pagado_en: new Date().toISOString()
        })
        .eq("id", p.id);

      if (error) {
        console.error("Error al marcar pagado:", error);
        return;
      }

      ticket.remove();
      await cargarYRenderizar();
    });
  }

  gridEl.appendChild(ticket);
  });
}

function iniciarKds() {
  if (loginForm) {
    loginForm.style.setProperty("display", "none", "important");
  }
  if (kdsApp) {
    kdsApp.style.setProperty("display", "block", "important");
  }
  cargarYRenderizar();

  if (canal) supabase.removeChannel(canal);
  canal = supabase
    .channel("kds-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "pedidos" }, cargarYRenderizar)
    .on("postgres_changes", { event: "*", schema: "public", table: "pedido_items" }, cargarYRenderizar)
    .subscribe();
}

loginForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (errEl) errEl.textContent = "";

  const email = document.getElementById("email")?.value.trim() || "";
  const password = document.getElementById("password")?.value || "";

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    if (errEl) errEl.textContent = error.message || "Credenciales inválidas.";
    return;
  }

  iniciarKds();
});

document.getElementById("btn-logout")?.addEventListener("click", async () => {
  await supabase.auth.signOut();
  if (canal) supabase.removeChannel(canal);
  if (kdsApp) kdsApp.style.setProperty("display", "none", "important");
  if (loginForm) loginForm.style.setProperty("display", "grid", "important");
});

supabase.auth.getSession().then(({ data }) => {
  if (data.session) iniciarKds();
});
