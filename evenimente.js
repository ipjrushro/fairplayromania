(() => {
  const grid = document.getElementById('allEventsGrid');
  if (!grid) return;

  const featured = document.getElementById('featuredEvent');
  const elements = {
    active: document.getElementById('activeCount'),
    finished: document.getElementById('finishedCount'),
    allFilter: document.getElementById('allCount'),
    activeFilter: document.getElementById('activeFilterCount'),
    finishedFilter: document.getElementById('finishedFilterCount'),
    label: document.getElementById('eventsResultLabel'),
    lastSync: document.getElementById('eventsLastSync'),
    search: document.getElementById('eventSearch')
  };
  const state = { events: [], filter: 'all', search: '' };
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  const safeHttps = value => {
    try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; }
    catch { return ''; }
  };
  const dateParts = value => {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return { day: '—', month: 'DATA' };
    const parts = new Intl.DateTimeFormat('ro-RO', { timeZone: 'Europe/Bucharest', day: '2-digit', month: 'short' }).formatToParts(date);
    return {
      day: parts.find(part => part.type === 'day')?.value || '—',
      month: (parts.find(part => part.type === 'month')?.value || 'DATA').replace('.', '').toUpperCase()
    };
  };
  const formatDateTime = value => {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return 'Data urmează să fie confirmată';
    return new Intl.DateTimeFormat('ro-RO', {
      timeZone: 'Europe/Bucharest', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
    }).format(date);
  };
  const fold = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('ro-RO');

  function renderFeatured(events) {
    if (!featured) return;
    if (!events.length) {
      featured.innerHTML = `<div class="events-featured-shell events-featured-empty">
        <div class="events-featured-cover"><span class="events-featured-monogram">GL</span><span class="events-featured-cover-tag"><i></i> GoldLegacy COMMUNITY</span></div>
        <div class="events-featured-info"><div class="events-featured-meta"><span class="events-featured-kicker">AGENDA COMUNITĂȚII</span></div><h2>Următorul eveniment se pregătește.</h2><p>Momentan nu există evenimente publicate. Urmărește comunitatea GoldLegacy pentru următorul anunț.</p><div class="events-featured-foot"><small>GoldLegacy / LIVE AGENDA</small><a href="/#discordCta">INTRĂ PE DISCORD ↗</a></div></div>
      </div>`;
      return;
    }

    const event = events.find(item => item.status === 'active') || events[0];
    const active = event.status === 'active';
    const date = dateParts(event.startsAt);
    const imageUrl = safeHttps(event.imageUrl);
    const image = imageUrl
      ? `<img src="${escapeHtml(imageUrl)}" alt="Poster ${escapeHtml(event.title)}" loading="eager" referrerpolicy="no-referrer"><span class="events-featured-cover-tag"><i></i> ${active ? 'URMĂTORUL EVENIMENT' : 'ULTIMUL EVENIMENT'}</span>`
      : `<span class="events-featured-monogram">GL</span><span class="events-featured-cover-tag"><i></i> ${active ? 'URMĂTORUL EVENIMENT' : 'ULTIMUL EVENIMENT'}</span>`;
    const prizes = Array.isArray(event.prizes) ? event.prizes.slice(0, 3) : [];
    const prizeMarkup = prizes.length
      ? `<div class="events-featured-prizes">${prizes.map(prize => `<span>✦ ${escapeHtml(prize)}</span>`).join('')}</div>` : '';
    const description = String(event.description || '').trim();
    const sourceUrl = safeHttps(event.sourceUrl);
    const source = sourceUrl && /^https:\/\/(discord\.com|discordapp\.com)\//i.test(sourceUrl)
      ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer">ANUNȚ ORIGINAL ↗</a>`
      : `<a href="#lista-evenimente">VEZI AGENDA ↘</a>`;
    featured.innerHTML = `<article class="events-featured-shell">
      <div class="events-featured-cover">${image}</div>
      <div class="events-featured-info">
        <div class="events-featured-meta"><span class="events-featured-kicker">GoldLegacy / SPOTLIGHT</span><span class="events-featured-status ${active ? '' : 'finished'}">${active ? 'EVENIMENT ACTIV' : 'ÎNCHEIAT'}</span></div>
        <h2>${escapeHtml(event.title)}</h2>
        <div class="events-featured-date"><b>${date.day} ${date.month}</b><span>·</span><span>${escapeHtml(formatDateTime(event.startsAt))}</span></div>
        ${description ? `<p class="events-featured-description">${escapeHtml(description)}</p>` : ''}
        ${prizeMarkup}
        <div class="events-featured-foot"><small>${active ? 'PREGĂTEȘTE-TE SĂ PARTICIPI' : 'ÎN ARHIVA GoldLegacy'}</small>${source}</div>
      </div>
    </article>`;
  }

  function updateCounts(events) {
    const active = events.filter(event => event.status === 'active').length;
    const finished = events.length - active;
    elements.active.textContent = String(active);
    elements.finished.textContent = String(finished);
    elements.allFilter.textContent = String(events.length);
    elements.activeFilter.textContent = String(active);
    elements.finishedFilter.textContent = String(finished);
  }

  function renderCard(event, index) {
    const date = dateParts(event.startsAt);
    const isActive = event.status === 'active';
    const imageUrl = safeHttps(event.imageUrl);
    const sourceUrl = safeHttps(event.sourceUrl);
    const image = imageUrl
      ? `<div class="events-page-image"><img src="${escapeHtml(imageUrl)}" alt="Poster ${escapeHtml(event.title)}" loading="lazy" referrerpolicy="no-referrer"><span class="public-event-image-glow"></span></div>`
      : `<div class="events-page-image-placeholder"><span>GL</span></div>`;
    const prizes = Array.isArray(event.prizes) && event.prizes.length
      ? `<section class="events-page-prizes"><small>✦ PREMI I PREGĂTITE</small><ul>${event.prizes.map(prize => `<li>${escapeHtml(prize)}</li>`).join('')}</ul></section>`
      : '';
    const source = sourceUrl && /^https:\/\/(discord\.com|discordapp\.com)\//i.test(sourceUrl)
      ? `<a class="events-page-source" href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer">VEZI ANUNȚUL ORIGINAL <span>↗</span></a>`
      : '';
    return `<article class="events-page-card" style="animation-delay:${Math.min(index, 12) * 45}ms">
      ${image}
      <div class="events-page-card-body">
        <div class="events-page-card-top"><span class="events-page-status ${isActive ? 'active' : 'finished'}">${isActive ? 'EVENIMENT ACTIV' : 'EVENIMENT ÎNCHEIAT'}</span><span class="events-page-number">FP / ${String(index + 1).padStart(2, '0')}</span></div>
        <div class="events-page-main"><span class="events-page-date"><b>${date.day}</b><small>${date.month}</small></span><div class="events-page-title"><h3>${escapeHtml(event.title)}</h3><p>${escapeHtml(formatDateTime(event.startsAt))}</p></div></div>
        ${event.description ? `<p class="events-page-description">${escapeHtml(event.description)}</p>` : ''}
        ${prizes}
        ${source ? `<div class="events-page-card-actions">${source}</div>` : ''}
      </div>
    </article>`;
  }

  function render() {
    const query = fold(state.search.trim());
    const visible = state.events.filter(event => {
      const filterMatch = state.filter === 'all' || event.status === state.filter;
      const searchText = fold([event.title, event.description, ...(Array.isArray(event.prizes) ? event.prizes : [])].join(' '));
      return filterMatch && (!query || searchText.includes(query));
    });
    elements.label.textContent = `${visible.length} ${visible.length === 1 ? 'eveniment afișat' : 'evenimente afișate'}`;
    grid.setAttribute('aria-busy', 'false');
    if (!visible.length) {
      const hasEvents = state.events.length > 0;
      grid.innerHTML = `<div class="events-page-empty"><span>${hasEvents ? '⌕' : '✦'}</span><b>${hasEvents ? 'Nu am găsit evenimente pentru filtrul ales.' : 'Nu există evenimente publicate momentan.'}</b><small>${hasEvents ? 'Încearcă alt filtru sau o căutare diferită.' : 'Urmărește Discordul GoldLegacy. Următorul eveniment va apărea aici automat.'}</small></div>`;
      return;
    }
    grid.innerHTML = visible.map(renderCard).join('');
  }

  function setFilter(filter) {
    state.filter = filter;
    document.querySelectorAll('.event-filter').forEach(button => {
      const selected = button.dataset.filter === filter;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    render();
  }

  async function loadEvents() {
    try {
      const response = await fetch('/api/public/events', { cache: 'no-store' });
      const payload = await response.json();
      if (!response.ok || !payload.ok) throw new Error(payload.error || 'Evenimentele nu pot fi încărcate.');
      state.events = Array.isArray(payload.events) ? payload.events : [];
      renderFeatured(state.events);
      updateCounts(state.events);
      elements.lastSync.textContent = payload.syncedAt
        ? `ACTUALIZAT ${new Intl.DateTimeFormat('ro-RO', { timeZone: 'Europe/Bucharest', hour: '2-digit', minute: '2-digit' }).format(new Date(payload.syncedAt))}`
        : 'SINCRONIZARE AUTOMATĂ';
      render();
    } catch (error) {
      console.warn('GoldLegacy events page:', error.message);
      renderFeatured([]);
      grid.setAttribute('aria-busy', 'false');
      grid.innerHTML = '<div class="events-page-empty"><span>!</span><b>Nu am putut încărca evenimentele.</b><small>Verifică conexiunea și revino în câteva momente.</small></div>';
      elements.label.textContent = 'Agenda nu este disponibilă momentan';
    }
  }

  document.querySelectorAll('.event-filter').forEach(button => button.addEventListener('click', () => setFilter(button.dataset.filter)));
  elements.search?.addEventListener('input', event => { state.search = event.target.value; render(); });
  document.addEventListener('keydown', event => {
    if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      event.preventDefault(); elements.search?.focus();
    }
    if (event.key === 'Escape' && document.activeElement === elements.search) {
      elements.search.value = ''; state.search = ''; render(); elements.search.blur();
    }
  });
  loadEvents();
  window.setInterval(loadEvents, 60_000);
})();
