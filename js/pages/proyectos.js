// Proyectos guiados (escalera de dificultad) y portafolio exportable. Todo se guarda solo en este navegador.
import { $, $$, esc, md, fechaLarga, download, copy, modal, icons, toast } from '../core/util.js';
import { content, byId } from '../core/content.js';
import { state, setProyecto, removePortfolio, exportAll, importAll, complete, subscribe } from '../core/store.js';

const NIV = { inicial: ['Nivel inicial', 'green'], intermedio: ['Nivel intermedio', ''], avanzado: ['Nivel avanzado', 'orange'] };
const EST = { 'no-iniciado': 'No iniciado', 'en-curso': 'En curso', terminado: 'Terminado' };

export async function mount(el, params) {
  const draw = (p) => {
    const c = content(); const S = state();
    el.innerHTML = `<section class="wrap page-head"><h1>Proyectos y portafolio</h1><div class="eyebrow-line"></div><p class="lead">Una escalera de proyectos de fácil a avanzado. Cada uno trae objetivo, herramientas gratuitas, pasos, criterios de autoevaluación y fuentes. Lo que completes en los laboratorios llega a tu portafolio.</p>
      <div class="note cyan small">Tu portafolio se guarda solo en este navegador (almacenamiento local). Exporta un respaldo para no perderlo o para pasarlo a otro dispositivo. No pedimos nombre completo, dirección ni ubicación.</div></section>
      <section class="wrap">${['inicial', 'intermedio', 'avanzado'].map((n) => `<h2 style="margin-top:22px"><span class="chip ${NIV[n][1]}">${NIV[n][0]}</span></h2><div class="cards">${c.proyectos.filter((x) => x.nivel === n).map((x) => { const st = S.proyectos[x.id]?.estado || 'no-iniciado'; const crit = S.proyectos[x.id]?.criterios || {}; const done = (x.criterios || []).filter((_, i) => crit[i]).length; return `<button class="card link" data-p="${x.id}" style="text-align:left;font:inherit;color:inherit;cursor:pointer"><div class="row between gap"><h3 style="margin:0">${esc(x.titulo)}</h3><span class="chip ${st === 'terminado' ? 'green' : st === 'en-curso' ? '' : 'muted'}">${EST[st]}</span></div><p class="small muted" style="margin:8px 0">${esc(x.objetivo)}</p><div class="meter"><i style="width:${(done / Math.max(1, x.criterios.length)) * 100}%"></i></div><small class="muted">${done}/${x.criterios.length} criterios</small></button>`; }).join('')}</div>`).join('')}</section>
      <section class="wrap band"><div class="section-head"><div><h2>Mi portafolio</h2><p class="muted">${S.portafolio.length} elementos guardados</p></div><div class="row gap wrap"><button class="btn sm" id="ex">Exportar todo (JSON)</button><button class="btn sm" id="exm">Exportar portafolio (Markdown)</button><label class="btn sm">Importar<input type="file" accept="application/json" hidden id="im"></label></div></div>
      <div class="pf-grid">${S.portafolio.map((it) => `<div class="card pf-item"><span class="kind">${esc(kind(it.tipo))}</span><h3 style="margin:0">${esc(it.titulo)}</h3><small class="muted">${esc(fechaLarga(it.fecha.slice(0, 10)))}</small><div class="row gap wrap"><button class="btn sm" data-v="${it.id}">Ver</button><button class="btn sm" data-d="${it.id}">Descargar</button><button class="btn sm ghost" data-x="${it.id}" aria-label="Eliminar">Eliminar</button></div></div>`).join('') || '<div class="empty">Aún no hay elementos. Guarda una observación del cielo, un análisis satelital, un diseño de CubeSat o una misión rover.</div>'}</div></section>`;
    if (p.p) openProject(p.p);
  };
  const openProject = (id) => {
    const x = byId('proyectos', id); if (!x) return; const S = state(); const cur = S.proyectos[id] || { estado: 'no-iniciado', notas: '', criterios: {} };
    const m = modal(`<div class="row gap wrap"><span class="chip ${NIV[x.nivel][1]}">${NIV[x.nivel][0]}</span></div>
      <p class="lead" style="margin-top:10px">${esc(x.objetivo)}</p>
      <div class="grid2"><div><h3>Conceptos</h3><p>${esc(x.conceptos)}</p><h3>Herramientas (gratuitas)</h3><p>${esc(x.herramientas)}</p><h3>Pasos</h3><ol>${x.pasos.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>
      <div><h3>Resultado esperado</h3><p>${esc(x.resultado)}</p><h3>Autoevaluación</h3><ul class="checklist">${x.criterios.map((c, i) => `<li><label><input type="checkbox" data-c="${i}" ${cur.criterios?.[i] ? 'checked' : ''}> ${esc(c)}</label></li>`).join('')}</ul>
      <h3>Dificultades comunes</h3><p>${esc(x.dificultades)}</p><h3>Extensión</h3><p>${md(x.extension)}</p>${x.fuentes?.length ? `<h3>Fuentes</h3><ul>${x.fuentes.map((f) => `<li><a href="${esc(f.u)}" target="_blank" rel="noopener">${esc(f.t)} ↗</a></li>`).join('')}</ul>` : ''}</div></div>
      <label class="field"><span>Estado</span><select class="input" id="pe">${Object.entries(EST).map(([k, v]) => `<option value="${k}" ${cur.estado === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="field"><span>Notas, enlaces a tu código o fotos (texto)</span><textarea class="input" id="pn" rows="5">${esc(cur.notas || '')}</textarea></label>
      <div class="row gap"><button class="btn primary" id="ps">Guardar</button><button class="btn" id="pd">Descargar ficha (Markdown)</button></div>`, { title: x.titulo, wide: true });
    m.el.querySelector('#ps').addEventListener('click', () => {
      const criterios = {}; $$('[data-c]', m.el).forEach((c) => (criterios[c.dataset.c] = c.checked)); const estado = $('#pe', m.el).value;
      setProyecto(id, { estado, notas: $('#pn', m.el).value, criterios }); if (estado === 'terminado') { complete('proyecto:' + id, 'proyecto', x.nivel === 'avanzado' ? 200 : x.nivel === 'intermedio' ? 120 : 60, x.titulo); if (id === 'propuesta-mx') complete('propuesta', 'ruta', 100, 'Propón una misión'); }
      toast('Proyecto actualizado'); m.close(); draw({});
    });
    m.el.querySelector('#pd').addEventListener('click', () => download(`proyecto-${id}.md`, `# ${x.titulo}\n\n**Nivel:** ${x.nivel}\n\n**Objetivo:** ${x.objetivo}\n\n## Conceptos\n${x.conceptos}\n\n## Herramientas\n${x.herramientas}\n\n## Pasos\n${x.pasos.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\n## Resultado esperado\n${x.resultado}\n\n## Criterios\n${x.criterios.map((c, i) => `- [${cur.criterios?.[i] ? 'x' : ' '}] ${c}`).join('\n')}\n\n## Notas\n${cur.notas || ''}\n`, 'text/markdown'));
  };
  el.addEventListener('click', (e) => {
    const p = e.target.closest('[data-p]'); if (p) return openProject(p.dataset.p);
    const S = state(); const v = e.target.closest('[data-v]')?.dataset.v, d = e.target.closest('[data-d]')?.dataset.d, x = e.target.closest('[data-x]')?.dataset.x;
    if (v) { const it = S.portafolio.find((i) => i.id === v); modal(`<pre>${esc(JSON.stringify(it.datos, null, 2))}</pre><button class="btn" id="cpy">Copiar</button>`, { title: it.titulo, wide: true }).el.querySelector('#cpy').addEventListener('click', () => copy(JSON.stringify(it.datos, null, 2))); }
    if (d) { const it = S.portafolio.find((i) => i.id === d); download(`${it.id}.json`, JSON.stringify(it, null, 2), 'application/json'); }
    if (x) { if (e.target.dataset.sure) { removePortfolio(x); draw({}); } else { e.target.textContent = '¿Seguro?'; e.target.dataset.sure = 1; } }
    if (e.target.id === 'ex') download(`orbita-respaldo-${new Date().toISOString().slice(0, 10)}.json`, exportAll(), 'application/json');
    if (e.target.id === 'exm') download('mi-portafolio-orbita.md', `# Mi portafolio ÓRBITA\n\n${S.portafolio.map((i) => `## ${i.titulo}\n*${kind(i.tipo)} · ${i.fecha.slice(0, 10)}*\n\n\`\`\`json\n${JSON.stringify(i.datos, null, 2)}\n\`\`\`\n`).join('\n')}`, 'text/markdown');
  });
  el.addEventListener('change', async (e) => { if (e.target.id !== 'im') return; const f = e.target.files[0]; if (!f) return; try { importAll(await f.text()); toast('Respaldo importado'); draw({}); } catch (err) { toast('No se pudo importar: ' + err.message, 'err'); } });
  draw(params);
  return { update: draw };
}
const kind = (t) => ({ observacion: 'Observación del cielo', tierra: 'Análisis satelital', cubesat: 'Diseño de CubeSat', rover: 'Misión rover', bitacora: 'Bitácora' })[t] || t;
