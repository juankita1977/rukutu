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
    const format = (urlObj.searchParams.get("format") || "json").trim().toLowerCase();
    const fechaRaw = (urlObj.searchParams.get("fecha") || "").trim();
    const desdeRaw = (urlObj.searchParams.get("desde") || fechaRaw).trim();
    const hastaRaw = (urlObj.searchParams.get("hasta") || fechaRaw).trim();

    const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);
    const desde = isDate(desdeRaw) ? desdeRaw : "";
    const hasta = isDate(hastaRaw) ? hastaRaw : "";

    if (desde && hasta && desde > hasta) {
      return res.status(400).json({ error: "La fecha 'desde' no puede ser mayor que 'hasta'." });
    }

    const baseUrl = `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/vista_corte_rukutu`;

    async function querySupabase(useDateFilter) {
      const parts = ["select=*", "order=fecha_cierre.asc,folio.asc", "limit=2000"];
      if (useDateFilter && desde && hasta) {
        parts.push(`fecha_cierre=gte.${encodeURIComponent(desde)}`);
        parts.push(`fecha_cierre=lte.${encodeURIComponent(hasta)}`);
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

    if (!response.ok && hasDate && format !== "csv") {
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

    const rows = Array.isArray(data) ? data : [];

    if (format === "csv") {
      const headers = rows.length ? Object.keys(rows[0]) : ["fecha_cierre", "folio", "valor_total"];
      const escapeCsv = (val) => {
        const s = val === null || val === undefined ? "" : String(val);
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const csvLines = [
        headers.map(escapeCsv).join(","),
        ...rows.map((r) => headers.map((h) => escapeCsv(r[h])).join(","))
      ];
      const filename = desde && hasta ? `corte_${desde}_a_${hasta}.csv` : "corte_rukutu.csv";

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).send("\uFEFF" + csvLines.join("\n"));
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      rows,
      fechaFiltrada,
      truncated: rows.length >= 2000
    });
  } catch (err) {
    return res.status(500).json({
      error: "Fallo interno en /api/corte.",
      detail: err instanceof Error ? err.message : String(err)
    });
  }
}
