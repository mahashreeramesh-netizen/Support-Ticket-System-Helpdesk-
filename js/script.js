/* =========================================================================
   TicketHub – script.js
   App start-up, routing, layout (sidebar / top bar), shared ticket
   helpers, notifications and live updates.
   Page renderers live in tickets.js and pages.js.
   ========================================================================= */

const App = {
  route: 'dashboard',
  params: [],
  query: {},
  bootTime: Date.now(),
  seenActivity: new Set(),     // activity already shown as a live toast
  renderQueued: false
};

/* Page registry: filled by tickets.js and pages.js
   Each page: { title, subtitle?, roles?, render(el, params), keepOnRemote? } */
const Pages = {};

/* =========================================================================
   SHARED TICKET HELPERS
   ========================================================================= */

const OPEN_STATUSES = ['new', 'in-progress', 'on-hold'];
const isOpen = t => OPEN_STATUSES.includes(t.status);

function agentById(id) { return id ? Store.get('agents', id) : null; }
function agentName(id) { const a = agentById(id); return a ? a.name : 'Unassigned'; }

/** Open tickets currently assigned to an agent (their live workload). */
function agentWorkload(agentId) {
  return Store.filter('tickets', t => t.assigneeId === agentId && isOpen(t)).length;
}

/** Tickets the signed-in user is allowed to see. */
function visibleTickets() {
  const user = Auth.user();
  if (!user) return [];
  if (Auth.isStaff()) return Store.all('tickets');
  return Store.filter('tickets', t => (t.requesterEmail || '').toLowerCase() === user.email.toLowerCase() || t.createdById === user.id);
}

function canSeeTicket(t) {
  return !!t && visibleTickets().some(x => x.id === t.id);
}

function statusBadge(status) {
  const info = STATUS_INFO[status] || { label: status, icon: 'fa-circle' };
  return `<span class="status s-${status}"><i class="fa-solid ${info.icon}"></i>${info.label}</span>`;
}

function priorityBadge(priority) {
  const info = PRIORITY_INFO[priority] || { label: priority };
  return `<span class="pill p-${priority}">${info.label}</span>`;
}

function categoryIcon(cat) {
  return ({
    'Account': 'fa-user-lock', 'Billing': 'fa-file-invoice-dollar', 'Technical': 'fa-screwdriver-wrench',
    'Bug Report': 'fa-bug', 'Feature Request': 'fa-lightbulb', 'General': 'fa-circle-question'
  })[cat] || 'fa-tag';
}

function nextTicketNumber() {
  return Store.all('tickets').reduce((max, t) => Math.max(max, t.number || 0), 1000) + 1;
}

function slaHours(priority) {
  const sla = Store.settings().sla || SeedData.SLA;
  return { response: sla.response[priority], resolution: sla.resolution[priority] };
}

function dueDateFor(createdAt, priority) {
  return new Date(new Date(createdAt).getTime() + slaHours(priority).resolution * HOUR).toISOString();
}

/** SLA state of a ticket for the resolution target. */
function slaInfo(t) {
  const due = new Date(t.dueAt || dueDateFor(t.createdAt, t.priority)).getTime();
  if (!isOpen(t)) {
    if (!t.resolvedAt && !t.closedAt) return { state: 'none', text: '—' };
    const done = new Date(t.resolvedAt || t.closedAt).getTime();
    return done <= due ? { state: 'met', text: 'SLA met', icon: 'fa-circle-check' }
                       : { state: 'missed', text: 'SLA missed', icon: 'fa-triangle-exclamation' };
  }
  const left = due - Date.now();
  const windowMs = slaHours(t.priority).resolution * HOUR;
  if (left < 0) return { state: 'breached', text: 'Overdue ' + formatDuration(-left), icon: 'fa-fire', left };
  if (left < windowMs * 0.25) return { state: 'warning', text: 'Due in ' + formatDuration(left), icon: 'fa-hourglass-half', left };
  return { state: 'ok', text: 'Due in ' + formatDuration(left), icon: 'fa-clock', left };
}

