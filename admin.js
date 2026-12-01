(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const config = window.FAIRPLAY_CONFIG || {};
  const sbLib = window.supabase;
  let client = null;
  let session = null;
  let me = null;
  let staffItems = [];
  let settingsData = null;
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

  async function loadActivity() {
    const data = await api('/api/admin/activity');
    renderActivity(data.items, '#activityRows');
    renderActivity((data.items || []).slice(0, 4), '#recentActivity');
  }

  function setupViewNavigation() {
    const labels = { overview: 'OVERVIEW', staff: 'MANAGEMENT STAFF', settings: 'ROLURI & PERMISIUNI', activity: 'ACTIVITATE' };
    function openView(name) {
      const isManager = me?.access?.role === 'conducere';
      if ((name === 'staff' || name === 'settings') && !isManager) return;
      $$('.view-section').forEach(section => section.classList.toggle('active', section.id === `view-${name}`));
      $$('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.view === name));
      $('#breadcrumbCurrent').textContent = labels[name] || 'OVERVIEW';
      $('#adminSidebar').classList.remove('open');
      if (name === 'staff') loadStaff().catch(error => notify(error.message, 'error'));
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
    $('#staffFoot').textContent = `${staffItems.length} profiluri găsite. Doar membrii autentificați pe site apar în director.`;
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
      host.innerHTML = '<tr><td colspan="5" class="empty-state">Nu am găsit membri pentru această căutare.</td></tr>';
      return;
    }
    const myRank = gradeRank(me?.access?.grade);
    host.innerHTML = filtered.map(row => {
      const editable = canEditRow(row);
      const roleOptions = (settingsData?.grades || []).map(grade => {
        const selected = (row.siteGrade || row.grade || 'staff_member') === grade.key ? 'selected' : '';
        const disabled = grade.rank >= myRank ? 'disabled' : '';
        return `<option value="${escapeHtml(grade.key)}" ${selected} ${disabled}>${escapeHtml(grade.label)}${grade.group === 'conducere' ? ' · Conducere' : ''}</option>`;
      }).join('');
      const chosenGrade = row.siteGrade || row.grade || 'staff_member';
      const avatar = row.avatarUrl ? `<img src="${escapeHtml(row.avatarUrl)}" alt="">` : escapeHtml((row.username || 'M').charAt(0).toUpperCase());
      return `<tr data-user-row="${escapeHtml(row.id)}">
        <td><div class="member-cell"><span class="member-mini">${avatar}</span><span><b>${escapeHtml(row.username)}</b><small>${escapeHtml(row.discordId || 'Discord ID indisponibil')}</small></span></div></td>
        <td><span class="table-role ${escapeHtml(row.role)}">${escapeHtml(row.gradeLabel || 'Fără acces')}</span></td>
        <td><span class="source-label">${escapeHtml(displaySource(row.source))}</span></td>
        <td><select class="mode-select" data-mode ${editable ? '' : 'disabled'}><option value="discord" ${row.mode === 'discord' ? 'selected' : ''}>Discord</option><option value="site" ${row.mode === 'site' ? 'selected' : ''}>Site</option><option value="disabled" ${row.mode === 'disabled' ? 'selected' : ''}>Dezactivat</option></select>
          <select class="role-select" data-grade ${row.mode === 'site' ? '' : 'disabled'} ${editable ? '' : 'disabled'}>${roleOptions}</select></td>
        <td><div class="row-actions"><button class="save-row" data-save-user="${escapeHtml(row.id)}" ${editable ? '' : 'disabled'}>Salvează</button></div></td>
      </tr>`;
    }).join('');

    $$('#staffRows [data-user-row]').forEach(tr => {
      const row = staffItems.find(item => item.id === tr.dataset.userRow);
      const gradeSelect = $('[data-grade]', tr);
      if (gradeSelect && row) gradeSelect.value = row.siteGrade || row.grade || 'staff_member';
      $('[data-mode]', tr)?.addEventListener('change', event => { $('[data-grade]', tr).disabled = event.target.value !== 'site'; });
      $('[data-save-user]', tr)?.addEventListener('click', () => saveStaffRow(row, tr));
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
      await loadActivity();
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
      notify(`Sincronizare completă: ${data.synced} verificate, ${data.failed} erori.`);
      await loadStaff();
      await loadActivity();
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
    $('#settingsNav').hidden = !isManager;
    $('#quickStaff').hidden = !isManager;
    $('#quickSettings').hidden = !isManager;
    $('#managerStats').hidden = !isManager;
    $('#staffNavCount').textContent = '—';
    showGate('app');
    setupViewNavigation();
    try {
      if (isManager) {
        await loadSettings();
        await loadStaff();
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
