(() => {
  const form = document.getElementById("form-pin");
  const pinInput = document.getElementById("pin-caja");
  const accessMessage = document.getElementById("mensaje-acceso");
  const accessPanel = document.getElementById("form-acceso");
  const reportPanel = document.getElementById("panel-corte");
  const logoutButton = document.getElementById("cerrar-sesion");
  const dateInput = document.getElementById("fecha-corte");
  const refreshButton = document.getElementById("aplicar-fecha");
  const downloadButton = document.getElementById("descargar-csv");
  const status = document.getElementById("estado-carga");
  const filterNote = document.getElementById("nota-filtro");
  const tbody = document.getElementById("filas-corte");
  const empty = document.getElementById("sin-pedidos");
  const deliveredEl = document.getElementById("total-entregados");
  const totalEl = document.getElementById("valor-total");
  const averageEl = document.getElementById("ticket-promedio");

  let pin = "";
  let currentRows = [];
  const money = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" });

  function localDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function pick(row, keys) {
    for (const key of keys) {
      if (row[key] !== undefined && row[key] !== null) return row[key];
    }
    return "";
  }

  function textValue(value) {
    if (value === undefined || value === null || value === "") return "—";
    if (Array.isArray(value)) {
      return value.map((item) => {
        if (typeof item === "string") return item;
        const name = item.nombre || item.nombre_snapshot || item.plato || "Plato";
        const quantity = item.cantidad ? " × " + item.cantidad : "";
        return name + quantity;
      }).join(", ");
    }
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  }

  function rowValues(row) {
    const value = Number(pick(row, ["valor_total", "total_estimado", "total"]));
    return [
      pick(row, ["folio", "numero_comanda", "pedido_id"]),
      pick(row, ["mesa", "mesa_numero", "etiqueta_mesa"]),
      pick(row, ["nombre_usuario", "cliente_nombre", "usuario"]),
      pick(row, ["estado"]),
      pick(row, ["notas_generales"]),
      Number.isFinite(value) ? value : "",
      textValue(pick(row, ["platos_detalle"]))
    ];
  }

  function isDelivered(row) {
  if (row.pagado === true) return true;
  const state = String(pick(row, ["estado"])).trim().toLocaleLowerCase("es");
  return state === "pagado";
}

  function render(rows, filteredByDate, truncated) {
    currentRows = rows;
    const delivered = rows.filter(isDelivered);
    const total = delivered.reduce((sum, row) => {
      const value = Number(pick(row, ["valor_total", "total_estimado", "total"]));
      return sum + (Number.isFinite(value) ? value : 0);
    }, 0);

    deliveredEl.textContent = String(delivered.length);
    totalEl.textContent = money.format(total);
    averageEl.textContent = money.format(delivered.length ? total / delivered.length : 0);

    tbody.replaceChildren();
    rows.forEach((row) => {
      const values = rowValues(row);
      const tr = document.createElement("tr");
      values.forEach((value, index) => {
        const td = document.createElement("td");
        if (index === 3) {
          const badge = document.createElement("span");
          badge.className = "estado";
          badge.textContent = textValue(value);
          td.appendChild(badge);
        } else {
          td.textContent = index === 5 && value !== "" ? money.format(value) : textValue(value);
        }
        if (index === 6) td.className = "detalle";
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    empty.hidden = rows.length > 0;
    downloadButton.disabled = rows.length === 0;
    filterNote.textContent = filteredByDate === false
      ? "La vista no tiene la columna fecha_cierre; se muestra el corte completo."
      : filteredByDate === true
        ? "Corte filtrado por fecha de cierre."
        : "Mostrando el corte completo.";
    if (truncated) filterNote.textContent += " Se alcanzó el límite de filas configurado.";
  }

  async function loadReport() {
    if (!pin) return false;
    status.textContent = "Consultando Supabase…";
    status.hidden = false;
    downloadButton.disabled = true;
    const query = dateInput.value ? "?fecha=" + encodeURIComponent(dateInput.value) : "";
    try {
      const response = await fetch("/api/corte" + query, {
        method: "GET",
        headers: { "x-caja-pin": pin },
        cache: "no-store"
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const failure = new Error(result.error || "No se pudo cargar el corte.");
        failure.status = response.status;
        throw failure;
      }
      render(result.rows || [], result.fechaFiltrada, Boolean(result.truncated));
      status.textContent = "Corte actualizado.";
      accessMessage.textContent = "";
      return true;
    } catch (error) {
      downloadButton.disabled = true;
      if (error.status === 401) {
        status.textContent = "";
        accessMessage.textContent = error.message || "PIN incorrecto.";
        reportPanel.hidden = true;
        logoutButton.hidden = true;
        accessPanel.hidden = false;
        pin = "";
        pinInput.value = "";
        pinInput.focus();
      } else {
        status.textContent = error.message || "Error al consultar el corte.";
      }
      return false;
    }
  }

  function csvEscape(value) {
    let raw = String(value === undefined || value === null ? "" : value);
    if (/^[=+\-@\t\r]/.test(raw)) raw = "'" + raw;
    return '"' + raw.replace(/"/g, '""') + '"';
  }

  function downloadCsv() {
    const header = ["folio", "mesa", "nombre_usuario", "estado", "notas_generales", "valor_total", "platos_detalle"];
    const lines = [header, ...currentRows.map(rowValues)].map((row) => row.map(csvEscape).join(","));
    const content = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const objectUrl = URL.createObjectURL(blob);
    link.href = objectUrl;
    link.download = "corte-rukutu-" + (dateInput.value || localDate()) + ".csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    pin = pinInput.value.trim();
    accessMessage.textContent = "";
    const ok = await loadReport();
    if (ok) {
      accessPanel.hidden = true;
      reportPanel.hidden = false;
      logoutButton.hidden = false;
    }
  });

  refreshButton.addEventListener("click", loadReport);
  downloadButton.addEventListener("click", downloadCsv);
  logoutButton.addEventListener("click", () => {
    pin = "";
    currentRows = [];
    reportPanel.hidden = true;
    logoutButton.hidden = true;
    accessPanel.hidden = false;
    pinInput.value = "";
    accessMessage.textContent = "";
    pinInput.focus();
  });
dateInput.value = localDate();

  const endDateInput = document.getElementById("fecha-hasta");
  const rangeDownloadButton = document.getElementById("descargar-rango");

  if (endDateInput && !endDateInput.value) {
    endDateInput.value = dateInput.value || localDate();
  }

  rangeDownloadButton?.addEventListener("click", async () => {
    const desde = dateInput?.value;
    const hasta = endDateInput?.value;

    if (!desde || !hasta) {
      alert("Selecciona fecha Desde y Hasta.");
      return;
    }
    if (desde > hasta) {
      alert("La fecha 'Desde' no puede ser mayor que 'Hasta'.");
      return;
    }

    const params = new URLSearchParams({ desde, hasta, format: "csv" });
    const resp = await fetch(`/api/corte?${params.toString()}`, {
      headers: pin ? { "x-caja-pin": pin } : {}
    });

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      alert(err.error || `Error ${resp.status} al descargar el rango.`);
      return;
    }

    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `corte_${desde}_a_${hasta}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });
})();
