/* =========================================================================
   TicketHub – pages.js
   Dashboard, Knowledge Base, Agents, Reports, Users, Email Log,
   SLA & Settings and Profile pages.
   ========================================================================= */

const COLORS = {
  critical: '#E11D48', high: '#F97316', medium: '#FBBF24', low: '#60A5FA',
  'new': '#7C3AED', 'in-progress': '#F97316', 'on-hold': '#FBBF24', resolved: '#10B981', closed: '#94A3B8'
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function statCard(icon, label, value, note, tone = '', link = '') {
  const tag = link ? 'a' : 'div';
  return `<${tag} class="stat-card ${tone}" ${link ? `href="${link}"` : ''}>
    <div class="stat-top"><p>${label}</p><span class="stat-icon"><i class="fa-solid ${icon}"></i></span></div>
    <h3>${value}</h3>
    <small>${note || '&nbsp;'}</small>
  </${tag}>`;
}

/** Average hours between two ticket fields, e.g. createdAt → resolvedAt */
function avgHours(list, from, to) {
  return average(list.filter(t => t[from] && t[to]).map(t => hoursBetween(t[from], t[to])));
}

function hoursLabel(h) { return h == null ? '—' : formatDuration(h * HOUR); }

function csatAverage(list) {
  const r = list.filter(t => t.csat).map(t => t.csat.rating);
  return r.length ? (r.reduce((a, b) => a + b, 0) / r.length) : null;
}

function agentStats(agent, list = Store.all('tickets')) {
  const mine = list.filter(t => t.assigneeId === agent.id);
  const done = mine.filter(t => t.resolvedAt);
  const slaChecked = done.filter(t => t.dueAt);
  return {
    assigned: mine.length,
    open: Store.filter('tickets', t => t.assigneeId === agent.id && isOpen(t)).length,
    resolved: done.length,
    firstResponse: avgHours(mine, 'createdAt', 'firstResponseAt'),
    resolution: avgHours(done, 'createdAt', 'resolvedAt'),
    slaMet: slaChecked.length ? slaChecked.filter(t => slaInfo(t).state === 'met').length / slaChecked.length * 100 : null,
    csat: csatAverage(mine),
    ratings: mine.filter(t => t.csat).length
  };
}

function workloadBar(agent) {
  const open = agentWorkload(agent.id);
  const max = agent.maxLoad || 8;
  const pct = Math.min(100, open / max * 100);
  const tone = pct >= 90 ? 'high' : pct >= 60 ? 'mid' : 'low';
  return `<div class="load load-${tone}" title="${open} of ${max} open tickets"><span style="--w:${pct}%"></span></div>`;
}

/* =========================================================================
   DASHBOARD
   ========================================================================= */

Pages.dashboard = {
  title: 'Dashboard',
  subtitle: () => new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),

  render(el) {
    if (Auth.isCustomer()) return this.renderCustomer(el);
    const user = Auth.user();
    const me = Auth.agent();
    const all = Store.all('tickets');
    const open = all.filter(isOpen);
    const unassigned = open.filter(t => !t.assigneeId);
    const overdue = open.filter(t => slaInfo(t).state === 'breached');
    const resolvedToday = all.filter(t => t.resolvedAt && isSameDay(t.resolvedAt, Date.now()));
    const last30 = all.filter(t => Date.now() - new Date(t.createdAt) < 30 * DAY);
    const frt = avgHours(last30, 'createdAt', 'firstResponseAt');
    const csat = csatAverage(all);
    const mineOpen = me ? open.filter(t => t.assigneeId === me.id) : [];

    // last 14 days created vs resolved
    const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + i); return d; });
    const created = days.map(d => all.filter(t => isSameDay(t.createdAt, d)).length);
    const resolved = days.map(d => all.filter(t => t.resolvedAt && isSameDay(t.resolvedAt, d)).length);

    const recent = all.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
    const feed = Store.all('activity').slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
    const agents = Store.all('agents').map(a => ({ a, s: agentStats(a) })).sort((x, y) => y.s.resolved - x.s.resolved);
    const feedIcons = { created: 'fa-plus', assigned: 'fa-user-check', status: 'fa-arrows-rotate', reply: 'fa-comment', note: 'fa-lock', priority: 'fa-flag', csat: 'fa-star', category: 'fa-tag', edited: 'fa-pen' };

    el.innerHTML = `
      <div class="welcome card">
        <div>
          <h2>${greeting()}, ${esc(firstName(user.name))} 👋</h2>
          <p>${open.length} open tickets${overdue.length ? `, <b class="text-danger">${overdue.length} past their SLA</b>` : ''}${me ? ` · ${mineOpen.length} in your queue` : ''}${unassigned.length ? ` · ${unassigned.length} waiting to be assigned` : ''}.</p>
        </div>
        <div class="welcome-actions">
          ${me ? `<a href="#tickets?status=mine" class="btn btn-light"><i class="fa-solid fa-inbox"></i> My queue</a>` : `<a href="#tickets?status=unassigned" class="btn btn-light"><i class="fa-solid fa-user-plus"></i> Assign tickets</a>`}
          <a href="#create-ticket" class="btn btn-white"><i class="fa-solid fa-plus"></i> New ticket</a>
        </div>
      </div>

      <div class="stats-grid">
        ${statCard('fa-ticket', 'Total tickets', all.length, `${last30.length} in the last 30 days`, 'tone-primary', '#tickets?status=all')}
        ${statCard('fa-folder-open', 'Open tickets', open.length, `${open.filter(t => t.status === 'new').length} new · ${open.filter(t => t.status === 'on-hold').length} on hold`, 'tone-orange', '#tickets?status=open')}
        ${me ? statCard('fa-inbox', 'My queue', mineOpen.length, 'Assigned to you', 'tone-blue', '#tickets?status=mine')
             : statCard('fa-user-clock', 'Unassigned', unassigned.length, 'Need an agent', 'tone-blue', '#tickets?status=unassigned')}
        ${statCard('fa-fire', 'Overdue (SLA)', overdue.length, overdue.length ? 'Needs attention now' : 'All within target', overdue.length ? 'tone-red' : 'tone-green', '#tickets?status=overdue')}
        ${statCard('fa-circle-check', 'Resolved today', resolvedToday.length, `${all.filter(t => t.resolvedAt).length} resolved in total`, 'tone-green')}
        ${statCard('fa-face-smile', 'Customer satisfaction', csat ? csat.toFixed(1) + ' / 5' : '—', `First reply avg ${hoursLabel(frt)}`, 'tone-yellow')}
      </div>

      <div class="dash-grid">
        <div class="card span-2">
          <div class="card-head"><h3>Tickets in the last 14 days</h3><a href="#reports" class="link-btn">Full report <i class="fa-solid fa-arrow-right"></i></a></div>
          ${Charts.columns(days.map(d => d.getDate() + ' ' + d.toLocaleDateString('en-IN', { month: 'short' }).slice(0, 3)), [
            { name: 'Created', color: '#7C3AED', values: created },
            { name: 'Resolved', color: '#F472B6', values: resolved }
          ])}
        </div>
        <div class="card">
          <div class="card-head"><h3>Priority distribution</h3></div>
          ${Charts.donut(PRIORITIES.map(p => ({ label: PRIORITY_INFO[p].label, value: all.filter(t => t.priority === p).length, color: COLORS[p] })), { centerLabel: 'Tickets' })}
        </div>

        <div class="card">
          <div class="card-head"><h3>Tickets by status</h3></div>
          ${Charts.hbars(STATUSES.map(s => ({ label: STATUS_INFO[s].label, value: all.filter(t => t.status === s).length, color: COLORS[s] })))}
        </div>
        <div class="card span-2">
          <div class="card-head"><h3>Agent performance</h3><a href="#agents" class="link-btn">All agents <i class="fa-solid fa-arrow-right"></i></a></div>
          <div class="table-wrap">
            <table class="table compact">
              <thead><tr><th>Agent</th><th>Workload</th><th>Open</th><th>Resolved</th><th>Avg. resolution</th><th>CSAT</th></tr></thead>
              <tbody>${agents.map(({ a, s }) => `
                <tr>
                  <td data-label="Agent"><span class="who">${avatar(a.name, 'xs')}<span><b>${esc(a.name)}</b><small class="muted">${esc(a.department)}</small></span></span></td>
                  <td data-label="Workload">${workloadBar(a)}</td>
                  <td data-label="Open">${s.open}</td>
                  <td data-label="Resolved">${s.resolved}</td>
                  <td data-label="Avg. resolution">${hoursLabel(s.resolution)}</td>
                  <td data-label="CSAT">${s.csat ? `<span class="star-val"><i class="fa-solid fa-star"></i> ${s.csat.toFixed(1)}</span>` : '—'}</td>
                </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>

        <div class="card span-2">
          <div class="card-head"><h3>Recent tickets</h3><a href="#tickets" class="link-btn">View all <i class="fa-solid fa-arrow-right"></i></a></div>
          <div class="list">
            ${recent.map(t => `
              <a class="list-row" href="#ticket/${t.id}">
                <span class="cat-icon"><i class="fa-solid ${categoryIcon(t.category)}"></i></span>
                <span class="lr-main"><b><span class="tk-num">#${t.number}</span> ${esc(t.subject)}</b><small>${esc(t.requesterName)} · ${timeAgo(t.createdAt)} · ${esc(agentName(t.assigneeId))}</small></span>
                <span class="lr-tags">${priorityBadge(t.priority)}${statusBadge(t.status)}</span>
              </a>`).join('')}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3><span class="live-dot"></span> Live activity</h3></div>
          <ul class="feed">
            ${feed.map(a => `
              <li><span class="notif-icon n-${esc(a.type)}"><i class="fa-solid ${feedIcons[a.type] || 'fa-bell'}"></i></span>
                <a href="#ticket/${esc(a.ticketId)}"><p>${esc(a.text)}</p><small>${esc(a.actor)} · ${timeAgo(a.createdAt)}</small></a></li>`).join('')}
          </ul>
        </div>
      </div>`;
  },

  renderCustomer(el) {
    const user = Auth.user();
    const mine = visibleTickets().slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const open = mine.filter(isOpen);
    const waiting = mine.filter(t => t.status === 'on-hold');
    const resolved = mine.filter(t => !isOpen(t));
    const popular = Store.all('articles').slice().sort((a, b) => b.views - a.views).slice(0, 5);
    const toRate = mine.filter(t => !isOpen(t) && !t.csat);

    el.innerHTML = `
      <div class="welcome card">
        <div>
          <h2>${greeting()}, ${esc(firstName(user.name))} 👋</h2>
          <p>How can we help you today? Search our help articles or raise a ticket.</p>
          <form class="hero-search" id="custSearch">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input id="custSearchInput" placeholder="Search help articles, e.g. reset password">
            <button class="btn btn-white btn-sm">Search</button>
          </form>
        </div>
        <div class="welcome-actions">
          <a href="#create-ticket" class="btn btn-white"><i class="fa-solid fa-plus"></i> New ticket</a>
        </div>
      </div>

      <div class="stats-grid four">
        ${statCard('fa-ticket', 'My tickets', mine.length, 'All time', 'tone-primary', '#tickets?status=all')}
        ${statCard('fa-folder-open', 'Open', open.length, 'Being worked on', 'tone-orange', '#tickets?status=open')}
        ${statCard('fa-hourglass-half', 'Waiting for you', waiting.length, 'We need more information', 'tone-yellow', '#tickets?status=on-hold')}
        ${statCard('fa-circle-check', 'Resolved / closed', resolved.length, toRate.length ? `${toRate.length} waiting for your rating` : 'Thank you!', 'tone-green')}
      </div>

      <div class="dash-grid">
        <div class="card span-2">
          <div class="card-head"><h3>My recent tickets</h3><a href="#tickets" class="link-btn">View all <i class="fa-solid fa-arrow-right"></i></a></div>
          ${mine.length ? `<div class="list">${mine.slice(0, 6).map(t => `
            <a class="list-row" href="#ticket/${t.id}">
              <span class="cat-icon"><i class="fa-solid ${categoryIcon(t.category)}"></i></span>
              <span class="lr-main"><b><span class="tk-num">#${t.number}</span> ${esc(t.subject)}</b><small>Updated ${timeAgo(t.updatedAt)} · ${t.assigneeId ? 'Handled by ' + esc(agentName(t.assigneeId)) : 'Waiting for an agent'}</small></span>
              <span class="lr-tags">${statusBadge(t.status)}</span>
            </a>`).join('')}</div>`
          : `<div class="empty"><i class="fa-regular fa-face-smile"></i><h3>No tickets yet</h3><p>When you raise a ticket you can follow every update here.</p><a class="btn btn-primary" href="#create-ticket">Create your first ticket</a></div>`}
        </div>
        <div class="card">
          <div class="card-head"><h3>Popular articles</h3><a href="#knowledge-base" class="link-btn">Help center</a></div>
          <ul class="article-links">${popular.map(a => `<li><a href="#knowledge-base/${a.id}"><i class="fa-regular fa-file-lines"></i>${esc(a.title)}</a></li>`).join('')}</ul>
        </div>
      </div>`;

    $('#custSearch').addEventListener('submit', e => {
      e.preventDefault();
      KB.q = $('#custSearchInput').value.trim();
      navigate('#knowledge-base');
    });
  }
};

/* =========================================================================
   KNOWLEDGE BASE
   ========================================================================= */

const KB = { q: '', category: '' };

function renderArticleContent(text) {
  return String(text || '').split(/\n{2,}/).map(block => {
    const lines = block.split('\n');
    if (lines.every(l => /^\s*[-•]\s+/.test(l))) {
      return `<ul>${lines.map(l => `<li>${esc(l.replace(/^\s*[-•]\s+/, ''))}</li>`).join('')}</ul>`;
    }
    return `<p>${lines.map(esc).join('<br>')}</p>`;
  }).join('');
}

Pages['knowledge-base'] = {
  title: params => params[0] ? 'Knowledge Base' : 'Knowledge Base',
  subtitle: 'Answers to common questions and how-to guides',

  render(el, params) {
    if (params[0]) return this.renderArticle(el, params[0]);
    const staff = Auth.isStaff();
    const articles = Store.all('articles');
    const q = KB.q.toLowerCase();
    const list = articles
      .filter(a => !KB.category || a.category === KB.category)
      .filter(a => !q || (a.title + ' ' + a.content + ' ' + a.category).toLowerCase().includes(q))
      .sort((a, b) => b.views - a.views);
    const faqs = articles.filter(a => a.faq);
    const cats = CATEGORIES.filter(c => articles.some(a => a.category === c));

    el.innerHTML = `
      <div class="kb-hero card">
        <h2>How can we help?</h2>
        <div class="search-box big">
          <i class="fa-solid fa-magnifying-glass"></i>
          <input type="search" id="kbSearch" placeholder="Search articles…" value="${esc(KB.q)}">
        </div>
        <div class="chips">
          <button class="chip-btn ${!KB.category ? 'active' : ''}" data-kbcat="">All <span>${articles.length}</span></button>
          ${cats.map(c => `<button class="chip-btn ${KB.category === c ? 'active' : ''}" data-kbcat="${c}"><i class="fa-solid ${categoryIcon(c)}"></i> ${c} <span>${articles.filter(a => a.category === c).length}</span></button>`).join('')}
        </div>
      </div>

      <div class="kb-layout">
        <div>
          <div class="section-head">
            <h3>${q || KB.category ? `${list.length} article(s) found` : 'All articles'}</h3>
            ${staff ? `<button class="btn btn-primary btn-sm" id="kbNew"><i class="fa-solid fa-plus"></i> New article</button>` : ''}
          </div>
          <div class="kb-grid" id="kbGrid">
            ${list.length ? list.map(a => `
              <article class="kb-card card">
                <span class="kb-cat"><i class="fa-solid ${categoryIcon(a.category)}"></i> ${esc(a.category)}</span>
                <h4><a href="#knowledge-base/${a.id}">${esc(a.title)}</a></h4>
                <p>${esc(truncate(a.content.replace(/\n+/g, ' ').replace(/- /g, ''), 120))}</p>
                <div class="kb-foot">
                  <span><i class="fa-regular fa-eye"></i> ${a.views}</span>
                  <span><i class="fa-regular fa-thumbs-up"></i> ${a.helpful}</span>
                  ${staff ? `<span class="kb-actions">
                    <button class="icon-btn sm" data-kbedit="${a.id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
                    <button class="icon-btn sm danger" data-kbdel="${a.id}" title="Delete"><i class="fa-solid fa-trash"></i></button></span>` : ''}
                </div>
              </article>`).join('') : `<div class="empty card"><i class="fa-regular fa-file-lines"></i><h3>No articles match your search</h3><p>Can't find what you need? Our team is happy to help.</p><a href="#create-ticket" class="btn btn-primary">Raise a ticket</a></div>`}
          </div>
        </div>

        <aside class="card faq">
          <h3><i class="fa-solid fa-circle-question"></i> Frequently asked</h3>
          ${faqs.map(a => `
            <details>
              <summary>${esc(a.title)}</summary>
              <div class="faq-body">${renderArticleContent(truncate(a.content, 420))}<a href="#knowledge-base/${a.id}" class="link-btn">Read full article</a></div>
            </details>`).join('')}
          <div class="faq-cta">
            <p>Still need help?</p>
            <a href="#create-ticket" class="btn btn-primary btn-sm btn-block"><i class="fa-solid fa-ticket"></i> Contact support</a>
          </div>
        </aside>
      </div>`;

    const search = $('#kbSearch');
    search.addEventListener('input', debounce(() => {
      KB.q = search.value.trim();
      renderPage({ keepScroll: true });
      const s = $('#kbSearch'); s.focus(); s.setSelectionRange(s.value.length, s.value.length);
    }, 250));
    $$('[data-kbcat]', el).forEach(b => b.addEventListener('click', () => { KB.category = b.dataset.kbcat; renderPage({ keepScroll: true }); }));
    const nb = $('#kbNew'); if (nb) nb.addEventListener('click', () => articleModal());
    $$('[data-kbedit]', el).forEach(b => b.addEventListener('click', () => articleModal(Store.get('articles', b.dataset.kbedit))));
    $$('[data-kbdel]', el).forEach(b => b.addEventListener('click', () => deleteArticle(b.dataset.kbdel)));
  },

  renderArticle(el, id) {
    const a = Store.get('articles', id);
    if (!a) { el.innerHTML = notFound('This article was removed.'); return; }
    const staff = Auth.isStaff();
    // count one view per browser session
    const viewKey = 'tickethub.viewed.' + id;
    if (!SS.getItem(viewKey)) {
      SS.setItem(viewKey, '1');
      Store.put('articles', { ...a, views: (a.views || 0) + 1 });
      return;   // the store change re-renders this page
    }
    const voteKey = 'tickethub.vote.' + id;
    const voted = LS.getItem(voteKey);
    const related = Store.filter('articles', x => x.category === a.category && x.id !== a.id).slice(0, 4);

    el.innerHTML = `
      <div class="article-layout">
        <article class="card article">
          <a href="#knowledge-base" class="back-link"><i class="fa-solid fa-arrow-left"></i> Knowledge base</a>
          <span class="kb-cat"><i class="fa-solid ${categoryIcon(a.category)}"></i> ${esc(a.category)}</span>
          <h2>${esc(a.title)}</h2>
          <p class="muted small">Written by ${esc(a.author || 'Support team')} · Updated ${formatDate(a.updatedAt)} · ${a.views} views</p>
          <div class="article-body">${renderArticleContent(a.content)}</div>
          <div class="helpful">
            ${voted ? `<p><i class="fa-solid fa-heart"></i> Thanks for your feedback!</p>` : `
              <p>Was this article helpful?</p>
              <button class="btn btn-outline btn-sm" data-vote="yes"><i class="fa-regular fa-thumbs-up"></i> Yes</button>
              <button class="btn btn-outline btn-sm" data-vote="no"><i class="fa-regular fa-thumbs-down"></i> No</button>`}
            <span class="muted small">${a.helpful} people found this helpful</span>
          </div>
          ${staff ? `<div class="form-actions left">
            <button class="btn btn-outline btn-sm" data-kbedit="${a.id}"><i class="fa-solid fa-pen"></i> Edit article</button>
            <button class="btn btn-ghost btn-sm text-danger" data-kbdel="${a.id}"><i class="fa-solid fa-trash"></i> Delete</button>
          </div>` : ''}
        </article>
        <aside>
          <div class="card">
            <h4>Related articles</h4>
            <ul class="article-links">${related.map(r => `<li><a href="#knowledge-base/${r.id}"><i class="fa-regular fa-file-lines"></i>${esc(r.title)}</a></li>`).join('') || '<li class="muted">No related articles</li>'}</ul>
          </div>
          <div class="card tip-card">
            <h4><i class="fa-solid fa-headset"></i> Didn't solve it?</h4>
            <p class="muted small">Raise a ticket and an agent will get back to you.</p>
            <a href="#create-ticket" class="btn btn-primary btn-sm btn-block">Create ticket</a>
          </div>
        </aside>
      </div>`;

    $$('[data-vote]', el).forEach(b => b.addEventListener('click', () => {
      LS.setItem(voteKey, b.dataset.vote);
      const cur = Store.get('articles', id);
      Store.put('articles', { ...cur, helpful: cur.helpful + (b.dataset.vote === 'yes' ? 1 : 0), notHelpful: (cur.notHelpful || 0) + (b.dataset.vote === 'no' ? 1 : 0) });
      if (b.dataset.vote === 'no') toast('Sorry about that. You can raise a ticket for more help.', 'info');
    }));
    $$('[data-kbedit]', el).forEach(b => b.addEventListener('click', () => articleModal(a)));
    $$('[data-kbdel]', el).forEach(b => b.addEventListener('click', () => deleteArticle(a.id, true)));
  }
};

function articleModal(article) {
  const a = article || { title: '', category: 'General', content: '', faq: false };
  openModal(`
    <form id="articleForm">
      <div class="modal-head"><h3>${article ? 'Edit article' : 'New article'}</h3><button type="button" class="icon-btn" data-close aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="modal-body">
        <label class="field"><span>Title <i class="req">*</i></span><input id="afTitle" value="${esc(a.title)}" placeholder="e.g. How to change your email address"></label>
        <label class="field"><span>Category</span><select id="afCategory">${CATEGORIES.map(c => `<option ${a.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="field"><span>Content <i class="req">*</i></span><textarea id="afContent" rows="10" placeholder="Write the answer. Start a line with '- ' to make a bullet list.">${esc(a.content)}</textarea></label>
        <label class="check"><input type="checkbox" id="afFaq" ${a.faq ? 'checked' : ''}> Show in "Frequently asked" list</label>
        <p class="form-error" id="afError"></p>
      </div>
      <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary">${article ? 'Save changes' : 'Publish article'}</button></div>
    </form>`, { wide: true });

  $('#articleForm').addEventListener('submit', e => {
    e.preventDefault();
    const title = $('#afTitle').value.trim(), content = $('#afContent').value.trim();
    if (title.length < 5) { $('#afError').textContent = 'Please enter a title (at least 5 characters).'; return; }
    if (content.length < 20) { $('#afError').textContent = 'Please write some content (at least 20 characters).'; return; }
    const now = new Date().toISOString();
    const saved = article
      ? { ...Store.get('articles', article.id), title, content, category: $('#afCategory').value, faq: $('#afFaq').checked, updatedAt: now }
      : { id: uid('kb'), title, content, category: $('#afCategory').value, faq: $('#afFaq').checked, tags: [], views: 0, helpful: 0, notHelpful: 0, author: Auth.user().name, createdAt: now, updatedAt: now };
    Store.put('articles', saved);
    closeModal();
    toast(article ? 'Article updated' : 'Article published');
  });
}

