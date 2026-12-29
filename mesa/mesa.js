<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Carta en mesa — Rukutú</title>
  <style>
    :root {
      --bg: #14110f;
      --surface: #1f1a17;
      --card: #f6f1e7;
      --ink: #1b1917;
      --muted: #57534e;
      --accent: #e85d1a;
      --line: rgba(27, 25, 23, .12);
    }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      margin: 0;
      background: var(--bg);
      color: #f6f1e7;
    }
    .wrap {
      max-width: 780px;
      margin: 0 auto;
      padding: 20px 18px 110px;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;
      flex-wrap: wrap;
    }
    .mesa-select {
      background: var(--accent);
      color: #fff;
      border: 0;
      border-radius: 999px;
      padding: 8px 16px;
      font-size: .92rem;
      font-weight: 700;
      cursor: pointer;
    }
    .filtros {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .chip {
      background: var(--surface);
      color: #e7e5e4;
      border: 1px solid rgba(255,255,255,.14);
      border-radius: 999px;
      padding: 7px 14px;
      font-size: .88rem;
      cursor: pointer;
    }
    .chip.activa {
      background: var(--accent);
      border-color: var(--accent);
      color: #fff;
      font-weight: 700;
    }
    .card {
      background: var(--card);
      color: var(--ink);
      border-radius: 16px;
      overflow: hidden;
      margin-bottom: 14px;
      display: grid;
      grid-template-columns: 112px minmax(0, 1fr);
      align-items: stretch;
      box-shadow: 0 10px 28px rgba(0,0,0,.25);
    }
    .thumb-wrap {
      width: 112px;
      height: 112px;
      overflow: hidden;
      background: #292524;
      flex-shrink: 0;
      cursor: zoom-in;
    }
    .thumb-wrap img {
      width: 100% !important;
      height: 100% !important;
      max-width: none !important;
      object-fit: cover;
      display: block;
      transition: transform .28s ease;
    }
    .card:hover .thumb-wrap img {
      transform: scale(1.08);
    }
    .card-body {
      padding: 12px 15px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }
    .card-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
    }
    .cat {
      font-size: .72rem;
      text-transform: uppercase;
      letter-spacing: .08em;
      color: var(--accent);
      font-weight: 700;
    }
    .card h3 {
      margin: 2px 0 0;
      font-size: 1.05rem;
    }
    .desc {
      margin: 0;
      font-size: .88rem;
      line-height: 1.38;
      color: var(--muted);
    }
    .precio {
      font-weight: 800;
      font-size: 1rem;
      white-space: nowrap;
    }
    .nota-input {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 10px;
      border-radius: 9px;
      border: 1px solid var(--line);
      background: #fff;
      color: var(--ink);
      font-size: .86rem;
    }
    .card-foot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-top: 2px;
    }
    .controls {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    button {
      cursor: pointer;
      border: 0;
      border-radius: 9px;
      padding: 8px 13px;
      font-weight: 700;
    }
    .btn-qty {
      background: #e7e5e4;
      color: var(--ink);
    }
    .box-notas {
      background: var(--card);
      color: var(--ink);
      border-radius: 16px;
      padding: 16px;
      margin-top: 16px;
    }
    .barra-envio {
      position: fixed;
      left: 50%;
      transform: translateX(-50%);
      bottom: 14px;
      width: min(744px, calc(100% - 28px));
      background: #1b1917;
      border: 1px solid rgba(255,255,255,.14);
      color: #fff;
      padding: 14px 18px;
      border-radius: 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      box-shadow: 0 14px 34px rgba(0,0,0,.45);
    }
    .btn-enviar {
      background: var(--accent);
      color: #fff;
      padding: 11px 18px;
    }
    .estado {
      margin-top: 14px;
      padding: 12px 14px;
      border-radius: 12px;
      background: #ecfdf5;
      color: #065f46;
      display: none;
    }
    .error {
      background: #fef2f2;
      color: #991b1b;
    }
    .lightbox {
      position: fixed;
      inset: 0;
      background: rgba(10, 8, 7, .86);
      backdrop-filter: blur(6px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 18px;
      z-index: 60;
    }
    .lightbox.abierto {
      display: flex;
    }
    .lightbox-panel {
      width: min(560px, 100%);
      background: var(--card);
      color: var(--ink);
      border-radius: 18px;
      overflow: hidden;
      box-shadow: 0 24px 60px rgba(0,0,0,.55);
      position: relative;
    }
    .lightbox-img-wrap {
      background: #1b1917;
      max-height: 62vh;
      overflow: hidden;
    }
    .lightbox-img-wrap img {
      width: 100%;
      height: 100%;
      max-height: 62vh;
      object-fit: cover;
      display: block;
    }
    .lightbox-body {
      padding: 16px 18px 18px;
    }
    .lightbox-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .lightbox-close {
      position: absolute;
      top: 10px;
      right: 10px;
      width: 36px;
      height: 36px;
      border-radius: 999px;
      padding: 0;
      background: rgba(20, 17, 15, .78);
      color: #fff;
      font-size: 1.15rem;
      line-height: 1;
    }
    @media (max-width: 560px) {
      .card {
        grid-template-columns: 92px minmax(0, 1fr);
      }
      .thumb-wrap {
        width: 92px;
        height: 92px;
      }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1 id="titulo-marca" style="margin:0;font-size:1.4rem;">Carta en mesa</h1>
        <small id="subtitulo-mesa" style="color:#d6d3d1;">Mesa 1</small>
      </div>
      <select id="selector-mesa" class="mesa-select" aria-label="Seleccionar mesa">
        <option value="1">Mesa 1</option>
      </select>
    </header>

    <div id="filtros-categoria" class="filtros"></div>
    <div id="lista-platos">Cargando platos...</div>

    <div class="box-notas">
      <label for="cliente-nombre"><strong>Tu nombre (opcional)</strong></label>
      <input id="cliente-nombre" class="nota-input" type="text" placeholder="Ej. Carlos" style="margin-top:6px;" />
      <label for="notas-generales" style="display:block;margin-top:12px;"><strong>Notas generales para cocina</strong></label>
      <input id="notas-generales" class="nota-input" type="text" placeholder="Ej. Traer todo junto, sin ají" style="margin-top:6px;" />
    </div>

    <div id="mensaje-estado" class="estado"></div>
  </div>

  <div class="barra-envio">
    <div>
      <div style="font-size:.82rem;opacity:.82;">Total estimado (<span id="cant-items">0</span>)</div>
      <strong id="total-estimado" style="font-size:1.22rem;">$0.00</strong>
    </div>
    <button id="btn-enviar" class="btn-enviar" type="button">Enviar pedido</button>
  </div>

  <div id="lightbox-plato" class="lightbox" role="dialog" aria-modal="true" aria-hidden="true">
    <div class="lightbox-panel">
      <button id="lightbox-cerrar" class="lightbox-close" type="button" aria-label="Cerrar imagen">×</button>
      <div class="lightbox-img-wrap">
        <img id="lightbox-img" src="" alt="" />
      </div>
      <div class="lightbox-body">
        <div class="lightbox-top">
          <div>
            <div id="lightbox-cat" class="cat"></div>
            <h3 id="lightbox-titulo" style="margin:2px 0 0;font-size:1.22rem;"></h3>
          </div>
          <strong id="lightbox-precio" class="precio" style="font-size:1.15rem;"></strong>
        </div>
        <p id="lightbox-desc" class="desc" style="margin-top:8px;"></p>
      </div>
    </div>
  </div>

  <script src="../config.js"></script>
  <script type="module" src="./mesa.js"></script>
</body>
</html>
