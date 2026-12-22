'use strict';

const LEVELS = ['Sin alerta', 'Aviso', 'Posible crecida', 'Crecida probable', 'Crecida severa'];
const list = document.getElementById('list');
const meta = document.getElementById('meta');

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function num(v, d = 1) {
  return v == null || !Number.isFinite(Number(v)) ? '—' : Number(v).toFixed(d);
}

function card(c) {
  const a = c.alerta;
  const lv = a ? Math.max(0, Math.min(4, a.nivel)) : 0;
  const p = c.pronostico || {};
  const r = c.relieve || {};
  const cls = 'n' + lv + (lv >= 3 ? ' warn' : '');
  const metrics = [
    `<span class="m">Lluvia 6 h <b>${num(p.lluvia6h_mm)} mm</b></span>`,
    `<span class="m">Lluvia 24 h <b>${num(p.lluvia24h_mm)} mm</b></span>`,
    `<span class="m">Suelo <b>${num(p.humedad, 3)} m³/m³</b>${p.saturacion_pct != null ? ' · <b>' + p.saturacion_pct + '%</b>' : ''}</span>`,
    `<span class="m">Caída DEM <b>${r.H_m != null ? r.H_m + ' m' : '—'}</b></span>`,
    `<span class="m">Pendiente <b>${r.S != null ? num(r.S, 4) : '—'}</b></span>`
  ].join('');
  const detail = a
    ? `<div class="detail">${esc(a.detalle || '')}${a.punto ? ' · Punto: <b>' + esc(a.punto.n) + '</b>' : ''}</div>`
    : `<div class="detail">Sin alerta prevista con los datos actuales.</div>`;
  return `<article class="card" data-basin="${esc(c.id)}">
    <div class="row">
      <div><div class="name">${esc(c.n)}</div><div class="prov">${esc(c.prov || '')} · ${esc(c.tipo || 'cuenca')}</div></div>
      <span class="badge ${cls}">${lv >= 1 ? 'Nivel ' + lv + ' · ' : ''}${LEVELS[lv]}</span>
    </div>
    <div class="metrics">${metrics}</div>
    ${detail}
  </article>`;
}

async function load() {
  meta.textContent = 'Cargando estado…';
  try {
    const r = await fetch('/api/riesgo-cuencas', { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (!j || !j.ok || !Array.isArray(j.cuencas)) throw new Error('respuesta inválida');
    const orden = j.cuencas.slice().sort((x, y) => {
      const nx = x.alerta ? x.alerta.nivel : 0, ny = y.alerta ? y.alerta.nivel : 0;
      return ny - nx || String(x.n).localeCompare(String(y.n));
    });
    const conAlerta = orden.filter(c => c.alerta && c.alerta.nivel >= 1).length;
    const hora = new Date(j.generado || Date.now()).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    meta.textContent = orden.length + ' cuencas y subcuencas · ' + conAlerta + ' con aviso · actualizado ' + hora;
    list.innerHTML = orden.map(card).join('');
  } catch (e) {
    meta.textContent = 'Sin datos';
    list.innerHTML = '<div class="card err">No pudimos leer el estado de las cuencas. Sin dato no se puede confirmar calma.</div>';
  }
}

document.getElementById('reload').addEventListener('click', load);
load();
setInterval(() => { if (!document.hidden) load(); }, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
