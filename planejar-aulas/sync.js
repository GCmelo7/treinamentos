/* Planejar aulas como designer · versão online
   Login, salvamento automático na nuvem (Supabase) e funcionamento sem internet.
   O guia continua salvando no aparelho (localStorage); esta camada sincroniza com a conta.
   © 2026 Gabriel Melo. */
(function () {
  'use strict';
  var C = window.GUIA_CONFIG || {};
  var ON = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase);
  var KEY = 'guia-planejar-aulas-v1', META = 'gpa__meta';
  var rawGet = Storage.prototype.getItem, rawSet = Storage.prototype.setItem, rawDel = Storage.prototype.removeItem;
  var G = window.GuiaSync = { on: ON, status: ON ? 'conectando' : 'local', at: null, user: null, perfil: null, admin: false };
  var client = ON ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'gpa-auth' } }) : null;
  G.client = client;

  /* ---------- utilidades ---------- */
  function h53(str) { var a = 0xdeadbeef, b = 0x41c6ce57; for (var i = 0, c; i < str.length; i++) { c = str.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36) }
  function hash(o) { return h53(JSON.stringify(o)) }
  function meta() { try { return JSON.parse(rawGet.call(localStorage, META) || '{}') } catch (e) { return {} } }
  function setMeta(m) { try { rawSet.call(localStorage, META, JSON.stringify(m)) } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) }
  function hhmm(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') }
  function liveS() { try { if (window.__guia && window.__guia.S) return window.__guia.S } catch (e) {} try { return JSON.parse(rawGet.call(localStorage, KEY) || 'null') } catch (e) { return null } }
  function blocos(p) { var c = (p && p.canvas) || {}, n = 0; for (var i = 1; i <= 8; i++) if (String(c['b' + i] || '').trim()) n++; return n }
  function isReal(id, p) { return id !== 'exemplo' && p && !p.ex }
  function vazio(p) {
    var any = function (o) { return o && Object.keys(o).some(function (k) { return Array.isArray(o[k]) && o[k].length }) };
    return !blocos(p) && !any(p.f1) && !any(p.f2) && !any(p.f3) && !any(p.f4) && !(p.meta && (p.meta.serie || p.meta.aula)) &&
      !(p.ficha && Object.keys(p.ficha).some(function (k) { return String(p.ficha[k] || '').trim() })) && /^(Meu planejamento|Canvas da mesa|Planejamento \d+)$/.test(p.nome || '');
  }
  function prefsOf(S) { return { cur: S.cur === 'exemplo' ? (S.prevCur || null) : S.cur, ctx: S.ctx || {}, ars: S.ars || {} } }
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')) }, ms) })]) }

  /* ---------- início do guia ---------- */
  var bootFn = null, ready = false;
  G.onReady = function (fn) { bootFn = fn; if (ready) start() };
  function start() {
    ready = true;
    document.documentElement.style.visibility = '';
    if (!bootFn) return;
    var f = bootFn; bootFn = null;
    try { f() } catch (e) { console.error(e) }
    addAccountButton(); G.paint();
    var dn = document.getElementById('dnav'); if (dn && !document.querySelector('#drawer .gpa-credit')) dn.insertAdjacentHTML('afterend', G.credit());
    if (ON && G.user) schedule(400);
  }

  /* ---------- indicador "Salvo" (substitui o do guia na versão online) ---------- */
  G.paint = function () {
    var el = document.getElementById('save'); if (!el) return;
    var t = G.at ? ' · ' + hhmm(G.at) : '';
    var map = {
      local: ['#8cc63f', 'Salvo neste aparelho' + ' · ' + hhmm(new Date())],
      conectando: ['#c9c2b0', 'Conectando…'],
      saving: ['#e0b43a', 'Salvando…'],
      ok: ['#8cc63f', 'Salvo na sua conta' + t],
      off: ['#d9822b', 'Sem internet · salvo no aparelho']
    };
    var m = map[G.status] || map.local;
    el.innerHTML = '<i style="background:' + m[0] + '"></i>' + esc(m[1]);
    el.title = G.status === 'off' ? 'Assim que a internet voltar, tudo vai para a sua conta automaticamente.' : '';
  };
  function setStatus(s) { G.status = s; if (s === 'ok') G.at = new Date(); G.paint() }

  /* ---------- salvamento automático ---------- */
  var timer = null, pushing = false, again = false, token = null;
  function schedule(ms) { if (!ON || !G.user) return; clearTimeout(timer); timer = setTimeout(push, ms == null ? 1200 : ms) }
  Storage.prototype.setItem = function (k, v) {
    try { rawSet.call(this, k, v) } finally { if (this === localStorage && k === KEY && ready && G.user) { if (G.status !== 'off') setStatus('saving'); schedule() } }
  };

  function diff() {
    var S = liveS(); if (!S || !S.plans) return null;
    var m = meta(); m.h = m.h || {};
    var rows = [], hs = {}, dels = [];
    Object.keys(S.plans).forEach(function (id) {
      var p = S.plans[id]; if (!isReal(id, p) || (vazio(p) && !m.h[id])) return;
      var hh = hash(p); if (m.h[id] === hh) return;
      hs[id] = hh;
      rows.push({
        user_id: G.user.id, plano_id: id, nome: p.nome || null,
        serie: (p.meta && p.meta.serie) || (p.ficha && p.ficha.serie) || null,
        disciplina: (p.ficha && p.ficha.disc) || null,
        blocos_preenchidos: blocos(p), dados: p,
        editado_no_aparelho: new Date(p.edit || Date.now()).toISOString(), apagado_em: null
      });
    });
    Object.keys(m.h).forEach(function (id) { if (m.h[id] !== 'x' && !S.plans[id]) dels.push(id) });
    var pr = prefsOf(S), hp = hash(pr);
    return { rows: rows, hs: hs, dels: dels, prefs: hp !== m.hp ? pr : null, hp: hp };
  }

  function push() {
    clearTimeout(timer);
    if (!ON || !G.user) return Promise.resolve();
    if (pushing) { again = true; return Promise.resolve() }
    var d = diff(); if (!d) return Promise.resolve();
    if (!d.rows.length && !d.dels.length && !d.prefs) { if (G.status !== 'off' || navigator.onLine) setStatus('ok'); return Promise.resolve() }
    pushing = true; setStatus('saving');
    var jobs = [];
    if (d.rows.length) jobs.push(client.from('pa_planejamentos').upsert(d.rows, { onConflict: 'user_id,plano_id', returning: 'minimal' }));
    if (d.dels.length) jobs.push(client.from('pa_planejamentos').update({ apagado_em: new Date().toISOString() }).eq('user_id', G.user.id).in('plano_id', d.dels));
    if (d.prefs) jobs.push(client.from('pa_perfis').update({ preferencias: d.prefs }).eq('user_id', G.user.id));
    return withTimeout(Promise.all(jobs), 20000).then(function (res) {
      res.forEach(function (r) { if (r && r.error) throw r.error });
      var m = meta(); m.h = m.h || {};
      Object.keys(d.hs).forEach(function (id) { m.h[id] = d.hs[id] });
      d.dels.forEach(function (id) { m.h[id] = 'x' });
      if (d.prefs) m.hp = d.hp;
      setMeta(m); setStatus('ok');
    }).catch(function (e) {
      console.warn('[guia] não salvou na nuvem:', e && (e.message || e));
      setStatus('off'); clearTimeout(timer); timer = setTimeout(push, 10000);
    }).finally(function () { pushing = false; if (again) { again = false; schedule(300) } });
  }
  G.saveNow = push;

  function beacon() {
    if (!ON || !G.user || !token) return;
    var d = diff(); if (!d || !d.rows.length) return;
    try {
      fetch(C.SUPABASE_URL + '/rest/v1/pa_planejamentos?on_conflict=user_id,plano_id', {
        method: 'POST', keepalive: true,
        headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(d.rows)
      }).catch(function () {});
    } catch (e) {}
  }
  var hiddenAt = 0;
  window.addEventListener('pagehide', beacon);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); beacon(); return }
    if (ready && G.user && hiddenAt && Date.now() - hiddenAt > 30000) checkRemote();
  });
  window.addEventListener('online', function () { if (G.user) schedule(200) });
  window.addEventListener('offline', function () { if (G.user) setStatus('off') });

  /* ---------- baixar da nuvem e juntar com o aparelho ---------- */
  function fetchRows() {
    return client.from('pa_planejamentos').select('plano_id,dados,apagado_em').eq('user_id', G.user.id).then(function (r) { if (r.error) throw r.error; return r.data || [] });
  }
  function merge(rows, prefs) {
    var m = meta(), S = null;
    if (m.uid === G.user.id) { try { S = JSON.parse(rawGet.call(localStorage, KEY) || 'null') } catch (e) {} }
    else { try { var old = rawGet.call(localStorage, KEY); if (old && m.uid) rawSet.call(localStorage, 'gpa__outra_conta', old) } catch (e) {} m = { uid: G.user.id, h: {} } }
    m.h = m.h || {};
    var fresh = !S || !S.plans;
    if (fresh) S = { v: 3, plans: {} };
    rows.forEach(function (r) {
      var id = r.plano_id, lp = S.plans[id], sp = r.dados || {}, sEdit = sp.edit || 0;
      if (r.apagado_em) { if (lp && (lp.edit || 0) <= sEdit) delete S.plans[id]; m.h[id] = 'x'; return }
      var hs = hash(sp);
      if (!lp && !fresh && m.h[id] === hs) return;          // apagado neste aparelho sem internet: mantém apagado
      if (!lp || (lp.edit || 0) < sEdit) S.plans[id] = sp;
      m.h[id] = hs;
    });
    if (fresh && prefs) { if (prefs.ctx) S.ctx = prefs.ctx; if (prefs.ars) S.ars = prefs.ars; if (prefs.cur && S.plans[prefs.cur]) S.cur = prefs.cur }
    if (prefs) m.hp = hash({ cur: prefs.cur || null, ctx: prefs.ctx || {}, ars: prefs.ars || {} });
    if (!S.cur || !S.plans[S.cur]) { var ids = Object.keys(S.plans).sort(function (a, b) { return (S.plans[b].edit || 0) - (S.plans[a].edit || 0) }); if (ids.length) S.cur = ids[0] }
    try { rawSet.call(localStorage, KEY, JSON.stringify(S)) } catch (e) {}
    setMeta(m);
  }
  function checkRemote() {
    if (pushing || G.status === 'saving' || timer && diff() && diff().rows.length) return;
    fetchRows().then(function (rows) {
      var S = liveS(); if (!S) return;
      var newer = rows.some(function (r) { var lp = S.plans[r.plano_id]; return !r.apagado_em && (!lp || (lp.edit || 0) < ((r.dados || {}).edit || 0)) });
      if (!newer) return;
      var a = document.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName)) return;
      merge(rows, null); location.reload();
    }).catch(function () {});
  }

  /* ---------- conta ---------- */
  function goLogin(extra) { location.replace('entrar.html?next=' + encodeURIComponent('index.html' + location.hash) + (extra || '')) }
  G.logout = function () {
    var go = function () { try { rawDel.call(localStorage, KEY); rawDel.call(localStorage, META); rawSet.call(localStorage, 'gpa__known', '1') } catch (e) {} client.auth.signOut().finally(function () { location.href = 'entrar.html' }) };
    setStatus('saving'); push().finally(function () { if (G.status === 'off') { if (!confirm('Sem internet: as últimas alterações ainda não foram para a sua conta. Sair mesmo assim? (elas ficam só neste aparelho e se perdem ao sair)')) { G.paint(); return } } go() });
  };
  function ensurePerfil(u) {
    return client.from('pa_perfis').select('*').eq('user_id', u.id).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      if (r.data) return r.data;
      var md = u.user_metadata || {};
      if (!md.consentimento_em) return null;
      var row = { user_id: u.id, nome: md.nome || u.email.split('@')[0], email: u.email, escola_id: md.escola_id || C.ESCOLA_ID, oficina_id: md.oficina_id || C.OFICINA_ID, segmento: md.segmento || null, disciplinas: md.disciplinas || null, consentimento_em: md.consentimento_em, consentimento_versao: md.consentimento_versao || C.CONSENTIMENTO_VERSAO };
      return client.from('pa_perfis').insert(row).select().single().then(function (x) { if (x.error) throw x.error; return x.data });
    });
  }

  var LINKEDIN = C.LINKEDIN || 'https://www.linkedin.com/in/gabriel-cmelo/';
  G.credit = function () { return '<p class="gpa-credit" style="font-size:12px;color:var(--mute);margin:18px 12px 8px;line-height:1.45">Plataforma desenvolvida por <a href="' + LINKEDIN + '" target="_blank" rel="noopener" style="color:var(--ink);font-weight:700">Gabriel Melo</a></p>' };
  var PERSON = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/></svg>';
  function addAccountButton() {
    if (!ON || !G.user || document.getElementById('contaBtn')) return;
    var top = document.querySelector('.top-in'), ref = document.querySelector('.planbtn'); if (!top) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ib'; b.id = 'contaBtn';
    b.title = 'Minha conta'; b.setAttribute('aria-label', 'Minha conta'); b.innerHTML = PERSON;
    b.addEventListener('click', openAccount);
    top.insertBefore(b, ref || null);
  }
  function openAccount() {
    var g = window.__guia || {}, p = G.perfil || {};
    var st = { ok: 'Tudo salvo na sua conta' + (G.at ? ' às ' + hhmm(G.at) : '') + '.', saving: 'Salvando…', off: 'Sem internet agora. Suas alterações estão guardadas neste aparelho e vão para a conta assim que a conexão voltar.', conectando: 'Conectando…' }[G.status] || '';
    var html = '<h3>' + esc(p.nome || 'Minha conta') + '</h3><p class="muted small" style="margin:0 0 12px">' + esc(G.user.email) + '</p>' +
      '<div class="card" style="box-shadow:inset 0 0 0 1.5px var(--line);margin:0 0 14px"><p class="small" style="margin:0">' + esc(st) + '</p><p class="small muted" style="margin:8px 0 0">O salvamento é automático: a cada alteração, o guia guarda no aparelho e envia para a sua conta. Você pode entrar de outro celular ou computador e continuar de onde parou.</p></div>' +
      '<p class="small muted" style="margin:0 0 14px">Seus planejamentos ficam guardados na sua conta. ' + (C.ESCOLA_NOME ? 'O ' + esc(C.ESCOLA_NOME) : 'A sua instituição') + ' e ' + esc(C.FACILITADOR || 'o facilitador') + ' podem consultá-los sempre que quiserem. Não registre nomes ou dados de alunos.</p>' +
      '<div class="row" style="display:flex;flex-wrap:wrap;gap:8px">' + (G.admin ? '<a class="btn l" href="painel.html">Painel da coordenação</a>' : '') +
      '<button class="btn g" type="button" id="gpaSync">Salvar agora</button><button class="btn dan" type="button" id="gpaOut">Sair</button><button class="btn g" type="button" data-act="closesheet">Fechar</button></div>' +
      '<p class="small muted" style="margin:16px 0 0">Plataforma desenvolvida por <a href="' + LINKEDIN + '" target="_blank" rel="noopener" style="color:inherit;font-weight:700">Gabriel Melo</a>.</p>';
    if (g.sheet) g.sheet(html); else return;
    document.getElementById('gpaOut').onclick = G.logout;
    document.getElementById('gpaSync').onclick = function () { push().then(function () { if (g.toast) g.toast(G.status === 'ok' ? 'Tudo salvo na sua conta.' : 'Sem internet. Fica no aparelho e envia depois.') }) };
  }

  /* ---------- partida ---------- */
  if (!ON) { ready = true; return }
  document.documentElement.style.visibility = 'hidden';
  var fallback = setTimeout(function () { if (!ready) { if (!G.user) { goLogin(); return } setStatus('off'); start() } }, 9000);
  client.auth.getSession().then(function (r) {
    var s = r.data && r.data.session;
    if (!s) { clearTimeout(fallback); goLogin(); return }
    token = s.access_token; G.user = s.user;
    var m = meta();
    var offlineStart = function () { if (m.uid && m.uid !== s.user.id) { try { var old = rawGet.call(localStorage, KEY); if (old) rawSet.call(localStorage, 'gpa__outra_conta', old); rawDel.call(localStorage, KEY) } catch (e) {} setMeta({ uid: s.user.id, h: {} }) } else if (!m.uid) { m.uid = s.user.id; m.h = m.h || {}; setMeta(m) } G.status = 'off'; clearTimeout(fallback); start() };
    if (!navigator.onLine) { offlineStart(); return }
    withTimeout(ensurePerfil(s.user), 8000).then(function (perfil) {
      if (!perfil) { clearTimeout(fallback); goLogin('&perfil=1'); return }
      G.perfil = perfil;
      if (ready) { schedule(200); return }
      return Promise.all([fetchRows(), client.from('pa_admins').select('user_id').eq('user_id', s.user.id).maybeSingle()]).then(function (x) {
        G.admin = !!(x[1] && x[1].data);
        if (ready) { schedule(200); return }
        merge(x[0], perfil.preferencias || null);
        clearTimeout(fallback); G.status = 'ok'; G.at = new Date(); start();
      });
    }).catch(function (e) { console.warn('[guia] sem conexão com a nuvem:', e && (e.message || e)); offlineStart() });
  });
  client.auth.onAuthStateChange(function (ev, s) { if (s) { token = s.access_token; G.user = s.user } else if (ev === 'SIGNED_OUT' && ready) { location.href = 'entrar.html' } });
})();
