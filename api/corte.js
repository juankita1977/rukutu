export default async function handler(req, res) {
  try {
    if (req.method !== "GET") {
      return res.status(405).json({ error: "Método no permitido." });
    }

    const expectedPin = String(process.env.CAJA_PIN || "").trim();
    const providedPin = String(req.headers["x-caja-pin"] || "").trim();

    if (!expectedPin) {
      return res.status(500).json({ error: "Falta CAJA_PIN en Vercel." });
    }
    if (!providedPin || providedPin !== expectedPin) {
      return res.status(401).json({ error: "PIN incorrecto." });
    }

    const supabaseUrl = String(
      process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || ""
    ).trim();
    const supabaseKey = String(
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        ""
    ).trim();

    if (!supabaseUrl || !supabaseKey) {
      return res.status(500).json({ error: "Faltan variables de Supabase en Vercel." });
    }

    const urlObj = new URL(req.url, "http://localhost");
    const fecha = (urlObj.searchParams.get("fecha") || "").trim();
    const desde = (urlObj.searchParams.get("desde") || fecha).trim();
    const hasta = (urlObj.searchParams.get("hasta") || fecha).trim();

    const baseUrl = `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/vista_corte_rukutu`;

    async function querySupabase(useDateFilter) {
      const parts = ["select=*", "limit=500"];
      if (useDateFilter && desde && hasta) {
        parts.push(`and=(fecha_cierre.gte.${encodeURIComponent(desde)},fecha_cierre.lte.${encodeURIComponent(hasta)})`);
      } else if (useDateFilter && desde) {
        parts.push(`fecha_cierre=gte.${encodeURIComponent(desde)}`);
      } else if (useDateFilter && hasta) {
        parts.push(`fecha_cierre=lte.${encodeURIComponent(hasta)}`);
      }

      return fetch(`${baseUrl}?${parts.join("&")}`, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`
        }
      });
    }

    const hasDate = Boolean(desde || hasta);
    let response = await querySupabase(hasDate);
    let fechaFiltrada = hasDate;

    if (!response.ok && hasDate) {
      response = await querySupabase(false);
      fechaFiltrada = false;
    }

    const rawText = await response.text();
    let data = [];
    try {
      data = rawText ? JSON.parse(rawText) : [];
    } catch {
      return res.status(502).json({ error: "Respuesta no JSON desde Supabase.", detail: rawText.slice(0, 200) });
    }

    if (!response.ok) {
      return res.status(response.status).json({
        error: "Error consultando vista_corte_rukutu.",
        detail: data
      });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      rows: Array.isArray(data) ? data : [],
      fechaFiltrada,
      truncated: Array.isArray(data) && data.length >= 500
    });
  } catch (err) {
    return res.status(500).json({
      error: "Fallo interno en /api/corte.",
      detail: err instanceof Error ? err.message : String(err)
    });
  }
}
