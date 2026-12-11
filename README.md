# TicketHub – Support Ticket System (Helpdesk)

TicketHub is a helpdesk web application built with **HTML5, CSS3 and vanilla JavaScript**. Customers raise support tickets, the system assigns them to the right agent, agents reply and move the ticket through its statuses (New → In Progress → On Hold → Resolved → Closed), and managers follow SLA targets, agent workload and customer satisfaction from the dashboard and reports. No framework, no build step and no database server are needed: all data lives in JavaScript arrays and is saved in the browser with `localStorage`.

| | |
|---|---|
| **Task ID** | WD-CRM-004 |
| **Student code** | DAS-CRM-004 |
| **Domain** | CRM – Support Ticket (Helpdesk) |
| **Company** | Data Alcott Systems |
| **Internship** | Free Web Development Internship Online |
| **Task link** | https://www.freeinternships.in/blog/ |
| **Live website** | https://mahashreeramesh-netizen.github.io/Support-Ticket-System-Helpdesk-/ |
| **Demo video (YouTube)** | https://youtu.be/VJrWP4QRKMA?si=5nZtsyQUTQTmt7et |
| **Database** | Not required (JavaScript + localStorage) |

---

## Project Overview

A support team receives questions and problems from customers every day. Without a ticket system, emails get lost, two agents answer the same customer and nobody knows which issues are overdue. TicketHub gives every request a ticket number, a priority and a status, assigns it to an agent, keeps the whole conversation in one place and measures how quickly the team responds.

**Demo accounts** (click a chip on the sign-in page to fill them in)

| Role | Email | Password | What they can do |
|---|---|---|---|
| Admin | admin@tickethub.com | admin123 | Everything, plus agents, users, SLA policy and templates |
| Agent | priya@tickethub.com | agent123 | Work on tickets, internal notes, knowledge base, reports |
| Customer | john@example.com | customer123 | Raise tickets, reply, close / reopen, rate support |

New users can register from the **Create account** tab (they start as customers; an admin can change their role).

## Modules

| Module / Page | What it does |
|---|---|
| **Dashboard** | Ticket statistics, priority distribution, created vs resolved chart, status overview, agent performance, recent tickets and a live activity feed |
| **Ticket List** | All tickets with search, status tabs, filters (priority, category, assignee), sorting, pagination, bulk actions and CSV export |
| **Create Ticket** | Form with subject, description, category and priority, ticket templates, suggested help articles, auto-assignment and SLA preview |
| **Ticket Detail** | Conversation history, public replies and internal notes, status / priority / assignee changes, SLA timers, activity timeline, CSAT survey |
| **Ticket Assignment** | Auto-assign to the least busy agent of the right department, manual assignment, "Assign to me", bulk assignment |
| **Knowledge Base** | Help articles and FAQs by category with search, "Was this helpful?" votes and article editor for staff |
| **Agent Management** | Agents with department, availability (online / away / offline), skills, workload bar and performance |
| **Reports** | Ticket volume, average first reply and resolution time, SLA compliance, CSAT, category and channel breakdown, agent performance report |
| **User Management** | Login / register, profile, change password, admin user list with roles, enable / disable and password reset |

## Features

### Core features
- **Dashboard with ticket statistics** – total, open, unassigned, overdue, resolved today and CSAT score.
- **Create / Edit / Delete tickets** – validation, edit page, delete with confirmation (admins; customers can delete their own unassigned *New* tickets).
- **Ticket search & filter** – search by number, subject, customer or agent; filter by status, priority, category and agent; sort by date, priority or SLA due date.
- **Ticket detail view** – full conversation, timeline and all properties on one page.
- **Ticket assignment to agents** – automatic and manual, with live workload counts.
- **Status & priority management** – the four priorities (Critical, High, Medium, Low) and five statuses (New, In Progress, On Hold, Resolved, Closed) from the brief, colour coded everywhere.
- **Knowledge base / FAQs** – searchable articles, FAQ accordion, suggested articles while typing a ticket subject.
- **User login / register (simulated)** – three roles, passwords stored as salted SHA-256 hashes (never plain text), "keep me signed in".

