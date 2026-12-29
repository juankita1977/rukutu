const { createHash, timingSafeEqual } = require("node:crypto");

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

function sameSecret(candidate, expected) {
  const left = createHash("sha256").update(String(candidate)).digest();
  const right = createHash("sha256").update(String(expected)).digest();
  return timingSafeEqual(left, right);
}

function send(res, status, body) {
  res.status(status).json(body);
}

function isMissingCloseDateColumn(error) {
  const body = String(error.body || "");
  return error.status === 400 &&
    /fecha_cierre/i.test(body) &&
    /(does not exist|not found|schema cache|42703)/i.test(body);
}

async function readRows(baseUrl, serviceKey, fecha) {
  const rows = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const offset = page * PAGE_SIZE;
    const url = new URL("/rest/v1/vista_corte_rukutu", baseUrl);
    url.searchParams.set("select", "*");
    url.searchParams.set("order", "pedido_id.desc");
    url.searchParams.set("limit", String(PAGE_SIZE));
    url.searchParams.set("offset", String(offset));

    if (fecha) {
      const midnight = new Date(fecha + "T00:00:00.000Z");
      const nextDay = new Date(midnight.getTime() + 86400000).toISOString().slice(0, 10);
      url.searchParams.set("fecha_cierre", "gte." + fecha + "T00:00:00-05:00");
      url.searchParams.append("fecha_cierre", "lt." + nextDay + "T00:00:00-05:00");
    }

    const response = await fetch(url, {
      headers: {
        apikey: serviceKey,
        Authorization: "Bearer " + serviceKey,
        Accept: "application/json"
      },
      cache: "no-store"
    });

    if (!response.ok) {
      const body = await response.text();
      const error = new Error("No se pudo consultar la vista del corte.");
      error.status = response.status;
      error.body = body;
      throw error;
    }

    const pageRows = await response.json();
    if (!Array.isArray(pageRows)) throw new Error("La vista devolvió un formato inesperado.");
    rows.push(...pageRows);
    if (pageRows.length < PAGE_SIZE) {
      return { rows, truncated: false };
    }
  }
  return { rows, truncated: true };
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return send(res, 405, { error: "Método no permitido." });
  }

  const pinConfigurado = process.env.CAJA_PIN;
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!pinConfigurado || !supabaseUrl || !serviceKey) {
    return send(res, 503, { error: "El acceso de caja aún no está configurado en Vercel." });
  }

  const pinRecibido = String(req.headers["x-caja-pin"] || "");
  if (!sameSecret(pinRecibido, pinConfigurado)) {
    return send(res, 401, { error: "PIN incorrecto." });
  }

  const fecha = typeof req.query.fecha === "string" ? req.query.fecha : "";
  const fechaValida = /^\d{4}-\d{2}-\d{2}$/;
  const fechaObjeto = fecha ? new Date(fecha + "T00:00:00.000Z") : null;
  if (fecha && (!fechaValida.test(fecha) ||
      Number.isNaN(fechaObjeto.getTime()) ||
      fechaObjeto.toISOString().slice(0, 10) !== fecha)) {
    return send(res, 400, { error: "La fecha no tiene un formato válido." });
  }

  try {
    let result;
    let fechaFiltrada = null;
    if (fecha) {
      try {
        result = await readRows(supabaseUrl, serviceKey, fecha);
        fechaFiltrada = true;
      } catch (error) {
        if (!isMissingCloseDateColumn(error)) throw error;
        result = await readRows(supabaseUrl, serviceKey, "");
        fechaFiltrada = false;
      }
    } else {
      result = await readRows(supabaseUrl, serviceKey, "");
    }

    return send(res, 200, {
      rows: result.rows,
      fechaFiltrada,
      truncated: result.truncated
    });
  } catch (error) {
    console.error("Error al consultar vista_corte_rukutu:", error.status || "network");
    return send(res, 502, { error: "No se pudo consultar el corte en Supabase." });
  }
};