function slaBadge(t) {
  const s = slaInfo(t);
  if (s.state === 'none') return '<span class="muted">—</span>';
  return `<span class="sla sla-${s.state}"><i class="fa-solid ${s.icon}"></i>${s.text}</span>`;
}

/** First-response SLA */
function responseInfo(t) {
  const due = new Date(t.createdAt).getTime() + slaHours(t.priority).response * HOUR;
  if (t.firstResponseAt) {
    const at = new Date(t.firstResponseAt).getTime();
    return { met: at <= due, text: (at <= due ? 'Replied in ' : 'Late reply – ') + formatDuration(at - new Date(t.createdAt).getTime()) };
  }
  if (!isOpen(t)) return { met: true, text: 'No reply needed' };
  const left = due - Date.now();
  return { met: left >= 0, pending: true, text: left >= 0 ? 'Reply due in ' + formatDuration(left) : 'Reply overdue ' + formatDuration(-left) };
}

/** Picks the least busy available agent from the right department. */
function suggestAgent(category) {
  const dept = category === 'Billing' ? 'Billing'
    : ['Technical', 'Bug Report'].includes(category) ? 'Technical Support' : 'Customer Service';
  const agents = Store.all('agents').filter(a => a.status !== 'offline');
  const pool = agents.filter(a => a.department === dept);
  const list = (pool.length ? pool : agents).slice()
    .sort((a, b) => (agentWorkload(a.id) / (a.maxLoad || 8)) - (agentWorkload(b.id) / (b.maxLoad || 8)));
  return list[0] || null;
}

/** Adds an entry to the activity timeline (also drives live notifications). */
function logActivity(ticket, type, text) {
  const user = Auth.user();
  const entry = {
    id: uid('ac'),
    ticketId: ticket.id,
    ticketNumber: ticket.number,
    type, text,
    actor: user ? user.name : 'System',
    actorId: user ? user.id : '',
    createdAt: new Date().toISOString()
  };
  App.seenActivity.add(entry.id);
  Store.put('activity', entry);
  return entry;
}

/** Simulated email notification – saved to the Email Log. */
function sendEmail({ to, toName, subject, body, ticket, event }) {
  if (!to || Store.settings().emailNotifications === false) return;
  Store.put('emails', {
    id: uid('e'), ticketId: ticket ? ticket.id : '', to, toName, event, subject, body,
    createdAt: new Date().toISOString()
  });
  if (Auth.isStaff()) toast(`Email sent to ${toName || to}`, 'mail');
}

function firstName(name) { return String(name || '').split(' ')[0]; }

/** Updates a ticket and records what changed (status, priority, assignee …). */
function updateTicket(ticket, changes, { silent = false } = {}) {
  const before = { ...ticket };
  const now = new Date().toISOString();
  const t = { ...ticket, ...changes, updatedAt: now };
  const company = Store.settings().companyName || 'TicketHub Support';

  if (changes.status && changes.status !== before.status) {
    if (changes.status === 'resolved') t.resolvedAt = now;
    if (changes.status === 'closed') { t.closedAt = now; if (!t.resolvedAt) t.resolvedAt = now; }
    if (OPEN_STATUSES.includes(changes.status)) { t.resolvedAt = null; t.closedAt = null; }
  }
  if (changes.priority && changes.priority !== before.priority) {
    t.dueAt = dueDateFor(t.createdAt, t.priority);
  }
  Store.put('tickets', t);
  if (silent) return t;

  if (changes.status && changes.status !== before.status) {
    logActivity(t, 'status', `Status of #${t.number} changed to ${STATUS_INFO[t.status].label}`);
    if (t.status === 'resolved') {
      sendEmail({ to: t.requesterEmail, toName: t.requesterName, ticket: t, event: 'Ticket resolved',
        subject: `[#${t.number}] Your ticket has been resolved`,
        body: `Hi ${firstName(t.requesterName)},\n\nYour ticket "${t.subject}" has been marked as resolved.\n\nHow did we do? Open the ticket to rate your experience (1–5 stars). If the problem is not fixed, simply reply and the ticket will reopen.\n\n– ${company}` });
    }
  }
  if (changes.priority && changes.priority !== before.priority) {
    logActivity(t, 'priority', `Priority of #${t.number} changed to ${PRIORITY_INFO[t.priority].label}`);
  }
  if ('assigneeId' in changes && changes.assigneeId !== before.assigneeId) {
    const ag = agentById(t.assigneeId);
    logActivity(t, 'assigned', ag ? `Ticket #${t.number} assigned to ${ag.name}` : `Ticket #${t.number} unassigned`);
    if (ag) {
      sendEmail({ to: ag.email, toName: ag.name, ticket: t, event: 'Ticket assigned',
        subject: `[#${t.number}] New ticket assigned to you`,
        body: `Hi ${firstName(ag.name)},\n\nTicket #${t.number} "${t.subject}" (${PRIORITY_INFO[t.priority].label} priority) has been assigned to you.\n\nRequester: ${t.requesterName} <${t.requesterEmail}>\n\n– ${company}` });
    }
  }
  if (changes.category && changes.category !== before.category) {
    logActivity(t, 'category', `Category of #${t.number} changed to ${t.category}`);
  }
  return t;
}

