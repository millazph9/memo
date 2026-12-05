// Mémo : accès aux données.
// Deux versions avec les mêmes fonctions : Firebase (vraie base partagée) et démo (tout reste sur le téléphone).
(function () {
  const norm = p => String(p).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
  // Le pseudo sert d'identifiant de connexion, le code de récupération sert de mot de passe.
  const EMAIL = p => norm(p) + '@utilisateurs.memo-mesmots.app';
  const clone = x => JSON.parse(JSON.stringify(x));

  function firebaseDB(cfg) {
    const F = window.FB, app = F.initializeApp(cfg), auth = F.getAuth(app), db = F.getFirestore(app);
    const ms = t => (t && t.toMillis) ? t.toMillis() : (typeof t === 'number' ? t : Date.now());
    const wordOf = d => { const x = d.data(); return { id: d.id, ...x, createdAt: ms(x.createdAt), learners: x.learners || {} }; };
    const cache = {};
    let onErr = () => {};
    async function profile(uid) {
      if (cache[uid]) return cache[uid];
      const s = await F.getDoc(F.doc(db, 'users', uid));
      if (!s.exists()) return null;
      return (cache[uid] = { uid, pseudo: s.data().pseudo });
    }
    return {
      demo: false,
      norm,
      setErrorHandler(fn) { onErr = fn; },
      onAuth(cb) {
        return F.onAuthStateChanged(auth, async u => {
          if (!u) return cb(null);
          try { const p = await profile(u.uid); cb({ uid: u.uid, pseudo: p ? p.pseudo : null }); }
          catch (e) { onErr(e); cb({ uid: u.uid, pseudo: null }); }
        });
      },
      async signUp(pseudo, code) {
        const lower = norm(pseudo);
        const ex = await F.getDoc(F.doc(db, 'pseudos', lower));
        if (ex.exists()) throw { code: 'taken' };
        let cred;
        try { cred = await F.createUserWithEmailAndPassword(auth, EMAIL(pseudo), code); }
        catch (e) { if (e.code === 'auth/email-already-in-use') throw { code: 'taken' }; throw e; }
        const uid = cred.user.uid, b = F.writeBatch(db);
        b.set(F.doc(db, 'pseudos', lower), { uid });
        b.set(F.doc(db, 'users', uid), { pseudo, pseudoLower: lower, createdAt: F.serverTimestamp() });
        await b.commit();
        cache[uid] = { uid, pseudo };
        return { uid, pseudo };
      },
      async signIn(pseudo, code) {
        try { await F.signInWithEmailAndPassword(auth, EMAIL(pseudo), code); }
        catch (e) { throw { code: e.code === 'auth/network-request-failed' ? 'network' : 'bad' }; }
      },
      signOut() { return F.signOut(auth); },
      async findByPseudo(p) { const s = await F.getDoc(F.doc(db, 'pseudos', norm(p))); return s.exists() ? s.data().uid : null; },
      profile,
      async addFriend(me, other) {
        const m = [me, other].sort(), ref = F.doc(db, 'friendships', m.join('_'));
        const s = await F.getDoc(ref);
        if (s.exists()) return false;
        await F.setDoc(ref, { members: m, createdAt: F.serverTimestamp() });
        return true;
      },
      async removeFriend(me, other) { await F.deleteDoc(F.doc(db, 'friendships', [me, other].sort().join('_'))); },
      watchFriends(me, cb) {
        return F.onSnapshot(F.query(F.collection(db, 'friendships'), F.where('members', 'array-contains', me)), async s => {
          const ids = s.docs.map(d => d.data().members.find(x => x !== me));
          const ps = await Promise.all(ids.map(id => profile(id).catch(() => null)));
          cb(ps.filter(Boolean));
        }, onErr);
      },
      async sendWord(me, w) {
        await F.addDoc(F.collection(db, 'words'), {
          author: me.uid, authorPseudo: me.pseudo, word: w.word, def: w.def, source: w.source || '',
          recipients: w.recipients, learners: {}, createdAt: F.serverTimestamp()
        });
      },
      watchInbox(me, cb) { return F.onSnapshot(F.query(F.collection(db, 'words'), F.where('recipients', 'array-contains', me)), s => cb(s.docs.map(wordOf)), onErr); },
      watchMine(me, cb) { return F.onSnapshot(F.query(F.collection(db, 'words'), F.where('author', '==', me)), s => cb(s.docs.map(wordOf)), onErr); },
      watchInventory(me, cb) {
        return F.onSnapshot(F.collection(db, 'users', me, 'inventory'), s => cb(s.docs.map(d => { const x = d.data(); return { id: d.id, ...x, at: ms(x.at) }; })), onErr);
      },
      async learn(me, w) {
        await F.updateDoc(F.doc(db, 'words', w.id), { ['learners.' + me.uid]: me.pseudo });
        await F.setDoc(F.doc(db, 'users', me.uid, 'inventory', w.id), {
          word: w.word, def: w.def, source: w.source || '', fromUid: w.author, fromPseudo: w.authorPseudo, at: F.serverTimestamp()
        });
      },
      async unlearn(me, w) {
        try { await F.updateDoc(F.doc(db, 'words', w.id), { ['learners.' + me.uid]: F.deleteField() }); } catch (e) { /* mot supprimé par son auteur */ }
        await F.deleteDoc(F.doc(db, 'users', me.uid, 'inventory', w.id));
      },
      watchComments(id, cb, onFail) {
        return F.onSnapshot(F.collection(db, 'words', id, 'comments'),
          s => cb(s.docs.map(d => { const x = d.data(); return { id: d.id, ...x, at: ms(x.at) }; }).sort((a, b) => a.at - b.at)),
          e => onFail && onFail(e));
      },
      async addComment(me, id, text) {
        await F.addDoc(F.collection(db, 'words', id, 'comments'), { uid: me.uid, pseudo: me.pseudo, text, at: F.serverTimestamp() });
      },
      async deleteWord(id) { await F.deleteDoc(F.doc(db, 'words', id)); }
    };
  }

  // Version démo : une fausse base gardée dans le téléphone, avec une amie fictive pour essayer.
  function demoDB() {
    const K = 'memo-demo-db', SK = 'memo-demo-session';
    const MULTI = location.search.includes('multi'), sess = MULTI ? sessionStorage : localStorage; // « multi » sert aux tests à plusieurs onglets
    const empty = () => ({ users: {}, pseudos: {}, friendships: {}, words: {}, comments: {}, inventory: {} });
    const load = () => { try { return JSON.parse(localStorage.getItem(K)) || empty(); } catch (e) { return empty(); } };
    let D = load();
    const watchers = new Set();
    const fire = () => { for (const w of watchers) w(); };
    const save = () => { try { localStorage.setItem(K, JSON.stringify(D)); } catch (e) {} fire(); };
    window.addEventListener('storage', e => { if (e.key === K) { D = load(); fire(); } });
    const watch = fn => { watchers.add(fn); setTimeout(fn, 0); return () => watchers.delete(fn); };
    let authCb = null;
    const cur = () => { const u = sess.getItem(SK); return u && D.users[u] ? { uid: u, pseudo: D.users[u].pseudo } : null; };
    const uidGen = p => p + Math.random().toString(36).slice(2, 9);
    function seed(me) {
      if (D.pseudos['clara-demo']) { const c = D.pseudos['clara-demo']; D.friendships[[me.uid, c].sort().join('_')] = { members: [me.uid, c].sort() }; return; }
      const c = uidGen('u'); D.users[c] = { pseudo: 'Clara (démo)', code: '-' }; D.pseudos['clara-demo'] = c;
      D.friendships[[me.uid, c].sort().join('_')] = { members: [me.uid, c].sort() };
      const t = Date.now();
      D.words.wdemo1 = { id: 'wdemo1', author: c, authorPseudo: 'Clara (démo)', word: 'belliqueux', def: 'Qui aime la guerre, qui cherche la bagarre.', source: 'Lu dans Les Misérables', recipients: [me.uid], learners: {}, createdAt: t - 2 * 3600e3 };
      D.words.wdemo2 = { id: 'wdemo2', author: c, authorPseudo: 'Clara (démo)', word: 'sérendipité', def: 'Trouver par hasard une chose qu\'on ne cherchait pas, et qui tombe bien.', source: '', recipients: [me.uid], learners: {}, createdAt: t - 26 * 3600e3 };
    }
    return {
      demo: true,
      norm,
      setErrorHandler() {},
      onAuth(cb) { authCb = cb; setTimeout(() => cb(cur()), 0); return () => {}; },
      async signUp(pseudo, code) {
        const l = norm(pseudo);
        if (D.pseudos[l]) throw { code: 'taken' };
        const uid = uidGen('u'); D.pseudos[l] = uid; D.users[uid] = { pseudo, code };
        if (!MULTI) seed({ uid });
        save(); sess.setItem(SK, uid); return { uid, pseudo };
      },
      async signIn(p, code) {
        const uid = D.pseudos[norm(p)];
        if (!uid || D.users[uid].code !== code) throw { code: 'bad' };
        sess.setItem(SK, uid); authCb && authCb(cur());
      },
      async signOut() { sess.removeItem(SK); authCb && authCb(null); },
      async findByPseudo(p) { return D.pseudos[norm(p)] || null; },
      async profile(uid) { const u = D.users[uid]; return u ? { uid, pseudo: u.pseudo } : null; },
      async addFriend(a, b) { const m = [a, b].sort(), k = m.join('_'); if (D.friendships[k]) return false; D.friendships[k] = { members: m }; save(); return true; },
      async removeFriend(a, b) { delete D.friendships[[a, b].sort().join('_')]; save(); },
      watchFriends(me, cb) {
        return watch(() => cb(Object.values(D.friendships).filter(f => f.members.includes(me))
          .map(f => f.members.find(x => x !== me)).filter(u => D.users[u]).map(u => ({ uid: u, pseudo: D.users[u].pseudo }))));
      },
      async sendWord(me, w) {
        const id = 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        D.words[id] = { id, author: me.uid, authorPseudo: me.pseudo, word: w.word, def: w.def, source: w.source || '', recipients: w.recipients, learners: {}, createdAt: Date.now() };
        // l'amie fictive apprend les mots qu'on lui envoie, pour voir les statistiques
        const c = D.pseudos['clara-demo'];
        if (c && w.recipients.includes(c)) setTimeout(() => { if (D.words[id]) { D.words[id].learners[c] = 'Clara (démo)'; (D.comments[id] = D.comments[id] || []).push({ id: 'c' + Date.now(), uid: c, pseudo: 'Clara (démo)', text: 'Trop beau, merci !', at: Date.now() }); save(); } }, 2500);
        save();
      },
      watchInbox(me, cb) { return watch(() => cb(clone(Object.values(D.words).filter(w => w.recipients.includes(me))))); },
      watchMine(me, cb) { return watch(() => cb(clone(Object.values(D.words).filter(w => w.author === me)))); },
      watchInventory(me, cb) { return watch(() => cb(clone(Object.entries(D.inventory[me] || {}).map(([id, x]) => ({ id, ...x }))))); },
      async learn(me, w) {
        const W = D.words[w.id]; if (W) W.learners[me.uid] = me.pseudo;
        (D.inventory[me.uid] = D.inventory[me.uid] || {})[w.id] = { word: w.word, def: w.def, source: w.source || '', fromUid: w.author, fromPseudo: w.authorPseudo, at: Date.now() };
        save();
      },
      async unlearn(me, w) { const W = D.words[w.id]; if (W) delete W.learners[me.uid]; if (D.inventory[me.uid]) delete D.inventory[me.uid][w.id]; save(); },
      watchComments(id, cb) { return watch(() => cb(clone(D.comments[id] || []))); },
      async addComment(me, id, text) { (D.comments[id] = D.comments[id] || []).push({ id: 'c' + Date.now(), uid: me.uid, pseudo: me.pseudo, text, at: Date.now() }); save(); },
      async deleteWord(id) { delete D.words[id]; save(); }
    };
  }

  const cfg = window.FIREBASE_CONFIG;
  window.MemoDB = (cfg && cfg.apiKey && window.FB) ? firebaseDB(cfg) : demoDB();
})();
