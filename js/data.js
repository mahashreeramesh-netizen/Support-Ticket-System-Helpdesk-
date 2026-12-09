/* =========================================================================
   TicketHub – data.js
   Sample data used the first time the app runs. Dates are generated
   relative to "now" so the dashboard always looks current.
   Data structures follow the task brief:
     tickets   – id, subject, description, priority, status, category,
                 assignee, created_by, created_at, updated_at (+ SLA fields)
     agents    – id, name, email, department, workload (calculated live)
     messages  – ticket_id, message, sender, timestamp
     articles  – id, title, content, category (knowledge base)
     users     – simulated login accounts
   ========================================================================= */

const PRIORITIES = ['critical', 'high', 'medium', 'low'];
const STATUSES = ['new', 'in-progress', 'on-hold', 'resolved', 'closed'];
const CATEGORIES = ['Account', 'Billing', 'Technical', 'Bug Report', 'Feature Request', 'General'];
const DEPARTMENTS = ['Technical Support', 'Customer Service', 'Billing'];
const CHANNELS = ['Web', 'Email', 'Phone', 'Chat'];

const PRIORITY_INFO = {
  critical: { label: 'Critical', icon: 'fa-circle-exclamation', hint: 'Immediate attention required' },
  high:     { label: 'High',     icon: 'fa-arrow-up',           hint: 'High priority issue' },
  medium:   { label: 'Medium',   icon: 'fa-minus',              hint: 'Standard priority' },
  low:      { label: 'Low',      icon: 'fa-arrow-down',         hint: 'Low priority issue' }
};

const STATUS_INFO = {
  'new':         { label: 'New',         icon: 'fa-envelope-open-text', hint: 'Newly created ticket' },
  'in-progress': { label: 'In Progress', icon: 'fa-rotate',             hint: 'Being worked on' },
  'on-hold':     { label: 'On Hold',     icon: 'fa-hourglass-half',     hint: 'Waiting for information' },
  'resolved':    { label: 'Resolved',    icon: 'fa-circle-check',       hint: 'Ticket resolved' },
  'closed':      { label: 'Closed',      icon: 'fa-circle-xmark',       hint: 'Ticket closed' }
};

/* Saved replies that agents can insert into a reply */
const SAVED_REPLIES = [
  { name: 'Greeting', text: 'Hi {name},\n\nThank you for reaching out to TicketHub Support. ' },
  { name: 'Need more info', text: 'Could you please share a screenshot of the error and the steps you followed? This will help us reproduce the issue quickly.' },
  { name: 'Working on it', text: 'Our team is looking into this right now. I will update this ticket as soon as I have more information.' },
  { name: 'Resolved – please confirm', text: 'We have applied a fix on our side. Could you please check and confirm that everything is working for you now?' },
  { name: 'Closing note', text: 'Glad we could help! I am marking this ticket as resolved. Feel free to reply if anything else comes up.' }
];

