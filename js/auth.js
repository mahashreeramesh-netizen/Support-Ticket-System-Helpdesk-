/* =========================================================================
   TicketHub – auth.js
   Simulated login / register. Accounts are stored in the "users"
   collection with a salted SHA-256 password hash (never plain text).
   Roles:
     admin    – full access, manages agents, users, SLA and templates
     agent    – works on tickets, writes knowledge base articles
     customer – raises tickets and follows their own tickets
   ========================================================================= */

const Auth = (() => {
  const SESSION_KEY = 'tickethub.session';
  let current = null;

  function storageFor(remember) { return remember ? LS : SS; }

  function saveSession(userId, remember) {
    LS.removeItem(SESSION_KEY);
    SS.removeItem(SESSION_KEY);
    storageFor(remember).setItem(SESSION_KEY, userId);
  }

  return {
    /** Restores the signed in user from a previous visit. */
    restore() {
      const id = LS.getItem(SESSION_KEY) || SS.getItem(SESSION_KEY);
      current = id ? Store.get('users', id) : null;
      return current;
    },

    user() {
      // Always return the latest copy (another tab may have edited the profile)
      if (current) current = Store.get('users', current.id) || current;
      return current;
    },

    isAdmin() { return current && current.role === 'admin'; },
    isAgent() { return current && current.role === 'agent'; },
    isStaff() { return current && (current.role === 'admin' || current.role === 'agent'); },
    isCustomer() { return current && current.role === 'customer'; },

    /** Agent record linked to the signed-in user (if they are an agent). */
    agent() {
      if (!current) return null;
      return Store.find('agents', a => a.id === current.agentId || a.email.toLowerCase() === current.email.toLowerCase());
    },

    async login(email, password, remember) {
      const user = Store.find('users', u => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!user) throw new Error('No account found with this email.');
      if (user.disabled) throw new Error('This account has been disabled. Please contact your administrator.');
      const hash = await hashPassword(password, user.salt);
      if (hash !== user.passwordHash) throw new Error('Incorrect password. Please try again.');
      current = user;
      saveSession(user.id, remember);
      Store.put('users', { ...user, lastLoginAt: new Date().toISOString() });
      return user;
    },

    async register({ name, email, password, company }) {
      if (Store.find('users', u => u.email.toLowerCase() === email.trim().toLowerCase())) {
        throw new Error('An account with this email already exists.');
      }
      const salt = Math.random().toString(36).slice(2, 12);
      const user = {
        id: uid('u'),
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role: 'customer',
        title: '',
        company: company.trim(),
        phone: '',
        salt,
        passwordHash: await hashPassword(password, salt),
        createdAt: new Date().toISOString()
      };
      Store.put('users', user);
      current = user;
      saveSession(user.id, true);
      return user;
    },

    async changePassword(oldPw, newPw) {
      const user = this.user();
      if (await hashPassword(oldPw, user.salt) !== user.passwordHash) throw new Error('Your current password is incorrect.');
      const salt = Math.random().toString(36).slice(2, 12);
      Store.put('users', { ...user, salt, passwordHash: await hashPassword(newPw, salt) });
    },

    logout() {
      current = null;
      LS.removeItem(SESSION_KEY);
      SS.removeItem(SESSION_KEY);
    }
  };
})();