async function deleteArticle(id, goBack) {
  const a = Store.get('articles', id);
  if (!a || !await confirmDialog('Delete article', `Delete "${a.title}" from the knowledge base?`)) return;
  Store.remove('articles', id);
  toast('Article deleted');
  if (goBack) navigate('#knowledge-base');
}

/* =========================================================================
   AGENTS
   ========================================================================= */

const AgentView = { dept: '', q: '' };

Pages.agents = {
  title: 'Agents',
  subtitle: 'Support team, availability and workload',
  roles: ['admin', 'agent'],

  render(el) {
    const admin = Auth.isAdmin();
    const all = Store.all('agents');
    const q = AgentView.q.toLowerCase();
    const list = all.filter(a => !AgentView.dept || a.department === AgentView.dept)
      .filter(a => !q || (a.name + ' ' + a.email + ' ' + (a.skills || []).join(' ')).toLowerCase().includes(q));
    const online = all.filter(a => a.status === 'online').length;
    const openTickets = Store.filter('tickets', isOpen);
    const myAgent = Auth.agent();

    el.innerHTML = `
      <div class="stats-grid four">
        ${statCard('fa-headset', 'Agents', all.length, `${DEPARTMENTS.length} departments`, 'tone-primary')}
        ${statCard('fa-signal', 'Online now', online, `${all.filter(a => a.status === 'away').length} away · ${all.filter(a => a.status === 'offline').length} offline`, 'tone-green')}
        ${statCard('fa-layer-group', 'Avg. workload', all.length ? (openTickets.filter(t => t.assigneeId).length / all.length).toFixed(1) : 0, 'Open tickets per agent', 'tone-orange')}
        ${statCard('fa-user-clock', 'Unassigned', openTickets.filter(t => !t.assigneeId).length, 'Waiting for an agent', 'tone-blue', '#tickets?status=unassigned')}
      </div>

      <div class="card toolbar-card">
        <div class="toolbar">
          <div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input type="search" id="agSearch" placeholder="Search by name, email or skill" value="${esc(AgentView.q)}"></div>
          <div class="chips">
            <button class="chip-btn ${!AgentView.dept ? 'active' : ''}" data-dept="">All</button>
            ${DEPARTMENTS.map(d => `<button class="chip-btn ${AgentView.dept === d ? 'active' : ''}" data-dept="${d}">${d}</button>`).join('')}
          </div>
          <div class="toolbar-right">${admin ? `<button class="btn btn-primary btn-sm" id="agAdd"><i class="fa-solid fa-user-plus"></i> Add agent</button>` : ''}</div>
        </div>
      </div>

      <div class="agent-grid">
        ${list.map(a => {
          const s = agentStats(a);
          const canStatus = admin || (myAgent && myAgent.id === a.id);
          return `
          <div class="card agent-card">
            <div class="ag-top">
              <span class="ag-avatar">${avatar(a.name, 'lg')}<i class="presence ${a.status}" title="${capitalize(a.status)}"></i></span>
              <div class="ag-id">
                <h4>${esc(a.name)} ${myAgent && myAgent.id === a.id ? '<span class="you">You</span>' : ''}</h4>
                <p>${esc(a.department)}</p>
              </div>
              ${canStatus ? `<select class="presence-select" data-presence="${a.id}" aria-label="Availability">
                ${['online', 'away', 'offline'].map(st => `<option value="${st}" ${a.status === st ? 'selected' : ''}>${capitalize(st)}</option>`).join('')}
              </select>` : `<span class="presence-label ${a.status}">${capitalize(a.status)}</span>`}
            </div>
            <div class="ag-contact">
              <span><i class="fa-regular fa-envelope"></i>${esc(a.email)}</span>
              ${a.phone ? `<span><i class="fa-solid fa-phone"></i>${esc(a.phone)}</span>` : ''}
            </div>
            <div class="ag-load">
              <div class="row-between"><small>Workload</small><small><b>${s.open}</b> / ${a.maxLoad || 8} open</small></div>
              ${workloadBar(a)}
            </div>
            <div class="ag-stats">
              <div><b>${s.resolved}</b><small>Resolved</small></div>
              <div><b>${hoursLabel(s.resolution)}</b><small>Avg. time</small></div>
              <div><b>${s.csat ? s.csat.toFixed(1) : '—'}</b><small>CSAT</small></div>
            </div>
            <div class="skills">${(a.skills || []).map(sk => `<span>${esc(sk)}</span>`).join('')}</div>
            <div class="ag-actions">
              <a href="#tickets" data-agent-tickets="${a.id}" class="btn btn-outline btn-sm"><i class="fa-solid fa-ticket"></i> Tickets</a>
              ${admin ? `<button class="icon-btn sm" data-agedit="${a.id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
              <button class="icon-btn sm danger" data-agdel="${a.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>` : ''}
            </div>
          </div>`;
        }).join('') || '<div class="empty card"><i class="fa-solid fa-user-slash"></i><h3>No agents found</h3></div>'}
      </div>`;

    const search = $('#agSearch');
    search.addEventListener('input', debounce(() => {
      AgentView.q = search.value.trim(); renderPage({ keepScroll: true });
      const s = $('#agSearch'); s.focus(); s.setSelectionRange(s.value.length, s.value.length);
    }, 250));
    $$('[data-dept]', el).forEach(b => b.addEventListener('click', () => { AgentView.dept = b.dataset.dept; renderPage({ keepScroll: true }); }));
    $$('[data-presence]', el).forEach(sel => sel.addEventListener('change', () => {
      const a = Store.get('agents', sel.dataset.presence);
      Store.put('agents', { ...a, status: sel.value });
      toast(`${a.name} is now ${sel.value}`);
    }));
    $$('[data-agent-tickets]', el).forEach(b => b.addEventListener('click', e => {
      e.preventDefault();
      Object.assign(TicketList, { status: 'all', assignee: b.dataset.agentTickets, priority: '', category: '', q: '', page: 1 });
      navigate('#tickets');
    }));
    const add = $('#agAdd'); if (add) add.addEventListener('click', () => agentModal());
    $$('[data-agedit]', el).forEach(b => b.addEventListener('click', () => agentModal(Store.get('agents', b.dataset.agedit))));
    $$('[data-agdel]', el).forEach(b => b.addEventListener('click', async () => {
      const a = Store.get('agents', b.dataset.agdel);
      const open = Store.filter('tickets', t => t.assigneeId === a.id && isOpen(t));
      if (!await confirmDialog('Delete agent', `Remove ${a.name} from the team?${open.length ? ` Their ${open.length} open ticket(s) will become unassigned.` : ''}`)) return;
      open.forEach(t => updateTicket(t, { assigneeId: null }));
      Store.remove('agents', a.id);
      toast(`${a.name} removed`);
    }));
  }
};

