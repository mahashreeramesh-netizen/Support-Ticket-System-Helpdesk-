/* =========================================================================
   TicketHub – store.js
   Data layer. All pages read and write through Store, never directly
   through localStorage, so the storage backend can be swapped.

   Default backend: JavaScript arrays kept in memory and saved to
   LS. Changes made in another tab arrive through the
   "storage" event, so two open tabs (e.g. an agent and a customer)
   see each other's updates live.

   Optional backend: if a cloud adapter is registered on
   window.TicketHubCloud (see docs/DEPLOYMENT.md), the same arrays are
   kept in sync with a hosted database in real time.
   ========================================================================= */

const Store = (() => {
  const COLLECTIONS = ['users', 'agents', 'tickets', 'messages', 'activity', 'articles', 'templates', 'emails', 'settings'];
  const PREFIX = 'tickethub.';
  const DATA_VERSION = '1';

  const cache = {};            // collection name -> array of items
  const listeners = [];        // functions called on every change
  let backend = null;          // { name, write(coll, item), remove(coll, id) }

  COLLECTIONS.forEach(c => { cache[c] = []; });

  function emit(collection, source) {
    listeners.forEach(fn => {
      try { fn(collection, source); } catch (err) { console.error(err); }
    });
  }

  /* ---------------- localStorage backend ---------------- */
  const localBackend = {
    name: 'local',

    async init() {
      if (LS.getItem(PREFIX + 'version') !== DATA_VERSION) {
        await this.seed();
      }
      COLLECTIONS.forEach(c => {
        try { cache[c] = JSON.parse(LS.getItem(PREFIX + c)) || []; }
        catch { cache[c] = []; }
      });

      // Live updates from other tabs / windows
      window.addEventListener('storage', e => {
        if (!e.key || !e.key.startsWith(PREFIX)) return;
        const coll = e.key.slice(PREFIX.length);
        if (!COLLECTIONS.includes(coll)) return;
        try { cache[coll] = JSON.parse(e.newValue) || []; } catch { cache[coll] = []; }
        emit(coll, 'remote');
      });
    },

    async seed() {
      const data = await SeedData.build(hashPassword);
      COLLECTIONS.forEach(c => LS.setItem(PREFIX + c, JSON.stringify(data[c] || [])));
      LS.setItem(PREFIX + 'version', DATA_VERSION);
    },

    persist(coll) {
      try {
        LS.setItem(PREFIX + coll, JSON.stringify(cache[coll]));
      } catch (err) {
        toast('Browser storage is full. Export a backup and reset the data.', 'error');
      }
    },

    write(coll) { this.persist(coll); },
    remove(coll) { this.persist(coll); }
  };

  /* ---------------- public API ---------------- */
  return {
    COLLECTIONS,

    /** Connects to the cloud database if available, otherwise uses LS. */
    async init() {
      if (window.TicketHubCloud) {
        try {
          backend = await window.TicketHubCloud.connect({
            collections: COLLECTIONS,
            setCollection(coll, items, source) {
              cache[coll] = items;
              emit(coll, source || 'remote');
            }
          });
        } catch (err) {
          console.warn('Cloud database unavailable, using browser storage.', err);
          backend = null;
        }
      }
      if (!backend) {
        backend = localBackend;
        await localBackend.init();
      }
      return backend.name;
    },

    mode() { return backend ? backend.name : 'local'; },

    all(coll) { return cache[coll] || []; },

    get(coll, id) { return (cache[coll] || []).find(item => String(item.id) === String(id)) || null; },

    find(coll, fn) { return (cache[coll] || []).find(fn) || null; },

    filter(coll, fn) { return (cache[coll] || []).filter(fn); },

    /** Inserts or updates an item (matched by id). */
    put(coll, item) {
      const list = cache[coll];
      const idx = list.findIndex(x => String(x.id) === String(item.id));
      if (idx >= 0) list[idx] = item; else list.push(item);
      cache[coll] = list.slice();
      const result = backend.write(coll, item);
      if (result && result.catch) result.catch(err => { console.error(err); toast('Could not save to the database. Please try again.', 'error'); });
      emit(coll, 'self');
      return item;
    },

    remove(coll, id) {
      cache[coll] = (cache[coll] || []).filter(x => String(x.id) !== String(id));
      const result = backend.remove(coll, id);
      if (result && result.catch) result.catch(err => { console.error(err); toast('Could not delete from the database.', 'error'); });
      emit(coll, 'self');
    },

    onChange(fn) { listeners.push(fn); },

    /** Removes all local data and loads the sample data again (local mode only). */
    async resetLocal() {
      COLLECTIONS.forEach(c => LS.removeItem(PREFIX + c));
      LS.removeItem(PREFIX + 'version');
      await localBackend.seed();
      COLLECTIONS.forEach(c => { cache[c] = JSON.parse(LS.getItem(PREFIX + c)) || []; });
      COLLECTIONS.forEach(c => emit(c, 'self'));
    },

    /** Full JSON backup of every collection. */
    exportAll() {
      const out = {};
      COLLECTIONS.forEach(c => { out[c] = cache[c]; });
      return out;
    },

    settings() {
      return cache.settings.find(s => s.id === 'app') || { id: 'app', sla: SeedData.SLA, emailNotifications: true, autoAssign: true, companyName: 'TicketHub Support' };
    }
  };
})();