const SeedData = (() => {

  const agents = [
    { id: 'a1', name: 'Alice Johnson',       email: 'alice@tickethub.com',  department: 'Technical Support', phone: '+91 98400 11201', status: 'online',  skills: ['Login issues', 'API', 'Integrations'], maxLoad: 8 },
    { id: 'a2', name: 'Bob Williams',        email: 'bob@tickethub.com',    department: 'Customer Service',  phone: '+91 98400 11202', status: 'online',  skills: ['Onboarding', 'General queries'],      maxLoad: 10 },
    { id: 'a3', name: 'Priya Raman',         email: 'priya@tickethub.com',  department: 'Technical Support', phone: '+91 98400 11203', status: 'online',  skills: ['Mobile app', 'Bugs', 'Performance'],   maxLoad: 8 },
    { id: 'a4', name: 'Karthik Subramanian', email: 'karthik@tickethub.com',department: 'Billing',           phone: '+91 98400 11204', status: 'away',    skills: ['Invoices', 'Refunds', 'GST'],          maxLoad: 8 },
    { id: 'a5', name: 'Sneha Iyer',          email: 'sneha@tickethub.com',  department: 'Customer Service',  phone: '+91 98400 11205', status: 'online',  skills: ['Account changes', 'Feedback'],         maxLoad: 10 },
    { id: 'a6', name: 'Daniel Fernandes',    email: 'daniel@tickethub.com', department: 'Technical Support', phone: '+91 98400 11206', status: 'offline', skills: ['Data export', 'Reports'],              maxLoad: 6 }
  ];

  const customers = [
    { name: 'John Smith',      email: 'john@example.com' },
    { name: 'Sarah Johnson',   email: 'sarah@example.com' },
    { name: 'Ananya Krishnan', email: 'ananya@brightpath.in' },
    { name: 'Vikram Mehta',    email: 'vikram@mehtatraders.com' },
    { name: 'Fatima Sheikh',   email: 'fatima.sheikh@gmail.com' },
    { name: 'Rohan Das',       email: 'rohan.das@outlook.com' },
    { name: 'Lakshmi Venkat',  email: 'lakshmi@greenleaf.co.in' },
    { name: 'Arjun Patel',     email: 'arjun.patel@zentech.io' },
    { name: 'Emily Carter',    email: 'emily.carter@northwind.com' },
    { name: 'Mohammed Irfan',  email: 'irfan@cityclinic.in' }
  ];

  const SLA = {
    response:   { critical: 1, high: 2, medium: 4, low: 8 },     // hours to first reply
    resolution: { critical: 4, high: 8, medium: 24, low: 72 }    // hours to resolve
  };

  /* Ticket blueprint:
     [subject, description, category, priority, status, customer#, agentId, createdHoursAgo, channel, conversation]
     conversation: [who, hoursAfterCreated, text]  who: c = customer, a = agent, n = internal note */
  const T = [
    ['Cannot access my account', "I've been trying to login for the past hour but keep getting an error message: \"Invalid session token\". I already tried clearing my browser cache.", 'Account', 'high', 'in-progress', 0, 'a1', 26, 'Web', [
      ['a', 0.6, 'Hi John, sorry about the trouble. Could you tell me which browser you are using and whether you are logging in with Google or with email?'],
      ['c', 1.4, 'Chrome on Windows 11. I log in with my email and password.'],
      ['n', 2.0, 'Session tokens for accounts migrated last week are not refreshing. Raised with the auth team.'],
      ['a', 3.1, 'Thanks John. We found an issue with sessions for accounts that were migrated recently. A fix is being rolled out today and I will update you as soon as it is live.']]],
    ['Feature request: Dark mode', 'I would like to request a dark mode feature for better usability at night.', 'Feature Request', 'low', 'new', 1, null, 30, 'Web', []],
    ['Payment failed but amount debited', 'I tried to upgrade to the Pro plan. The payment page showed "Transaction failed" but ₹2,499 was debited from my HDFC account. Transaction ID: TXN88214503.', 'Billing', 'critical', 'in-progress', 2, 'a4', 3, 'Phone', [
      ['a', 0.3, 'Hi Ananya, I can see the failed transaction on our payment gateway. The amount is usually auto-reversed within 5-7 working days, but I have raised a priority refund request so it reaches you sooner.'],
      ['n', 0.5, 'Refund request RF-20391 raised with Razorpay. Follow up at 6 PM.']]],
    ['Invoice shows wrong GST number', 'Our invoice for November has the old GSTIN. Please reissue the invoice with GSTIN 33AABCM1234F1Z5.', 'Billing', 'medium', 'resolved', 3, 'a4', 120, 'Email', [
      ['a', 2, 'Hi Vikram, I have updated the GSTIN on your company profile and regenerated the November invoice. You can download it from Billing > Invoices.'],
      ['c', 5, 'Got it, the new invoice is correct. Thank you!']]],
    ['App crashes when uploading photos', 'The Android app (version 3.4.1) closes immediately when I try to attach a photo to a ticket. Phone: Samsung Galaxy M32.', 'Bug Report', 'high', 'in-progress', 4, 'a3', 20, 'Chat', [
      ['a', 1, 'Thank you for reporting this, Fatima. Does it happen with every photo or only with large images taken from the camera?'],
      ['c', 2.5, 'Only with photos from the camera. Screenshots upload fine.'],
      ['n', 3, 'Reproduced on Android 13 with images above 8 MB. Bug logged as MOB-412.']]],
    ['How do I export my ticket history?', 'Is there a way to download all our past tickets as an Excel or CSV file for our quarterly review?', 'General', 'low', 'resolved', 0, 'a6', 30, 'Email', [
      ['a', 6, 'Hi John, go to Tickets, apply any filters you need and click "Export CSV". The file opens directly in Excel.'],
      ['c', 9, 'Perfect, that worked.']]],
    ['Two-factor authentication code not received', 'I enabled 2FA last week and now the SMS code never arrives. I am locked out of the admin panel.', 'Account', 'critical', 'new', 6, null, 1.2, 'Phone', []],
    ['Request to add 5 more user seats', 'We are onboarding new staff next week. Please add 5 more seats to our Business plan and share the revised quote.', 'Billing', 'medium', 'on-hold', 7, 'a4', 52, 'Email', [
      ['a', 3, 'Hi Arjun, happy to help. Could you confirm whether the new seats should be billed monthly or added to your annual contract?'],
      ['n', 3.2, 'Waiting for customer to confirm billing cycle before generating quote.']]],
    ['Dashboard loading very slowly', 'Since yesterday the reports dashboard takes more than 30 seconds to load. Our internet connection is fine.', 'Technical', 'high', 'resolved', 8, 'a1', 75, 'Web', [
      ['a', 1, 'Hi Emily, thanks for flagging this. We are seeing higher load on one of our database servers and are scaling it up now.'],
      ['a', 6, 'The server has been upgraded and the dashboard should now load in under 3 seconds. Could you please confirm?'],
      ['c', 8, 'Yes, it is much faster now. Thanks for the quick fix!']]],
    ['Unable to reset password', 'The password reset link says "This link has expired" even though I clicked it within a minute.', 'Account', 'high', 'closed', 9, 'a5', 260, 'Web', [
      ['a', 1, 'Hi Irfan, I have sent you a fresh reset link that is valid for 24 hours. Please try again.'],
      ['c', 3, 'That worked, I am back in. Thank you.']]],
    ['Need GST invoice for October', 'Please send a GST compliant invoice for our October payment. Our accounts team needs it for filing.', 'Billing', 'low', 'closed', 3, 'a4', 330, 'Email', [
      ['a', 4, 'Hi Vikram, the October invoice is attached to your billing page and has also been emailed to accounts@mehtatraders.com.']]],
    ['Email notifications going to spam', 'All ticket update emails from your system land in our Gmail spam folder.', 'Technical', 'medium', 'in-progress', 2, 'a3', 44, 'Email', [
      ['a', 2, 'Hi Ananya, we are adding a DKIM record for our sending domain. Meanwhile, please mark one of the emails as "Not spam" so Gmail learns.']]],
    ['Integrate with WhatsApp Business', 'Can customers raise tickets through WhatsApp? Most of our clients prefer WhatsApp over email.', 'Feature Request', 'medium', 'new', 6, null, 9, 'Chat', []],
    ['Wrong plan shown after upgrade', 'I upgraded to Business yesterday but my account still shows the Starter plan limits.', 'Billing', 'high', 'resolved', 1, 'a4', 7, 'Web', [
      ['a', 1.5, 'Hi Sarah, the plan change was stuck in our queue. I have applied it manually and you should now see the Business plan limits.'],
      ['c', 3, 'Yes, it shows Business now. Thanks!']]],
    ['Search returns no results', 'Searching for customer names in the contacts module returns nothing, even for names I can see in the list.', 'Bug Report', 'medium', 'on-hold', 0, 'a3', 70, 'Web', [
      ['a', 2, 'Hi John, could you share one example name that does not show up in search? I will check the search index for your workspace.'],
      ['n', 2.1, 'Possible stale search index. Waiting for example from customer.']]],
    ['Add Tamil language support', 'Our support staff would like to use the app in Tamil. Is regional language support planned?', 'Feature Request', 'low', 'on-hold', 6, 'a2', 150, 'Web', [
      ['a', 5, 'Hi Lakshmi, thanks for the suggestion. Tamil and Hindi are on our roadmap for next quarter. I will keep this ticket open and update you once the beta is ready.']]],
    ['API returns 429 Too Many Requests', 'Our integration started failing with HTTP 429 from the /v2/tickets endpoint. We send roughly 40 requests per minute.', 'Technical', 'high', 'new', 7, null, 0.6, 'Email', []],
    ['Change company name on account', 'We rebranded from "Green Leaf Organics" to "GreenLeaf Foods". Please update the company name on our account and invoices.', 'Account', 'low', 'resolved', 6, 'a5', 140, 'Email', [
      ['a', 4, 'Done! The company name now shows as GreenLeaf Foods on your profile and on all future invoices.']]],
    ['Refund for duplicate charge', 'We were charged twice for the December subscription. Please refund one of the charges.', 'Billing', 'high', 'closed', 8, 'a4', 410, 'Email', [
      ['a', 2, 'Hi Emily, I can confirm the duplicate charge. A refund of $49 has been issued and will reflect in 3-5 business days.'],
      ['c', 30, 'Refund received. Thank you.']]],
    ['Attachments not opening on iPhone', 'PDF attachments in tickets show a blank page on Safari (iOS 17).', 'Bug Report', 'medium', 'resolved', 4, 'a3', 12, 'Chat', [
      ['a', 3, 'Hi Fatima, we released a fix for PDF previews on Safari this morning. Please refresh the page and try again.'],
      ['c', 6, 'Works now, thanks.']]],
    ['Training session for new agents', 'Can your team run a 1-hour onboarding session for our 6 new support agents next week?', 'General', 'low', 'in-progress', 9, 'a2', 60, 'Phone', [
      ['a', 4, 'Hi Irfan, absolutely. Would Tuesday or Wednesday at 11 AM work for your team?']]],
    ['Bulk import of customers failing', 'Uploading our 2,000 row customer CSV fails at row 1,214 with "Unexpected format".', 'Technical', 'medium', 'new', 3, null, 4, 'Web', []],
    ['Data not syncing between web and mobile', 'Tickets I update on the mobile app do not show up on the web dashboard until I log out and log in again.', 'Bug Report', 'critical', 'resolved', 5, 'a1', 50, 'Web', [
      ['a', 0.5, 'Hi Rohan, this is a known issue since this morning’s release. Our engineers are rolling back the change.'],
      ['a', 3, 'The rollback is complete and sync is working again. Sorry for the inconvenience!'],
      ['c', 4, 'Confirmed, everything syncs now.']]],
    ['Cannot add new agent – seat limit reached', 'We removed two agents last month but the system still says our seat limit is full.', 'Account', 'medium', 'in-progress', 7, 'a5', 22, 'Web', [
      ['a', 1, 'Hi Arjun, deactivated agents still hold a seat until they are deleted. I am checking your account now.']]],
    ['Suggestion: canned responses for agents', 'It would save us a lot of time if agents could insert saved replies into tickets.', 'Feature Request', 'low', 'closed', 2, 'a2', 500, 'Web', [
      ['a', 10, 'Great news, Ananya! Saved replies are now available in the reply box. Thanks for the suggestion.']]],
    ['SLA report shows incorrect times', 'The SLA report counts weekends in resolution time. Our business hours are Monday to Friday.', 'Technical', 'medium', 'resolved', 8, 'a6', 230, 'Email', [
      ['a', 5, 'Hi Emily, you can now enable "Business hours only" in the SLA settings. The report will exclude weekends after that.'],
      ['c', 20, 'Thanks, enabled it and the numbers look right.']]]
  ];

  // CSAT ratings for some resolved/closed tickets (index in T → [rating, comment])
  const CSAT = {
    3: [5, 'Quick and polite support.'],
    8: [5, 'Fixed within the same day, great job.'],
    9: [4, 'Took a while but sorted.'],
    13: [5, ''],
    18: [3, 'Refund took longer than expected.'],
    19: [5, 'Very helpful.'],
    22: [4, ''],
    24: [5, 'Love this feature!']
  };

  const articles = [
    { title: 'How to reset your password', category: 'Account', faq: true,
      content: 'If you forgot your password, you can reset it in a few steps:\n\n- Click "Forgot password?" on the sign in page.\n- Enter the email address linked to your account.\n- Open the reset email and click the link within 24 hours.\n- Choose a new password with at least 6 characters.\n\nIf the email does not arrive within 5 minutes, check your spam folder or raise a ticket with the category "Account".' },
    { title: 'How do I raise a support ticket?', category: 'General', faq: true,
      content: 'Go to "Create Ticket" from the sidebar. Add a short subject, describe the issue in detail, choose a category and a priority, and click "Submit Ticket".\n\nYou will receive an email confirmation with your ticket number. You can follow the progress and reply to our team from "My Tickets".' },
    { title: 'What do the ticket priorities mean?', category: 'General', faq: true,
      content: 'We use four priority levels:\n\n- Critical – your business is stopped (e.g. you cannot log in at all). First reply within 1 hour.\n- High – a major feature is not working. First reply within 2 hours.\n- Medium – something is not working as expected but there is a workaround. First reply within 4 hours.\n- Low – questions, suggestions and minor issues. First reply within 8 hours.' },
    { title: 'Understanding ticket statuses', category: 'General', faq: true,
      content: 'Every ticket moves through these statuses:\n\n- New – we have received your ticket.\n- In Progress – an agent is working on it.\n- On Hold – we are waiting for information from you or from a third party.\n- Resolved – we believe the issue is fixed. Reply if it is not.\n- Closed – the ticket is complete.' },
    { title: 'Payment failed but money was debited', category: 'Billing', faq: true,
      content: 'Sometimes a payment fails after the bank has already debited the amount. In most cases the bank reverses it automatically within 5–7 working days.\n\nIf the amount is not back after 7 days, raise a Billing ticket with the transaction ID and the date of payment and our billing team will trace it with the payment gateway.' },
    { title: 'Downloading GST invoices', category: 'Billing', faq: false,
      content: 'All invoices are available under Billing > Invoices. Click the download icon next to any invoice to save it as PDF.\n\nTo change the GSTIN or company name printed on invoices, update your company profile first, then ask us to regenerate older invoices if needed.' },
    { title: 'Setting up two-factor authentication (2FA)', category: 'Account', faq: false,
      content: '2FA adds a second step to your login.\n\n- Open Profile > Security.\n- Choose SMS or an authenticator app (recommended).\n- Scan the QR code or enter your phone number.\n- Enter the 6 digit code to confirm.\n\nKeep your backup codes in a safe place. If you lose access to your phone, contact support with a Critical priority ticket.' },
    { title: 'Fixing "Too Many Requests" (HTTP 429) API errors', category: 'Technical', faq: false,
      content: 'The API allows 30 requests per minute per key. When you go above this limit the API returns HTTP 429.\n\n- Add a short wait and retry when you receive a 429 response.\n- Use the bulk endpoints to update many records in one request.\n- Contact us if you need a higher limit for your plan.' },
    { title: 'Supported browsers and devices', category: 'Technical', faq: false,
      content: 'TicketHub works on the latest two versions of Chrome, Edge, Firefox and Safari. The mobile apps support Android 10+ and iOS 15+.\n\nIf a page does not load correctly, clear your browser cache or try a private window first.' },
    { title: 'Importing customers from a CSV file', category: 'Technical', faq: false,
      content: 'Prepare a CSV file with the columns: name, email, phone, company. The first row must contain the column names.\n\n- Save the file as UTF-8.\n- Make sure every row has a valid email address.\n- Remove empty rows at the end of the file.\n\nFiles up to 5,000 rows can be imported at once.' }
  ];

  const templates = [
    { name: 'Password reset problem', category: 'Account', priority: 'high',
      subject: 'Unable to reset my password',
      description: 'Email address on the account:\nWhat happens when I click the reset link:\nBrowser / device:' },
    { name: 'Refund request', category: 'Billing', priority: 'medium',
      subject: 'Refund request for invoice #',
      description: 'Invoice number:\nAmount:\nReason for refund:\nPreferred refund method:' },
    { name: 'Bug report', category: 'Bug Report', priority: 'medium',
      subject: 'Bug: ',
      description: 'Steps to reproduce:\n1.\n2.\n3.\n\nExpected result:\nActual result:\nApp version / browser:' },
    { name: 'Feature request', category: 'Feature Request', priority: 'low',
      subject: 'Feature request: ',
      description: 'What would you like to do?\nWhy is it important for your team?\nHow do you handle it today?' }
  ];

  /** Builds the full starter data set. `hashFn(password, salt)` returns a promise. */
  async function build(hashFn, nowMs = Date.now()) {
    const at = hoursAgo => new Date(nowMs - hoursAgo * 3600 * 1000).toISOString();
    const salt = () => Math.random().toString(36).slice(2, 12);

    // ---- users (simulated login) ----
    const userSpecs = [
      { id: 'u1', name: 'Meera Nair',   email: 'admin@tickethub.com', role: 'admin',    password: 'admin123',    title: 'Support Manager' },
      { id: 'u2', name: 'Priya Raman',  email: 'priya@tickethub.com', role: 'agent',    password: 'agent123',    title: 'Support Engineer', agentId: 'a3' },
      { id: 'u3', name: 'Alice Johnson',email: 'alice@tickethub.com', role: 'agent',    password: 'agent123',    title: 'Senior Support Engineer', agentId: 'a1' },
      { id: 'u4', name: 'John Smith',   email: 'john@example.com',    role: 'customer', password: 'customer123', title: 'Operations Lead', company: 'Smith & Co.' },
      { id: 'u5', name: 'Sarah Johnson',email: 'sarah@example.com',   role: 'customer', password: 'customer123', title: 'Founder', company: 'Bloom Studio' }
    ];
    const users = [];
    for (const u of userSpecs) {
      const s = salt();
      const { password, ...rest } = u;
      users.push({ ...rest, phone: '', company: u.company || 'TicketHub', salt: s, passwordHash: await hashFn(password, s), createdAt: at(900) });
    }

    // ---- agents ----
    const agentList = agents.map((a, i) => ({ ...a, createdAt: at(1500 - i * 40) }));
    const agentName = id => (agents.find(a => a.id === id) || {}).name;

    // ---- tickets, messages, activity ----
    const tickets = [], messages = [], activity = [], emails = [];
    let msgN = 1, actN = 1, mailN = 1;
    const log = (ticket, type, text, actor, hoursAgo) =>
      activity.push({ id: 'ac' + (actN++), ticketId: ticket.id, ticketNumber: ticket.number, type, text, actor, actorId: '', createdAt: at(hoursAgo) });

    T.forEach((row, i) => {
      const [subject, description, category, priority, status, custIdx, agentId, ago, channel, convo] = row;
      const customer = customers[custIdx];
      const number = 1001 + i;
      const id = 't' + number;
      const created = ago;
      const lastMsg = convo.length ? convo[convo.length - 1][1] : 0;
      const firstAgentReply = convo.find(m => m[0] === 'a');
      const resolvedAfter = (status === 'resolved' || status === 'closed') ? Math.max(lastMsg, 1) + 0.2 : null;

      const ticket = {
        id, number, subject, description, category, priority, status, channel,
        assigneeId: agentId,
        requesterName: customer.name,
        requesterEmail: customer.email,
        createdBy: customer.name,
        createdAt: at(created),
        updatedAt: at(Math.max(created - Math.max(lastMsg, resolvedAfter || 0), 0)),
        firstResponseAt: firstAgentReply ? at(created - firstAgentReply[1]) : null,
        resolvedAt: resolvedAfter ? at(created - resolvedAfter) : null,
        closedAt: status === 'closed' ? at(Math.max(created - resolvedAfter - 24, 0.5)) : null,
        dueAt: at(created - SLA.resolution[priority]),
        tags: [],
        csat: null
      };
      if (CSAT[i]) ticket.csat = { rating: CSAT[i][0], comment: CSAT[i][1], at: at(Math.max(created - resolvedAfter - 2, 0.3)) };
      tickets.push(ticket);

      // activity timeline
      log(ticket, 'created', `${customer.name} created ticket #${number} via ${channel}`, customer.name, created);
      if (agentId) log(ticket, 'assigned', `Ticket #${number} assigned to ${agentName(agentId)}`, 'Meera Nair', created - 0.15);
      if (status !== 'new') log(ticket, 'status', `Status of #${number} changed to In Progress`, agentName(agentId) || 'Meera Nair', created - 0.2);
      if (status === 'on-hold') log(ticket, 'status', `Status of #${number} changed to On Hold`, agentName(agentId), created - lastMsg - 0.05);
      if (resolvedAfter) log(ticket, 'status', `Status of #${number} changed to Resolved`, agentName(agentId), created - resolvedAfter);
      if (status === 'closed') log(ticket, 'status', `Status of #${number} changed to Closed`, agentName(agentId), Math.max(created - resolvedAfter - 24, 0.5));
      if (ticket.csat) log(ticket, 'csat', `${customer.name} rated #${number} ${ticket.csat.rating}/5`, customer.name, Math.max(created - resolvedAfter - 2, 0.3));

      // conversation
      convo.forEach(([who, after, text]) => {
        const isCustomer = who === 'c';
        messages.push({
          id: 'm' + (msgN++),
          ticketId: id,
          message: text,
          sender: isCustomer ? customer.name : agentName(agentId),
          senderRole: isCustomer ? 'customer' : 'agent',
          internal: who === 'n',
          timestamp: at(created - after)
        });
        if (who !== 'n') {
          log(ticket, 'reply', `${isCustomer ? customer.name : agentName(agentId)} ${who === 'n' ? 'added a note on' : 'replied on'} #${number}`, isCustomer ? customer.name : agentName(agentId), created - after);
        }
      });

      // simulated email log for the most recent tickets
      if (created < 80) {
        emails.push({ id: 'e' + (mailN++), ticketId: id, to: customer.email, toName: customer.name, event: 'Ticket received',
          subject: `[#${number}] We received your request: ${subject}`,
          body: `Hi ${customer.name.split(' ')[0]},\n\nThanks for contacting TicketHub Support. Your ticket #${number} has been created with ${PRIORITY_INFO[priority].label} priority. Our team will reply within ${SLA.response[priority]} hour(s).\n\n– TicketHub Support`,
          createdAt: at(created) });
        if (agentId) {
          const ag = agents.find(a => a.id === agentId);
          emails.push({ id: 'e' + (mailN++), ticketId: id, to: ag.email, toName: ag.name, event: 'Ticket assigned',
            subject: `[#${number}] New ticket assigned to you`,
            body: `Hi ${ag.name.split(' ')[0]},\n\nTicket #${number} "${subject}" (${PRIORITY_INFO[priority].label}) has been assigned to you.\n\n– TicketHub`,
            createdAt: at(created - 0.15) });
        }
      }
    });

    const articleList = articles.map((a, i) => ({
      id: 'kb' + (i + 1), ...a, tags: [],
      views: 40 + ((i * 37) % 160), helpful: 8 + ((i * 13) % 30), notHelpful: (i * 7) % 5,
      author: i % 2 ? 'Alice Johnson' : 'Meera Nair',
      createdAt: at(1200 - i * 60), updatedAt: at(600 - i * 30)
    }));

    const templateList = templates.map((t, i) => ({ id: 'tp' + (i + 1), ...t, createdAt: at(1000) }));

    const settings = [{
      id: 'app',
      companyName: 'TicketHub Support',
      supportEmail: 'support@tickethub.com',
      sla: SLA,
      autoAssign: true,
      emailNotifications: true,
      updatedAt: at(1000)
    }];

    return { users, agents: agentList, tickets, messages, activity, articles: articleList, templates: templateList, emails, settings };
  }

  return { build, SLA, customers };
})();

if (typeof module !== 'undefined') module.exports = { SeedData };