function agentModal(agent) {
  const a = agent || { name: '', email: '', phone: '', department: DEPARTMENTS[0], status: 'online', maxLoad: 8, skills: [] };
  const hasLogin = agent && Store.find('users', u => u.email.toLowerCase() === agent.email.toLowerCase());
  openModal(`
    <form id="agentForm">
      <div class="modal-head"><h3>${agent ? 'Edit agent' : 'Add agent'}</h3><button type="button" class="icon-btn" data-close aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="modal-body">
        <div class="grid-2">
          <label class="field"><span>Full name <i class="req">*</i></span><input id="agName" value="${esc(a.name)}"></label>
          <label class="field"><span>Email <i class="req">*</i></span><input id="agEmail" type="email" value="${esc(a.email)}"></label>
          <label class="field"><span>Phone</span><input id="agPhone" value="${esc(a.phone || '')}" placeholder="+91 …"></label>
          <label class="field"><span>Department</span><select id="agDept">${DEPARTMENTS.map(d => `<option ${a.department === d ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
          <label class="field"><span>Availability</span><select id="agStatus">${['online', 'away', 'offline'].map(s => `<option value="${s}" ${a.status === s ? 'selected' : ''}>${capitalize(s)}</option>`).join('')}</select></label>
          <label class="field"><span>Max. open tickets</span><input id="agMax" type="number" min="1" max="50" value="${a.maxLoad || 8}"></label>
        </div>
        <label class="field"><span>Skills <small class="muted">(comma separated)</small></span><input id="agSkills" value="${esc((a.skills || []).join(', '))}" placeholder="Billing, Refunds, API"></label>
        ${hasLogin ? `<p class="muted small"><i class="fa-solid fa-circle-check text-success"></i> This agent already has a login.</p>` : `
        <label class="field"><span>Login password <small class="muted">(optional – creates an agent account)</small></span><input id="agPassword" type="text" placeholder="Leave empty for no login"></label>`}
        <p class="form-error" id="agError"></p>
      </div>
      <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary">${agent ? 'Save changes' : 'Add agent'}</button></div>
    </form>`, { wide: true });

  $('#agentForm').addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('#agName').value.trim(), email = $('#agEmail').value.trim().toLowerCase();
    const err = $('#agError');
    if (name.length < 2) { err.textContent = 'Please enter the agent\'s name.'; return; }
    if (!isValidEmail(email)) { err.textContent = 'Please enter a valid email.'; return; }
    if (Store.find('agents', x => x.email.toLowerCase() === email && (!agent || x.id !== agent.id))) { err.textContent = 'Another agent already uses this email.'; return; }
    const saved = {
      ...(agent ? Store.get('agents', agent.id) : { id: uid('a'), createdAt: new Date().toISOString() }),
      name, email, phone: $('#agPhone').value.trim(), department: $('#agDept').value, status: $('#agStatus').value,
      maxLoad: Math.max(1, +$('#agMax').value || 8),
      skills: $('#agSkills').value.split(',').map(s => s.trim()).filter(Boolean)
    };
    const pw = $('#agPassword') ? $('#agPassword').value.trim() : '';
    if (pw && pw.length < 6) { err.textContent = 'Password must be at least 6 characters.'; return; }
    if (pw && Store.find('users', u => u.email.toLowerCase() === email)) { err.textContent = 'A user with this email already exists.'; return; }
    Store.put('agents', saved);
    if (pw) {
      const salt = Math.random().toString(36).slice(2, 12);
      Store.put('users', { id: uid('u'), name, email, role: 'agent', agentId: saved.id, title: 'Support Agent', company: Store.settings().companyName || '', phone: saved.phone, salt, passwordHash: await hashPassword(pw, salt), createdAt: new Date().toISOString() });
    }
    closeModal();
    toast(agent ? 'Agent updated' : `${name} added to the team`);
  });
}

/* =========================================================================
   REPORTS
   ========================================================================= */

const ReportView = { range: 30 };

Pages.reports = {
  title: 'Reports',
  subtitle: 'Ticket volume, resolution time, SLA and agent performance',
  roles: ['admin', 'agent'],

  render(el) {
    const range = ReportView.range;
    const since = Date.now() - range * DAY;
    const all = Store.all('tickets');
    const list = all.filter(t => new Date(t.createdAt) >= since);
    const resolvedIn = all.filter(t => t.resolvedAt && new Date(t.resolvedAt) >= since);
    const avgRes = avgHours(resolvedIn, 'createdAt', 'resolvedAt');
    const avgFrt = avgHours(list, 'createdAt', 'firstResponseAt');
    const slaMet = resolvedIn.filter(t => slaInfo(t).state === 'met').length;
    const slaPct = resolvedIn.length ? slaMet / resolvedIn.length * 100 : null;
    const csat = csatAverage(resolvedIn);
    const ratings = resolvedIn.filter(t => t.csat);

    // time buckets
    let buckets;
    if (range <= 30) {
      buckets = [...Array(range)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - range + 1 + i); const e = new Date(d); e.setDate(e.getDate() + 1); return { label: d.getDate() + '/' + (d.getMonth() + 1), from: d, to: e }; });
    } else if (range <= 90) {
      buckets = [...Array(13)].map((_, i) => { const e = new Date(); e.setHours(24, 0, 0, 0); e.setDate(e.getDate() - (12 - i) * 7); const d = new Date(e); d.setDate(d.getDate() - 7); return { label: d.getDate() + '/' + (d.getMonth() + 1), from: d, to: e }; });
    } else {
      buckets = [...Array(12)].map((_, i) => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); d.setMonth(d.getMonth() - 11 + i); const e = new Date(d); e.setMonth(e.getMonth() + 1); return { label: d.toLocaleDateString('en-IN', { month: 'short' }), from: d, to: e }; });
    }
    const inB = (iso, b) => iso && new Date(iso) >= b.from && new Date(iso) < b.to;

    const agentRows = Store.all('agents').map(a => ({ a, s: agentStats(a, list) })).sort((x, y) => y.s.resolved - x.s.resolved);

    el.innerHTML = `
      <div class="card toolbar-card">
        <div class="toolbar">
          <div class="seg" role="group" aria-label="Date range">
            ${[[7, '7 days'], [30, '30 days'], [90, '90 days'], [365, '12 months']].map(([v, l]) => `<button class="${range === v ? 'active' : ''}" data-range="${v}">${l}</button>`).join('')}
          </div>
          <div class="toolbar-right">
            <button class="btn btn-outline btn-sm" id="repCsv"><i class="fa-solid fa-file-csv"></i> Export CSV</button>
            <button class="btn btn-outline btn-sm" onclick="window.print()"><i class="fa-solid fa-print"></i> Print</button>
          </div>
        </div>
      </div>

      <div class="stats-grid">
        ${statCard('fa-inbox', 'Tickets created', list.length, `Last ${range === 365 ? '12 months' : range + ' days'}`, 'tone-primary')}
        ${statCard('fa-circle-check', 'Tickets resolved', resolvedIn.length, `${list.filter(isOpen).length} of the new ones still open`, 'tone-green')}
        ${statCard('fa-reply', 'Avg. first reply', hoursLabel(avgFrt), 'From creation to first answer', 'tone-blue')}
        ${statCard('fa-hourglass-end', 'Avg. resolution time', hoursLabel(avgRes), 'From creation to resolved', 'tone-orange')}
        ${statCard('fa-stopwatch', 'SLA compliance', slaPct == null ? '—' : Math.round(slaPct) + '%', `${slaMet} of ${resolvedIn.length} resolved on time`, slaPct != null && slaPct < 80 ? 'tone-red' : 'tone-green')}
        ${statCard('fa-star', 'CSAT score', csat ? csat.toFixed(1) + ' / 5' : '—', `${ratings.length} survey response(s)`, 'tone-yellow')}
      </div>

      <div class="dash-grid">
        <div class="card span-3">
          <div class="card-head"><h3>Created vs resolved</h3></div>
          ${Charts.columns(buckets.map(b => b.label), [
            { name: 'Created', color: '#7C3AED', values: buckets.map(b => all.filter(t => inB(t.createdAt, b)).length) },
            { name: 'Resolved', color: '#F472B6', values: buckets.map(b => all.filter(t => inB(t.resolvedAt, b)).length) }
          ], { height: 240, width: 1100 })}
        </div>

        <div class="card">
          <div class="card-head"><h3>Avg. resolution time by priority</h3></div>
          ${Charts.hbars(PRIORITIES.map(p => { const h = avgHours(resolvedIn.filter(t => t.priority === p), 'createdAt', 'resolvedAt'); return { label: PRIORITY_INFO[p].label, value: h || 0, display: hoursLabel(h) + ` <small class="muted">/ target ${slaHours(p).resolution}h</small>`, color: COLORS[p] }; }))}
        </div>
        <div class="card">
          <div class="card-head"><h3>Tickets by category</h3></div>
          ${Charts.hbars(CATEGORIES.map(c => ({ label: c, value: list.filter(t => t.category === c).length, color: '#8B5CF6' })).sort((a, b) => b.value - a.value))}
        </div>
        <div class="card">
          <div class="card-head"><h3>Tickets by channel</h3></div>
          ${Charts.donut(CHANNELS.map((c, i) => ({ label: c, value: list.filter(t => (t.channel || 'Web') === c).length, color: ['#7C3AED', '#2563EB', '#0891B2', '#DB2777'][i] })), { centerLabel: 'Tickets' })}
        </div>

        <div class="card">
          <div class="card-head"><h3>SLA compliance by priority</h3></div>
          <div class="rings">
            ${PRIORITIES.map(p => {
              const r = resolvedIn.filter(t => t.priority === p);
              const pct = r.length ? r.filter(t => slaInfo(t).state === 'met').length / r.length * 100 : 0;
              return `<div class="ring-item">${Charts.ring(pct, COLORS[p], PRIORITY_INFO[p].label)}<small class="muted">${r.length} resolved</small></div>`;
            }).join('')}
          </div>
        </div>
        <div class="card span-2">
          <div class="card-head"><h3>Customer satisfaction (CSAT)</h3></div>
          <div class="csat-summary">
            <div class="csat-big"><b>${csat ? csat.toFixed(1) : '—'}</b><div class="stars static">${[1, 2, 3, 4, 5].map(n => `<i class="fa-solid fa-star ${csat && n <= Math.round(csat) ? 'on' : ''}"></i>`).join('')}</div><small class="muted">${ratings.length} ratings</small></div>
            ${Charts.hbars([5, 4, 3, 2, 1].map(n => ({ label: n + ' ★', value: ratings.filter(t => t.csat.rating === n).length, color: n >= 4 ? '#22C55E' : n === 3 ? '#F59E0B' : '#EF4444' })))}
          </div>
        </div>

        <div class="card span-3">
          <div class="card-head"><h3>Agent performance report</h3><small class="muted">Tickets created in the selected period</small></div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Agent</th><th>Assigned</th><th>Resolved</th><th>Open now</th><th>Avg. first reply</th><th>Avg. resolution</th><th>SLA met</th><th>CSAT</th></tr></thead>
              <tbody>${agentRows.map(({ a, s }) => `
                <tr>
                  <td data-label="Agent"><span class="who">${avatar(a.name, 'xs')}<span><b>${esc(a.name)}</b><small class="muted">${esc(a.department)}</small></span></span></td>
                  <td data-label="Assigned">${s.assigned}</td>
                  <td data-label="Resolved"><b>${s.resolved}</b></td>
                  <td data-label="Open now">${s.open}</td>
                  <td data-label="Avg. first reply">${hoursLabel(s.firstResponse)}</td>
                  <td data-label="Avg. resolution">${hoursLabel(s.resolution)}</td>
                  <td data-label="SLA met">${s.slaMet == null ? '—' : `<span class="sla ${s.slaMet >= 80 ? 'sla-met' : 'sla-missed'}">${Math.round(s.slaMet)}%</span>`}</td>
                  <td data-label="CSAT">${s.csat ? `<span class="star-val"><i class="fa-solid fa-star"></i> ${s.csat.toFixed(1)}</span> <small class="muted">(${s.ratings})</small>` : '—'}</td>
                </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>`;

    $$('[data-range]', el).forEach(b => b.addEventListener('click', () => { ReportView.range = +b.dataset.range; renderPage({ keepScroll: true }); }));
    $('#repCsv').addEventListener('click', () => {
      const rows = [['Report period', `Last ${range} days`], [], ['Metric', 'Value'],
        ['Tickets created', list.length], ['Tickets resolved', resolvedIn.length],
        ['Average first reply (hours)', avgFrt == null ? '' : avgFrt.toFixed(2)],
        ['Average resolution (hours)', avgRes == null ? '' : avgRes.toFixed(2)],
        ['SLA compliance %', slaPct == null ? '' : slaPct.toFixed(1)], ['CSAT', csat ? csat.toFixed(2) : ''], [],
        ['Agent', 'Department', 'Assigned', 'Resolved', 'Open now', 'Avg first reply (h)', 'Avg resolution (h)', 'SLA met %', 'CSAT']];
      agentRows.forEach(({ a, s }) => rows.push([a.name, a.department, s.assigned, s.resolved, s.open,
        s.firstResponse == null ? '' : s.firstResponse.toFixed(2), s.resolution == null ? '' : s.resolution.toFixed(2),
        s.slaMet == null ? '' : s.slaMet.toFixed(0), s.csat ? s.csat.toFixed(2) : '']));
      downloadFile(`helpdesk-report-${new Date().toISOString().slice(0, 10)}.csv`, '﻿' + toCSV(rows), 'text/csv;charset=utf-8');
      toast('Report exported');
    });
  }
};

/* =========================================================================
   USER MANAGEMENT (admin)
   ========================================================================= */

Pages.users = {
  title: 'Users',
  subtitle: 'Accounts that can sign in to the helpdesk',
  roles: ['admin'],

  render(el) {
    const users = Store.all('users').slice().sort((a, b) => a.name.localeCompare(b.name));
    const me = Auth.user();
    const count = r => users.filter(u => u.role === r).length;
    el.innerHTML = `
      <div class="stats-grid four">
        ${statCard('fa-users', 'Total users', users.length, '', 'tone-primary')}
        ${statCard('fa-user-shield', 'Admins', count('admin'), '', 'tone-red')}
        ${statCard('fa-headset', 'Agents', count('agent'), '', 'tone-blue')}
        ${statCard('fa-user', 'Customers', count('customer'), '', 'tone-green')}
      </div>
      <div class="card">
        <div class="card-head"><h3>All users</h3><button class="btn btn-primary btn-sm" id="userAdd"><i class="fa-solid fa-user-plus"></i> Add user</button></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>User</th><th>Role</th><th>Company</th><th>Joined</th><th>Last sign in</th><th>Status</th><th class="col-actions"></th></tr></thead>
            <tbody>${users.map(u => `
              <tr>
                <td data-label="User"><span class="who">${avatar(u.name, 'sm')}<span><b>${esc(u.name)} ${u.id === me.id ? '<span class="you">You</span>' : ''}</b><small class="muted">${esc(u.email)}</small></span></span></td>
                <td data-label="Role">${u.id === me.id ? `<span class="role-tag ${u.role}">${capitalize(u.role)}</span>` : `
                  <select data-role="${u.id}" class="small-select">${['admin', 'agent', 'customer'].map(r => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${capitalize(r)}</option>`).join('')}</select>`}</td>
                <td data-label="Company">${esc(u.company || '—')}</td>
                <td data-label="Joined" class="nowrap">${formatDate(u.createdAt)}</td>
                <td data-label="Last sign in" class="nowrap muted">${u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Never'}</td>
                <td data-label="Status">${u.disabled ? '<span class="status s-closed">Disabled</span>' : '<span class="status s-resolved">Active</span>'}</td>
                <td class="col-actions"><div class="row-actions">
                  ${u.id === me.id ? '' : `
                  <button class="icon-btn sm" data-uspw="${u.id}" title="Reset password"><i class="fa-solid fa-key"></i></button>
                  <button class="icon-btn sm" data-ustoggle="${u.id}" title="${u.disabled ? 'Enable' : 'Disable'}"><i class="fa-solid ${u.disabled ? 'fa-user-check' : 'fa-user-slash'}"></i></button>
                  <button class="icon-btn sm danger" data-usdel="${u.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>`}
                </div></td>
              </tr>`).join('')}</tbody>
          </table>
        </div>
      </div>`;

    $$('[data-role]', el).forEach(sel => sel.addEventListener('change', () => {
      const u = Store.get('users', sel.dataset.role);
      const changes = { role: sel.value };
      if (sel.value === 'agent') {
        let ag = Store.find('agents', a => a.email.toLowerCase() === u.email.toLowerCase());
        if (!ag) {
          ag = { id: uid('a'), name: u.name, email: u.email, phone: u.phone || '', department: 'Customer Service', status: 'online', maxLoad: 8, skills: [], createdAt: new Date().toISOString() };
          Store.put('agents', ag);
        }
        changes.agentId = ag.id;
      }
      Store.put('users', { ...u, ...changes });
      toast(`${u.name} is now ${sel.value === 'admin' ? 'an admin' : 'a' + (sel.value === 'agent' ? 'n agent' : ' customer')}`);
    }));
    $$('[data-ustoggle]', el).forEach(b => b.addEventListener('click', () => {
      const u = Store.get('users', b.dataset.ustoggle);
      Store.put('users', { ...u, disabled: !u.disabled });
      toast(u.disabled ? `${u.name} enabled` : `${u.name} disabled`);
    }));
    $$('[data-usdel]', el).forEach(b => b.addEventListener('click', async () => {
      const u = Store.get('users', b.dataset.usdel);
      if (!await confirmDialog('Delete user', `Delete the account of ${u.name}? Their tickets will be kept.`)) return;
      Store.remove('users', u.id);
      toast('User deleted');
    }));
    $$('[data-uspw]', el).forEach(b => b.addEventListener('click', () => {
      const u = Store.get('users', b.dataset.uspw);
      openModal(`
        <form id="pwForm">
          <div class="modal-head"><h3>Reset password</h3><button type="button" class="icon-btn" data-close><i class="fa-solid fa-xmark"></i></button></div>
          <div class="modal-body"><p class="muted">Set a new password for <b>${esc(u.name)}</b>.</p>
            <label class="field"><span>New password</span><input id="newPw" type="text" placeholder="Min. 6 characters"></label><p class="form-error" id="pwErr"></p></div>
          <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary">Save password</button></div>
        </form>`);
      $('#pwForm').addEventListener('submit', async e => {
        e.preventDefault();
        const pw = $('#newPw').value.trim();
        if (pw.length < 6) { $('#pwErr').textContent = 'Password must be at least 6 characters.'; return; }
        const salt = Math.random().toString(36).slice(2, 12);
        Store.put('users', { ...Store.get('users', u.id), salt, passwordHash: await hashPassword(pw, salt) });
        closeModal();
        toast('Password updated');
      });
    }));
    $('#userAdd').addEventListener('click', userModal);
  }
};

function userModal() {
  openModal(`
    <form id="userForm">
      <div class="modal-head"><h3>Add user</h3><button type="button" class="icon-btn" data-close><i class="fa-solid fa-xmark"></i></button></div>
      <div class="modal-body">
        <div class="grid-2">
          <label class="field"><span>Full name <i class="req">*</i></span><input id="ufName"></label>
          <label class="field"><span>Email <i class="req">*</i></span><input id="ufEmail" type="email"></label>
          <label class="field"><span>Role</span><select id="ufRole"><option value="customer">Customer</option><option value="agent">Agent</option><option value="admin">Admin</option></select></label>
          <label class="field"><span>Password <i class="req">*</i></span><input id="ufPw" type="text" placeholder="Min. 6 characters"></label>
        </div>
        <label class="field"><span>Company</span><input id="ufCompany"></label>
        <p class="form-error" id="ufErr"></p>
      </div>
      <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary">Create user</button></div>
    </form>`, { wide: true });
  $('#userForm').addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('#ufName').value.trim(), email = $('#ufEmail').value.trim().toLowerCase(), pw = $('#ufPw').value.trim(), role = $('#ufRole').value;
    const err = $('#ufErr');
    if (name.length < 2) { err.textContent = 'Please enter a name.'; return; }
    if (!isValidEmail(email)) { err.textContent = 'Please enter a valid email.'; return; }
    if (Store.find('users', u => u.email.toLowerCase() === email)) { err.textContent = 'A user with this email already exists.'; return; }
    if (pw.length < 6) { err.textContent = 'Password must be at least 6 characters.'; return; }
    const salt = Math.random().toString(36).slice(2, 12);
    const user = { id: uid('u'), name, email, role, title: '', company: $('#ufCompany').value.trim(), phone: '', salt, passwordHash: await hashPassword(pw, salt), createdAt: new Date().toISOString() };
    if (role === 'agent') {
      let ag = Store.find('agents', a => a.email.toLowerCase() === email);
      if (!ag) { ag = { id: uid('a'), name, email, phone: '', department: 'Customer Service', status: 'online', maxLoad: 8, skills: [], createdAt: user.createdAt }; Store.put('agents', ag); }
      user.agentId = ag.id;
    }
    Store.put('users', user);
    closeModal();
    toast(`${name} added`);
  });
}