### Bonus features
- **Ticket comments / replies** – public replies and private internal notes, saved replies for agents, Ctrl + Enter to send.
- **Email notifications (simulated)** – an email is "sent" when a ticket is created, assigned, answered or resolved; every email is listed in the **Email Log**.
- **Agent performance reports** – resolved tickets, average first reply, average resolution time, SLA met % and CSAT per agent; export to CSV.
- **SLA management** – first-reply and resolution targets per priority (editable by the admin), countdown and "Overdue" badges, SLA compliance report.
- **CSAT survey (simulated)** – the customer rates a resolved ticket from 1 to 5 stars with a comment.
- **Ticket templates** – start a ticket from a template (password reset, refund, bug report, feature request); admins manage templates.
- **Dark mode toggle** – remembered between visits.

### Extra
- **Live updates** – open the app in two tabs (for example an agent and a customer). When one of them changes a ticket, the other screen updates instantly and shows a notification – no refresh needed.
- Notification bell, global search (press **/**), fully responsive layout with hamburger menu, tables that turn into cards on phones, JSON backup and "Reset demo data".

## Screenshots

| Login | Dashboard |
|---|---|
| ![Login](assets/screenshots/01-login.png) | ![Dashboard](assets/screenshots/02-dashboard.png) |

| Ticket List | Create Ticket |
|---|---|
| ![Ticket list](assets/screenshots/03-ticket-list.png) | ![Create ticket](assets/screenshots/04-create-ticket.png) |

| Ticket Detail | Ticket Assignment |
|---|---|
| ![Ticket detail](assets/screenshots/05-ticket-detail.png) | ![Assignment](assets/screenshots/06-ticket-assignment.png) |

| Knowledge Base | Article |
|---|---|
| ![Knowledge base](assets/screenshots/07-knowledge-base.png) | ![Article](assets/screenshots/08-kb-article.png) |

| Agents | Reports |
|---|---|
| ![Agents](assets/screenshots/09-agents.png) | ![Reports](assets/screenshots/10-reports.png) |

| SLA & Settings | Email Notifications |
|---|---|
| ![SLA](assets/screenshots/11-sla-settings.png) | ![Emails](assets/screenshots/12-email-notifications.png) |

| User Management | Dark Mode |
|---|---|
| ![Users](assets/screenshots/13-user-management.png) | ![Dark mode](assets/screenshots/14-dark-mode.png) |

| Customer Portal | CSAT Survey |
|---|---|
| ![Customer](assets/screenshots/15-customer-portal.png) | ![CSAT](assets/screenshots/16-csat-survey.png) |

| Mobile View | | | |
|---|---|---|---|
| ![Mobile dashboard](assets/screenshots/18-mobile-dashboard.png) | ![Mobile tickets](assets/screenshots/19-mobile-ticket-list.png) | ![Mobile menu](assets/screenshots/20-mobile-menu.png) | ![Mobile ticket](assets/screenshots/21-mobile-ticket-detail.png) |

## Technologies Used

| Technology | Used for |
|---|---|
| HTML5 | Page structure, semantic sections, forms |
| CSS3 | Grid / Flexbox layout, CSS variables, dark mode, animations, media queries, print styles |
| JavaScript (ES6+) | Hash routing, CRUD, search / filter / sort, assignment logic, SLA timers, live updates, localStorage |
| SVG | Charts (donut, columns, rings) and the favicon |
| Web Crypto API | SHA-256 password hashing |
| Font Awesome 6.5.1 | Icons (bundled in `vendor/`, so they work offline) |
| Fonts | Sora (headings), Manrope (text), JetBrains Mono (ticket numbers) – bundled in `vendor/fonts`, SIL Open Font License |

## Folder Structure

```
support-ticket-system/
├── index.html              # Login screen, icon sidebar, top header bar and one <section> per module
├── css/
│   └── style.css           # Theme (purple #7C3AED), layout, components, dark mode, responsive, print
├── js/
│   ├── utils.js            # Helpers: DOM, dates, toasts, modal, CSV export, password hashing
│   ├── data.js             # Sample data: tickets, agents, messages, articles, users, templates, SLA
│   ├── store.js            # Data layer: JavaScript arrays + localStorage + live sync between tabs
│   ├── auth.js             # Login, register, logout, roles, change password
│   ├── charts.js           # SVG charts (donut, columns, bars, rings)
│   ├── script.js           # App start-up, router, sidebar / top bar, notifications, shared ticket logic
│   ├── tickets.js          # Ticket list, create / edit ticket, ticket detail, replies, CSAT
│   └── pages.js            # Dashboard, knowledge base, agents, reports, users, email log, SLA settings, profile
├── assets/
│   ├── favicon.svg
│   └── screenshots/        # Screenshots used in this README
└── vendor/
    ├── fontawesome/        # Icon font (MIT / OFL licence)
    └── fonts/              # Sora, Manrope, JetBrains Mono (OFL licence)
```

## Data Storage

No database is required. Data is kept in JavaScript arrays of objects, as described in the task, and saved to `localStorage` so it survives a page refresh:

```js
// Sample ticket data stored in JavaScript (js/data.js)
let tickets = [
  {
    id: "t1001",
    number: 1001,
    subject: "Cannot access my account",
    description: "I've been trying to login for the past hour but keep getting an error message.",
    priority: "high",
    status: "in-progress",
    category: "Account",
    assigneeId: "a1",            // Alice Johnson
    createdBy: "John Smith",
    createdAt: "2026-12-08T15:27:00.000Z",
    updatedAt: "2026-12-08T18:33:00.000Z",
    dueAt: "2026-12-08T23:27:00.000Z"   // SLA target
  },
  // ...
];

// Sample agents data
let agents = [
  { id: "a1", name: "Alice Johnson", email: "alice@tickethub.com", department: "Technical Support", maxLoad: 8 },
  { id: "a2", name: "Bob Williams",  email: "bob@tickethub.com",   department: "Customer Service",  maxLoad: 10 }
];
```

- **Tickets** – id, subject, description, priority, status, category, assignee, created_by, created_at, updated_at (+ number, channel, SLA dates, CSAT)
- **Agents** – id, name, email, department, workload (calculated from open tickets), availability, skills
- **Ticket messages** – ticket_id, message, sender, timestamp, internal (note) flag
- **Knowledge base** – id, title, content, category, FAQ flag, views, helpful votes
- **Users** – simulated login (name, email, role, salted password hash)
- **Activity, emails, templates, settings** – timeline, simulated email log, ticket templates and SLA policy

Each collection is saved under its own key (`tickethub.tickets`, `tickethub.agents`, …). All reads and writes go through `js/store.js`, which also listens to the browser `storage` event: when another tab saves a change, every open tab re-renders immediately. **SLA & Settings → Reset demo data** restores the sample data.

## How to Run

**Option 1 – just open it**
1. Download or clone this repository.
2. Double-click `index.html` (Chrome, Edge, Firefox or Safari).
3. Sign in with one of the demo accounts above.

**Option 2 – local server (recommended)**
```bash
# from the project folder
npx http-server .          # or: python -m http.server 8000
```
Then open http://localhost:8080 (or http://localhost:8000).

**Try the live updates:** open the site in two browser tabs, sign in as the **customer** in one and the **agent** in the other (untick "Keep me signed in" so each tab keeps its own session). Create a ticket as the customer and watch it appear on the agent's screen.

## Deploy on GitHub Pages (live website)

1. Push this folder to a **public** GitHub repository (for example `support-ticket-system`). `index.html` must be at the top level of the repository.
2. Open the repository on GitHub → **Settings** → **Pages**.
3. Under **Build and deployment**, set **Source** to *Deploy from a branch*, choose the **main** branch and the **/ (root)** folder, then click **Save**.
4. Wait 1–2 minutes and refresh. GitHub shows the link: `https://<your-username>.github.io/support-ticket-system/`
5. Paste that link in the **Live website** row at the top of this README.

(Netlify or Vercel also work: drag the folder onto https://app.netlify.com/drop.)

## How to Use

1. **Customer** – sign in as John, click **New ticket**, pick a template or fill in the form and submit. Follow the ticket under **My Tickets**, reply to the agent and rate the support when it is resolved.
2. **Agent** – sign in as Priya, open **My queue** or **Unassigned**, click **Assign to me**, reply to the customer (or add an internal note) and set the status in the same step.
3. **Admin** – sign in as Meera, assign tickets in bulk, manage agents and users, change the SLA targets and templates, and review the **Reports** and **Email Log**.

## Learning Outcomes

- Building a multi-module single-page application with hash-based routing and role-based access
- Managing application state with JavaScript arrays and objects, and persisting it with localStorage
- CRUD operations, form validation, search, filters, sorting, pagination and bulk actions
- Business rules: auto-assignment by department and workload, SLA due dates, first-response tracking
- Real-time updates between browser tabs with the `storage` event
- Drawing charts with SVG; responsive layouts with CSS Grid, Flexbox and media queries; theming with CSS variables

## Author

**Mahashree.R** – Free Web Development Internship Online, Data Alcott Systems
Task: Support Ticket System (WD-CRM-004) · https://www.freeinternships.in/blog/
