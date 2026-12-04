(() => {
  const $ = id => document.getElementById(id);
  const config = window.GoldLegacy_CONFIG || {};
  const supabaseLib = window.supabase;
  const supabase = supabaseLib?.createClient && config.supabaseUrl && config.supabaseAnonKey
    ? supabaseLib.createClient(config.supabaseUrl, config.supabaseAnonKey) : null;
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const state = { posts: [], creators: [], filter: 'all', search: '', session: null, mediaUser: null, ownPosts: [] };
  const platformLabels = { youtube: 'YouTube', twitch: 'Twitch', tiktok: 'TikTok', kick: 'Kick' };
  const formatDate = value => {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '';
    return new Intl.DateTimeFormat('ro-RO', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
  };
  async function api(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (state.session?.access_token) headers.Authorization = `Bearer ${state.session.access_token}`;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(url, { ...options, headers, cache: 'no-store', body: options.body === undefined ? undefined : JSON.stringify(options.body) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Solicitarea a eșuat (${response.status}).`);
    return data;
  }
  function mediaEmbed(post) {
    const host = encodeURIComponent(location.hostname);
    const id = encodeURIComponent(post.embedId || '');
    switch (post.embedType) {
      case 'youtube': return `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
      case 'twitch_clip': return `https://clips.twitch.tv/embed?clip=${id}&parent=${host}&autoplay=false`;
      case 'twitch_video': return `https://player.twitch.tv/?video=v${id}&parent=${host}&autoplay=false`;
      case 'tiktok': return `https://www.tiktok.com/embed/v2/${id}`;
      default: return '';
    }
  }
  function renderVideo(post) {
    const src = mediaEmbed(post);
    const frame = src
      ? `<div class="media-video-frame"><iframe src="${escapeHtml(src)}" title="${escapeHtml(post.title)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`
      : `<a class="media-video-frame media-video-cover" href="${escapeHtml(post.videoUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Deschide clipul pe ${escapeHtml(platformLabels[post.platform] || 'platforma originală')}">${post.thumbnailUrl ? `<img src="${escapeHtml(post.thumbnailUrl)}" alt="" loading="lazy">` : ''}<span>▶</span></a>`;
    const avatar = post.avatarUrl ? `<img src="${escapeHtml(post.avatarUrl)}" alt="" referrerpolicy="no-referrer">` : `<span class="media-avatar-fallback">${escapeHtml((post.displayName || 'F').charAt(0).toUpperCase())}</span>`;
    return `<article class="media-video-card">${frame}<div class="media-video-body"><div class="media-video-meta"><span class="media-platform-badge">${escapeHtml(platformLabels[post.platform] || post.platform)}</span><time class="media-video-date">${escapeHtml(formatDate(post.createdAt))}</time></div><h3>${escapeHtml(post.title)}</h3>${post.description ? `<p>${escapeHtml(post.description)}</p>` : ''}<div class="media-video-creator">${avatar}<span><strong>${escapeHtml(post.displayName)}</strong><small>Media Team · ${escapeHtml(platformLabels[post.platform] || 'Creator')}</small></span>${post.channelUrl ? `<a class="media-video-open" href="${escapeHtml(post.channelUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Canal creator">↗</a>` : `<a class="media-video-open" href="${escapeHtml(post.videoUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Deschide clipul">↗</a>`}</div></div></article>`;
  }
  function renderPosts() {
    const host = $('mediaVideoGrid');
    if (!host) return;
    const query = state.search.trim().toLocaleLowerCase('ro');
    const visible = state.posts.filter(post => (state.filter === 'all' || post.platform === state.filter) && (!query || `${post.title} ${post.description} ${post.displayName} ${post.platform}`.toLocaleLowerCase('ro').includes(query)));
    $('mediaResultCount').textContent = String(visible.length);
    $('mediaEmpty').hidden = visible.length > 0;
    host.innerHTML = visible.length ? visible.map(renderVideo).join('') : '';
  }
  function renderCreators() {
    const host = $('mediaCreatorGrid');
    if (!host) return;
    if (!state.creators.length) {
      host.innerHTML = '<div class="media-loading">Creatorii Media Team vor apărea aici după prima publicare.</div>';
      return;
    }
    host.innerHTML = state.creators.slice(0, 16).map(creator => {
      const avatar = creator.avatarUrl ? `<img src="${escapeHtml(creator.avatarUrl)}" alt="" referrerpolicy="no-referrer">` : `<span class="media-creator-avatar">${escapeHtml((creator.displayName || 'F').charAt(0).toUpperCase())}</span>`;
      const link = creator.channelUrl ? `<a href="${escapeHtml(creator.channelUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Deschide canalul creatorului">↗</a>` : '';
      return `<article class="media-creator-card">${avatar}<div class="media-creator-info"><strong>${escapeHtml(creator.displayName)}</strong><small>${escapeHtml(platformLabels[creator.platform] || 'Media Team')} · ${Number(creator.weeklyClips || 0)} clipuri în 7 zile</small></div>${link}</article>`;
    }).join('');
  }
  async function loadPublicMedia() {
    try {
      const data = await api('/api/public/media');
      state.posts = Array.isArray(data.posts) ? data.posts : [];
      state.creators = Array.isArray(data.creators) ? data.creators : [];
      $('mediaStatClips').textContent = Number(data.stats?.clips || 0).toLocaleString('ro-RO');
      $('mediaStatWeek').textContent = Number(data.stats?.clipsThisWeek || 0).toLocaleString('ro-RO');
      $('mediaStatCreators').textContent = Number(data.stats?.creators || 0).toLocaleString('ro-RO');
      $('mediaStatPlatforms').textContent = Number(data.stats?.platforms || 0).toLocaleString('ro-RO');
      renderPosts(); renderCreators();
    } catch (error) {
      $('mediaVideoGrid').innerHTML = `<div class="media-loading">Nu am putut încărca Media Hub: ${escapeHtml(error.message)}</div>`;
    }
  }
  function setPortalState(type, message = '') {
    $('mediaLoginState').hidden = type !== 'login';
    $('mediaDeniedState').hidden = type !== 'denied';
    $('mediaSubmitForm').hidden = type !== 'allowed';
    $('mediaMyPosts').hidden = type !== 'allowed';
    $('mediaAccessStatus').textContent = type === 'allowed' ? 'ACCES MEDIA TEAM CONFIRMAT' : type === 'denied' ? 'FĂRĂ ACCES' : 'CONECTARE NECESARĂ';
    if (type === 'denied') $('mediaDeniedMessage').textContent = message || 'Portalul este disponibil doar membrilor cu rolul Media Team pe Discord.';
  }
  function renderOwnPosts() {
    const host = $('mediaMyPostsList');
    if (!host) return;
    host.innerHTML = state.ownPosts.length ? state.ownPosts.map(post => `<div class="media-own-post"><div><strong>${escapeHtml(post.title)}</strong><small>${escapeHtml(platformLabels[post.platform] || post.platform)} · ${escapeHtml(formatDate(post.created_at))}</small></div><button type="button" data-delete-post="${escapeHtml(post.id)}">Elimină</button></div>`).join('') : '<div class="media-own-post"><small>Nu ai publicat încă niciun clip.</small></div>';
  }
  async function refreshPortal() {
    if (!supabase) { setPortalState('login'); return; }
    const { data } = await supabase.auth.getSession();
    state.session = data.session || null;
    if (!state.session?.access_token) { setPortalState('login'); return; }
    try {
      const data = await api('/api/media/me');
      state.mediaUser = data.user;
      state.ownPosts = Array.isArray(data.posts) ? data.posts : [];
      $('mediaUserStrip').innerHTML = `${data.user.avatarUrl ? `<img src="${escapeHtml(data.user.avatarUrl)}" alt="">` : '<span class="media-avatar-fallback">GL</span>'}<span>Conectat ca <b>${escapeHtml(data.user.displayName)}</b> · rol Media Team verificat pe Discord</span>`;
      $('mediaChannelUrl').value = data.creator?.channel_url || '';
      renderOwnPosts(); setPortalState('allowed');
      $('mediaPlatformDetected').value = 'Se detectează automat din link';
    } catch (error) {
      setPortalState('denied', error.message);
    }
  }
  async function loginMedia() {
    if (!supabase) return alert('Autentificarea nu este configurată.');
    const { data } = await supabase.auth.getSession();
    if (data.session) { await refreshPortal(); return; }
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: `${location.origin}/media`, scopes: 'identify email' } });
    if (error) alert('Autentificarea Discord nu a putut porni: ' + error.message);
  }
  function guessPlatform(url) {
    try {
      const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
      if (host.includes('youtube') || host === 'youtu.be') return 'YouTube';
      if (host.includes('twitch')) return 'Twitch';
      if (host.includes('tiktok')) return 'TikTok';
      if (host.includes('kick')) return 'Kick';
    } catch {}
    return 'Platformă necunoscută';
  }
  $('mediaPortalOpen')?.addEventListener('click', async () => {
    $('mediaPortal').hidden = false;
    $('mediaPortal').scrollIntoView({ behavior: 'smooth', block: 'start' });
    await refreshPortal();
  });
  $('mediaLoginButton')?.addEventListener('click', loginMedia);
  $('mediaVideoUrl')?.addEventListener('input', event => { $('mediaPlatformDetected').value = guessPlatform(event.target.value); });
  $('mediaSubmitForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('mediaSubmitButton'), message = $('mediaFormMessage');
    button.disabled = true; message.textContent = 'Se publică videoclipul...';
    try {
      const result = await api('/api/media/posts', { method: 'POST', body: {
        channelUrl: $('mediaChannelUrl').value.trim(), videoUrl: $('mediaVideoUrl').value.trim(),
        title: $('mediaVideoTitle').value.trim(), description: $('mediaVideoDescription').value.trim()
      }});
      message.textContent = result.message || 'Clipul a fost publicat.';
      $('mediaVideoUrl').value = ''; $('mediaVideoTitle').value = ''; $('mediaVideoDescription').value = '';
      $('mediaPlatformDetected').value = 'Se detectează automat din link';
      await refreshPortal(); await loadPublicMedia();
    } catch (error) { message.textContent = error.message; }
    finally { button.disabled = false; }
  });
  $('mediaMyPostsList')?.addEventListener('click', async event => {
    const button = event.target.closest('[data-delete-post]');
    if (!button) return;
    if (!confirm('Ștergi acest clip din Media Hub?')) return;
    button.disabled = true;
    try { await api(`/api/media/posts/${encodeURIComponent(button.dataset.deletePost)}`, { method: 'DELETE' }); await refreshPortal(); await loadPublicMedia(); }
    catch (error) { alert(error.message); button.disabled = false; }
  });
  document.querySelectorAll('.media-filter').forEach(button => button.addEventListener('click', () => {
    state.filter = button.dataset.platform;
    document.querySelectorAll('.media-filter').forEach(item => item.classList.toggle('active', item === button));
    renderPosts();
  }));
  $('mediaSearch')?.addEventListener('input', event => { state.search = event.target.value; renderPosts(); });
  if (supabase) {
    supabase.auth.onAuthStateChange((event, session) => {
      state.session = session || null;
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'SIGNED_OUT') {
        // Ieșim din callback-ul Supabase înainte de a cere din nou sesiunea.
        setTimeout(() => refreshPortal(), 0);
      }
    });
  }
  loadPublicMedia();
  if (supabase) supabase.auth.getSession().then(({ data }) => { state.session = data.session || null; });
})();
