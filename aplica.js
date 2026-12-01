(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const config = window.FAIRPLAY_CONFIG || {};
  const sbLib = window.supabase;
  let client = null;
  let session = null;
  let activeType = null;
  let toastTimer = null;

  const modal = $('#applicationModal');
  const form = $('#applicationForm');
  const errorBox = $('#applicationError');
  const submitButton = $('#submitApplication');

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));

  function notify(message, type = 'success') {
    const toast = $('#staffToast');
    toast.textContent = message;
    toast.className = `staff-toast show${type === 'error' ? ' error' : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.className = 'staff-toast'; }, 4200);
  }

  function userLabel() {
    const meta = session?.user?.user_metadata || {};
    return meta.global_name || meta.full_name || meta.name || meta.preferred_username || 'Membru FairPlay';
  }

  function discordId() {
    const identity = session?.user?.identities?.find(item => item.provider === 'discord');
    return identity?.identity_data?.sub || identity?.identity_data?.id || identity?.id || session?.user?.user_metadata?.provider_id || '';
  }

  async function login() {
    if (!client) return notify('Conexiunea Discord nu este configurată. Încearcă din nou mai târziu.', 'error');
    const { error } = await client.auth.signInWithOAuth({
      provider: 'discord', options: { redirectTo: `${window.location.origin}/aplica`, scopes: 'identify email' }
    });
    if (error) notify(`Autentificarea nu a putut porni: ${error.message}`, 'error');
  }

  async function api(url, options = {}) {
    if (!session?.access_token) throw new Error('Conectează-te cu Discord înainte să trimiți aplicația.');
    const response = await fetch(url, {
      method: options.method || 'GET',
      headers: { Authorization: `Bearer ${session.access_token}`, ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: 'no-store'
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Cererea a eșuat (${response.status}).`);
    return data;
  }

  function updateAccount() {
    const loggedIn = Boolean(session?.user);
    $('#appName').textContent = loggedIn ? userLabel() : 'Cont Discord neconectat';
    $('#appDiscord').textContent = loggedIn ? (discordId() ? `Discord ID · ${discordId()}` : 'Cont autentificat') : 'Autentificare necesară pentru aplicare';
    $('#appAvatar').textContent = loggedIn ? userLabel().charAt(0).toUpperCase() : 'F';
    const avatar = session?.user?.user_metadata?.avatar_url;
    if (avatar) {
      const image = new Image();
      image.alt = '';
      image.referrerPolicy = 'no-referrer';
      image.src = avatar;
      image.onload = () => $('#appAvatar').replaceChildren(image);
    }
    $('#appVerified').textContent = loggedIn ? 'DISCORD CONECTAT' : 'NEVERIFICAT';
    $('#appVerified').classList.toggle('ok', loggedIn);
  }

  async function loadMyApplication() {
    if (!session?.user) return;
    try {
      const data = await api('/api/staff/applications/mine');
      const current = data.latest;
      if (!current) return;
      const labels = { pending: 'În analiză', approved: 'Acceptată', rejected: 'Respinsă' };
      const status = labels[current.status] || current.status;
      const card = document.createElement('aside');
      card.className = `staff-my-application status-${current.status}`;
      card.innerHTML = `<span class="my-app-icon">${current.status === 'approved' ? '✓' : current.status === 'rejected' ? '×' : '◷'}</span><div><b>Ultima ta aplicație: ${escapeHtml(current.applicationTypeLabel)}</b><small>Status: ${escapeHtml(status)} · ${escapeHtml(new Date(current.submittedAt).toLocaleDateString('ro-RO'))}</small></div><span class="my-app-state">${escapeHtml(status.toUpperCase())}</span>`;
      const host = $('.staff-opportunities');
      const old = $('#myApplicationNotice');
      if (old) old.remove();
      card.id = 'myApplicationNotice';
      host.insertBefore(card, $('.staff-role-grid'));
      if (current.status === 'pending') {
        document.querySelectorAll('[data-apply]').forEach(button => { button.disabled = true; button.classList.add('is-disabled'); button.querySelector('span').textContent = 'Ai deja o cerere în așteptare'; });
      }
    } catch (error) {
      console.warn('Nu am putut încărca statusul aplicației:', error.message);
    }
  }

  function openModal(type) {
    if (!session?.user) return login();
    activeType = type;
    form.reset();
    errorBox.textContent = '';
    $('#applicationType').value = type;
    $('#helperFields').hidden = type !== 'helper';
    $('#reentryFields').hidden = type !== 'reentry';
    $('#applicationTitle').innerHTML = type === 'helper' ? 'Aplicație <em>Helper.</em>' : 'Reintrare <em>Staff.</em>';
    $('#applicationIntro').textContent = type === 'helper'
      ? 'Răspunde la întrebări și spune-ne cum poți contribui la echipa FairPlay.'
      : 'Oferă detalii despre experiența anterioară și atașează 1–3 dovezi relevante.';
    updateAccount();
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('staff-modal-open');
    setTimeout(() => (type === 'helper' ? $('#playedHours') : $('#previousGrade'))?.focus(), 100);
  }

  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('staff-modal-open');
  }

  function buildPayload() {
    if (activeType === 'helper') {
      const hours = Number($('#playedHours').value);
      if (!Number.isFinite(hours) || hours < 20) throw new Error('Pentru aplicația Helper ai nevoie de minimum 20 de ore jucate pe server.');
      const motivation = $('#helperMotivation').value.trim();
      if (motivation.length < 40) throw new Error('Răspunsul despre motivație trebuie să aibă cel puțin 40 de caractere.');
      return {
        type: 'helper', playedHours: hours,
        experience: $('#staffExperience').value,
        motivation,
        availability: $('#availability').value
      };
    }

    const reason = $('#reentryReason').value.trim();
    if (reason.length < 40) throw new Error('Explicația pentru reintrare trebuie să aibă cel puțin 40 de caractere.');
    const evidence = ['#evidenceOne', '#evidenceTwo', '#evidenceThree']
      .map(selector => $(selector).value.trim()).filter(Boolean);
    if (evidence.length < 1 || evidence.length > 3) throw new Error('Adaugă între 1 și 3 linkuri către dovezi.');
    for (const link of evidence) {
      let parsed;
      try { parsed = new URL(link); } catch { throw new Error('Unul dintre linkurile dovezilor nu este valid.'); }
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Dovezile trebuie să folosească linkuri HTTPS sau HTTP.');
    }
    return {
      type: 'reentry', previousGrade: $('#previousGrade').value,
      formerPeriod: $('#formerPeriod').value.trim(), reason, evidence
    };
  }

  async function submitApplication(event) {
    event.preventDefault();
    errorBox.textContent = '';
    if (!session?.user) return login();
    if (!$('#applicationConsent').checked) { errorBox.textContent = 'Confirmă că informațiile sunt reale și că ai citit regulamentul.'; return; }
    let payload;
    try { payload = buildPayload(); }
    catch (error) { errorBox.textContent = error.message; return; }

    submitButton.disabled = true;
    submitButton.querySelector('span').textContent = 'Se trimite…';
    try {
      await api('/api/staff/applications', { method: 'POST', body: { applicationType: activeType, payload } });
      closeModal();
      notify('Aplicația a fost trimisă către Conducere.');
      await loadMyApplication();
    } catch (error) {
      errorBox.textContent = error.message;
    } finally {
      submitButton.disabled = false;
      submitButton.querySelector('span').textContent = 'Trimite aplicația';
    }
  }

  document.querySelectorAll('[data-apply]').forEach(button => button.addEventListener('click', () => openModal(button.dataset.apply)));
  document.querySelectorAll('[data-close-modal]').forEach(button => button.addEventListener('click', closeModal));
  form.addEventListener('submit', submitApplication);
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && modal.classList.contains('open')) closeModal(); });
  $('#discordLogin')?.addEventListener('click', event => {
    if (!session?.user) return;
    event.preventDefault();
    notify(`Ești conectat ca ${userLabel()}.`);
  });

  document.querySelectorAll('.staff-role-card:not(.role-closed)').forEach(card => {
    card.addEventListener('pointermove', event => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.innerWidth < 800) return;
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      card.style.setProperty('--card-y', `${(x - .5) * 5}deg`);
      card.style.setProperty('--card-x', `${(.5 - y) * 5}deg`);
      card.style.setProperty('--pointer-x', `${x * 100}%`);
      card.style.setProperty('--pointer-y', `${y * 100}%`);
    });
    card.addEventListener('pointerleave', () => { card.style.setProperty('--card-x', '0deg'); card.style.setProperty('--card-y', '0deg'); });
  });

  if (!sbLib?.createClient || !config.supabaseUrl || !config.supabaseAnonKey) {
    updateAccount();
    return;
  }
  client = sbLib.createClient(config.supabaseUrl, config.supabaseAnonKey);
  client.auth.onAuthStateChange((event, nextSession) => {
    session = nextSession;
    updateAccount();
    if (event === 'SIGNED_IN' && session?.user) loadMyApplication();
  });
  client.auth.getSession().then(({ data, error }) => {
    if (error) console.warn('Sesiunea Discord nu a putut fi verificată:', error.message);
    session = data?.session || null;
    updateAccount();
    if (session?.user) loadMyApplication();
  });
})();