/* =========================================================================
   ROUTER
   ========================================================================= */

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '') || 'dashboard';
  const [path, qs] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  const query = {};
  if (qs) new URLSearchParams(qs).forEach((v, k) => { query[k] = v; });
  return { route: parts[0] || 'dashboard', params: parts.slice(1), query };
}

function navigate(hash) {
  if (location.hash === hash) renderPage();
  else location.hash = hash;
}

function renderPage({ keepScroll = false } = {}) {
  if (!Auth.user()) return;
  const { route, params, query } = parseHash();
  let page = Pages[route];
  let name = route;
  if (!page || (page.roles && !page.roles.includes(Auth.user().role))) {
    page = Pages.dashboard; name = 'dashboard';
  }
  const changedRoute = App.route !== name || App.params.join('/') !== params.join('/');
  App.route = name; App.params = params; App.query = query;

  $$('.page').forEach(s => s.classList.remove('active'));
  const sectionId = page.section || name;
  const el = document.getElementById(sectionId);
  el.classList.add('active');

  // remember which field had focus so a live refresh does not interrupt typing
  const active = document.activeElement;
  const focusId = keepScroll && active && active.id && el.contains(active) ? active.id : null;
  const caret = focusId && typeof active.selectionStart === 'number' ? active.selectionStart : null;

  page.render(el, params, query);

  if (focusId) {
    const again = document.getElementById(focusId);
    if (again && again !== document.activeElement) {
      again.focus();
      if (caret != null && again.setSelectionRange) { try { again.setSelectionRange(caret, caret); } catch { /* not a text field */ } }
    }
  }

  const title = typeof page.title === 'function' ? page.title(params) : page.title;
  const subtitle = typeof page.subtitle === 'function' ? page.subtitle(params) : (page.subtitle || '');
  $('#pageTitle').textContent = title;
  $('#pageSubtitle').textContent = subtitle;
  document.title = title + ' · TicketHub';

  const navKey = page.nav || name;
  $$('.nav-links a').forEach(a => a.classList.toggle('active', a.dataset.page === navKey));
  closeSidebar();
  if (changedRoute && !keepScroll) window.scrollTo({ top: 0 });
}

/* =========================================================================
   LAYOUT: sidebar, top bar, theme
   ========================================================================= */

function openSidebar() { $('#sidebar').classList.add('open'); $('#sidebarBackdrop').classList.add('show'); }
function closeSidebar() { $('#sidebar').classList.remove('open'); $('#sidebarBackdrop').classList.remove('show'); }

