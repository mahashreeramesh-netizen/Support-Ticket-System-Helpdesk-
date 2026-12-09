/* =========================================================================
   TicketHub – charts.js
   Lightweight SVG charts (no chart library needed).
   ========================================================================= */

const Charts = {

  /** Donut chart. items: [{label, value, color}] */
  donut(items, { centerValue, centerLabel = 'Total' } = {}) {
    const total = items.reduce((s, i) => s + i.value, 0);
    const r = 60, c = 2 * Math.PI * r;
    let offset = 0;
    const arcs = items.map(item => {
      const len = total ? (item.value / total) * c : 0;
      const arc = `<circle r="${r}" cx="80" cy="80" fill="none" stroke="${item.color}" stroke-width="15"
        stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 80 80)">
        <title>${esc(item.label)}: ${item.value}</title></circle>`;
      offset += len;
      return arc;
    }).join('');
    const legend = items.map(item => `
      <li><span class="dot" style="background:${item.color}"></span>${esc(item.label)}
      <b>${item.value}</b><small>${total ? Math.round(item.value / total * 100) : 0}%</small></li>`).join('');
    return `
      <div class="donut-wrap">
        <svg viewBox="0 0 160 160" class="donut" role="img" aria-label="${esc(centerLabel)} chart">
          <circle r="${r}" cx="80" cy="80" fill="none" stroke="var(--track)" stroke-width="15"></circle>
          ${arcs}
          <text x="80" y="78" text-anchor="middle" class="donut-num">${centerValue ?? total}</text>
          <text x="80" y="98" text-anchor="middle" class="donut-label">${esc(centerLabel)}</text>
        </svg>
        <ul class="chart-legend">${legend}</ul>
      </div>`;
  },

  /** Horizontal bars. items: [{label, value, color, suffix}] */
  hbars(items, { max, suffix = '' } = {}) {
    const top = max || Math.max(1, ...items.map(i => i.value));
    return `<div class="hbars">${items.map(i => `
      <div class="hbar-row">
        <span class="hbar-label">${esc(i.label)}</span>
        <div class="hbar-track"><div class="hbar-fill" style="--w:${i.value > 0 ? Math.max(2, (i.value / top) * 100) : 0}%;background:${i.color || 'var(--primary)'}"></div></div>
        <span class="hbar-value">${i.display ?? i.value}${i.display ? '' : suffix}</span>
      </div>`).join('')}</div>`;
  },

  /** Column chart with one or two series. labels: [], series: [{name, color, values: []}] */
  columns(labels, series, { height = 220, width = 720 } = {}) {
    const W = width, H = height, padL = 32, padB = 26, padT = 10;
    const max = Math.max(1, ...series.flatMap(s => s.values));
    const niceMax = Math.ceil(max / 4) * 4 || 4;
    const groupW = (W - padL) / labels.length;
    const barW = Math.min(18, (groupW - 8) / series.length);
    const y = v => H - padB - (v / niceMax) * (H - padB - padT);

    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const val = (niceMax / 4) * i;
      grid += `<line x1="${padL}" x2="${W}" y1="${y(val)}" y2="${y(val)}" class="grid-line"/>
               <text x="${padL - 8}" y="${y(val) + 4}" text-anchor="end" class="axis-text">${val}</text>`;
    }
    let bars = '';
    labels.forEach((label, li) => {
      const gx = padL + li * groupW + (groupW - barW * series.length) / 2;
      series.forEach((s, si) => {
        const v = s.values[li];
        const h = H - padB - y(v);
        bars += `<rect x="${gx + si * barW}" y="${y(v)}" width="${barW - 2}" height="${Math.max(h, 0)}" rx="5" fill="${s.color}" class="col-bar" style="--d:${li * 30}ms">
                  <title>${esc(label)} – ${esc(s.name)}: ${v}</title></rect>`;
      });
      if (labels.length <= 16 || li % 2 === 0) {
        bars += `<text x="${padL + li * groupW + groupW / 2}" y="${H - 8}" text-anchor="middle" class="axis-text">${esc(label)}</text>`;
      }
    });
    const legend = series.length > 1 ? `<ul class="chart-legend inline">${series.map(s => `<li><span class="dot" style="background:${s.color}"></span>${esc(s.name)}</li>`).join('')}</ul>` : '';
    return `<svg viewBox="0 0 ${W} ${H}" class="col-chart" role="img">${grid}${bars}</svg>${legend}`;
  },

  /** Small progress ring used for SLA compliance / CSAT */
  ring(percent, color = 'var(--primary)', label = '') {
    const r = 34, c = 2 * Math.PI * r;
    const p = Math.max(0, Math.min(100, percent || 0));
    return `<svg viewBox="0 0 84 84" class="ring">
      <circle r="${r}" cx="42" cy="42" fill="none" stroke="var(--track)" stroke-width="8"/>
      ${p > 0 ? `<circle r="${r}" cx="42" cy="42" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round"
        stroke-dasharray="${(p / 100) * c} ${c}" transform="rotate(-90 42 42)"/>` : ''}
      <text x="42" y="47" text-anchor="middle" class="ring-text">${Math.round(p)}%</text>
    </svg>${label ? `<span class="ring-label">${esc(label)}</span>` : ''}`;
  }
};
