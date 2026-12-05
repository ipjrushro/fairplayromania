(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const config = window.GoldLegacy_CONFIG || {};
  const sbLib = window.supabase;
  let client = null;
  let session = null;
  let me = null;
  let staffItems = [];
  let applicationItems = [];
  let leaveItems = [];
  let staffDocItems = [];
  let staffDocSaved = new Map();
  let settingsData = null;
  let applicationSettings = { helper: true, helper_advanced: false, moderator: false, reentry: true };
  let applicationSettingsConfigured = true;
  let toastTimer = null;

  const gates = {
    loading: $('#adminLoading'), auth: $('#adminAuth'), denied: $('#adminDenied'), app: $('#adminApp')
  };

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));

  function showGate(name) {
    Object.entries(gates).forEach(([key, element]) => { element.hidden = key !== name; });
  }

  function notify(message, type = 'success') {
    const toast = $('#adminToast');
    if (!toast) return;
    toast.textContent = message;
    toast.className = `toast show${type === 'error' ? ' error' : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.className = 'toast'; }, 3600);
  }

  function authHeaders() {
    return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
  }

  async function api(url, options = {}) {
    const response = await fetch(url, {
      method: options.method || 'GET',
      headers: { ...authHeaders(), ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) },
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: 'no-store'
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Cererea a eșuat (${response.status}).`);
    return data;
  }

  function getUserMeta() { return session?.user?.user_metadata || {}; }
  function avatarUrl() { return me?.user?.avatarUrl || getUserMeta().avatar_url || ''; }
  function userLabel() {
    return me?.user?.username || getUserMeta().global_name || getUserMeta().full_name || getUserMeta().name || getUserMeta().preferred_username || 'Membru GoldLegacy';
  }

  function createAvatar(element, url, label) {
    if (!element) return;
    element.textContent = (label || 'F').trim().charAt(0).toUpperCase() || 'F';
    if (url) {
      const image = new Image();
      image.alt = '';
      image.referrerPolicy = 'no-referrer';
      image.src = url;
      image.onload = () => element.replaceChildren(image);
    }
  }

  function displayRole(role) {
    return ({ conducere: 'CONDUCERE', staff: 'STAFF', none: 'FĂRĂ ACCES', owner: 'OWNER' })[role] || 'FĂRĂ ACCES';
  }

  function displaySource(source) {
    return source === 'site' ? 'Override site' : source === 'bootstrap' ? 'Acces recuperare' : 'Discord';
  }

  function gradeRank(key) {
    return settingsData?.grades?.find(grade => grade.key === key)?.rank || 0;
  }

  // Ordinea oficială a documentului este descrescătoare:
  // cel mai mare grad apare primul (Fondator Comunitate), iar Staff Member ultimul.
  // Lista este explicită și nu depinde de ordinea Discord sau Supabase.
  const STAFF_DOCUMENT_GRADE_ORDER = [
    'fondator',
    'fondator_comunitate',
    'co_fondator',
    'co_fondator_comunitate',
    'inspect_server',
    'inspect_staff',
    'gold_team',
    'community_manager',
    'owner',
    'supervisor',
    'administrator',
    'trial_admin',
    'head_of_moderator',
    'senior_moderator',
    'moderator',
    'helper',
    'staff_member'
  ];
  const STAFF_DOCUMENT_GRADE_INDEX = new Map(STAFF_DOCUMENT_GRADE_ORDER.map((key, index) => [key, index]));

  function staffDocumentGradeIndex(member) {
    const key = String(member?.grade || member?.gradeKey || member?.member?.grade || '').trim();
    if (STAFF_DOCUMENT_GRADE_INDEX.has(key)) return STAFF_DOCUMENT_GRADE_INDEX.get(key);
    // Grade-urile necunoscute sunt afișate la final, fără să se amestece cu ierarhia validă.
    return STAFF_DOCUMENT_GRADE_ORDER.length + (Number(member?.gradeRank) > 0 ? Number(member.gradeRank) : 9999);
  }

  function compareStaffDocumentMembers(a, b) {
    return staffDocumentGradeIndex(a) - staffDocumentGradeIndex(b)
      || String(a?.username || a?.member?.username || '').localeCompare(String(b?.username || b?.member?.username || ''), 'ro');
  }

  function gradeName(key) {
    return settingsData?.grades?.find(grade => grade.key === key)?.label || me?.access?.gradeLabel || 'Fără acces';
  }

  function relativeDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('ro-RO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date);
  }

  function daysSince(value) {
    if (!value) return null;
    const start = new Date(`${value}T00:00:00`);
    if (Number.isNaN(start.getTime())) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.max(0, Math.floor((today - start) / 86400000));
  }

  function recommendationLabel(value) {
    return ({ up: 'UP · PROMOVARE', down: 'DOWN · RETROGRADARE', remain: 'RĂMÂNE' })[value] || 'Neselectat';
  }

  function describeAction(action, target, details) {
    const suffix = target ? ` · ${target}` : '';
    if (action === 'staff.access.update') {
      const mode = details?.mode === 'site'
        ? `grad ${details?.gradeLabel || gradeName(details?.grade)}`
        : details?.mode === 'disabled' ? 'acces dezactivat' : 'revenire la sincronizarea Discord';
      return { title: `Permisiuni actualizate${suffix}`, detail: `Setare: ${mode}.` };
    }
    if (action === 'discord.sync') return { title: 'Sincronizare Discord finalizată', detail: `${details?.synced ?? 0} profiluri verificate · ${details?.notFound ?? 0} în afara serverului · ${details?.failed ?? 0} erori.` };
    if (action === 'settings.discord_roles.update') return { title: 'Mapare roluri Discord actualizată', detail: `${details?.configuredRoleCount ?? 0} roluri configurate în Control Center.` };
    if (action === 'staff.application_settings.update') {
      const states = details?.settings || {};
      const opened = Object.entries(states).filter(([, value]) => value).length;
      return { title: 'Disponibilitate recrutare actualizată', detail: `${opened} din 4 tipuri de aplicații sunt deschise.` };
    }
    if (action === 'staff.docs.update') return { title: 'Document Staff actualizat', detail: `${details?.members ?? 0} membri salvați în registrul Conducerii.` };
    if (action === 'staff.application.submit') return { title: 'Aplicație Staff nouă', detail: `Tip: ${{ helper: 'Helper', helper_advanced: 'Helper Avansat', moderator: 'Moderator', reentry: 'Reintrare Staff' }[details?.applicationType] || details?.applicationType || 'Staff'}.` };
    if (action === 'staff.application.review') return { title: `Aplicație ${details?.status === 'approved' ? 'acceptată' : 'respinsă'}${suffix}`, detail: details?.assignedGrade ? `Grad acordat: ${gradeName(details.assignedGrade)}.` : 'Cererea a fost evaluată de Conducere.' };
    return { title: String(action || 'Acțiune administrativă'), detail: target ? `Membru vizat: ${target}` : 'Eveniment înregistrat în jurnal.' };
  }

  function renderActivity(items, target) {
    const host = $(target);
    if (!host) return;
    if (!items?.length) {
      host.innerHTML = '<div class="empty-state">Nu există încă acțiuni înregistrate.</div>';
      return;
    }
    host.innerHTML = items.map(item => {
      const summary = describeAction(item.action, item.target, item.details);
      return `<div class="activity-entry"><span class="activity-dot">◈</span><div class="activity-copy"><b>${escapeHtml(summary.title)}</b><small>${escapeHtml(summary.detail)} · de ${escapeHtml(item.actor || 'Membru')}</small></div><time class="activity-time">${escapeHtml(relativeDate(item.createdAt))}</time></div>`;
    }).join('');
  }

  function applicationStatusLabel(status) {
    return ({ pending: 'ÎN AȘTEPTARE', approved: 'ACCEPTATĂ', rejected: 'RESPINSĂ' })[status] || String(status || '').toUpperCase();
  }

  function renderApplicationPayload(item) {
    const payload = item.payload || {};
    if (item.applicationType !== 'reentry') {
      const answers = Array.isArray(payload.answers) ? payload.answers : [];
      const answersMarkup = answers.map((entry, index) => `
        <div class="application-answer"><small>ÎNTREBAREA ${index + 1} · ${escapeHtml(entry.question || '')}</small><p>${escapeHtml(entry.answer || '—').replace(/\n/g, '<br>')}</p></div>`).join('');
      return `
        <div class="application-detail-grid">
          <div><small>VÂRSTĂ</small><b>${escapeHtml(payload.age ?? '—')} ani</b></div>
          <div><small>ORE JUCATE</small><b>${escapeHtml(payload.playedHours ?? '—')} ore</b></div>
          <div><small>EXPERIENȚĂ</small><b>${escapeHtml(payload.experience || 'Detaliată în răspunsuri')}</b></div>
          <div><small>DISPONIBILITATE</small><b>${escapeHtml(payload.availability || '—')}</b></div>
        </div>
        ${answersMarkup || `<div class="application-answer"><small>RĂSPUNSURI</small><p>Nu au fost găsite răspunsuri în această aplicație.</p></div>`}`;
    }
    const evidence = Array.isArray(payload.evidence) ? payload.evidence : [];
    const evidenceMarkup = evidence.length ? evidence.map((url, index) => {
      const safe = /^https?:\/\//i.test(String(url)) ? String(url) : '';
      return safe ? `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">Dovada ${index + 1} ↗</a>` : '';
    }).filter(Boolean).join('') : '<span>Nu au fost atașate dovezi.</span>';
    return `
      <div class="application-detail-grid">
        <div><small>GRAD ANTERIOR</small><b>${escapeHtml(payload.previousGrade || '—')}</b></div>
        <div><small>PERIOADĂ</small><b>${escapeHtml(payload.formerPeriod || '—')}</b></div>
        <div><small>DOVEZI</small><b>${evidence.length} link(uri)</b></div>
      </div>
      <div class="application-answer"><small>MOTIVUL REINTRĂRII</small><p>${escapeHtml(payload.reason || '—')}</p></div>
      <div class="application-evidence"><small>DOVEZI ATAȘATE</small><div>${evidenceMarkup}</div></div>`;
  }

  function renderApplications() {
    const host = $('#applicationsList');
    if (!host) return;
    const term = ($('#applicationsSearch')?.value || '').trim().toLocaleLowerCase('ro');
    const status = $('#applicationFilter')?.value || 'all';
    const filtered = applicationItems.filter(item => {
      const searchText = `${item.username} ${item.discordId || ''} ${item.applicationTypeLabel} ${item.status}`.toLocaleLowerCase('ro');
      return (!term || searchText.includes(term)) && (status === 'all' || item.status === status);
    });
    if (!filtered.length) {
      host.innerHTML = '<div class="empty-state">Nu există aplicații pentru filtrul selectat.</div>';
      return;
    }
    host.innerHTML = filtered.map(item => {
      const avatar = item.avatarUrl ? `<img src="${escapeHtml(item.avatarUrl)}" alt="">` : escapeHtml((item.username || 'M').charAt(0).toUpperCase());
      const date = relativeDate(item.submittedAt);
      const notificationStatus = item.notificationStatus === 'sent' ? 'Mesaj privat trimis' : item.notificationStatus === 'failed' ? 'Mesaj privat netrimis' : item.notificationStatus === 'pending' ? 'Notificare în curs / de verificat' : 'Mesaj privat neexpediat';
      const logStatus = item.notificationLogStatus === 'sent' ? 'Evidență în canal trimisă' : item.notificationLogStatus === 'failed' ? 'Evidența în canal nu a putut fi trimisă' : '';
      const notificationMarkup = item.status === 'pending' ? '' : `
        <div class="application-notification ${item.notificationStatus === 'sent' ? 'is-sent' : item.notificationStatus === 'failed' ? 'is-failed' : 'is-neutral'}">
          <span><b>${escapeHtml(notificationStatus)}</b>${item.notificationError ? `<small>${escapeHtml(item.notificationError)}</small>` : ''}</span>
          ${logStatus ? `<small class="application-log-status">${escapeHtml(logStatus)}${item.notificationLogError ? ` · ${escapeHtml(item.notificationLogError)}` : ''}</small>` : ''}
          ${item.notificationStatus !== 'sent' ? `<button type="button" data-retry-notification="${escapeHtml(item.id)}">${item.notificationStatus === 'failed' ? 'Retrimite DM' : 'Trimite DM'}</button>` : ''}
        </div>`;
      const pendingActions = item.status === 'pending' ? `
        <div class="application-review-actions"><button class="review-reject" data-review="${escapeHtml(item.id)}" data-status="rejected">Respinge</button><button class="review-accept" data-review="${escapeHtml(item.id)}" data-status="approved">Acceptă aplicația ↗</button></div>` : `
        <div class="application-reviewed-note"><b>${applicationStatusLabel(item.status)}</b>${item.reviewerNote ? `<span>${escapeHtml(item.reviewerNote)}</span>` : ''}</div>${notificationMarkup}`;
      return `<article class="application-entry" data-application-id="${escapeHtml(item.id)}">
        <div class="application-entry-head">
          <div class="application-member"><span class="application-avatar">${avatar}</span><span><b>${escapeHtml(item.username)}</b><small>${escapeHtml(item.discordId || 'Discord ID indisponibil')} · ${escapeHtml(date)}</small></span></div>
          <div class="application-badges"><span class="application-type-badge">${escapeHtml(item.applicationTypeLabel)}</span><span class="application-status-badge ${escapeHtml(item.status)}">${escapeHtml(applicationStatusLabel(item.status))}</span></div>
        </div>
        ${renderApplicationPayload(item)}
        ${pendingActions}
      </article>`;
    }).join('');
    $$('[data-review]', host).forEach(button => button.addEventListener('click', () => reviewApplication(button.dataset.review, button.dataset.status, button)));
    $$('[data-retry-notification]', host).forEach(button => button.addEventListener('click', () => retryApplicationNotification(button.dataset.retryNotification, button)));
  }

  const applicationControlTypes = [
    { key: 'helper', label: 'Helper', note: 'Recrutare de bază · minimum 20 ore' },
    { key: 'helper_advanced', label: 'Helper Avansat', note: 'Selecție pentru membri cu experiență' },
    { key: 'moderator', label: 'Moderator', note: 'Selecție pentru rolul de moderare' },
    { key: 'reentry', label: 'Reintrare Staff', note: 'Cereri de revenire pentru foști membri' }
  ];

  function renderApplicationControls() {
    const host = $('#applicationControls');
    if (!host) return;
    const warning = applicationSettingsConfigured ? '' : '<div class="application-settings-warning">Setările recrutării nu sunt inițializate în Supabase. Rulează <b>GoldLegacy_STAFF_APPLICATION_CONTROLS_SETUP.sql</b> pentru a activa comenzile de deschidere și închidere.</div>' ;
    host.innerHTML = warning + applicationControlTypes.map(type => {
      const isOpen = applicationSettings[type.key] === true;
      return `<article class="application-control-item ${isOpen ? 'is-open' : 'is-closed'}">
        <div class="application-control-copy"><span class="application-control-light"></span><div><b>${escapeHtml(type.label)}</b><small>${escapeHtml(type.note)}</small></div></div>
        <div class="application-control-actions"><span class="application-control-state ${isOpen ? 'open' : 'closed'}">${isOpen ? 'DESCHISĂ' : 'ÎNCHISĂ'}</span><button type="button" class="application-toggle ${isOpen ? 'close' : 'open'}" data-toggle-application="${escapeHtml(type.key)}" ${applicationSettingsConfigured ? '' : 'disabled title="Rulează migrarea SQL pentru setările de recrutare"'}>${isOpen ? 'Închide' : 'Deschide'}</button></div>
      </article>`;
    }).join('');
    host.querySelectorAll('[data-toggle-application]').forEach(button => {
      button.addEventListener('click', () => toggleApplication(button.dataset.toggleApplication, button));
    });
  }

  async function toggleApplication(type, button) {
    const definition = applicationControlTypes.find(item => item.key === type);
    if (!definition) return;
    if (!applicationSettingsConfigured) return notify('Rulează mai întâi migrarea GoldLegacy_STAFF_APPLICATION_CONTROLS_SETUP.sql în Supabase.', 'error');
    const nextOpen = applicationSettings[type] !== true;
    const action = nextOpen ? 'deschizi' : 'închizi';
    if (!window.confirm(`Confirmi că dorești să ${action} aplicațiile pentru ${definition.label}?`)) return;
    button.disabled = true;
    button.textContent = 'Se salvează…';
    const nextSettings = { ...applicationSettings, [type]: nextOpen };
    try {
      const result = await api('/api/admin/application-settings', { method: 'POST', body: { settings: nextSettings } });
      applicationSettings = result.settings || nextSettings;
      renderApplicationControls();
      notify(`Aplicațiile pentru ${definition.label} au fost ${nextOpen ? 'deschise' : 'închise'}.`);
      await loadActivity().catch(() => {});
    } catch (error) {
      notify(error.message, 'error');
      button.disabled = false;
      button.textContent = nextOpen ? 'Deschide' : 'Închide';
    }
  }

  async function loadApplications() {
    const [data, controls] = await Promise.all([
      api('/api/admin/applications'),
      api('/api/admin/application-settings')
    ]);
    applicationSettings = controls.settings || applicationSettings;
    applicationSettingsConfigured = controls.configured === true;
    renderApplicationControls();
    applicationItems = data.items || [];
    $('#applicationsTotal').textContent = data.stats?.total ?? 0;
    $('#applicationsPending').textContent = data.stats?.pending ?? 0;
    $('#applicationsApproved').textContent = data.stats?.approved ?? 0;
    $('#applicationsRejected').textContent = data.stats?.rejected ?? 0;
    $('#applicationsNavCount').textContent = data.stats?.pending ?? 0;
    $('#applicationsFoot').textContent = `${applicationItems.length} aplicații înregistrate. Sunt afișate doar cererile trimise prin site.`;
    renderApplications();
  }

  async function reviewApplication(id, status, button) {
    const item = applicationItems.find(application => application.id === id);
    if (!item) return;
    const isAccept = status === 'approved';
    const promptText = isAccept
      ? `Confirmi acceptarea aplicației ${item.applicationTypeLabel} pentru ${item.username}?\n\nImportant: acceptarea NU acordă automat gradul Helper în Teste și nu modifică rolurile Discord. Gradul se acordă separat după test, din Discord sau Management Staff.`
      : `Confirmi respingerea aplicației pentru ${item.username}?`;
    if (!window.confirm(promptText)) return;
    const reviewerNote = window.prompt('Notă internă pentru istoricul Conducerii (opțional):', '') || '';
    const candidateMessage = window.prompt('Mesaj opțional pentru candidat. Acesta va fi trimis în DM-ul Discord (lasă gol pentru mesajul standard):', '') || '';
    button.disabled = true;
    button.textContent = isAccept ? 'Se acceptă…' : 'Se respinge…';
    try {
      const result = await api('/api/admin/applications/update', { method: 'POST', body: { id, status, reviewerNote, candidateMessage } });
      const notification = result.notification || {};
      if (notification.dmStatus === 'sent') {
        notify(`${isAccept ? 'Aplicația a fost acceptată. Gradul NU a fost acordat automat; se atribuie separat după test.' : 'Aplicația a fost respinsă.'} Mesajul privat a fost trimis${notification.logStatus === 'sent' ? ' și decizia a fost înregistrată în canal' : ''}.`);
      } else {
        notify(`Decizia a fost salvată, dar DM-ul nu a putut fi trimis: ${notification.dmError || 'verifică setările botului și mesajele private ale candidatului.'}`, 'error');
      }
      await Promise.all([loadApplications(), loadActivity()]);
    } catch (error) {
      notify(error.message, 'error');
      button.disabled = false;
      button.textContent = isAccept ? 'Acceptă aplicația ↗' : 'Respinge';
    }
  }

  async function retryApplicationNotification(id, button) {
    if (!window.confirm('Retrimiți mesajul privat Discord către candidat?')) return;
    button.disabled = true;
    button.textContent = 'Se retrimite…';
    try {
      const result = await api('/api/admin/applications/notify', { method: 'POST', body: { id } });
      if (result.notification?.dmStatus === 'sent') notify('Mesajul privat a fost trimis cu succes.');
      else notify(`Mesajul nu a putut fi trimis: ${result.notification?.dmError || 'verifică Discord.'}`, 'error');
      await loadApplications();
    } catch (error) {
      notify(error.message, 'error');
      button.disabled = false;
      button.textContent = 'Retrimite DM';
    }
  }

  function getCurrentDocsRows() {
    const visibleEdits = new Map($$('#staffDocsRows .docs-member-record[data-doc-id]').map(card => [card.dataset.docId, {
      gradeKey: card.dataset.gradeKey,
      nameOverride: $('[data-doc-name]', card)?.value.trim() || '',
      category: $('[data-doc-category]', card)?.value.trim() || '',
      ticketCount: $('[data-doc-tickets]', card)?.value === '' ? null : Number($('[data-doc-tickets]', card).value),
      recommendation: $('[data-doc-recommendation]', card)?.value || null,
      gradeSince: $('[data-doc-since]', card)?.value || null
    }]));
    return staffDocItems.filter(row => row.role === 'staff' || row.role === 'conducere').map(row => {
      const id = String(row.discordId);
      const saved = staffDocSaved.get(id) || {};
      const staleGradeDate = saved.gradeKey && saved.gradeKey !== row.grade;
      const visible = visibleEdits.get(id);
      return {
        discordId: id,
        gradeKey: row.grade,
        nameOverride: visible ? visible.nameOverride : (saved.nameOverride || ''),
        category: visible ? visible.category : (saved.category || ''),
        ticketCount: visible ? visible.ticketCount : (saved.ticketCount ?? null),
        recommendation: visible ? visible.recommendation : (saved.recommendation || null),
        gradeSince: visible ? visible.gradeSince : (staleGradeDate ? null : (saved.gradeSince || null))
      };
    });
  }

  function updateDocsDays(card) {
    const value = $('[data-doc-since]', card)?.value || '';
    const days = daysSince(value);
    const target = $('[data-doc-days]', card);
    if (target) {
      target.textContent = days === null ? 'Completează data' : `${days} zile`;
      target.classList.toggle('unset', days === null);
    }
  }

  function renderStaffDocs() {
    const host = $('#staffDocsRows');
    if (!host) return;
    const term = ($('#staffDocsSearch')?.value || '').trim().toLocaleLowerCase('ro');
    const allRows = staffDocItems.filter(row => row.role === 'staff' || row.role === 'conducere')
      .sort(compareStaffDocumentMembers);
    // Păstrează editările nesalvate când se schimbă filtrul de căutare sau se rerandează lista.
    const draftById = new Map(getCurrentDocsRows().map(item => [String(item.discordId), item]));
    const rows = allRows.filter(row => `${row.username} ${row.discordId || ''} ${row.gradeLabel || ''}`.toLocaleLowerCase('ro').includes(term));

    if (!rows.length) {
      host.innerHTML = `<div class="docs-empty-state"><span>⌕</span><b>${allRows.length ? 'Nu am găsit membri pentru această căutare.' : 'Registrul nu are încă membri.'}</b><small>${allRows.length ? 'Încearcă un alt nume, grad sau Discord ID.' : 'Intră la Management Staff și sincronizează Discord pentru a încărca echipa.'}</small></div>`;
      $('#staffDocsFoot').textContent = allRows.length ? 'Niciun rezultat pentru filtrul selectat.' : 'Așteaptă sincronizarea directorului Staff.';
      $('#docsTotal').textContent = allRows.length;
      $('#docsUp').textContent = '0';
      $('#docsDown').textContent = '0';
      $('#docsMissingDate').textContent = '0';
      return;
    }

    const renderCard = (row, index) => {
      const saved = staffDocSaved.get(String(row.discordId)) || {};
      const gradeChanged = saved.gradeKey && saved.gradeKey !== row.grade;
      const gradeSince = gradeChanged ? '' : (saved.gradeSince || '');
      const draft = draftById.get(String(row.discordId)) || {};
      const category = draft.category ?? saved.category ?? '';
      const ticketValue = draft.ticketCount !== undefined ? draft.ticketCount : saved.ticketCount;
      const ticketCount = ticketValue === null || ticketValue === undefined ? '' : ticketValue;
      const recommendation = draft.recommendation ?? saved.recommendation ?? '';
      const nameOverride = draft.nameOverride ?? saved.nameOverride ?? '';
      const avatar = row.avatarUrl
        ? `<img src="${escapeHtml(row.avatarUrl)}" alt="" loading="lazy">`
        : escapeHtml((row.username || 'M').charAt(0).toUpperCase());
      const effectiveSince = draft.gradeSince !== undefined ? draft.gradeSince : gradeSince;
      const days = daysSince(effectiveSince);
      const gradeClass = row.role === 'conducere' ? 'leadership' : 'staff';
      const recClass = recommendation ? `is-${escapeHtml(recommendation)}` : '';
      return `<article class="docs-member-record" data-doc-id="${escapeHtml(row.discordId || '')}" data-grade-key="${escapeHtml(row.grade || '')}">
        <div class="docs-member-identity">
          <div class="docs-member-main">
            <span class="docs-member-avatar">${avatar}</span>
            <div class="docs-member-heading">
              <div class="docs-member-name-line"><span class="docs-member-number">${String(index + 1).padStart(2, '0')}</span><b class="docs-member-name">${escapeHtml(nameOverride || row.username || 'Membru')}</b></div>
              <span class="docs-member-discord">DISCORD ID · ${escapeHtml(row.discordId || 'indisponibil')}</span>
              <div class="docs-member-tags"><span class="docs-rank-pill ${gradeClass}">${escapeHtml(row.gradeLabel || 'Fără grad')}</span><span class="docs-group-pill ${gradeClass}">${row.role === 'conducere' ? 'CONDUCERE' : 'STAFF'}</span></div>
            </div>
          </div>
          <label class="docs-field docs-name-field"><span>Nume în document <small>OPȚIONAL</small></span><input type="text" class="docs-input" data-doc-name maxlength="100" value="${escapeHtml(nameOverride)}" placeholder="Folosește numele Discord" aria-label="Nume personalizat în document"></label>
          ${gradeChanged ? '<div class="docs-grade-warning">Gradul s-a schimbat. Actualizează data numirii pentru calculul vechimii.</div>' : ''}
        </div>
        <div class="docs-member-fields">
          <label class="docs-field docs-category-field"><span>Categorie</span><input class="docs-input" data-doc-category maxlength="80" value="${escapeHtml(category)}" placeholder="ex. Moderare" aria-label="Categorie"></label>
          <label class="docs-field docs-ticket-field"><span>Tickete</span><input class="docs-input" data-doc-tickets type="number" min="0" max="1000000" step="1" value="${escapeHtml(ticketCount)}" placeholder="0" aria-label="Număr tickete"></label>
          <label class="docs-field docs-recommendation-field"><span>Evaluare</span><select class="docs-input docs-recommendation ${recClass}" data-doc-recommendation aria-label="Recomandare"><option value="">Alege recomandarea</option><option value="up" ${recommendation === 'up' ? 'selected' : ''}>↑ UP · Promovare</option><option value="down" ${recommendation === 'down' ? 'selected' : ''}>↓ DOWN · Retrogradare</option><option value="remain" ${recommendation === 'remain' ? 'selected' : ''}>— RĂMÂNE</option></select></label>
          <label class="docs-field docs-date-field"><span>Data intrării în grad</span><input class="docs-input docs-date-input" data-doc-since type="date" value="${escapeHtml(effectiveSince || '')}" max="${new Date().toISOString().slice(0,10)}" aria-label="Data intrării în grad"></label>
          <div class="docs-tenure-field"><span>Vechime în grad</span><div class="docs-days ${days === null ? 'unset' : ''}" data-doc-days>${days === null ? 'Completează data' : `${days} zile`}</div></div>
        </div>
      </article>`;
    };

    const leadership = rows.filter(row => row.role === 'conducere');
    const staff = rows.filter(row => row.role === 'staff');
    const offsetLeadership = 0;
    const offsetStaff = leadership.length;
    const renderGroup = (group, title, subtitle, icon, offset) => group.length ? `<section class="docs-rank-group ${title === 'CONDUCERE' ? 'leadership' : 'staff'}">
      <div class="docs-rank-group-heading"><div class="docs-rank-group-title"><span class="docs-group-icon">${icon}</span><div><b>${title}</b><small>${subtitle}</small></div></div><span class="docs-group-count">${group.length} ${group.length === 1 ? 'MEMBRU' : 'MEMBRI'}</span></div>
      <div class="docs-member-list">${group.map((row, index) => renderCard(row, offset + index)).join('')}</div>
    </section>` : '';

    host.innerHTML = renderGroup(leadership, 'CONDUCERE', 'Ierarhia de conducere · de la Fondator la Inspect Staff', '✦', offsetLeadership)
      + renderGroup(staff, 'STAFF', 'Echipa operațională · de la Trial Admin la Staff Member', '◈', offsetStaff);

    $$('[data-doc-since]', host).forEach(input => input.addEventListener('change', () => updateDocsDays(input.closest('.docs-member-record'))));
    $$('[data-doc-name]', host).forEach(input => input.addEventListener('input', () => {
      const row = staffDocItems.find(item => String(item.discordId) === input.closest('.docs-member-record')?.dataset.docId);
      const label = input.closest('.docs-member-identity')?.querySelector('.docs-member-name');
      if (label) label.textContent = input.value.trim() || row?.username || 'Membru';
    }));
    $$('[data-doc-recommendation]', host).forEach(select => {
      const syncTone = () => {
        select.classList.remove('is-up', 'is-down', 'is-remain');
        if (select.value) select.classList.add(`is-${select.value}`);
      };
      select.addEventListener('change', syncTone);
      syncTone();
    });

    const recommendations = allRows.map(row => staffDocSaved.get(String(row.discordId))?.recommendation);
    const missingDates = allRows.filter(row => {
      const saved = staffDocSaved.get(String(row.discordId)) || {};
      return !saved.gradeSince || (saved.gradeKey && saved.gradeKey !== row.grade);
    }).length;
    $('#docsTotal').textContent = allRows.length;
    $('#docsUp').textContent = recommendations.filter(value => value === 'up').length;
    $('#docsDown').textContent = recommendations.filter(value => value === 'down').length;
    $('#docsMissingDate').textContent = missingDates;
    $('#staffDocsFoot').textContent = `${rows.length} din ${allRows.length} membri afișați · ordonați de la gradul cel mai mare la cel mai mic.`;
  }

  async function loadStaffDocs() {
    await loadStaff();
    const data = await api('/api/admin/staff-docs');
    staffDocItems = staffItems.filter(row => row.role === 'staff' || row.role === 'conducere');
    staffDocSaved = new Map((data.items || []).map(item => [String(item.discord_id), {
      nameOverride: item.name_override || '', category: item.category || '', ticketCount: item.ticket_count,
      recommendation: item.recommendation || '', gradeKey: item.grade_key || '', gradeSince: item.grade_since || ''
    }]));
    renderStaffDocs();
  }

  async function saveStaffDocs(silent = false) {
    const button = $('#saveStaffDocs');
    const items = getCurrentDocsRows();
    if (!items.length) {
      if (!silent) notify('Nu există membri afișați pentru salvare.', 'error');
      return false;
    }
    if (button) { button.disabled = true; button.textContent = 'Se salvează…'; }
    try {
      const result = await api('/api/admin/staff-docs', { method: 'POST', body: { items } });
      await loadStaffDocs();
      if (!silent) notify(result.message || 'Documentul Staff a fost salvat.');
      await loadActivity().catch(() => {});
      return true;
    } catch (error) {
      notify(error.message, 'error');
      return false;
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Salvează modificările'; }
    }
  }

  function wordEscape(value) {
    return escapeHtml(value).replace(/\r?\n/g, '<br>');
  }

  function generateStaffDocsFile() {
    const items = getCurrentDocsRows();
    if (!items.length) return notify('Nu există membri pentru generarea documentului.', 'error');

    const staffById = new Map(staffDocItems.map(row => [String(row.discordId), row]));
    const ordered = items.map(item => ({ ...item, member: staffById.get(String(item.discordId)) }))
      .filter(item => item.member)
      .sort((a, b) => compareStaffDocumentMembers(a.member, b.member));

    const leadership = ordered.filter(item => item.member.role === 'conducere');
    const staff = ordered.filter(item => item.member.role === 'staff');
    const today = new Date();
    const todayLabel = new Intl.DateTimeFormat('ro-RO', { day: '2-digit', month: 'long', year: 'numeric' }).format(today);
    const dateStamp = today.toISOString().slice(0, 10);

    const formatDate = value => {
      if (!value) return '—';
      const date = new Date(`${value}T00:00:00`);
      if (Number.isNaN(date.getTime())) return wordEscape(value);
      return new Intl.DateTimeFormat('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
    };

    const makeRows = (group, offset) => group.map((item, index) => {
      const member = item.member;
      const days = daysSince(item.gradeSince);
      const recommendation = item.recommendation || '';
      const recommendationClass = recommendation === 'up' ? 'rec-up'
        : recommendation === 'down' ? 'rec-down'
        : recommendation === 'remain' ? 'rec-remain' : 'rec-empty';
      const recommendationText = recommendation ? recommendationLabel(recommendation) : 'NECOMPLETAT';
      const name = item.nameOverride || member.username || '—';
      const ticketCount = item.ticketCount === null || item.ticketCount === undefined || item.ticketCount === ''
        ? '—' : Number(item.ticketCount).toLocaleString('ro-RO');
      return `<tr>
        <td class="number-cell">${offset + index + 1}</td>
        <td class="grade-cell">${wordEscape(member.gradeLabel || '—')}</td>
        <td class="name-cell">${wordEscape(name)}</td>
        <td class="id-cell">${wordEscape(item.discordId)}</td>
        <td>${wordEscape(item.category || '—')}</td>
        <td class="ticket-cell">${ticketCount}</td>
        <td><span class="recommendation ${recommendationClass}">${wordEscape(recommendationText)}</span></td>
        <td class="date-cell">${formatDate(item.gradeSince)}</td>
        <td class="days-cell">${days === null ? '—' : `${days} zile`}</td>
      </tr>`;
    }).join('');

    const makeTable = (group, offset) => `<table class="roster-table" cellspacing="0" cellpadding="0">
      <thead><tr>
        <th class="number-cell">NR.</th><th>GRAD ACTUAL</th><th>NUME</th><th>DISCORD ID</th>
        <th>CATEGORIE</th><th class="ticket-cell">TICKETE</th><th>RECOMANDARE</th><th>DATA ÎN GRAD</th><th>ZILE ÎN GRAD</th>
      </tr></thead><tbody>${makeRows(group, offset)}</tbody></table>`;

    const section = (key, title, subtitle, group, offset) => {
      if (!group.length) return '';
      const isLeadership = key === 'leadership';
      return `<div class="section-wrap ${isLeadership ? 'leadership-section' : 'staff-section'}">
        <table class="section-heading" cellspacing="0" cellpadding="0"><tr>
          <td class="section-index">${isLeadership ? '01' : '02'}</td>
          <td><div class="section-title">${title}</div><div class="section-subtitle">${subtitle}</div></td>
          <td class="section-count">${group.length} MEMBRI</td>
        </tr></table>
        ${makeTable(group, offset)}
      </div>`;
    };

    const leadershipSubtitle = 'Ierarhie descrescătoare · de la Fondator la Inspect Staff';
    const staffSubtitle = 'Ierarhie descrescătoare · de la Trial Admin la Staff Member';
    const content = section('leadership', 'CONDUCERE', leadershipSubtitle, leadership, 0)
      + section('staff', 'STAFF', staffSubtitle, staff, leadership.length);

    const docHtml = `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8"><meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<title>GoldLegacy · Registrul Echipei</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>90</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->
<style>
@page{size:A4 landscape;margin:12mm 11mm 13mm;mso-page-orientation:landscape}
*{box-sizing:border-box}
body{font-family:Arial,Helvetica,sans-serif;color:#080606;margin:0;font-size:10.5pt;line-height:1.35;background:#fff}
.hero{width:100%;border-collapse:collapse;background:#080606;margin:0 0 15px;border-bottom:5px solid #d99a00}
.hero td{padding:16px 15px;vertical-align:middle}
.hero-mark{width:70px;text-align:center;background:#080606;color:#e1ab36;font-size:25pt;font-weight:900;letter-spacing:-2px;border-right:1px solid #1e130e}
.hero-copy{background:#080606}
.brand-line{font-size:8pt;letter-spacing:2.2px;font-weight:800;color:#bd9234;margin-bottom:7px}
.hero-title{font-size:26pt;line-height:1.05;font-weight:900;letter-spacing:-.7px;color:#fffaf1;margin:0}
.hero-subtitle{margin-top:7px;color:#c1b9aa;font-size:9pt;letter-spacing:.4px}
.hero-side{width:150px;text-align:right;background:#080606;color:#d1cabc;font-size:8pt;line-height:1.65;letter-spacing:1px}
.hero-side strong{display:block;color:#e0ae3e;font-size:9pt;letter-spacing:1.5px}
.summary{width:100%;border-collapse:separate;border-spacing:7px 0;margin:0 0 12px}
.summary td{width:25%;padding:10px 12px;border:1px solid #e3dfd7;background:#f7f6f4;vertical-align:middle}
.summary-label{display:block;font-size:7.5pt;font-weight:800;letter-spacing:1.25px;color:#938568}
.summary-value{display:block;margin-top:3px;font-size:19pt;line-height:1.05;font-weight:900;color:#080606}
.summary-note{display:block;margin-top:4px;font-size:7.5pt;color:#938568}
.notice{padding:9px 12px;margin:0 0 18px;border-left:4px solid #d99a00;background:#fcf6e8;color:#938568;font-size:8.5pt;line-height:1.5}
.section-wrap{margin:0 0 18px;page-break-inside:auto}
.section-heading{width:100%;border-collapse:collapse;margin:0 0 7px;background:#080606}
.section-heading td{padding:9px 12px;vertical-align:middle}
.section-index{width:44px;color:#e4b13f;font-size:16pt;font-weight:900;border-right:1px solid #1e130e}
.leadership-section .section-index{color:#e8c978}
.section-title{font-size:13pt;font-weight:900;letter-spacing:1.6px;color:#fdf8ee}
.section-subtitle{margin-top:3px;color:#c29636;font-size:8pt}
.section-count{width:100px;text-align:right;color:#d8a73c;font-size:8pt;font-weight:900;letter-spacing:1px;white-space:nowrap}
.leadership-section .section-count{color:#e8c978}
.roster-table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 4px;font-size:9.5pt}
.roster-table thead{display:table-header-group}
.roster-table th{padding:8px 6px;background:#080606;color:#fffaf0;text-align:left;font-size:7.2pt;font-weight:900;letter-spacing:.6px;line-height:1.2;border-right:1px solid #1e130e}
.roster-table th:first-child{border-left:1px solid #1e130e}
.roster-table td{padding:8px 6px;border-bottom:1px solid #e6e3de;vertical-align:middle;color:#080606;font-size:9pt;line-height:1.25;overflow-wrap:anywhere}
.roster-table tr:nth-child(even) td{background:#f8f6f4}
.roster-table tr{page-break-inside:avoid}
.roster-table th:nth-child(1),.roster-table td:nth-child(1){width:4%;text-align:center}
.roster-table th:nth-child(2),.roster-table td:nth-child(2){width:15%}
.roster-table th:nth-child(3),.roster-table td:nth-child(3){width:13%}
.roster-table th:nth-child(4),.roster-table td:nth-child(4){width:14%}
.roster-table th:nth-child(5),.roster-table td:nth-child(5){width:11%}
.roster-table th:nth-child(6),.roster-table td:nth-child(6){width:6%;text-align:center}
.roster-table th:nth-child(7),.roster-table td:nth-child(7){width:12%;text-align:center}
.roster-table th:nth-child(8),.roster-table td:nth-child(8){width:12%;text-align:center}
.roster-table th:nth-child(9),.roster-table td:nth-child(9){width:8%;text-align:center}
.number-cell{color:#938568!important;font-weight:700}
.grade-cell{font-weight:900;color:#080606!important}
.name-cell{font-weight:700;color:#080606!important}
.id-cell{font-family:Consolas,'Courier New',monospace;font-size:8pt!important;color:#938568!important}
.ticket-cell,.days-cell{font-weight:800;text-align:center}
.recommendation{display:inline-block;padding:4px 7px;font-size:7pt;font-weight:900;letter-spacing:.5px;border:1px solid #e2dfd9}
.rec-up{color:#938568;background:#fcf3e0;border-color:#e4b13f}
.rec-down{color:#b43e54;background:#fff0f2;border-color:#f0c4cc}
.rec-remain{color:#938568;background:#fcf3e2;border-color:#e8b440}
.rec-empty{color:#959085;background:#f6f5f3;border-color:#e4e1dc}
.empty-message{padding:12px;background:#f8f7f5;color:#827d73;font-style:italic}
.footer{margin-top:15px;padding-top:9px;border-top:2px solid #e3e0d9;color:#938568;font-size:8pt}
.footer strong{color:#080606;letter-spacing:1px}
.footer-note{margin-top:4px;color:#969187;font-size:7pt}
@media print{body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}thead{display:table-header-group}.section-wrap{page-break-inside:auto}.roster-table tr{page-break-inside:avoid}}
</style>
</head>
<body>
<table class="hero" cellspacing="0" cellpadding="0"><tr>
<td class="hero-mark">GL</td>
<td class="hero-copy"><div class="brand-line">GoldLegacy ROMANIA ROLEPLAY · CONTROL CENTER</div><div class="hero-title">Registrul Echipei</div><div class="hero-subtitle">DOCUMENT INTERN DE EVALUARE · STAFF &amp; CONDUCERE</div></td>
<td class="hero-side"><strong>CONFIDENȚIAL</strong>GENERAT LA<br>${todayLabel}<br>EDIȚIE ${dateStamp}</td>
</tr></table>
<table class="summary" cellspacing="7" cellpadding="0"><tr>
<td><span class="summary-label">TOTAL MEMBRI</span><span class="summary-value">${ordered.length}</span><span class="summary-note">Echipa GoldLegacy</span></td>
<td><span class="summary-label">CONDUCERE</span><span class="summary-value">${leadership.length}</span><span class="summary-note">Coordonare și management</span></td>
<td><span class="summary-label">STAFF</span><span class="summary-value">${staff.length}</span><span class="summary-note">Echipă operațională</span></td>
<td><span class="summary-label">DATA GENERĂRII</span><span class="summary-value" style="font-size:15pt">${dateStamp.split('-').reverse().join('.')}</span><span class="summary-note">Ultima versiune exportată</span></td>
</tr></table>
<div class="notice"><strong>ORDINE IERARHICĂ DESCRESCĂTOARE.</strong> Documentul începe cu gradul cel mai înalt — Fondator Comunitate — și continuă până la Staff Member. În cadrul aceluiași grad, membrii sunt ordonați alfabetic. Datele de evaluare sunt completate și aprobate de Conducere.</div>
${content || '<div class="empty-message">Nu există membri eligibili pentru document.</div>'}
<div class="footer"><strong>GoldLegacy · DOCUMENT INTERN</strong> &nbsp;|&nbsp; Registru generat din Control Center</div>
<div class="footer-note">Distribuirea documentului se face doar către persoanele autorizate din Conducere. Datele de vechime sunt calculate pe baza datei de numire salvate în registru.</div>
</body></html>`;

    const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `GoldLegacy_Registrul_Echipei_${dateStamp}.doc`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    notify('Registrul GoldLegacy a fost generat și descărcat. Ordine: grad maxim → grad minim.');
  }

  async function saveAndGenerateStaffDocs() {
    const saved = await saveStaffDocs(true);
    if (saved) generateStaffDocsFile();
  }

  async function loadActivity() {
    const data = await api('/api/admin/activity');
    renderActivity(data.items, '#activityRows');
    renderActivity((data.items || []).slice(0, 4), '#recentActivity');
  }


  async function loadDiscordEventsSettings() {
    const data = await api('/api/admin/events/settings');
    const input = $('#eventsChannelId');
    if (input) input.value = data.channelId || '';
    const state = $('#eventsSyncState');
    if (state) state.textContent = !data.configured ? 'MIGRARE SQL NECESARĂ' : data.channelId ? 'CANAL CONFIGURAT' : 'NECONFIGURAT';
    const meta = $('#eventsSyncMeta');
    if (meta) {
      const last = data.lastSyncedAt ? new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Bucharest' }).format(new Date(data.lastSyncedAt)) : '—';
      meta.textContent = `Ultima sincronizare: ${last} · ${data.lastSyncCount || 0} evenimente detectate`;
    }
    const error = $('#eventsSyncError');
    if (error) error.textContent = data.lastSyncError || '';
    const items = data.recentEvents || [];
    $('#eventsDetectedCount').textContent = `${items.length} EVENIMENTE`;
    const host = $('#adminEventsList');
    if (!host) return;
    if (!items.length) {
      host.innerHTML = '<div class="empty-state">Nu există încă evenimente detectate. Configurează canalul și apasă „Sincronizează acum”.</div>';
      return;
    }
    host.innerHTML = items.map(item => {
      const date = item.starts_at ? new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Bucharest' }).format(new Date(item.starts_at)) : 'Dată indisponibilă';
      const ended = item.starts_at && new Date(item.starts_at).getTime() <= Date.now();
      const image = item.image_url ? `<img src="${escapeHtml(item.image_url)}" alt="" loading="lazy">` : '<span class="admin-event-no-image">GL</span>';
      return `<article class="admin-event-entry"><div class="admin-event-thumb">${image}</div><div class="admin-event-copy"><div><span class="public-event-status ${ended ? 'finished' : 'active'}"><i></i>${ended ? 'ÎNCHEIAT' : 'ACTIV'}</span><small>${escapeHtml(date)}</small></div><b>${escapeHtml(item.title)}</b><p>${escapeHtml((item.prizes || []).join(' · ') || 'Fără premii detectate')}</p></div>${item.source_url ? `<a href="${escapeHtml(item.source_url)}" target="_blank" rel="noopener noreferrer">Discord ↗</a>` : ''}</article>`;
    }).join('');
  }

  async function saveDiscordEventsChannel() {
    const button = $('#saveEventsChannel');
    const channelId = ($('#eventsChannelId')?.value || '').trim();
    if (channelId && !/^\d{15,25}$/.test(channelId)) return notify('ID-ul canalului trebuie să conțină 15–25 cifre.', 'error');
    if (button) { button.disabled = true; button.textContent = 'Se salvează…'; }
    try {
      await api('/api/admin/events/settings', { method: 'POST', body: { channelId } });
      notify(channelId ? 'Canalul Discord a fost salvat.' : 'Canalul a fost deconectat.');
      await loadDiscordEventsSettings();
      await loadActivity().catch(() => {});
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Salvează canalul'; }
    }
  }

  async function syncDiscordEventsNow() {
    const button = $('#syncDiscordEvents');
    if (button) { button.disabled = true; button.textContent = '↻ Se sincronizează…'; }
    try {
      const result = await api('/api/admin/events/sync', { method: 'POST', body: {} });
      notify(`Sincronizare terminată: ${result.synced || 0} evenimente detectate.`);
      await loadDiscordEventsSettings();
      await loadActivity().catch(() => {});
    } catch (error) {
      notify(error.message, 'error');
      await loadDiscordEventsSettings().catch(() => {});
    } finally {
      if (button) { button.disabled = false; button.textContent = '↻ Sincronizează acum'; }
    }
  }

  function setupViewNavigation() {
    const labels = { overview: 'OVERVIEW', staff: 'MANAGEMENT STAFF', leave: 'CONCEDII & ÎNVOIRI', docs: 'DOCUMENT STAFF', applications: 'APLICAȚII STAFF', settings: 'ROLURI & PERMISIUNI', events: 'EVENIMENTE', activity: 'ACTIVITATE' };
    function openView(name) {
      const isManager = me?.access?.role === 'conducere';
      if ((name === 'staff' || name === 'docs' || name === 'applications' || name === 'settings' || name === 'events') && !isManager) return;
      $$('.view-section').forEach(section => section.classList.toggle('active', section.id === `view-${name}`));
      $$('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.view === name));
      $('#breadcrumbCurrent').textContent = labels[name] || 'OVERVIEW';
      $('#adminSidebar').classList.remove('open');
      if (name === 'staff') loadStaff().catch(error => notify(error.message, 'error'));
      if (name === 'leave') loadLeaveRequests().catch(error => notify(error.message, 'error'));
      if (name === 'docs') loadStaffDocs().catch(error => notify(error.message, 'error'));
      if (name === 'applications') loadApplications().catch(error => notify(error.message, 'error'));
      if (name === 'settings') loadSettings().catch(error => notify(error.message, 'error'));
      if (name === 'events') loadDiscordEventsSettings().catch(error => notify(error.message, 'error'));
      if (name === 'activity') loadActivity().catch(error => notify(error.message, 'error'));
    }
    $$('.nav-item').forEach(button => button.addEventListener('click', () => openView(button.dataset.view)));
    $$('[data-open-view]').forEach(button => button.addEventListener('click', () => openView(button.dataset.openView)));
    $('#adminMenuToggle')?.addEventListener('click', () => $('#adminSidebar').classList.toggle('open'));
  }

  function updateProfileHeader() {
    const label = userLabel();
    const grade = me.access.gradeLabel || displayRole(me.access.role);
    $('#profileName').textContent = label;
    $('#profileRole').textContent = grade;
    $('#identityName').textContent = label;
    $('#identityRole').textContent = grade;
    $('#profileAvatar').textContent = label.charAt(0).toUpperCase();
    $('#identityAvatar').textContent = label.charAt(0).toUpperCase();
    createAvatar($('#profileAvatar'), avatarUrl(), label);
    createAvatar($('#identityAvatar'), avatarUrl(), label);
    const discordId = me.user.discordId;
    $('#identityDiscord').textContent = discordId ? `Discord ID · ${discordId}` : 'Discord ID neverificat';
    $('#accessSource').textContent = displaySource(me.access.source);
    $('#discordStatus').textContent = me.access.discordSyncError ? 'Eroare configurare' : me.access.discordInGuild === true ? 'Membru verificat' : me.access.discordInGuild === false ? 'Nu este în server' : me.access.discordConfigured ? 'Verificare disponibilă' : 'Neconfigurat';
    $('#permissionSummary').textContent = me.access.role === 'conducere' ? 'Administrare Conducere' : 'Acces operațional Staff';
    $('#todayDate').textContent = new Intl.DateTimeFormat('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  }

  async function loadSettings() {
    const data = await api('/api/admin/settings');
    settingsData = data;
    renderSettings();
  }

  function renderSettings() {
    const host = $('#roleMapRows');
    if (!host || !settingsData) return;
    const grades = settingsData.grades || [];
    let lastGroup = '';
    host.innerHTML = grades.map(grade => {
      const groupLabel = grade.group === 'conducere' ? 'CONDUCERE' : 'STAFF';
      const groupStart = groupLabel !== lastGroup ? `<tr class="grade-group-row"><td colspan="3">${groupLabel}</td></tr>` : '';
      lastGroup = groupLabel;
      const roleId = settingsData.roleMap?.[grade.key] || '';
      return `${groupStart}<tr>
        <td><span class="grade-name">${escapeHtml(grade.label)}</span><small class="grade-category">${groupLabel} · Nivel ${grade.rank / 10}</small></td>
        <td><code class="grade-key">${escapeHtml(grade.key)}</code></td>
        <td><input class="role-id-input" type="text" inputmode="numeric" autocomplete="off" maxlength="30" spellcheck="false" data-grade-role-id="${escapeHtml(grade.key)}" value="${escapeHtml(roleId)}" placeholder="ID rol Discord"></td>
      </tr>`;
    }).join('');
    $('#roleSettingsCount').textContent = `${settingsData.configuredRoleCount || 0} / ${grades.length} roluri configurate`;
    $('#roleBotStatus').textContent = settingsData.discordBotConfigured ? 'BOT CONECTAT' : 'BOT NECONFIGURAT';
    $('#roleSettingsUpdated').textContent = settingsData.updatedAt ? `Ultima salvare: ${relativeDate(settingsData.updatedAt)}` : 'Mapare inițială GoldLegacy';
  }

  async function saveRoleSettings() {
    const button = $('#saveRoleMap');
    const roleMap = {};
    $$('[data-grade-role-id]').forEach(input => { roleMap[input.dataset.gradeRoleId] = input.value.trim(); });
    button.disabled = true;
    button.textContent = 'Se salvează…';
    try {
      await api('/api/admin/settings', { method: 'POST', body: { roleMap } });
      await loadSettings();
      notify('ID-urile rolurilor au fost salvate direct în GoldLegacy.');
      loadActivity().catch(() => {});
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      button.disabled = false;
      button.textContent = 'Salvează maparea';
    }
  }

  async function loadStaff() {
    const data = await api('/api/admin/staff');
    staffItems = data.items || [];
    settingsData = { ...(settingsData || {}), grades: data.grades || settingsData?.grades || [] };
    $('#staffNavCount').textContent = data.stats?.staff ?? 0;
    $('#statTotal').textContent = data.stats?.total ?? 0;
    $('#statStaff').textContent = data.stats?.staff ?? 0;
    $('#statLeaders').textContent = data.stats?.leadership ?? 0;
    $('#statDiscord').textContent = data.stats?.discordLinked ?? 0;
    $('#staffTotal').textContent = data.stats?.profiles ?? 0;
    $('#staffCount').textContent = data.stats?.staff ?? 0;
    $('#leadCount').textContent = data.stats?.leadership ?? 0;
    $('#linkedCount').textContent = data.stats?.discordLinked ?? 0;
    $('#syncState').textContent = data.discordConfigured ? 'CONFIGURAT' : 'NECONFIGURAT';
    $('#staffFoot').textContent = `${data.stats?.total ?? staffItems.length} membri cu grade GoldLegacy găsiți. ${data.stats?.unlinked ?? 0} pot fi vizualizați fără cont conectat la site; override-urile manuale devin disponibile după prima autentificare.`;
    renderStaff();
  }

  function canEditRow(row) {
    return gradeRank(row.grade) < gradeRank(me?.access?.grade);
  }

  function renderStaff() {
    const host = $('#staffRows');
    const term = ($('#staffSearch')?.value || '').trim().toLocaleLowerCase('ro');
    const filtered = staffItems.filter(row => `${row.username} ${row.discordId || ''} ${row.gradeLabel || ''}`.toLocaleLowerCase('ro').includes(term));
    if (!filtered.length) {
      host.innerHTML = '<tr><td colspan="6" class="empty-state">Nu am găsit membri cu grade GoldLegacy pentru această căutare.</td></tr>';
      return;
    }
    const myRank = gradeRank(me?.access?.grade);
    host.innerHTML = filtered.map(row => {
      const linked = Boolean(row.id);
      const editable = linked && canEditRow(row);
      const roleOptions = (settingsData?.grades || []).map(grade => {
        const selected = (row.siteGrade || row.grade || 'staff_member') === grade.key ? 'selected' : '';
        const disabled = grade.rank >= myRank ? 'disabled' : '';
        return `<option value="${escapeHtml(grade.key)}" ${selected} ${disabled}>${escapeHtml(grade.label)}${grade.group === 'conducere' ? ' · Conducere' : ''}</option>`;
      }).join('');
      const avatar = row.avatarUrl ? `<img src="${escapeHtml(row.avatarUrl)}" alt="">` : escapeHtml((row.username || 'M').charAt(0).toUpperCase());
      const accessControls = linked
        ? `<select class="mode-select" data-mode ${editable ? '' : 'disabled'}><option value="discord" ${row.mode === 'discord' ? 'selected' : ''}>Discord</option><option value="site" ${row.mode === 'site' ? 'selected' : ''}>Site</option><option value="disabled" ${row.mode === 'disabled' ? 'selected' : ''}>Dezactivat</option></select>
           <select class="role-select" data-grade ${row.mode === 'site' && editable ? '' : 'disabled'} ${editable ? '' : 'disabled'}>${roleOptions}</select>`
        : `<span class="site-link-hint">Conectare site necesară<br><small>Vizibil prin Discord</small></span>`;
      const action = linked
        ? `<button class="save-row" data-save-user="${escapeHtml(row.id)}" ${editable ? '' : 'disabled'}>Salvează</button>`
        : `<button class="save-row" disabled title="Membrul trebuie să se autentifice o dată pe site pentru modificări manuale">În așteptare</button>`;
      return `<tr data-user-row="${escapeHtml(row.id || '')}" data-discord-id="${escapeHtml(row.discordId || '')}">
        <td><div class="member-cell"><span class="member-mini">${avatar}</span><span><b>${escapeHtml(row.username)}</b><small>${escapeHtml(row.discordId || 'Discord ID indisponibil')}</small></span></div></td>
        <td><span class="table-role ${escapeHtml(row.role)}">${escapeHtml(row.gradeLabel || 'Fără acces')}</span></td>
        <td><span class="absence-pill ${row.absence ? 'active' : 'available'}">${row.absence ? `● ${escapeHtml(row.absence)}` : '● Disponibil'}</span></td>
        <td><span class="source-label">${escapeHtml(displaySource(row.source))}</span></td>
        <td>${accessControls}</td>
        <td><div class="row-actions">${action}</div></td>
      </tr>`;
    }).join('');

    $$('#staffRows [data-user-row]').forEach(tr => {
      const row = staffItems.find(item => (item.id && item.id === tr.dataset.userRow) || (!item.id && item.discordId === tr.dataset.discordId));
      const gradeSelect = $('[data-grade]', tr);
      if (gradeSelect && row) gradeSelect.value = row.siteGrade || row.grade || 'staff_member';
      $('[data-mode]', tr)?.addEventListener('change', event => { $('[data-grade]', tr).disabled = event.target.value !== 'site'; });
      $('[data-save-user]', tr)?.addEventListener('click', () => row && saveStaffRow(row, tr));
    });
  }

  async function saveStaffRow(row, tr) {
    const button = $('[data-save-user]', tr);
    const mode = $('[data-mode]', tr).value;
    const grade = mode === 'site' ? $('[data-grade]', tr).value : null;
    button.disabled = true;
    button.textContent = '...';
    try {
      await api('/api/admin/staff/update', { method: 'POST', body: { userId: row.id, mode, grade, note: row.note || '' } });
      notify(`Gradul și accesul pentru ${row.username} au fost actualizate.`);
      await loadStaff();
      await loadActivity().catch(() => {});
    } catch (error) {
      notify(error.message, 'error');
      button.disabled = false;
      button.textContent = 'Salvează';
    }
  }

  function leaveDate(value) {
    try { return new Date(value).toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short' }); }
    catch { return String(value || '—'); }
  }

  function leaveStatusLabel(status) {
    return status === 'approved' ? 'Acceptată' : status === 'rejected' ? 'Respinsă' : 'În așteptare';
  }

  function renderLeaveRequests() {
    const host = $('#leaveRequestsList');
    if (!host) return;
    const filter = $('#leaveFilter')?.value || 'all';
    const rows = leaveItems.filter(item => filter === 'all' || item.status === filter);
    const isManager = me?.access?.role === 'conducere';
    $('#leaveListTitle').textContent = isManager ? 'Solicitările echipei' : 'Solicitările mele';
    $('#leaveNavCount').textContent = isManager ? String(leaveItems.filter(x => x.status === 'pending').length) : '';
    if (!rows.length) {
      host.innerHTML = '<div class="empty-state">Nu există solicitări pentru filtrul selectat.</div>';
      return;
    }
    host.innerHTML = rows.map(item => {
      const type = item.request_type === 'concediu' ? 'Concediu' : 'Învoire';
      const controls = isManager && item.status === 'pending' ? `<div class="leave-actions"><button class="primary-button" data-leave-decision="approved" data-leave-id="${escapeHtml(item.id)}">Acceptă</button><button class="secondary-button danger-button" data-leave-decision="rejected" data-leave-id="${escapeHtml(item.id)}">Respinge</button></div>` : '';
      const notification = item.notification_status === 'failed' ? '<small class="leave-notice-error">DM-ul Discord nu a putut fi trimis. Verifică dacă utilizatorul permite mesaje private.</small>' : item.notification_status === 'sent' ? '<small class="leave-notice-ok">Mesaj privat trimis pe Discord</small>' : '';
      return `<article class="leave-request-item"><div class="leave-request-main"><div class="leave-request-top"><b>${escapeHtml(item.username || (item.request_type === 'concediu' ? 'Solicitare concediu' : 'Solicitare învoire'))}</b><span class="application-status-badge ${escapeHtml(item.status)}">${leaveStatusLabel(item.status)}</span></div><div class="leave-request-meta"><span>${type}</span><span>${leaveDate(item.starts_at)} – ${leaveDate(item.ends_at)}</span>${isManager ? `<span>Discord: ${escapeHtml(item.discord_id || '—')}</span>` : ''}</div><p>${escapeHtml(item.reason || '')}</p>${item.reviewer_note ? `<small>Mesaj conducere: ${escapeHtml(item.reviewer_note)}</small>` : ''}${notification}</div>${controls}</article>`;
    }).join('');
    $$('[data-leave-decision]').forEach(button => button.addEventListener('click', () => decideLeave(button.dataset.leaveId, button.dataset.leaveDecision)));
  }

  async function loadLeaveRequests() {
    const isManager = me?.access?.role === 'conducere';
    const data = await api(isManager ? '/api/admin/leave-requests' : '/api/staff/leave-requests/mine');
    leaveItems = data.items || [];
    renderLeaveRequests();
  }

  async function decideLeave(id, status) {
    const action = status === 'approved' ? 'accepți' : 'respingi';
    if (!confirm(`Confirmi că ${action} această solicitare? Membrul va primi un mesaj privat pe Discord.`)) return;
    const reviewerNote = prompt('Mesaj pentru membru (opțional):') || '';
    try {
      const result = await api('/api/admin/leave-requests/decision', { method: 'POST', body: { id, status, reviewerNote } });
      notify(status === 'approved' ? 'Solicitarea a fost acceptată.' : 'Solicitarea a fost respinsă.');
      if (result.dmStatus !== 'sent') notify(`Decizia a fost salvată, dar DM-ul nu a plecat: ${result.dmError || 'verifică botul Discord.'}`, 'error');
      await Promise.all([loadLeaveRequests(), loadStaff().catch(() => {})]);
      loadActivity().catch(() => {});
    } catch (error) { notify(error.message, 'error'); }
  }

  async function submitLeaveRequest(event) {
    event.preventDefault();
    const button = $('#submitLeave');
    button.disabled = true;
    try {
      await api('/api/staff/leave-requests', { method: 'POST', body: {
        requestType: $('#leaveType').value,
        startsAt: new Date($('#leaveStarts').value).toISOString(),
        endsAt: new Date($('#leaveEnds').value).toISOString(),
        reason: $('#leaveReason').value
      }});
      $('#leaveRequestForm').reset();
      notify('Solicitarea a fost trimisă către Conducere.');
      await loadLeaveRequests();
    } catch (error) { notify(error.message, 'error'); }
    finally { button.disabled = false; }
  }

  async function syncDiscord() {
    const button = $('#syncDiscord');
    button.disabled = true;
    button.innerHTML = '<span>⟳</span> Se sincronizează…';
    $('#syncState').textContent = 'ÎN LUCRU';
    try {
      const data = await api('/api/admin/sync', { method: 'POST' });
      notify(`Discord: ${data.memberCount ?? data.scanned ?? 0} membri verificați · ${data.staffFound ?? data.synced ?? 0} membri Staff importați · ${data.failed ?? 0} erori.`);
      await loadStaff();
      await loadActivity().catch(() => {});
    } catch (error) {
      notify(error.message, 'error');
      $('#syncState').textContent = 'EROARE';
    } finally {
      button.disabled = false;
      button.innerHTML = '<span>⟳</span> Sincronizează Discord';
    }
  }

  async function signOut() {
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) return notify(error.message, 'error');
    window.location.href = '/admin.html';
  }

  function setupAuthControls() {
    $('#loginDiscord')?.addEventListener('click', async () => {
      if (!client) return notify('Conexiunea Supabase nu este configurată.', 'error');
      const { error } = await client.auth.signInWithOAuth({
        provider: 'discord', options: { redirectTo: `${window.location.origin}/admin.html`, scopes: 'identify email' }
      });
      if (error) notify(error.message, 'error');
    });
    $('#deniedSignOut')?.addEventListener('click', signOut);
    $('#signOut')?.addEventListener('click', signOut);
    $('#profileButton')?.addEventListener('click', () => { $('#profileMenu').hidden = !$('#profileMenu').hidden; });
    document.addEventListener('click', event => {
      if (!event.target.closest('.profile-chip') && !event.target.closest('.profile-menu')) $('#profileMenu').hidden = true;
    });
    $('#staffSearch')?.addEventListener('input', renderStaff);
    $('#staffDocsSearch')?.addEventListener('input', renderStaffDocs);
    $('#saveStaffDocs')?.addEventListener('click', () => saveStaffDocs(false));
    $('#generateStaffDocs')?.addEventListener('click', saveAndGenerateStaffDocs);
    $('#generateStaffDocsBottom')?.addEventListener('click', saveAndGenerateStaffDocs);
    $('#refreshStaffDocs')?.addEventListener('click', () => loadStaffDocs().then(() => notify('Documentul Staff a fost reîmprospătat.')).catch(error => notify(error.message, 'error')));
    $('#leaveRequestForm')?.addEventListener('submit', submitLeaveRequest);
    $('#leaveFilter')?.addEventListener('change', renderLeaveRequests);
    $('#refreshLeave')?.addEventListener('click', () => loadLeaveRequests().then(() => notify('Solicitările au fost actualizate.')).catch(error => notify(error.message, 'error')));
    $('#applicationsSearch')?.addEventListener('input', renderApplications);
    $('#applicationFilter')?.addEventListener('change', renderApplications);
    $('#refreshApplications')?.addEventListener('click', () => loadApplications().then(() => notify('Aplicațiile au fost actualizate.')).catch(error => notify(error.message, 'error')));
    $('#syncDiscord')?.addEventListener('click', syncDiscord);
    $('#saveRoleMap')?.addEventListener('click', saveRoleSettings);
    $('#saveEventsChannel')?.addEventListener('click', saveDiscordEventsChannel);
    $('#syncDiscordEvents')?.addEventListener('click', syncDiscordEventsNow);
    $('#refreshActivity')?.addEventListener('click', () => loadActivity().then(() => notify('Jurnalul a fost actualizat.')).catch(error => notify(error.message, 'error')));
  }

  async function initialize() {
    showGate('loading');
    if (!sbLib?.createClient || !config.supabaseUrl || !config.supabaseAnonKey) {
      showGate('auth');
      $('#adminAuth p').textContent = 'Conexiunea Supabase nu este configurată. Administratorul site-ului trebuie să seteze SUPABASE_URL și SUPABASE_ANON_KEY în hosting.';
      $('#loginDiscord').disabled = true;
      return;
    }
    client = sbLib.createClient(config.supabaseUrl, config.supabaseAnonKey);
    client.auth.onAuthStateChange((event, nextSession) => {
      session = nextSession;
      if (event === 'SIGNED_OUT') window.location.href = '/admin.html';
    });
    const { data, error } = await client.auth.getSession();
    if (error) console.error(error);
    session = data?.session || null;
    if (!session) { showGate('auth'); return; }

    // Profilul este asociat exclusiv cu identitatea Discord verificată de Supabase.
    try {
      const meta = session.user?.user_metadata || {};
      const discordIdentity = session.user?.identities?.find(identity => identity.provider === 'discord');
      const discordId = discordIdentity?.identity_data?.sub || discordIdentity?.identity_data?.id || discordIdentity?.id || meta.provider_id || null;
      await client.from('profiles').upsert({
        id: session.user.id,
        username: meta.global_name || meta.full_name || meta.name || meta.preferred_username || null,
        avatar_url: meta.avatar_url || null,
        discord_id: discordId
      }, { onConflict: 'id' });
    } catch (profileError) {
      console.warn('Profilul GoldLegacy nu a putut fi sincronizat:', profileError?.message || profileError);
    }

    try { me = await api('/api/admin/me'); }
    catch (requestError) {
      showGate('denied');
      $('#deniedMessage').textContent = requestError.message;
      $('#deniedUser').textContent = userLabel();
      return;
    }
    if (!me.access?.allowed) {
      showGate('denied');
      $('#deniedMessage').textContent = me.access?.reason || 'Contul tău nu are un rol administrativ activ.';
      $('#deniedUser').textContent = userLabel();
      return;
    }

    updateProfileHeader();
    const isManager = me.access.role === 'conducere';
    $('#staffNav').hidden = !isManager;
    $('#docsNav').hidden = !isManager;
    $('#quickDocs').hidden = !isManager;
    $('#applicationsNav').hidden = !isManager;
    $('#settingsNav').hidden = !isManager;
    $('#eventsNav').hidden = !isManager;
    $('#quickStaff').hidden = !isManager;
    $('#quickApplications').hidden = !isManager;
    $('#quickSettings').hidden = !isManager;
    $('#managerStats').hidden = !isManager;
    $('#staffNavCount').textContent = '—';
    showGate('app');
    setupViewNavigation();
    try {
      if (isManager) {
        await loadSettings();
        await loadStaff();
        await loadApplications();
        await loadDiscordEventsSettings();
      }
      await loadActivity();
      await loadLeaveRequests().catch(() => {});
    } catch (loadError) {
      notify(loadError.message, 'error');
    }
  }

  setupAuthControls();
  initialize().catch(error => {
    console.error('GoldLegacy Admin init:', error);
    showGate('denied');
    $('#deniedMessage').textContent = error.message || 'Nu am putut inițializa panoul.';
  });
})();
