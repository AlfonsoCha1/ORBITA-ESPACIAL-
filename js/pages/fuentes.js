// Fuentes y referencias: lista ordenada por categoría con título, enlace, nota y fecha de verificación.
import { $, esc, fechaLarga } from '../core/util.js';
import { content } from '../core/content.js';

export async function mount(el) {
  const c = content(); const F = c.fuentes || [];
  const cats = [...new Set(F.map((f) => f.categoria))];
  el.innerHTML = `<section class="wrap page-head"><h1>Fuentes y referencias</h1><div class="eyebrow-line"></div>
    <p class="lead">Todos los sitios consultados para construir y verificar ÓRBITA, agrupados por tema. Cada misión, agencia y lección enlaza además su fuente primaria en su propia ficha.</p>
    <div class="row gap wrap"><input id="fq" class="input" type="search" placeholder="Filtrar ${F.length} fuentes…" style="max-width:380px"><span class="chip muted">Verificadas el ${esc(fechaLarga(c.meta?.verificado || '2026-11-29'))}</span></div></section>
    <section class="wrap"><nav class="subnav wrap-r">${cats.map((k) => `<a href="#fuente-${esc(k)}" data-jump="${esc(k)}">${esc(k)}</a>`).join('')}</nav><div class="src-list" id="sl"></div></section>`;
  const draw = () => {
    const q = $('#fq', el).value.toLowerCase();
    $('#sl', el).innerHTML = cats.map((k) => { const items = F.filter((f) => f.categoria === k && (!q || (f.titulo + ' ' + f.url + ' ' + f.nota).toLowerCase().includes(q))); return items.length ? `<div class="src-group card" id="fuente-${esc(k)}"><h3>${esc(k)} <span>${items.length} enlaces</span></h3><ol>${items.map((f) => `<li><div><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titulo)}</a><span class="u">${esc(f.url)}</span>${f.nota ? `<span class="n">${esc(f.nota)}</span>` : ''}</div></li>`).join('')}</ol></div>` : ''; }).join('') || '<p class="empty">Sin resultados.</p>';
  };
  $('#fq', el).addEventListener('input', draw); draw();
  el.addEventListener('click', (e) => { const a = e.target.closest('[data-jump]'); if (a) { e.preventDefault(); document.getElementById('fuente-' + a.dataset.jump)?.scrollIntoView({ behavior: 'smooth' }); } });
}
