/* =========================================================================
   TicketHub – tickets.js
   Ticket List, Create / Edit Ticket and Ticket Detail pages.
   ========================================================================= */

const TicketList = {
  status: 'all', priority: '', category: '', assignee: '', sort: 'updated', page: 1, q: '',
  perPage: 10,
  selected: new Set()
};

/* =========================================================================
   TICKET LIST
   ========================================================================= */

function filteredTickets() {
  const s = TicketList;
  const me = Auth.agent();
  let list = visibleTickets().slice();

  if (s.status === 'open') list = list.filter(isOpen);
  else if (s.status === 'mine') list = list.filter(t => me && t.assigneeId === me.id && isOpen(t));
  else if (s.status === 'unassigned') list = list.filter(t => !t.assigneeId && isOpen(t));
  else if (s.status === 'overdue') list = list.filter(t => slaInfo(t).state === 'breached');
  else if (s.status !== 'all') list = list.filter(t => t.status === s.status);

  if (s.priority) list = list.filter(t => t.priority === s.priority);
  if (s.category) list = list.filter(t => t.category === s.category);
  if (s.assignee) list = list.filter(t => s.assignee === 'none' ? !t.assigneeId : t.assigneeId === s.assignee);
  if (s.q) {
    const q = s.q.toLowerCase().replace(/^#/, '');
    list = list.filter(t => [t.number, t.subject, t.description, t.requesterName, t.requesterEmail, t.category, agentName(t.assigneeId)]
      .join(' ').toLowerCase().includes(q));
  }

  const pRank = { critical: 0, high: 1, medium: 2, low: 3 };
  const sorters = {
    updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
    priority: (a, b) => pRank[a.priority] - pRank[b.priority] || b.createdAt.localeCompare(a.createdAt),
    due: (a, b) => (isOpen(b) - isOpen(a)) || (a.dueAt || '').localeCompare(b.dueAt || '')
  };
  return list.sort(sorters[s.sort] || sorters.updated);
}

Pages.tickets = {
  title: () => Auth.isCustomer() ? 'My Tickets' : 'Tickets',
  subtitle: () => Auth.isCustomer() ? 'Follow the progress of your support requests' : 'Search, filter and manage every support ticket',

  render(el, params, query) {
    const s = TicketList;
    if (query.q !== undefined) { s.q = query.q; s.page = 1; }
    if (query.status) { s.status = query.status; s.page = 1; }
    if (query.q !== undefined || query.status) history.replaceState(null, '', '#tickets');

    const staff = Auth.isStaff();
    const all = visibleTickets();
    const me = Auth.agent();
    const tabs = [
      ['all', 'All', all.length],
      ['open', 'Open', all.filter(isOpen).length],
      ...(me ? [['mine', 'My queue', all.filter(t => t.assigneeId === me.id && isOpen(t)).length]] : []),
      ...(staff ? [['unassigned', 'Unassigned', all.filter(t => !t.assigneeId && isOpen(t)).length]] : []),
      ...STATUSES.map(st => [st, STATUS_INFO[st].label, all.filter(t => t.status === st).length]),
      ...(staff ? [['overdue', 'Overdue', all.filter(t => slaInfo(t).state === 'breached').length]] : [])
    ];

    el.innerHTML = `
      <div class="tabs-scroll">
        <div class="status-tabs">
          ${tabs.map(([key, label, n]) => `<button class="stab ${s.status === key ? 'active' : ''} ${key === 'overdue' && n ? 'warn' : ''}" data-status="${key}">${label}<span>${n}</span></button>`).join('')}
        </div>
      </div>

      <div class="card">
        <div class="toolbar">
          <div class="search-box">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input type="search" id="tkSearch" placeholder="Search tickets…" value="${esc(s.q)}">
          </div>
          <select id="tkPriority" aria-label="Filter by priority">
            <option value="">All priorities</option>
            ${PRIORITIES.map(p => `<option value="${p}" ${s.priority === p ? 'selected' : ''}>${PRIORITY_INFO[p].label}</option>`).join('')}
          </select>
          <select id="tkCategory" aria-label="Filter by category">
            <option value="">All categories</option>
            ${CATEGORIES.map(c => `<option ${s.category === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
          ${staff ? `<select id="tkAssignee" aria-label="Filter by assignee">
            <option value="">All agents</option>
            <option value="none" ${s.assignee === 'none' ? 'selected' : ''}>Unassigned</option>
            ${Store.all('agents').map(a => `<option value="${a.id}" ${s.assignee === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
          </select>` : ''}
          <select id="tkSort" aria-label="Sort">
            <option value="updated" ${s.sort === 'updated' ? 'selected' : ''}>Recently updated</option>
            <option value="newest" ${s.sort === 'newest' ? 'selected' : ''}>Newest first</option>
            <option value="oldest" ${s.sort === 'oldest' ? 'selected' : ''}>Oldest first</option>
            <option value="priority" ${s.sort === 'priority' ? 'selected' : ''}>Priority</option>
            <option value="due" ${s.sort === 'due' ? 'selected' : ''}>SLA due date</option>
          </select>
          <div class="toolbar-right">
            ${(s.q || s.priority || s.category || s.assignee) ? `<button class="btn btn-ghost btn-sm" id="tkClear"><i class="fa-solid fa-xmark"></i> Clear</button>` : ''}
            <button class="btn btn-outline btn-sm" id="tkExport"><i class="fa-solid fa-file-csv"></i> Export CSV</button>
          </div>
        </div>
        <div class="bulk-bar hidden" id="bulkBar"></div>
        <div id="tkTable"></div>
      </div>`;

    this.renderTable();
    this.bind(el);
  },

  renderTable() {
    const s = TicketList;
    const staff = Auth.isStaff();
    const list = filteredTickets();
    const pages = Math.max(1, Math.ceil(list.length / s.perPage));
    if (s.page > pages) s.page = pages;
    const rows = list.slice((s.page - 1) * s.perPage, s.page * s.perPage);
    // forget selections that are no longer visible
    s.selected.forEach(id => { if (!list.some(t => t.id === id)) s.selected.delete(id); });

    const box = $('#tkTable');
    if (!list.length) {
      box.innerHTML = `<div class="empty">
        <i class="fa-solid fa-inbox"></i>
        <h3>No tickets found</h3>
        <p>${visibleTickets().length ? 'Try changing the filters or the search text.' : 'Tickets you create will show up here.'}</p>
        <a href="#create-ticket" class="btn btn-primary"><i class="fa-solid fa-plus"></i> Create ticket</a>
      </div>`;
      this.renderBulk();
      return;
    }

    box.innerHTML = `
      <div class="table-wrap">
        <table class="table tickets-table">
          <thead><tr>
            ${staff ? `<th class="col-check"><input type="checkbox" id="tkAll" aria-label="Select all" ${rows.every(r => s.selected.has(r.id)) ? 'checked' : ''}></th>` : ''}
            <th>Ticket</th><th>Priority</th><th>Status</th><th>Assigned to</th>${staff ? '<th>SLA</th>' : '<th>Updated</th>'}<th class="col-actions"></th>
          </tr></thead>
          <tbody>
            ${rows.map(t => `
              <tr data-open="${t.id}" class="${s.selected.has(t.id) ? 'selected' : ''}">
                ${staff ? `<td class="col-check"><input type="checkbox" data-select="${t.id}" ${s.selected.has(t.id) ? 'checked' : ''} aria-label="Select ticket ${t.number}"></td>` : ''}
                <td class="col-ticket" data-label="Ticket">
                  <div class="tk-cell">
                    <span class="cat-icon" title="${esc(t.category)}"><i class="fa-solid ${categoryIcon(t.category)}"></i></span>
                    <div>
                      <a href="#ticket/${t.id}" class="tk-subject"><span class="tk-num">#${t.number}</span> ${esc(t.subject)}</a>
                      <small>${esc(t.requesterName)} · ${esc(t.category)} · updated ${timeAgo(t.updatedAt)}</small>
                    </div>
                  </div>
                </td>
                <td data-label="Priority">${priorityBadge(t.priority)}</td>
                <td data-label="Status">${statusBadge(t.status)}</td>
                <td data-label="Assigned to">${t.assigneeId ? `<span class="who">${avatar(agentName(t.assigneeId), 'xs')}${esc(agentName(t.assigneeId))}</span>` : '<span class="muted">Unassigned</span>'}</td>
                ${staff ? `<td data-label="SLA">${slaBadge(t)}</td>` : ''}
                ${staff ? '' : `<td data-label="Updated" class="nowrap muted">${timeAgo(t.updatedAt)}</td>`}
                <td class="col-actions">
                  <div class="row-actions">
                    <a href="#ticket/${t.id}" class="icon-btn sm" title="View"><i class="fa-solid fa-eye"></i></a>
                    ${canEditTicket(t) ? `<a href="#edit-ticket/${t.id}" class="icon-btn sm" title="Edit"><i class="fa-solid fa-pen"></i></a>` : ''}
                    ${canDeleteTicket(t) ? `<button class="icon-btn sm danger" data-delete="${t.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>` : ''}
                  </div>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="pager">
        <span class="muted">Showing ${(s.page - 1) * s.perPage + 1}–${Math.min(s.page * s.perPage, list.length)} of ${list.length} tickets</span>
        <div class="pager-btns">
          <button class="icon-btn sm" data-page-go="${s.page - 1}" ${s.page === 1 ? 'disabled' : ''} aria-label="Previous page"><i class="fa-solid fa-chevron-left"></i></button>
          ${Array.from({ length: pages }, (_, i) => `<button class="pg ${i + 1 === s.page ? 'active' : ''}" data-page-go="${i + 1}">${i + 1}</button>`).join('')}
          <button class="icon-btn sm" data-page-go="${s.page + 1}" ${s.page === pages ? 'disabled' : ''} aria-label="Next page"><i class="fa-solid fa-chevron-right"></i></button>
        </div>
      </div>`;
    this.renderBulk();
  },

  renderBulk() {
    const bar = $('#bulkBar');
    if (!bar) return;
    const n = TicketList.selected.size;
    bar.classList.toggle('hidden', n === 0);
    if (!n) { bar.innerHTML = ''; return; }
    bar.innerHTML = `
      <b>${n} selected</b>
      <select id="bulkStatus"><option value="">Change status…</option>${STATUSES.map(s => `<option value="${s}">${STATUS_INFO[s].label}</option>`).join('')}</select>
      <select id="bulkAssign"><option value="">Assign to…</option><option value="none">Unassigned</option>${Store.all('agents').map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>
      ${Auth.isAdmin() ? `<button class="btn btn-danger btn-sm" id="bulkDelete"><i class="fa-solid fa-trash"></i> Delete</button>` : ''}
      <button class="link-btn" id="bulkClear">Clear selection</button>`;

    $('#bulkStatus').addEventListener('change', e => {
      const st = e.target.value; if (!st) return;
      TicketList.selected.forEach(id => { const t = Store.get('tickets', id); if (t && t.status !== st) updateTicket(t, { status: st }); });
      toast(`${n} ticket(s) moved to ${STATUS_INFO[st].label}`);
      TicketList.selected.clear();
    });
    $('#bulkAssign').addEventListener('change', e => {
      const val = e.target.value; if (!val) return;
      const agentId = val === 'none' ? null : val;
      TicketList.selected.forEach(id => { const t = Store.get('tickets', id); if (t && t.assigneeId !== agentId) updateTicket(t, { assigneeId: agentId }); });
      toast(agentId ? `${n} ticket(s) assigned to ${agentName(agentId)}` : `${n} ticket(s) unassigned`);
      TicketList.selected.clear();
    });
    const del = $('#bulkDelete');
    if (del) del.addEventListener('click', async () => {
      if (!await confirmDialog('Delete tickets', `Delete ${n} selected ticket(s) and their conversations? This cannot be undone.`)) return;
      TicketList.selected.forEach(id => deleteTicket(id));
      TicketList.selected.clear();
      toast(`${n} ticket(s) deleted`);
    });
    $('#bulkClear').addEventListener('click', () => { TicketList.selected.clear(); this.renderTable(); });
  },

  bind(el) {
    const s = TicketList;
    const refresh = () => { s.page = 1; this.renderTable(); };
    el.querySelectorAll('[data-status]').forEach(b => b.addEventListener('click', () => { s.status = b.dataset.status; s.page = 1; renderPage({ keepScroll: true }); }));
    $('#tkSearch').addEventListener('input', debounce(e => { s.q = e.target.value.trim(); refresh(); }, 180));
    $('#tkPriority').addEventListener('change', e => { s.priority = e.target.value; renderPage({ keepScroll: true }); });
    $('#tkCategory').addEventListener('change', e => { s.category = e.target.value; renderPage({ keepScroll: true }); });
    if ($('#tkAssignee')) $('#tkAssignee').addEventListener('change', e => { s.assignee = e.target.value; renderPage({ keepScroll: true }); });
    $('#tkSort').addEventListener('change', e => { s.sort = e.target.value; refresh(); });
    if ($('#tkClear')) $('#tkClear').addEventListener('click', () => { Object.assign(s, { q: '', priority: '', category: '', assignee: '', page: 1 }); renderPage({ keepScroll: true }); });
    $('#tkExport').addEventListener('click', exportTicketsCSV);

    // table events (delegated so they survive re-rendering the table)
    const table = $('#tkTable');
    table.addEventListener('click', async e => {
      const go = e.target.closest('[data-page-go]');
      if (go && !go.disabled) { s.page = +go.dataset.pageGo; this.renderTable(); return; }
      const del = e.target.closest('[data-delete]');
      if (del) {
        const t = Store.get('tickets', del.dataset.delete);
        if (t && await confirmDialog('Delete ticket', `Delete ticket #${t.number} "${t.subject}"? This cannot be undone.`)) {
          deleteTicket(t.id);
          toast(`Ticket #${t.number} deleted`);
        }
        return;
      }
      if (e.target.closest('a, button, input, select')) return;
      const row = e.target.closest('[data-open]');
      if (row) navigate('#ticket/' + row.dataset.open);
    });
    table.addEventListener('change', e => {
      if (e.target.id === 'tkAll') {
        $$('[data-select]', table).forEach(cb => { cb.checked = e.target.checked; e.target.checked ? s.selected.add(cb.dataset.select) : s.selected.delete(cb.dataset.select); });
        this.renderTable();
      } else if (e.target.dataset.select) {
        e.target.checked ? s.selected.add(e.target.dataset.select) : s.selected.delete(e.target.dataset.select);
        e.target.closest('tr').classList.toggle('selected', e.target.checked);
        this.renderBulk();
      }
    });
  }
};

function canEditTicket(t) {
  if (Auth.isStaff()) return true;
  return Auth.isCustomer() && t.status === 'new' && canSeeTicket(t);
}

function canDeleteTicket(t) {
  if (Auth.isAdmin()) return true;
  return Auth.isCustomer() && t.status === 'new' && !t.assigneeId && canSeeTicket(t);
}

function deleteTicket(id) {
  Store.filter('messages', m => m.ticketId === id).forEach(m => Store.remove('messages', m.id));
  Store.remove('tickets', id);
}

function exportTicketsCSV() {
  const list = filteredTickets();
  const rows = [['Ticket #', 'Subject', 'Category', 'Priority', 'Status', 'Requester', 'Requester email', 'Assigned to', 'Channel', 'Created', 'Updated', 'Resolved', 'SLA', 'CSAT']];
  list.forEach(t => rows.push([t.number, t.subject, t.category, PRIORITY_INFO[t.priority].label, STATUS_INFO[t.status].label,
    t.requesterName, t.requesterEmail, t.assigneeId ? agentName(t.assigneeId) : '', t.channel || 'Web',
    formatDateTime(t.createdAt), formatDateTime(t.updatedAt), t.resolvedAt ? formatDateTime(t.resolvedAt) : '',
    slaInfo(t).text, t.csat ? t.csat.rating : '']));
  downloadFile(`tickets-${new Date().toISOString().slice(0, 10)}.csv`, '﻿' + toCSV(rows), 'text/csv;charset=utf-8');
  toast(`Exported ${list.length} tickets`);
}

/* =========================================================================
   CREATE / EDIT TICKET
   ========================================================================= */

function ticketForm(el, ticket) {
  const staff = Auth.isStaff();
  const user = Auth.user();
  const editing = !!ticket;
  const t = ticket || { subject: '', description: '', category: 'Technical', priority: 'medium', channel: 'Web', assigneeId: '', requesterName: staff ? '' : user.name, requesterEmail: staff ? '' : user.email, tags: [] };
  const templates = Store.all('templates');

  el.innerHTML = `
    <div class="form-layout">
      <form class="card form-card" id="ticketForm" novalidate>
        <div class="card-head">
          <h3>${editing ? `Edit ticket <span class="muted">#${t.number}</span>` : 'New support ticket'}</h3>
          ${!editing && templates.length ? `
            <div class="template-pick">
              <i class="fa-solid fa-file-lines"></i>
              <select id="tfTemplate" aria-label="Use a template">
                <option value="">Start from a template…</option>
                ${templates.map(tp => `<option value="${tp.id}">${esc(tp.name)}</option>`).join('')}
              </select>
            </div>` : ''}
        </div>

        ${staff ? `
        <div class="grid-2">
          <label class="field"><span>Requester name <i class="req">*</i></span><input id="tfReqName" value="${esc(t.requesterName)}" placeholder="Customer name" list="customerNames"></label>
          <label class="field"><span>Requester email <i class="req">*</i></span><input id="tfReqEmail" type="email" value="${esc(t.requesterEmail)}" placeholder="customer@email.com"></label>
        </div>
        <datalist id="customerNames">${uniqueRequesters().map(r => `<option value="${esc(r.name)}">`).join('')}</datalist>` : ''}

        <label class="field">
          <span>Subject <i class="req">*</i></span>
          <input id="tfSubject" maxlength="120" value="${esc(t.subject)}" placeholder="Short summary of the issue">
          <small class="field-hint"><span id="subjCount">${t.subject.length}</span>/120</small>
        </label>

        <div id="kbSuggest" class="kb-suggest hidden"></div>

        <label class="field">
          <span>Description <i class="req">*</i></span>
          <textarea id="tfDescription" rows="7" placeholder="Describe the problem, the steps you tried and any error message you saw">${esc(t.description)}</textarea>
        </label>

        <div class="grid-3">
          <label class="field"><span>Category</span>
            <select id="tfCategory">${CATEGORIES.map(c => `<option ${t.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
          </label>
          <div class="field"><span>Priority</span>
            <div class="priority-pick" id="tfPriority" role="radiogroup">
              ${PRIORITIES.map(p => `<label class="pp pp-${p}"><input type="radio" name="priority" value="${p}" ${t.priority === p ? 'checked' : ''}><span>${PRIORITY_INFO[p].label}</span></label>`).join('')}
            </div>
          </div>
          ${staff ? `<label class="field"><span>Channel</span>
            <select id="tfChannel">${CHANNELS.map(c => `<option ${t.channel === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
          </label>` : ''}
        </div>

        ${staff ? `
        <div class="grid-2">
          <label class="field"><span>Assign to</span>
            <select id="tfAssignee">
              ${editing ? '' : '<option value="auto">Auto-assign (least busy agent)</option>'}
              <option value="" ${editing && !t.assigneeId ? 'selected' : ''}>Unassigned</option>
              ${Store.all('agents').map(a => `<option value="${a.id}" ${t.assigneeId === a.id ? 'selected' : ''}>${esc(a.name)} – ${esc(a.department)} (${agentWorkload(a.id)} open)</option>`).join('')}
            </select>
          </label>
          ${editing ? `<label class="field"><span>Status</span>
            <select id="tfStatus">${STATUSES.map(s => `<option value="${s}" ${t.status === s ? 'selected' : ''}>${STATUS_INFO[s].label}</option>`).join('')}</select>
          </label>` : `<div class="field"><span>Suggested agent</span><div class="suggest-agent" id="tfSuggest"></div></div>`}
        </div>` : ''}

        <div class="sla-preview" id="slaPreview"></div>
        <p class="form-error" id="tfError" role="alert"></p>

        <div class="form-actions">
          <a href="${editing ? '#ticket/' + t.id : '#tickets'}" class="btn btn-ghost">Cancel</a>
          <button type="submit" class="btn btn-primary"><i class="fa-solid ${editing ? 'fa-floppy-disk' : 'fa-paper-plane'}"></i> ${editing ? 'Save changes' : 'Submit ticket'}</button>
        </div>
      </form>

      <aside class="form-side">
        <div class="card tip-card">
          <h4><i class="fa-solid fa-lightbulb"></i> Tips for a faster answer</h4>
          <ul>
            <li>Use a clear subject, e.g. "Invoice #2041 shows wrong amount".</li>
            <li>Mention the steps to reproduce the problem.</li>
            <li>Include the exact error message.</li>
            <li>Choose <b>Critical</b> only when work has completely stopped.</li>
          </ul>
        </div>
        <div class="card">
          <h4>Response targets</h4>
          <table class="mini-table">
            <tr><th></th><th>First reply</th><th>Resolve</th></tr>
            ${PRIORITIES.map(p => `<tr><td>${priorityBadge(p)}</td><td>${slaHours(p).response} h</td><td>${slaHours(p).resolution} h</td></tr>`).join('')}
          </table>
        </div>
      </aside>
    </div>`;

  const form = $('#ticketForm');
  const getPriority = () => (form.querySelector('input[name=priority]:checked') || {}).value || 'medium';

  const updatePreview = () => {
    const p = getPriority();
    const h = slaHours(p);
    $('#slaPreview').innerHTML = `<i class="fa-solid fa-stopwatch"></i> <span><b>${PRIORITY_INFO[p].label}</b> priority: first reply within <b>${h.response} h</b>, resolution target <b>${h.resolution} h</b>${editing ? '' : ` (by ${formatDateTime(new Date(Date.now() + h.resolution * HOUR).toISOString())})`}.</span>`;
    const sug = $('#tfSuggest');
    if (sug) {
      const a = suggestAgent($('#tfCategory').value);
      sug.innerHTML = a ? `${avatar(a.name, 'xs')} <b>${esc(a.name)}</b> <small class="muted">${esc(a.department)} · ${agentWorkload(a.id)} open</small>` : '<span class="muted">No agent available</span>';
    }
  };

  const suggestArticles = debounce(() => {
    const words = $('#tfSubject').value.toLowerCase().split(/\W+/).filter(w => w.length > 3);
    const box = $('#kbSuggest');
    if (!words.length || editing) { box.classList.add('hidden'); return; }
    const hits = Store.all('articles')
      .map(a => ({ a, score: words.filter(w => (a.title + ' ' + a.content).toLowerCase().includes(w)).length }))
      .filter(x => x.score > 0).sort((x, y) => y.score - x.score).slice(0, 3);
    box.classList.toggle('hidden', !hits.length);
    box.innerHTML = `<p><i class="fa-solid fa-book-open"></i> These articles might answer your question:</p>
      ${hits.map(h => `<a href="#knowledge-base/${h.a.id}" target="_blank" rel="noopener">${esc(h.a.title)}</a>`).join('')}`;
  }, 300);

  form.addEventListener('change', updatePreview);
  $('#tfSubject').addEventListener('input', e => { $('#subjCount').textContent = e.target.value.length; suggestArticles(); });
  updatePreview();

  const tpl = $('#tfTemplate');
  if (tpl) tpl.addEventListener('change', () => {
    const tp = Store.get('templates', tpl.value);
    if (!tp) return;
    $('#tfSubject').value = tp.subject;
    $('#subjCount').textContent = tp.subject.length;
    $('#tfDescription').value = tp.description;
    $('#tfCategory').value = tp.category;
    const radio = form.querySelector(`input[name=priority][value=${tp.priority}]`);
    if (radio) radio.checked = true;
    updatePreview();
    $('#tfSubject').focus();
    toast(`Template "${tp.name}" applied`, 'info');
  });

  if (staff) {
    // fill email when an existing customer name is picked
    $('#tfReqName').addEventListener('change', e => {
      const match = uniqueRequesters().find(r => r.name === e.target.value);
      if (match && !$('#tfReqEmail').value) $('#tfReqEmail').value = match.email;
    });
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const err = $('#tfError');
    const data = {
      subject: $('#tfSubject').value.trim(),
      description: $('#tfDescription').value.trim(),
      category: $('#tfCategory').value,
      priority: getPriority()
    };
    if (staff) {
      data.requesterName = $('#tfReqName').value.trim();
      data.requesterEmail = $('#tfReqEmail').value.trim().toLowerCase();
      data.channel = $('#tfChannel').value;
    }
    if (data.subject.length < 5) { err.textContent = 'Please enter a subject (at least 5 characters).'; $('#tfSubject').focus(); return; }
    if (data.description.length < 10) { err.textContent = 'Please describe the issue (at least 10 characters).'; $('#tfDescription').focus(); return; }
    if (staff && data.requesterName.length < 2) { err.textContent = 'Please enter the requester\'s name.'; $('#tfReqName').focus(); return; }
    if (staff && !isValidEmail(data.requesterEmail)) { err.textContent = 'Please enter a valid requester email.'; $('#tfReqEmail').focus(); return; }
    err.textContent = '';

    if (editing) {
      const changes = { ...data };
      if (staff) {
        changes.assigneeId = $('#tfAssignee').value || null;
        changes.status = $('#tfStatus').value;
      }
      const fresh = Store.get('tickets', t.id) || t;
      const saved = updateTicket(fresh, changes);
      if (fresh.subject !== data.subject || fresh.description !== data.description) logActivity(saved, 'edited', `Ticket #${saved.number} details were edited`);
      toast(`Ticket #${saved.number} updated`);
      navigate('#ticket/' + saved.id);
    } else {
      const saved = createTicket(data, staff ? $('#tfAssignee').value : 'auto');
      toast(`Ticket #${saved.number} created`);
      navigate('#ticket/' + saved.id);
    }
  });
}

function uniqueRequesters() {
  const map = new Map();
  Store.all('tickets').forEach(t => map.set(t.requesterEmail, { name: t.requesterName, email: t.requesterEmail }));
  Store.filter('users', u => u.role === 'customer').forEach(u => map.set(u.email, { name: u.name, email: u.email }));
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Creates a ticket, assigns it and sends the notifications. */
function createTicket(data, assignChoice) {
  const user = Auth.user();
  const now = new Date().toISOString();
  const settings = Store.settings();
  let assigneeId = null;
  if (assignChoice === 'auto') {
    if (settings.autoAssign !== false) { const a = suggestAgent(data.category); assigneeId = a ? a.id : null; }
  } else if (assignChoice) assigneeId = assignChoice;

  const ticket = {
    id: uid('t'),
    number: nextTicketNumber(),
    subject: data.subject,
    description: data.description,
    category: data.category,
    priority: data.priority,
    status: 'new',
    channel: data.channel || 'Web',
    assigneeId,
    requesterName: data.requesterName || user.name,
    requesterEmail: data.requesterEmail || user.email,
    createdBy: user.name,
    createdById: user.id,
    createdAt: now,
    updatedAt: now,
    firstResponseAt: null,
    resolvedAt: null,
    closedAt: null,
    dueAt: dueDateFor(now, data.priority),
    tags: [],
    csat: null
  };
  Store.put('tickets', ticket);
  logActivity(ticket, 'created', `${ticket.requesterName} created ticket #${ticket.number}`);

  const company = settings.companyName || 'TicketHub Support';
  const h = slaHours(ticket.priority);
  sendEmail({ to: ticket.requesterEmail, toName: ticket.requesterName, ticket, event: 'Ticket received',
    subject: `[#${ticket.number}] We received your request: ${ticket.subject}`,
    body: `Hi ${firstName(ticket.requesterName)},\n\nThanks for contacting us. Your ticket #${ticket.number} has been created with ${PRIORITY_INFO[ticket.priority].label} priority.\nOur team will reply within ${h.response} hour(s).\n\nSubject: ${ticket.subject}\n\n– ${company}` });

  if (assigneeId) {
    const ag = agentById(assigneeId);
    logActivity(ticket, 'assigned', `Ticket #${ticket.number} assigned to ${ag.name}`);
    sendEmail({ to: ag.email, toName: ag.name, ticket, event: 'Ticket assigned',
      subject: `[#${ticket.number}] New ticket assigned to you`,
      body: `Hi ${firstName(ag.name)},\n\nTicket #${ticket.number} "${ticket.subject}" (${PRIORITY_INFO[ticket.priority].label} priority) has been assigned to you.\n\nRequester: ${ticket.requesterName} <${ticket.requesterEmail}>\n\n– ${company}` });
  }
  return ticket;
}

Pages['create-ticket'] = {
  title: 'Create Ticket',
  subtitle: 'Tell us what went wrong and we will get back to you',
  keepOnRemote: true, keepOnSelf: true,
  render(el) { ticketForm(el, null); }
};

Pages['edit-ticket'] = {
  title: 'Edit Ticket', section: 'create-ticket', nav: 'tickets',
  keepOnRemote: true, keepOnSelf: true,
  render(el, params) {
    const t = Store.get('tickets', params[0]);
    if (!t || !canEditTicket(t)) { el.innerHTML = notFound('This ticket cannot be edited.'); return; }
    ticketForm(el, t);
  }
};

function notFound(msg = 'The page you are looking for does not exist.') {
  return `<div class="card empty"><i class="fa-solid fa-ticket"></i><h3>Not found</h3><p>${esc(msg)}</p><a href="#tickets" class="btn btn-primary">Back to tickets</a></div>`;
}

/* =========================================================================
   TICKET DETAIL
   ========================================================================= */

const Detail = { tab: 'reply', drafts: {}, csat: {} };

Pages.ticket = {
  section: 'ticket-detail', nav: 'tickets',
  title: params => { const t = Store.get('tickets', params[0]); return t ? `Ticket #${t.number}` : 'Ticket'; },
  subtitle: params => { const t = Store.get('tickets', params[0]); return t ? `Opened ${formatDateTime(t.createdAt)} by ${t.requesterName}` : ''; },

  render(el, params) {
    const t = Store.get('tickets', params[0]);
    if (!t || !canSeeTicket(t)) { el.innerHTML = notFound('This ticket was deleted or you do not have access to it.'); return; }

    // keep whatever the user was typing when the page re-renders live
    const draftBox = $('#replyText');
    if (draftBox && draftBox.dataset.ticket) Detail.drafts[draftBox.dataset.ticket] = draftBox.value;
    const hadFocus = document.activeElement && document.activeElement.id === 'replyText';

    const staff = Auth.isStaff();
    const user = Auth.user();
    const msgs = Store.filter('messages', m => m.ticketId === t.id && (staff || !m.internal))
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    const acts = Store.filter('activity', a => a.ticketId === t.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const sla = slaInfo(t);
    const resp = responseInfo(t);
    const ag = agentById(t.assigneeId);
    const otherTickets = Store.filter('tickets', x => x.requesterEmail === t.requesterEmail && x.id !== t.id);
    const closedLike = !isOpen(t);
    const isRequester = (t.requesterEmail || '').toLowerCase() === user.email.toLowerCase();
    const windowMs = slaHours(t.priority).resolution * HOUR;
    const elapsed = Math.min(100, Math.max(0, ((closedLike ? new Date(t.resolvedAt || t.closedAt || t.updatedAt) : Date.now()) - new Date(t.createdAt)) / windowMs * 100));
    if (staff && Detail.tab !== 'reply' && Detail.tab !== 'note') Detail.tab = 'reply';
    if (!staff) Detail.tab = 'reply';

    el.innerHTML = `
      <div class="detail-head card">
        <div class="dh-main">
          <a href="#tickets" class="back-link"><i class="fa-solid fa-arrow-left"></i> ${Auth.isCustomer() ? 'My tickets' : 'All tickets'}</a>
          <h2><span class="tk-num">#${t.number}</span> ${esc(t.subject)}</h2>
          <div class="dh-badges">
            ${statusBadge(t.status)} ${priorityBadge(t.priority)}
            <span class="chip"><i class="fa-solid ${categoryIcon(t.category)}"></i>${esc(t.category)}</span>
            <span class="chip"><i class="fa-solid fa-inbox"></i>${esc(t.channel || 'Web')}</span>
            ${staff ? slaBadge(t) : ''}
          </div>
        </div>
        <div class="dh-actions">
          ${canEditTicket(t) ? `<a href="#edit-ticket/${t.id}" class="btn btn-outline btn-sm"><i class="fa-solid fa-pen"></i> Edit</a>` : ''}
          ${staff && isOpen(t) ? `<button class="btn btn-success btn-sm" data-set-status="resolved"><i class="fa-solid fa-circle-check"></i> Resolve</button>` : ''}
          ${!staff && isOpen(t) ? `<button class="btn btn-outline btn-sm" data-set-status="closed"><i class="fa-solid fa-circle-xmark"></i> Close ticket</button>` : ''}
          ${closedLike ? `<button class="btn btn-outline btn-sm" data-reopen><i class="fa-solid fa-rotate-left"></i> Reopen</button>` : ''}
          ${staff && t.status === 'resolved' ? `<button class="btn btn-ghost btn-sm" data-set-status="closed">Close</button>` : ''}
          ${canDeleteTicket(t) ? `<button class="icon-btn danger" id="dtDelete" title="Delete ticket"><i class="fa-solid fa-trash"></i></button>` : ''}
        </div>
      </div>

      <div class="detail-grid">
        <div class="detail-main">
          <div class="card conversation">
            <div class="msg msg-original">
              ${avatar(t.requesterName)}
              <div class="msg-body">
                <div class="msg-meta"><b>${esc(t.requesterName)}</b><span class="role-tag customer">Requester</span><time title="${formatDateTime(t.createdAt)}">${timeAgo(t.createdAt)}</time></div>
                <div class="msg-text">${escMultiline(t.description)}</div>
              </div>
            </div>

            ${msgs.length ? '' : `<p class="conv-empty"><i class="fa-regular fa-comments"></i> No replies yet.${staff ? ' Be the first to respond.' : ' Our team will reply soon.'}</p>`}
            ${msgs.map(m => `
              <div class="msg ${m.internal ? 'msg-note' : ''} ${m.senderRole === 'customer' ? 'msg-customer' : 'msg-agent'}">
                ${avatar(m.sender)}
                <div class="msg-body">
                  <div class="msg-meta">
                    <b>${esc(m.sender)}</b>
                    ${m.internal ? '<span class="role-tag note"><i class="fa-solid fa-lock"></i> Internal note</span>' : `<span class="role-tag ${m.senderRole}">${m.senderRole === 'customer' ? 'Customer' : 'Support'}</span>`}
                    <time title="${formatDateTime(m.timestamp)}">${timeAgo(m.timestamp)}</time>
                  </div>
                  <div class="msg-text">${escMultiline(m.message)}</div>
                </div>
              </div>`).join('')}

            ${t.status === 'closed' && !staff ? `<p class="conv-closed"><i class="fa-solid fa-lock"></i> This ticket is closed. Reopen it if you need more help.</p>` : `
            <form class="reply-box ${Detail.tab === 'note' ? 'is-note' : ''}" id="replyForm">
              <div class="reply-tabs">
                <button type="button" class="rtab ${Detail.tab === 'reply' ? 'active' : ''}" data-rtab="reply"><i class="fa-solid fa-reply"></i> ${staff ? 'Reply to customer' : 'Add a reply'}</button>
                ${staff ? `<button type="button" class="rtab ${Detail.tab === 'note' ? 'active' : ''}" data-rtab="note"><i class="fa-solid fa-lock"></i> Internal note</button>` : ''}
                ${staff ? `<select id="savedReply" class="saved-reply" aria-label="Insert saved reply"><option value="">Saved replies…</option>${SAVED_REPLIES.map((r, i) => `<option value="${i}">${esc(r.name)}</option>`).join('')}</select>` : ''}
              </div>
              <textarea id="replyText" data-ticket="${t.id}" rows="4" placeholder="${Detail.tab === 'note' ? 'Only your team can see internal notes…' : staff ? `Write your reply to ${esc(firstName(t.requesterName))}…` : 'Write a message to the support team…'}">${esc(Detail.drafts[t.id] || '')}</textarea>
              <div class="reply-foot">
                ${staff && Detail.tab === 'reply' ? `
                  <label class="inline-select">After sending, set status
                    <select id="replyStatus">
                      <option value="">keep ${STATUS_INFO[t.status].label}</option>
                      ${STATUSES.filter(s => s !== t.status).map(s => `<option value="${s}" ${t.status === 'new' && s === 'in-progress' ? 'selected' : ''}>${STATUS_INFO[s].label}</option>`).join('')}
                    </select>
                  </label>` : '<span></span>'}
                <button class="btn btn-primary" type="submit"><i class="fa-solid fa-paper-plane"></i> ${Detail.tab === 'note' ? 'Add note' : 'Send'}</button>
              </div>
            </form>`}
          </div>

          ${closedLike && (isRequester || t.csat) ? csatCard(t, isRequester) : ''}
        </div>

        <aside class="detail-side">
          <div class="card props">
            <h4>Ticket details</h4>
            ${staff ? `
              <label class="prop"><span>Status</span>
                <select data-prop="status">${STATUSES.map(s => `<option value="${s}" ${t.status === s ? 'selected' : ''}>${STATUS_INFO[s].label}</option>`).join('')}</select></label>
              <label class="prop"><span>Priority</span>
                <select data-prop="priority">${PRIORITIES.map(p => `<option value="${p}" ${t.priority === p ? 'selected' : ''}>${PRIORITY_INFO[p].label}</option>`).join('')}</select></label>
              <label class="prop"><span>Assigned to</span>
                <select data-prop="assigneeId"><option value="">Unassigned</option>${Store.all('agents').map(a => `<option value="${a.id}" ${t.assigneeId === a.id ? 'selected' : ''}>${esc(a.name)} (${agentWorkload(a.id)} open)</option>`).join('')}</select></label>
              <label class="prop"><span>Category</span>
                <select data-prop="category">${CATEGORIES.map(c => `<option ${t.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
              ${!t.assigneeId && Auth.agent() ? `<button class="btn btn-outline btn-sm btn-block" id="assignMe"><i class="fa-solid fa-hand"></i> Assign to me</button>` : ''}
            ` : `
              <div class="prop-ro"><span>Status</span>${statusBadge(t.status)}</div>
              <div class="prop-ro"><span>Priority</span>${priorityBadge(t.priority)}</div>
              <div class="prop-ro"><span>Category</span><b>${esc(t.category)}</b></div>
              <div class="prop-ro"><span>Agent</span>${ag ? `<span class="who">${avatar(ag.name, 'xs')}${esc(ag.name)}</span>` : '<span class="muted">Not assigned yet</span>'}</div>
            `}
            <div class="prop-ro"><span>Created</span><b>${formatDateTime(t.createdAt)}</b></div>
            <div class="prop-ro"><span>Last update</span><b>${timeAgo(t.updatedAt)}</b></div>
            ${t.resolvedAt ? `<div class="prop-ro"><span>Resolved</span><b>${formatDateTime(t.resolvedAt)}</b></div>` : ''}
          </div>

          <div class="card sla-card sla-${sla.state}">
            <h4><i class="fa-solid fa-stopwatch"></i> SLA</h4>
            <div class="sla-line"><span>First reply</span><b class="${resp.met ? 'ok' : 'bad'}">${esc(resp.text)}</b></div>
            <div class="sla-line"><span>Resolution (${slaHours(t.priority).resolution} h)</span><b>${esc(sla.text)}</b></div>
            <div class="sla-bar"><span style="--w:${elapsed}%"></span></div>
            <small class="muted">Target: ${formatDateTime(t.dueAt || dueDateFor(t.createdAt, t.priority))}</small>
          </div>

          <div class="card requester">
            <h4>Requester</h4>
            <div class="who big">${avatar(t.requesterName)}<span><b>${esc(t.requesterName)}</b><small>${esc(t.requesterEmail)}</small></span></div>
            ${staff ? `<p class="muted small">${otherTickets.length} other ticket(s) from this customer</p>
              ${otherTickets.slice(0, 3).map(o => `<a class="mini-ticket" href="#ticket/${o.id}"><span>#${o.number} ${esc(truncate(o.subject, 32))}</span>${statusBadge(o.status)}</a>`).join('')}` : ''}
          </div>

          <div class="card">
            <h4>Activity</h4>
            <ul class="timeline">
              ${acts.filter(a => staff || a.type !== 'note').slice(0, 12).map(a => `
                <li class="tl-${esc(a.type)}"><span class="tl-dot"></span><div><p>${esc(a.text)}</p><small>${esc(a.actor)} · ${timeAgo(a.createdAt)}</small></div></li>`).join('') || '<li class="muted">No activity yet</li>'}
            </ul>
          </div>
        </aside>
      </div>`;

    if (hadFocus) { const box = $('#replyText'); box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
    this.bind(el, t);
  },

  bind(el, t) {
    const fresh = () => Store.get('tickets', t.id);
    const staff = Auth.isStaff();

    $$('[data-prop]', el).forEach(sel => sel.addEventListener('change', () => {
      const key = sel.dataset.prop;
      const value = sel.value || null;
      updateTicket(fresh(), { [key]: value });
      const label = key === 'status' ? STATUS_INFO[value].label : key === 'priority' ? PRIORITY_INFO[value].label : key === 'assigneeId' ? (value ? agentName(value) : 'Unassigned') : value;
      toast(`${key === 'assigneeId' ? 'Assigned to' : capitalize(key) + ' set to'} ${label}`);
    }));

    const assignMe = $('#assignMe');
    if (assignMe) assignMe.addEventListener('click', () => {
      const me = Auth.agent();
      updateTicket(fresh(), { assigneeId: me.id, status: fresh().status === 'new' ? 'in-progress' : fresh().status });
      toast('Ticket assigned to you');
    });

    $$('[data-set-status]', el).forEach(b => b.addEventListener('click', () => {
      const st = b.dataset.setStatus;
      updateTicket(fresh(), { status: st });
      toast(`Ticket #${t.number} ${STATUS_INFO[st].label.toLowerCase()}`);
    }));

    const reopen = el.querySelector('[data-reopen]');
    if (reopen) reopen.addEventListener('click', () => {
      const cur = fresh();
      updateTicket(cur, { status: cur.assigneeId ? 'in-progress' : 'new' });
      toast(`Ticket #${t.number} reopened`, 'info');
    });

    const del = $('#dtDelete');
    if (del) del.addEventListener('click', async () => {
      if (!await confirmDialog('Delete ticket', `Delete ticket #${t.number} and its conversation? This cannot be undone.`)) return;
      deleteTicket(t.id);
      toast(`Ticket #${t.number} deleted`);
      navigate('#tickets');
    });

    $$('[data-rtab]', el).forEach(b => b.addEventListener('click', () => {
      Detail.drafts[t.id] = $('#replyText').value;
      Detail.tab = b.dataset.rtab;
      renderPage({ keepScroll: true });
      $('#replyText').focus();
    }));

    const saved = $('#savedReply');
    if (saved) saved.addEventListener('change', () => {
      const r = SAVED_REPLIES[saved.value];
      if (!r) return;
      const box = $('#replyText');
      box.value = (box.value ? box.value + '\n\n' : '') + r.text.replace('{name}', firstName(t.requesterName));
      saved.value = '';
      box.focus();
    });

    const form = $('#replyForm');
    if (form) {
      $('#replyText').addEventListener('input', e => { Detail.drafts[t.id] = e.target.value; });
      $('#replyText').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) form.requestSubmit(); });
      form.addEventListener('submit', e => {
        e.preventDefault();
        const text = $('#replyText').value.trim();
        if (!text) { toast('Please write a message first.', 'error'); $('#replyText').focus(); return; }
        const nextStatus = staff && $('#replyStatus') ? $('#replyStatus').value : '';
        $('#replyText').value = '';
        Detail.drafts[t.id] = '';
        addReply(fresh(), text, Detail.tab === 'note', nextStatus);
      });
    }

    $$('[data-star]', el).forEach(star => star.addEventListener('click', () => {
      $$('[data-star]', el).forEach(s => s.classList.toggle('on', +s.dataset.star <= +star.dataset.star));
      $('#csatForm').dataset.rating = star.dataset.star;
      Detail.csat[t.id] = { ...(Detail.csat[t.id] || { comment: '' }), rating: +star.dataset.star };
    }));
    const csatComment = $('#csatComment');
    if (csatComment) csatComment.addEventListener('input', () => {
      Detail.csat[t.id] = { ...(Detail.csat[t.id] || { rating: 0 }), comment: csatComment.value };
    });
    const csat = $('#csatForm');
    if (csat) csat.addEventListener('submit', e => {
      e.preventDefault();
      const rating = +csat.dataset.rating;
      if (!rating) { toast('Please pick a rating from 1 to 5 stars.', 'error'); return; }
      const cur = fresh();
      Store.put('tickets', { ...cur, csat: { rating, comment: $('#csatComment').value.trim(), at: new Date().toISOString() } });
      logActivity(cur, 'csat', `${Auth.user().name} rated #${cur.number} ${rating}/5`);
      toast('Thank you for your feedback!');
    });
  }
};