/* =========================================================================
   EMAIL LOG (simulated email notifications)
   ========================================================================= */

const EmailView = { selected: null, event: '' };

Pages.emails = {
  title: 'Email Log',
  subtitle: 'Simulated email notifications sent by the helpdesk',
  roles: ['admin', 'agent'],

  render(el) {
    const all = Store.all('emails').slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const events = [...new Set(all.map(m => m.event))];
    const list = all.filter(m => !EmailView.event || m.event === EmailView.event);
    const sel = list.find(m => m.id === EmailView.selected) || list[0];
    const enabled = Store.settings().emailNotifications !== false;

    el.innerHTML = `
      ${enabled ? '' : `<div class="notice warn"><i class="fa-solid fa-bell-slash"></i> Email notifications are turned off in SLA &amp; Settings.</div>`}
      <div class="card toolbar-card">
        <div class="toolbar">
          <div class="chips">
            <button class="chip-btn ${!EmailView.event ? 'active' : ''}" data-evt="">All <span>${all.length}</span></button>
            ${events.map(ev => `<button class="chip-btn ${EmailView.event === ev ? 'active' : ''}" data-evt="${esc(ev)}">${esc(ev)} <span>${all.filter(m => m.event === ev).length}</span></button>`).join('')}
          </div>
          ${Auth.isAdmin() && all.length ? `<div class="toolbar-right"><button class="btn btn-ghost btn-sm" id="mailClear"><i class="fa-solid fa-broom"></i> Clear log</button></div>` : ''}
        </div>
      </div>
      ${list.length ? `
      <div class="mail-layout">
        <div class="card mail-list">
          ${list.map(m => `
            <button class="mail-item ${sel && sel.id === m.id ? 'active' : ''}" data-mail="${m.id}">
              ${avatar(m.toName || m.to, 'sm')}
              <span><b>${esc(m.toName || m.to)}</b><small>${esc(truncate(m.subject, 60))}</small></span>
              <time>${timeAgo(m.createdAt)}</time>
            </button>`).join('')}
        </div>
        <div class="card mail-view">
          <div class="mail-head">
            <span class="chip"><i class="fa-solid fa-envelope"></i>${esc(sel.event)}</span>
            <h3>${esc(sel.subject)}</h3>
            <p class="muted small"><b>To:</b> ${esc(sel.toName || '')} &lt;${esc(sel.to)}&gt;<br><b>From:</b> ${esc(Store.settings().companyName || 'TicketHub Support')} &lt;${esc(Store.settings().supportEmail || 'support@tickethub.com')}&gt;<br><b>Sent:</b> ${formatDateTime(sel.createdAt)}</p>
          </div>
          <div class="mail-body">${escMultiline(sel.body)}</div>
          ${sel.ticketId && Store.get('tickets', sel.ticketId) ? `<a href="#ticket/${sel.ticketId}" class="btn btn-outline btn-sm"><i class="fa-solid fa-ticket"></i> Open ticket</a>` : ''}
        </div>
      </div>` : `<div class="card empty"><i class="fa-regular fa-envelope"></i><h3>No emails yet</h3><p>Emails are logged here when tickets are created, assigned, answered or resolved.</p></div>`}`;

    $$('[data-evt]', el).forEach(b => b.addEventListener('click', () => { EmailView.event = b.dataset.evt; EmailView.selected = null; renderPage({ keepScroll: true }); }));
    $$('[data-mail]', el).forEach(b => b.addEventListener('click', () => { EmailView.selected = b.dataset.mail; renderPage({ keepScroll: true }); }));
    const clear = $('#mailClear');
    if (clear) clear.addEventListener('click', async () => {
      if (!await confirmDialog('Clear email log', 'Remove every email from the log?', 'Clear log')) return;
      Store.all('emails').slice().forEach(m => Store.remove('emails', m.id));
      toast('Email log cleared');
    });
  }
};

