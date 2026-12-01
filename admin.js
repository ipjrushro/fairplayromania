(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const config = window.FAIRPLAY_CONFIG || {};
  const sbLib = window.supabase;
  let client = null;
  let session = null;
  let me = null;
  let staffItems = [];
  let applicationItems = [];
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
    return me?.user?.username || getUserMeta().global_name || getUserMeta().full_name || getUserMeta().name || getUserMeta().preferred_username || 'Membru FairPlay';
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

  function gradeName(key) {
    return settingsData?.grades?.find(grade => grade.key === key)?.label || me?.access?.gradeLabel || 'Fără acces';
  }

  function relativeDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('ro-RO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date);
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
      return `
        <div class="application-detail-grid">
          <div><small>ORE JUCATE</small><b>${escapeHtml(payload.playedHours ?? '—')} ore</b></div>
          <div><small>EXPERIENȚĂ</small><b>${escapeHtml(payload.experience || '—')}</b></div>
          <div><small>DISPONIBILITATE</small><b>${escapeHtml(payload.availability || '—')}</b></div>
        </div>
        <div class="application-answer"><small>MOTIVAȚIE</small><p>${escapeHtml(payload.motivation || '—')}</p></div>`;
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
      const pendingActions = item.status === 'pending' ? `
        <div class="application-review-actions"><button class="review-reject" data-review="${escapeHtml(item.id)}" data-status="rejected">Respinge</button><button class="review-accept" data-review="${escapeHtml(item.id)}" data-status="approved">Acceptă aplicația ↗</button></div>` : `
        <div class="application-reviewed-note"><b>${applicationStatusLabel(item.status)}</b>${item.reviewerNote ? `<span>${escapeHtml(item.reviewerNote)}</span>` : ''}</div>`;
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
    const warning = applicationSettingsConfigured ? '' : '<div class="application-settings-warning">Setările recrutării nu sunt inițializate în Supabase. Rulează <b>FAIRPLAY_STAFF_APPLICATION_CONTROLS_SETUP.sql</b> pentru a activa comenzile de deschidere și închidere.</div>' ;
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
    if (!applicationSettingsConfigured) return notify('Rulează mai întâi migrarea FAIRPLAY_STAFF_APPLICATION_CONTROLS_SETUP.sql în Supabase.', 'error');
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
      ? `Confirmi acceptarea aplicației ${item.applicationTypeLabel} pentru ${item.username}?`
      : `Confirmi respingerea aplicației pentru ${item.username}?`;
    if (!window.confirm(promptText)) return;
    const reviewerNote = window.prompt('Notă pentru istoricul intern (opțional):', '') || '';
    button.disabled = true;
    button.textContent = isAccept ? 'Se acceptă…' : 'Se respinge…';
    try {
      const result = await api('/api/admin/applications/update', { method: 'POST', body: { id, status, reviewerNote } });
      notify(isAccept
        ? `Aplicația a fost acceptată. Grad acordat: ${result.gradeLabel || 'Staff'}.`
        : 'Aplicația a fost respinsă.');
      await Promise.all([loadApplications(), loadActivity()]);
    } catch (error) {
      notify(error.message, 'error');
      button.disabled = false;
      button.textContent = isAccept ? 'Acceptă aplicația ↗' : 'Respinge';
    }
  }

  async function loadActivity() {
    const data = await api('/api/admin/activity');
    renderActivity(data.items, '#activityRows');
    renderActivity((data.items || []).slice(0, 4), '#recentActivity');
  }

  function setupViewNavigation() {
    const labels = { overview: 'OVERVIEW', staff: 'MANAGEMENT STAFF', applications: 'APLICAȚII STAFF', settings: 'ROLURI & PERMISIUNI', activity: 'ACTIVITATE' };
    function openView(name) {
      const isManager = me?.access?.role === 'conducere';
      if ((name === 'staff' || name === 'applications' || name === 'settings') && !isManager) return;
      $$('.view-section').forEach(section => section.classList.toggle('active', section.id === `view-${name}`));
      $$('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.view === name));
      $('#breadcrumbCurrent').textContent = labels[name] || 'OVERVIEW';
      $('#adminSidebar').classList.remove('open');
      if (name === 'staff') loadStaff().catch(error => notify(error.message, 'error'));
      if (name === 'applications') loadApplications().catch(error => notify(error.message, 'error'));
      if (name === 'settings') loadSettings().catch(error => notify(error.message, 'error'));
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
    $('#roleSettingsUpdated').textContent = settingsData.updatedAt ? `Ultima salvare: ${relativeDate(settingsData.updatedAt)}` : 'Mapare inițială FairPlay';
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
      notify('ID-urile rolurilor au fost salvate direct în FairPlay.');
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
    $('#staffFoot').textContent = `${data.stats?.total ?? staffItems.length} membri cu grade FairPlay găsiți. ${data.stats?.unlinked ?? 0} pot fi vizualizați fără cont conectat la site; override-urile manuale devin disponibile după prima autentificare.`;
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
      host.innerHTML = '<tr><td colspan="5" class="empty-state">Nu am găsit membri cu grade FairPlay pentru această căutare.</td></tr>';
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
    $('#applicationsSearch')?.addEventListener('input', renderApplications);
    $('#applicationFilter')?.addEventListener('change', renderApplications);
    $('#refreshApplications')?.addEventListener('click', () => loadApplications().then(() => notify('Aplicațiile au fost actualizate.')).catch(error => notify(error.message, 'error')));
    $('#syncDiscord')?.addEventListener('click', syncDiscord);
    $('#saveRoleMap')?.addEventListener('click', saveRoleSettings);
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
      console.warn('Profilul FairPlay nu a putut fi sincronizat:', profileError?.message || profileError);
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
    $('#applicationsNav').hidden = !isManager;
    $('#settingsNav').hidden = !isManager;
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
      }
      await loadActivity();
    } catch (loadError) {
      notify(loadError.message, 'error');
    }
  }

  setupAuthControls();
  initialize().catch(error => {
    console.error('FairPlay Admin init:', error);
    showGate('denied');
    $('#deniedMessage').textContent = error.message || 'Nu am putut inițializa panoul.';
  });
})();