function renderChrome() {
  const user = Auth.user();
  if (!user) return;
  document.body.classList.toggle('role-admin', user.role === 'admin');
  document.body.classList.toggle('role-agent', user.role === 'agent');
  document.body.classList.toggle('role-customer', user.role === 'customer');

  const roleLabel = { admin: 'Administrator', agent: 'Support Agent', customer: 'Customer' }[user.role];
  $('#sideUser').innerHTML = `${avatar(user.name)}<span><b>${esc(user.name)}</b><small>${roleLabel}</small></span><i class="fa-solid fa-chevron-right"></i>`;
  $('#userBtn').innerHTML = `${avatar(user.name, 'sm')}<span class="hide-sm">${esc(firstName(user.name))}</span><i class="fa-solid fa-chevron-down hide-sm"></i>`;
  $('#navTicketsLabel').textContent = Auth.isCustomer() ? 'My Tickets' : 'Tickets';

  const open = visibleTickets().filter(isOpen).length;
  $('#navOpenCount').textContent = open || '';

  const cloud = Store.mode() === 'cloud';
  $('#syncText').textContent = cloud ? 'Live · Cloud database' : 'Live · Browser storage';
  $('#syncState').title = cloud
    ? 'Connected to the hosted database. Changes from other users appear instantly.'
    : 'Data is saved in this browser. Changes made in other tabs appear instantly.';
  renderNotifications();
}

function applyTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  LS.setItem('tickethub.theme', dark ? 'dark' : 'light');
  $('#themeToggle').innerHTML = `<i class="fa-solid ${dark ? 'fa-sun' : 'fa-moon'}"></i>`;
}

/* =========================================================================
   NOTIFICATIONS (bell) + LIVE TOASTS
   ========================================================================= */