/** Saves a reply or internal note and updates the ticket. */
function addReply(t, text, internal, newStatus) {
  const user = Auth.user();
  const staff = Auth.isStaff();
  const now = new Date().toISOString();
  Store.put('messages', {
    id: uid('m'), ticketId: t.id, message: text,
    sender: user.name, senderId: user.id, senderRole: staff ? 'agent' : 'customer',
    internal: !!internal, timestamp: now
  });

  const changes = {};
  if (staff && !internal) {
    if (!t.firstResponseAt) changes.firstResponseAt = now;
    if (newStatus) changes.status = newStatus;
    if (!t.assigneeId && Auth.agent()) changes.assigneeId = Auth.agent().id;
  }
  if (!staff) {
    // a customer reply on a resolved / on hold ticket puts it back in progress
    if (['resolved', 'closed', 'on-hold'].includes(t.status)) changes.status = t.assigneeId ? 'in-progress' : 'new';
  }
  const saved = Object.keys(changes).length ? updateTicket(t, changes) : (Store.put('tickets', { ...t, updatedAt: now }), t);

  logActivity(saved, internal ? 'note' : 'reply', internal ? `${user.name} added an internal note on #${t.number}` : `${user.name} replied on #${t.number}`);

  const company = Store.settings().companyName || 'TicketHub Support';
  if (staff && !internal) {
    sendEmail({ to: t.requesterEmail, toName: t.requesterName, ticket: t, event: 'Agent reply',
      subject: `Re: [#${t.number}] ${t.subject}`,
      body: `Hi ${firstName(t.requesterName)},\n\n${text}\n\n– ${user.name}, ${company}` });
  } else if (!staff && t.assigneeId) {
    const ag = agentById(t.assigneeId);
    if (ag) sendEmail({ to: ag.email, toName: ag.name, ticket: t, event: 'Customer reply',
      subject: `[#${t.number}] ${t.requesterName} replied`,
      body: `${t.requesterName} wrote:\n\n${text}` });
  }
  if (internal) toast('Internal note added');
  else if (!staff) toast('Reply sent');
}

