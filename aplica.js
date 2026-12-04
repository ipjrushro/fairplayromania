(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const config = window.GoldLegacy_CONFIG || {};
  const sbLib = window.supabase;
  let client = null;
  let session = null;
  let activeType = null;
  let applicationSettings = { helper: true, helper_advanced: false, moderator: false, reentry: true };
  let hasPendingApplication = false;
  let toastTimer = null;

  const modal = $('#applicationModal');
  const form = $('#applicationForm');
  const errorBox = $('#applicationError');
  const submitButton = $('#submitApplication');

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));

  const applicationMeta = {
    helper: { label: 'Helper', button: 'Aplică pentru Helper', title: 'Aplicație <em>Helper.</em>', intro: 'Spune-ne ce experiență ai și cum poți contribui la echipa GoldLegacy.' },
    helper_advanced: { label: 'Helper Avansat', button: 'Aplică pentru Helper Avansat', title: 'Aplicație <em>Helper Avansat.</em>', intro: 'Prezintă-ne experiența ta în Staff și felul în care poți sprijini echipa.' },
    moderator: { label: 'Moderator', button: 'Aplică pentru Moderator', title: 'Aplicație <em>Moderator.</em>', intro: 'Descrie experiența ta și modul în care ai gestiona situațiile dificile din comunitate.' },
    reentry: { label: 'Reintrare Staff', button: 'Solicită reintrarea', title: 'Reintrare <em>Staff.</em>', intro: 'Oferă detalii despre experiența anterioară și atașează 1–3 dovezi relevante.' }
  };

  function notify(message, type = 'success') {
    const toast = $('#staffToast');
    toast.textContent = message;
    toast.className = `staff-toast show${type === 'error' ? ' error' : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.className = 'staff-toast'; }, 4200);
  }

  function userLabel() {
    const meta = session?.user?.user_metadata || {};
    return meta.global_name || meta.full_name || meta.name || meta.preferred_username || 'Membru GoldLegacy';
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
      hasPendingApplication = current?.status === 'pending';
      renderApplicationAvailability();
      if (!current) return;
      const labels = { pending: 'În analiză', approved: 'Acceptată', rejected: 'Respinsă' };
      const status = labels[current.status] || current.status;
      const card = document.createElement('aside');
      card.className = `staff-my-application status-${current.status}`;
      card.innerHTML = `<span class="my-app-icon">${current.status === 'approved' ? '✓' : current.status === 'rejected' ? '×' : '◷'}</span><div><b>Ultima ta aplicație: ${escapeHtml(current.applicationTypeLabel || applicationMeta[current.applicationType]?.label || 'Staff')}</b><small>Status: ${escapeHtml(status)} · ${escapeHtml(new Date(current.submittedAt).toLocaleDateString('ro-RO'))}</small></div><span class="my-app-state">${escapeHtml(status.toUpperCase())}</span>`;
      const host = $('.staff-opportunities');
      const old = $('#myApplicationNotice');
      if (old) old.remove();
      card.id = 'myApplicationNotice';
      host.insertBefore(card, $('.staff-role-grid'));

    } catch (error) {
      console.warn('Nu am putut încărca statusul aplicației:', error.message);
    }
  }

  function renderApplicationAvailability() {
    let openCount = 0;
    Object.entries(applicationMeta).forEach(([type, meta]) => {
      const isOpen = applicationSettings[type] === true;
      if (isOpen) openCount++;
      const card = document.querySelector(`[data-role-card="${type}"]`);
      if (!card) return;
      card.classList.toggle('role-open', isOpen);
      card.classList.toggle('role-closed', !isOpen);
      const status = card.querySelector('.role-status');
      if (status) {
        status.classList.toggle('is-open', isOpen);
        status.classList.toggle('is-closed', !isOpen);
        status.innerHTML = `<i></i>${isOpen ? 'ÎNSCRIERI DESCHISE' : 'MOMENTAN ÎNCHIS'}`;
      }
      const button = card.querySelector('.role-apply');
      if (button) {
        const canApply = isOpen && !hasPendingApplication;
        button.disabled = !canApply;
        button.classList.toggle('is-disabled', !canApply);
        const label = button.querySelector('span');
        if (label) label.textContent = !isOpen ? 'Înscrieri închise' : hasPendingApplication ? 'Ai deja o cerere în așteptare' : meta.button;
        button.setAttribute('aria-label', !isOpen ? `${meta.label}: înscrieri închise` : hasPendingApplication ? 'Ai deja o aplicație în așteptare' : meta.button);
      }
      const requirementTitle = card.querySelector('.role-requirement b');
      const requirementHint = card.querySelector('.role-requirement small');
      if (type === 'helper_advanced' || type === 'moderator') {
        if (requirementTitle) requirementTitle.textContent = isOpen ? 'Evaluare individuală' : 'Selecție temporar oprită';
        if (requirementHint) requirementHint.textContent = isOpen ? 'experiența va fi analizată de Conducere' : 'urmărește anunțurile comunității';
      }
    });
    const count = $('#staffOpenCount');
    if (count) count.textContent = String(openCount).padStart(2, '0');
    const countLabel = $('#staffOpenCountLabel');
    if (countLabel) countLabel.textContent = `${openCount} ${openCount === 1 ? 'poziție activă' : 'poziții active'}`;
    const countHint = $('#staffOpenCountHint');
    if (countHint) countHint.textContent = 'administrate direct de Conducere';
  }

  async function loadApplicationSettings() {
    const response = await fetch('/api/public/staff-application-settings', { cache: 'no-store' });
    if (!response.ok) throw new Error('Nu am putut verifica starea recrutărilor.');
    const data = await response.json();
    if (data.settings && typeof data.settings === 'object') applicationSettings = { ...applicationSettings, ...data.settings };
    renderApplicationAvailability();
  }

  function openModal(type) {
    if (!session?.user) return login();
    if (!applicationMeta[type] || applicationSettings[type] !== true) {
      return notify(`Înscrierile pentru ${applicationMeta[type]?.label || 'această poziție'} sunt închise.`, 'error');
    }
    activeType = type;
    form.reset();
    errorBox.textContent = '';
    $('#applicationType').value = type;
    const isReentry = type === 'reentry';
    $('#helperFields').hidden = isReentry;
    $('#reentryFields').hidden = !isReentry;
    $('#applicationTitle').innerHTML = applicationMeta[type].title;
    $('#applicationIntro').textContent = applicationMeta[type].intro;
    const hoursInput = $('#playedHours');
    const isBasicHelper = type === 'helper';
    hoursInput.required = isBasicHelper;
    hoursInput.min = isBasicHelper ? '20' : '0';
    hoursInput.placeholder = isBasicHelper ? 'Minimum 20 ore' : 'Completează dacă dorești';
    $('#playedHoursLabel').innerHTML = isBasicHelper ? 'Ore jucate pe GoldLegacy <i>*</i>' : 'Ore jucate pe GoldLegacy';
    $('#playedHoursHint').textContent = isBasicHelper ? 'Condiția minimă pentru aplicația Helper este de 20 de ore pe server.' : 'Opțional pentru această poziție; experiența va fi evaluată din răspunsuri.';
    updateAccount();
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('staff-modal-open');
    setTimeout(() => (isReentry ? $('#previousGrade') : $('#playedHours'))?.focus(), 100);
  }

  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('staff-modal-open');
  }

  function buildPayload() {
    if (activeType !== 'reentry') {
      const rawHours = $('#playedHours').value.trim();
      const hours = rawHours === '' ? null : Number(rawHours);
      if (activeType === 'helper' && (!Number.isInteger(hours) || hours < 20)) throw new Error('Pentru aplicația Helper ai nevoie de minimum 20 de ore jucate pe server.');
      if (hours !== null && (!Number.isInteger(hours) || hours < 0 || hours > 10000)) throw new Error('Numărul orelor jucate nu este valid.');
      const motivation = $('#helperMotivation').value.trim();
      if (motivation.length < 40) throw new Error('Răspunsul despre motivație trebuie să aibă cel puțin 40 de caractere.');
      return {
        type: activeType, playedHours: hours,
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

  document.querySelectorAll('[data-apply]').forEach(button => button.addEventListener('click', async () => {
    try { await loadApplicationSettings(); } catch (error) { console.warn(error.message); }
    openModal(button.dataset.apply);
  }));
  document.querySelectorAll('[data-close-modal]').forEach(button => button.addEventListener('click', closeModal));
  form.addEventListener('submit', submitApplication);
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && modal.classList.contains('open')) closeModal(); });
  $('#discordLogin')?.addEventListener('click', event => {
    if (!session?.user) return;
    event.preventDefault();
    notify(`Ești conectat ca ${userLabel()}.`);
  });

  document.querySelectorAll('.staff-role-card').forEach(card => {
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

  loadApplicationSettings().catch(error => {
    console.warn('Starea aplicațiilor nu a putut fi încărcată:', error.message);
  });
  window.addEventListener('focus', () => {
    loadApplicationSettings().catch(error => console.warn('Nu am putut actualiza recrutările:', error.message));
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