/** Activity the current user should hear about. */
function relevantActivity() {
  const user = Auth.user();
  if (!user) return [];
  const visibleIds = new Set(visibleTickets().map(t => t.id));
  return Store.all('activity')
    .filter(a => visibleIds.has(a.ticketId) && a.actorId !== user.id && a.type !== 'note')
    .filter(a => {
      if (Auth.isCustomer()) return true;
      if (Auth.isAgent()) {
        const t = Store.get('tickets', a.ticketId);
        const me = Auth.agent();
        return !me || !t || !t.assigneeId || t.assigneeId === me.id || a.type === 'created';
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function seenKey() { return 'tickethub.seen.' + (Auth.user() ? Auth.user().id : ''); }

function renderNotifications() {
  const items = relevantActivity().slice(0, 12);
  const lastSeen = LS.getItem(seenKey()) || '';
  const unread = items.filter(a => a.createdAt > lastSeen).length;
  $('#bellBadge').classList.toggle('hidden', unread === 0);
  $('#bellBadge').textContent = unread > 9 ? '9+' : unread;

  const icons = { created: 'fa-plus', assigned: 'fa-user-check', status: 'fa-arrows-rotate', reply: 'fa-comment', priority: 'fa-flag', csat: 'fa-star', category: 'fa-tag' };
  $('#notifMenu').innerHTML = `
    <div class="notif-head"><b>Notifications</b>${unread ? `<button class="link-btn" id="markRead">Mark all as read</button>` : ''}</div>
    <div class="notif-list">
      ${items.length ? items.map(a => `
        <a href="#ticket/${esc(a.ticketId)}" class="notif-item ${a.createdAt > lastSeen ? 'unread' : ''}">
          <span class="notif-icon n-${esc(a.type)}"><i class="fa-solid ${icons[a.type] || 'fa-bell'}"></i></span>
          <span><b>${esc(a.text)}</b><small>${esc(a.actor)} · ${timeAgo(a.createdAt)}</small></span>
        </a>`).join('') : '<p class="empty-small">You are all caught up.</p>'}
    </div>`;
  const mark = $('#markRead');
  if (mark) mark.addEventListener('click', e => {
    e.stopPropagation();
    LS.setItem(seenKey(), new Date().toISOString());
    renderNotifications();
  });
}

/** Shows a toast when someone else changes a ticket while you are working. */
function announceRemoteActivity() {
  const fresh = relevantActivity().filter(a => !App.seenActivity.has(a.id) && new Date(a.createdAt).getTime() > App.bootTime - 5000);
  fresh.slice(0, 3).reverse().forEach(a => toast(a.text.startsWith(a.actor) ? a.text : `${a.actor}: ${a.text}`, 'live'));
  relevantActivity().forEach(a => App.seenActivity.add(a.id));
}

/* =========================================================================
   LIVE RE-RENDER
   ========================================================================= */

function scheduleRender(source) {
  if (App.renderQueued) return;
  App.renderQueued = true;
  requestAnimationFrame(() => {
    App.renderQueued = false;
    if (!Auth.user()) return;
    // Re-check that the user still exists (e.g. deleted in another tab)
    if (!Store.get('users', Auth.user().id)) { Auth.logout(); showAuth(); return; }
    renderChrome();
    const page = Pages[App.route];
    // Do not wipe a half-filled form because of someone else's change
    if (source === 'remote' && page && page.keepOnRemote) return;
    if (source === 'self' && page && page.keepOnSelf) return;
    renderPage({ keepScroll: true });
  });
}

Store.onChange((collection, source) => {
  if (!Auth.user()) return;
  if (collection === 'activity' && source === 'remote') announceRemoteActivity();
  scheduleRender(source);
});

/* =========================================================================
   LOGIN / REGISTER SCREEN
   ========================================================================= */

function showAuth() {
  $('#app').classList.add('hidden');
  $('#authScreen').classList.remove('hidden');
  $('#loginPassword').value = '';
}

function showApp() {
  $('#authScreen').classList.add('hidden');
  $('#app').classList.remove('hidden');
  App.bootTime = Date.now();
  relevantActivity().forEach(a => App.seenActivity.add(a.id));
  renderChrome();
  if (!location.hash || location.hash === '#') location.hash = '#dashboard';
  else renderPage();
}

function bindAuthScreen() {
  $$('.auth-tab').forEach(tab => tab.addEventListener('click', () => {
    $$('.auth-tab').forEach(t => t.classList.toggle('active', t === tab));
    $('#loginForm').classList.toggle('hidden', tab.dataset.authTab !== 'login');
    $('#registerForm').classList.toggle('hidden', tab.dataset.authTab !== 'register');
  }));

  $$('[data-pw-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.pwToggle);
    input.type = input.type === 'password' ? 'text' : 'password';
    btn.innerHTML = `<i class="fa-regular ${input.type === 'password' ? 'fa-eye' : 'fa-eye-slash'}"></i>`;
  }));

  $$('[data-demo]').forEach(btn => btn.addEventListener('click', () => {
    const [email, pw] = btn.dataset.demo.split('|');
    $('#loginEmail').value = email;
    $('#loginPassword').value = pw;
    $('#loginError').textContent = '';
  }));

  $('#forgotBtn').addEventListener('click', () => {
    toast('Password reset is simulated. Use a demo account or ask an admin to reset it.', 'info');
  });

  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('#loginEmail').value, pw = $('#loginPassword').value;
    const err = $('#loginError');
    if (!isValidEmail(email)) { err.textContent = 'Please enter a valid email address.'; return; }
    if (!pw) { err.textContent = 'Please enter your password.'; return; }
    $('#loginBtn').disabled = true;
    try {
      const user = await Auth.login(email, pw, $('#rememberMe').checked);
      err.textContent = '';
      showApp();
      toast(`Welcome back, ${firstName(user.name)}!`);
    } catch (ex) {
      err.textContent = ex.message;
    } finally {
      $('#loginBtn').disabled = false;
    }
  });

  $('#registerForm').addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('#regName').value.trim(), email = $('#regEmail').value.trim();
    const pw = $('#regPassword').value, confirm = $('#regConfirm').value;
    const err = $('#registerError');
    if (name.length < 2) { err.textContent = 'Please enter your full name.'; return; }
    if (!isValidEmail(email)) { err.textContent = 'Please enter a valid email address.'; return; }
    if (pw.length < 6) { err.textContent = 'Password must be at least 6 characters.'; return; }
    if (pw !== confirm) { err.textContent = 'Passwords do not match.'; return; }
    try {
      const user = await Auth.register({ name, email, password: pw, company: $('#regCompany').value });
      err.textContent = '';
      e.target.reset();
      showApp();
      toast(`Account created. Welcome, ${firstName(user.name)}!`);
    } catch (ex) {
      err.textContent = ex.message;
    }
  });
}