/* =========================================================================
   SLA & SETTINGS (admin)
   ========================================================================= */

Pages['sla-settings'] = {
  title: 'SLA & Settings',
  subtitle: 'Response targets, notifications, ticket templates and data',
  roles: ['admin'],
  keepOnRemote: true,

  render(el) {
    const st = Store.settings();
    const sla = st.sla || SeedData.SLA;
    const templates = Store.all('templates');
    const cloud = Store.mode() === 'cloud';

    el.innerHTML = `
      <div class="settings-grid">
        <form class="card" id="slaForm">
          <div class="card-head"><h3><i class="fa-solid fa-stopwatch"></i> SLA policy</h3></div>
          <p class="muted small">How quickly each priority must get a first reply and be resolved (in hours).</p>
          <table class="table sla-table">
            <thead><tr><th>Priority</th><th>First reply (h)</th><th>Resolve within (h)</th></tr></thead>
            <tbody>${PRIORITIES.map(p => `
              <tr><td>${priorityBadge(p)}</td>
                <td><input type="number" min="0.5" step="0.5" data-sla="response.${p}" value="${sla.response[p]}"></td>
                <td><input type="number" min="1" step="1" data-sla="resolution.${p}" value="${sla.resolution[p]}"></td></tr>`).join('')}</tbody>
          </table>
          <label class="check"><input type="checkbox" id="slaRecalc" checked> Apply new targets to open tickets</label>
          <div class="form-actions left"><button class="btn btn-primary btn-sm"><i class="fa-solid fa-floppy-disk"></i> Save SLA policy</button></div>
        </form>

        <form class="card" id="generalForm">
          <div class="card-head"><h3><i class="fa-solid fa-sliders"></i> General</h3></div>
          <label class="field"><span>Helpdesk name</span><input id="setCompany" value="${esc(st.companyName || '')}"></label>
          <label class="field"><span>Support email (sender)</span><input id="setEmail" type="email" value="${esc(st.supportEmail || '')}"></label>
          <label class="switch"><input type="checkbox" id="setAuto" ${st.autoAssign !== false ? 'checked' : ''}><span></span> Auto-assign new tickets to the least busy agent</label>
          <label class="switch"><input type="checkbox" id="setMail" ${st.emailNotifications !== false ? 'checked' : ''}><span></span> Send email notifications (simulated)</label>
          <div class="form-actions left"><button class="btn btn-primary btn-sm"><i class="fa-solid fa-floppy-disk"></i> Save settings</button></div>
        </form>

        <div class="card">
          <div class="card-head"><h3><i class="fa-solid fa-file-lines"></i> Ticket templates</h3><button class="btn btn-outline btn-sm" id="tplAdd"><i class="fa-solid fa-plus"></i> Add</button></div>
          <ul class="tpl-list">
            ${templates.map(t => `
              <li><span><b>${esc(t.name)}</b><small>${esc(t.category)} · ${PRIORITY_INFO[t.priority].label}</small></span>
                <span class="row-actions"><button class="icon-btn sm" data-tpledit="${t.id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
                <button class="icon-btn sm danger" data-tpldel="${t.id}" title="Delete"><i class="fa-solid fa-trash"></i></button></span></li>`).join('') || '<li class="muted">No templates yet</li>'}
          </ul>
        </div>

        <div class="card">
          <div class="card-head"><h3><i class="fa-solid fa-database"></i> Data</h3></div>
          <p class="storage-mode"><span class="live-dot"></span> ${cloud ? '<b>Cloud database</b> – data is shared by everyone who opens this link and updates appear live.' : '<b>Browser storage</b> – data is kept in this browser (localStorage). Other tabs update live.'}</p>
          <p class="muted small">${Store.all('tickets').length} tickets · ${Store.all('messages').length} messages · ${Store.all('articles').length} articles · ${Store.all('users').length} users</p>
          <div class="form-actions left">
            <button class="btn btn-outline btn-sm" id="backupBtn"><i class="fa-solid fa-download"></i> Download JSON backup</button>
            ${cloud ? '' : `<button class="btn btn-ghost btn-sm text-danger" id="resetBtn"><i class="fa-solid fa-rotate"></i> Reset demo data</button>`}
          </div>
        </div>
      </div>`;

    $('#slaForm').addEventListener('submit', e => {
      e.preventDefault();
      const next = { response: { ...sla.response }, resolution: { ...sla.resolution } };
      let bad = false;
      $$('[data-sla]', el).forEach(inp => {
        const [kind, p] = inp.dataset.sla.split('.');
        const v = parseFloat(inp.value);
        if (!(v > 0)) bad = true; else next[kind][p] = v;
      });
      if (bad) { toast('Every SLA value must be greater than 0.', 'error'); return; }
      Store.put('settings', { ...Store.settings(), sla: next, updatedAt: new Date().toISOString() });
      if ($('#slaRecalc').checked) {
        Store.filter('tickets', isOpen).forEach(t => Store.put('tickets', { ...t, dueAt: new Date(new Date(t.createdAt).getTime() + next.resolution[t.priority] * HOUR).toISOString() }));
      }
      toast('SLA policy saved');
      renderPage({ keepScroll: true });
    });

    $('#generalForm').addEventListener('submit', e => {
      e.preventDefault();
      const email = $('#setEmail').value.trim();
      if (email && !isValidEmail(email)) { toast('Please enter a valid support email.', 'error'); return; }
      Store.put('settings', { ...Store.settings(), companyName: $('#setCompany').value.trim() || 'TicketHub Support', supportEmail: email, autoAssign: $('#setAuto').checked, emailNotifications: $('#setMail').checked, updatedAt: new Date().toISOString() });
      toast('Settings saved');
      renderPage({ keepScroll: true });
    });

    $('#tplAdd').addEventListener('click', () => templateModal());
    $$('[data-tpledit]', el).forEach(b => b.addEventListener('click', () => templateModal(Store.get('templates', b.dataset.tpledit))));
    $$('[data-tpldel]', el).forEach(b => b.addEventListener('click', async () => {
      const t = Store.get('templates', b.dataset.tpldel);
      if (!await confirmDialog('Delete template', `Delete the template "${t.name}"?`)) return;
      Store.remove('templates', t.id);
      toast('Template deleted');
      renderPage({ keepScroll: true });
    }));

    $('#backupBtn').addEventListener('click', () => {
      const data = Store.exportAll();
      data.users = data.users.map(({ passwordHash, salt, ...u }) => u);   // never export password hashes
      downloadFile(`tickethub-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');
      toast('Backup downloaded');
    });
    const reset = $('#resetBtn');
    if (reset) reset.addEventListener('click', async () => {
      if (!await confirmDialog('Reset demo data', 'All tickets, users and changes in this browser will be replaced with the sample data. Continue?', 'Reset data')) return;
      await Store.resetLocal();
      Auth.logout();
      showAuth();
      toast('Demo data restored. Please sign in again.', 'info');
    });
  }
};

function templateModal(tpl) {
  const t = tpl || { name: '', subject: '', description: '', category: 'General', priority: 'medium' };
  openModal(`
    <form id="tplForm">
      <div class="modal-head"><h3>${tpl ? 'Edit template' : 'New template'}</h3><button type="button" class="icon-btn" data-close><i class="fa-solid fa-xmark"></i></button></div>
      <div class="modal-body">
        <label class="field"><span>Template name <i class="req">*</i></span><input id="tpName" value="${esc(t.name)}"></label>
        <div class="grid-2">
          <label class="field"><span>Category</span><select id="tpCat">${CATEGORIES.map(c => `<option ${t.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
          <label class="field"><span>Priority</span><select id="tpPri">${PRIORITIES.map(p => `<option value="${p}" ${t.priority === p ? 'selected' : ''}>${PRIORITY_INFO[p].label}</option>`).join('')}</select></label>
        </div>
        <label class="field"><span>Subject</span><input id="tpSubject" value="${esc(t.subject)}"></label>
        <label class="field"><span>Description</span><textarea id="tpDesc" rows="6">${esc(t.description)}</textarea></label>
        <p class="form-error" id="tpErr"></p>
      </div>
      <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary">Save template</button></div>
    </form>`, { wide: true });
  $('#tplForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#tpName').value.trim();
    if (name.length < 3) { $('#tpErr').textContent = 'Please enter a template name.'; return; }
    Store.put('templates', { ...(tpl || { id: uid('tp'), createdAt: new Date().toISOString() }), name, category: $('#tpCat').value, priority: $('#tpPri').value, subject: $('#tpSubject').value, description: $('#tpDesc').value });
    closeModal();
    toast('Template saved');
    renderPage({ keepScroll: true });
  });
}

/* =========================================================================
   PROFILE
   ========================================================================= */

Pages.profile = {
  title: 'My Profile',
  subtitle: 'Your account details and password',
  keepOnRemote: true,

  render(el) {
    const u = Auth.user();
    const agent = Auth.agent();
    const stats = agent ? agentStats(agent) : null;
    const mine = visibleTickets();
    el.innerHTML = `
      <div class="profile-layout">
        <div class="card profile-card">
          ${avatar(u.name, 'xl')}
          <h2>${esc(u.name)}</h2>
          <p class="muted">${esc(u.title || '')}${u.title && u.company ? ' · ' : ''}${esc(u.company || '')}</p>
          <span class="role-tag ${u.role}">${capitalize(u.role)}</span>
          <div class="profile-stats">
            ${stats ? `<div><b>${stats.open}</b><small>Open</small></div><div><b>${stats.resolved}</b><small>Resolved</small></div><div><b>${stats.csat ? stats.csat.toFixed(1) : '—'}</b><small>CSAT</small></div>`
                    : `<div><b>${mine.length}</b><small>Tickets</small></div><div><b>${mine.filter(isOpen).length}</b><small>Open</small></div><div><b>${formatDate(u.createdAt)}</b><small>Member since</small></div>`}
          </div>
          ${agent ? `<label class="field"><span>My availability</span><select id="myPresence">${['online', 'away', 'offline'].map(s => `<option value="${s}" ${agent.status === s ? 'selected' : ''}>${capitalize(s)}</option>`).join('')}</select></label>` : ''}
        </div>

        <div class="profile-forms">
          <form class="card" id="profileForm">
            <div class="card-head"><h3>Personal details</h3></div>
            <div class="grid-2">
              <label class="field"><span>Full name</span><input id="pfName" value="${esc(u.name)}"></label>
              <label class="field"><span>Email</span><input value="${esc(u.email)}" disabled></label>
              <label class="field"><span>Job title</span><input id="pfTitle" value="${esc(u.title || '')}"></label>
              <label class="field"><span>Company</span><input id="pfCompany" value="${esc(u.company || '')}"></label>
              <label class="field"><span>Phone</span><input id="pfPhone" value="${esc(u.phone || '')}"></label>
            </div>
            <div class="form-actions left"><button class="btn btn-primary btn-sm"><i class="fa-solid fa-floppy-disk"></i> Save profile</button></div>
          </form>
          <form class="card" id="passwordForm">
            <div class="card-head"><h3>Change password</h3></div>
            <div class="grid-3">
              <label class="field"><span>Current password</span><input type="password" id="pwOld" autocomplete="current-password"></label>
              <label class="field"><span>New password</span><input type="password" id="pwNew" autocomplete="new-password"></label>
              <label class="field"><span>Confirm new password</span><input type="password" id="pwConfirm" autocomplete="new-password"></label>
            </div>
            <p class="form-error" id="pwError"></p>
            <div class="form-actions left"><button class="btn btn-outline btn-sm"><i class="fa-solid fa-key"></i> Update password</button></div>
          </form>
        </div>
      </div>`;

    const pres = $('#myPresence');
    if (pres) pres.addEventListener('change', () => { Store.put('agents', { ...Auth.agent(), status: pres.value }); toast(`You are now ${pres.value}`); renderPage({ keepScroll: true }); });

    $('#profileForm').addEventListener('submit', e => {
      e.preventDefault();
      const name = $('#pfName').value.trim();
      if (name.length < 2) { toast('Please enter your name.', 'error'); return; }
      const cur = Auth.user();
      Store.put('users', { ...cur, name, title: $('#pfTitle').value.trim(), company: $('#pfCompany').value.trim(), phone: $('#pfPhone').value.trim() });
      if (agent) Store.put('agents', { ...Auth.agent(), name, phone: $('#pfPhone').value.trim() || Auth.agent().phone });
      toast('Profile saved');
      renderPage({ keepScroll: true });
    });

    $('#passwordForm').addEventListener('submit', async e => {
      e.preventDefault();
      const err = $('#pwError');
      const nw = $('#pwNew').value;
      if (nw.length < 6) { err.textContent = 'New password must be at least 6 characters.'; return; }
      if (nw !== $('#pwConfirm').value) { err.textContent = 'New passwords do not match.'; return; }
      try {
        await Auth.changePassword($('#pwOld').value, nw);
        err.textContent = '';
        e.target.reset();
        toast('Password updated');
      } catch (ex) { err.textContent = ex.message; }
    });
  }
};