function csatCard(t, isRequester) {
  if (t.csat) {
    return `<div class="card csat-card done">
      <h4><i class="fa-solid fa-face-smile"></i> Customer satisfaction</h4>
      <div class="stars static">${[1, 2, 3, 4, 5].map(n => `<i class="fa-solid fa-star ${n <= t.csat.rating ? 'on' : ''}"></i>`).join('')}<b>${t.csat.rating}/5</b></div>
      ${t.csat.comment ? `<blockquote>"${esc(t.csat.comment)}"</blockquote>` : ''}
      <small class="muted">Rated ${timeAgo(t.csat.at)} by ${esc(t.requesterName)}</small>
    </div>`;
  }
  if (!isRequester) return '';
  const draft = Detail.csat[t.id] || { rating: 0, comment: '' };
  return `<form class="card csat-card" id="csatForm" data-rating="${draft.rating}">
    <h4><i class="fa-solid fa-star"></i> How did we do?</h4>
    <p class="muted">Your ticket is ${STATUS_INFO[t.status].label.toLowerCase()}. Please rate the support you received.</p>
    <div class="stars">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-star="${n}" class="${n <= draft.rating ? 'on' : ''}" aria-label="${n} star"><i class="fa-solid fa-star"></i></button>`).join('')}</div>
    <textarea id="csatComment" rows="2" placeholder="Anything we could do better? (optional)">${esc(draft.comment)}</textarea>
    <button class="btn btn-primary btn-sm" type="submit">Submit rating</button>
  </form>`;
}