/* =========================================================================
   GLOBAL EVENTS
   ========================================================================= */

function bindChrome() {
  $('#menuBtn').addEventListener('click', openSidebar);
  $('#sidebarBackdrop').addEventListener('click', closeSidebar);

  $('#themeToggle').addEventListener('click', () => applyTheme(!document.documentElement.classList.contains('dark')));

  // dropdowns
  const toggleMenu = (btn, menu) => btn.addEventListener('click', e => {
    e.stopPropagation();
    const open = !menu.classList.contains('open');
    $$('.dropdown-menu').forEach(m => m.classList.remove('open'));
    menu.classList.toggle('open', open);
    if (open && menu.id === 'notifMenu') {
      // opening the bell marks notifications as seen after a moment
      setTimeout(() => { LS.setItem(seenKey(), new Date().toISOString()); $('#bellBadge').classList.add('hidden'); }, 1500);
    }
  });
  toggleMenu($('#bellBtn'), $('#notifMenu'));
  toggleMenu($('#userBtn'), $('#userMenu'));
  document.addEventListener('click', e => {
    if (!e.target.closest('.dropdown-menu')) $$('.dropdown-menu').forEach(m => m.classList.remove('open'));
  });
  $('#notifMenu').addEventListener('click', e => { if (e.target.closest('a')) $('#notifMenu').classList.remove('open'); });
  $('#userMenu').addEventListener('click', e => { if (e.target.closest('a')) $('#userMenu').classList.remove('open'); });

  $('#logoutBtn').addEventListener('click', () => {
    Auth.logout();
    $$('.dropdown-menu').forEach(m => m.classList.remove('open'));
    showAuth();
    toast('You have been signed out.', 'info');
  });

  // global search → ticket list
  $('#globalSearch').addEventListener('submit', e => {
    e.preventDefault();
    const q = $('#globalSearchInput').value.trim();
    const num = q.replace('#', '');
    const exact = /^\d+$/.test(num) && visibleTickets().find(t => String(t.number) === num);
    if (exact) navigate('#ticket/' + exact.id);
    else navigate('#tickets?q=' + encodeURIComponent(q));
    $('#globalSearchInput').blur();
  });

  // modal close
  $('#modal').addEventListener('click', e => {
    if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeModal(); closeSidebar(); $$('.dropdown-menu').forEach(m => m.classList.remove('open')); }
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (e.key === '/' && !typing && Auth.user()) { e.preventDefault(); $('#globalSearchInput').focus(); }
  });

  window.addEventListener('hashchange', () => renderPage());

  // refresh relative times and SLA timers every minute
  setInterval(() => { if (Auth.user() && !Pages[App.route]?.keepOnRemote) scheduleRender('timer'); }, 60000);
}

/* =========================================================================
   START-UP
   ========================================================================= */

async function boot() {
  applyTheme(LS.getItem('tickethub.theme') === 'dark');
  bindAuthScreen();
  bindChrome();
  try {
    if (window.TicketHubCloud) $('#splashText').textContent = 'Connecting to the database…';
    await Store.init();
  } catch (err) {
    console.error(err);
    $('#splashText').textContent = 'Could not load data. Please refresh the page.';
    return;
  }
  $('#splash').classList.add('done');
  setTimeout(() => $('#splash').remove(), 400);
  if (Auth.restore()) showApp(); else showAuth();
}

document.addEventListener('DOMContentLoaded', boot);
