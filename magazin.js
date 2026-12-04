(() => {
  const root = document.getElementById('shopGrid');
  if (!root) return;
  const CATEGORIES = [
    { key: 'oferte_speciale', label: 'Oferte Speciale', icon: '✧', countId: 'countOferte' },
    { key: 'diverse', label: 'Diverse', icon: '◇', countId: 'countDiverse' },
    { key: 'grade_staff', label: 'Grade Staff', icon: '♛', countId: 'countGrades' },
    { key: 'id_uri', label: 'ID-uri', icon: '▣', countId: 'countIds' },
    { key: 'pachete_op', label: 'Pachete OP', icon: '⬡', countId: 'countPacks' }
  ];
  const state = { messages: [], category: 'all', search: '', sort: 'newest', loading: false, pendingReload: false, lastPayload: null };
  const $ = selector => document.querySelector(selector);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const safeHttps = value => { try { const url = new URL(String(value || '')); return url.protocol === 'https:' ? url.href : null; } catch { return null; } };
  const formatDate = value => {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return 'Dată indisponibilă';
    return new Intl.DateTimeFormat('ro-RO', { timeZone: 'Europe/Bucharest', day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
  };
  function markdown(value) {
    let text = escapeHtml(value);
    const codeBlocks = [];
    text = text.replace(/```(?:[\w+-]+)?\n?([\s\S]*?)```/g, (_match, code) => {
      const token = `%%CODEBLOCK${codeBlocks.length}%%`;
      codeBlocks.push(`<pre><code>${code}</code></pre>`);
      return token;
    });
    text = text.replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/__(.+?)__/g, '<u>$1</u>')
      .replace(/~~(.+?)~~/g, '<s>$1</s>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/^#{1,3}\s+(.+)$/gm, '<h4>$1</h4>')
      .replace(/^[-_]{3,}$/gm, '<hr>')
      .replace(/(https:\/\/[^\s<]+)/g, url => {
        const clean = url.replace(/&amp;/g, '&').replace(/[),.!?]+$/, '');
        const safe = safeHttps(clean);
        return safe ? `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${url}</a>` : url;
      });
    text = text.replace(/^&gt;\s?(.+)$/gm, '<span class="shop-quote">$1</span>')
      .replace(/^[-•]\s+(.+)$/gm, '<li>$1</li>')
      .replace(/(?:<li>[\s\S]*?<\/li>\n?)+/g, list => `<ul>${list}</ul>`)
      .replace(/\n/g, '<br>');
    return text.replace(/%%CODEBLOCK(\d+)%%/g, (_m, index) => codeBlocks[Number(index)] || '');
  }
  function getEmbedImage(embed) { return safeHttps(embed?.image?.url) || safeHttps(embed?.thumbnail?.url); }
  function renderEmbed(embed) {
    const title = embed?.title ? `<h3 class="shop-embed-title">${escapeHtml(embed.title)}</h3>` : '';
    const description = embed?.description ? `<div class="shop-embed-description">${markdown(embed.description)}</div>` : '';
    const fields = Array.isArray(embed?.fields) && embed.fields.length ? `<div class="shop-embed-fields">${embed.fields.map(field => `<div class="shop-embed-field"><b>${escapeHtml(field.name || '')}</b><span>${markdown(field.value || '')}</span></div>`).join('')}</div>` : '';
    const author = embed?.author?.name ? `<div class="shop-embed-author">${escapeHtml(embed.author.name)}</div>` : '';
    const imageUrl = getEmbedImage(embed);
    const image = imageUrl ? `<a class="shop-media-item" href="${escapeHtml(imageUrl)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(imageUrl)}" alt="Imagine din anunț" loading="lazy"></a>` : '';
    const url = safeHttps(embed?.url);
    const footer = embed?.footer?.text ? `<small class="shop-embed-description">${escapeHtml(embed.footer.text)}</small>` : '';
    return `<section class="shop-embed">${author}${title}${description}${fields}${footer}${image ? `<div class="shop-media-grid">${image}</div>` : ''}${url ? `<a class="shop-discord-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">DESCHIDE LINKUL ↗</a>` : ''}</section>`;
  }
  function renderAttachment(attachment) {
    const url = safeHttps(attachment.url);
    if (!url) return '';
    const name = escapeHtml(attachment.name || 'Fișier atașat');
    if (attachment.isImage || /^image\//i.test(attachment.contentType || '')) return `<a class="shop-media-item" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(url)}" alt="${name}" loading="lazy"></a>`;
    if (/^video\//i.test(attachment.contentType || '')) return `<div class="shop-media-item"><video src="${escapeHtml(url)}" controls preload="metadata" style="width:100%;max-height:260px"></video></div>`;
    return `<a class="shop-media-item shop-file-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" download><span>↧</span><b>${name}</b><small>${Number(attachment.size || 0) ? `${(Number(attachment.size) / 1024 / 1024).toFixed(2)} MB` : 'Descarcă fișierul'}</small></a>`;
  }
  function renderMessage(message, index) {
    const category = CATEGORIES.find(item => item.key === message.category_key) || { label: message.category_label || 'Magazin', icon: '✦' };
    const authorName = message.author_username || 'GoldLegacy Community';
    const avatar = safeHttps(message.author_avatar_url);
    const author = avatar ? `<img src="${escapeHtml(avatar)}" alt="" loading="lazy">` : `<span class="shop-author-fallback">${escapeHtml(authorName.charAt(0).toUpperCase())}</span>`;
    const content = String(message.content || '').trim();
    const embeds = Array.isArray(message.embeds) ? message.embeds : [];
    const attachments = Array.isArray(message.attachments) ? message.attachments : [];
    const attachmentHtml = attachments.map(renderAttachment).filter(Boolean);
    const contentHtml = content ? `<div class="shop-message-content">${markdown(content)}</div>` : '';
    const embedHtml = embeds.map(renderEmbed).join('');
    const uniqueImages = new Set(embeds.map(getEmbedImage).filter(Boolean));
    const extraAttachments = attachments.filter(item => !uniqueImages.has(safeHttps(item.url)));
    const mediaHtml = extraAttachments.map(renderAttachment).filter(Boolean).join('');
    const source = safeHttps(message.message_url);
    const edited = message.discord_edited_at ? ' · EDITAT' : '';
    const pinned = message.is_pinned ? '<span class="shop-pinned">✦ FIXAT</span>' : '';
    return `<article class="shop-message-card" style="animation-delay:${Math.min(index, 12) * 35}ms">
      <header class="shop-card-head"><span class="shop-card-category">${category.icon} ${escapeHtml(category.label)}</span><span class="shop-card-date">${escapeHtml(formatDate(message.discord_created_at))}${edited}</span></header>
      <div class="shop-card-body">
        <div class="shop-message-author">${author}<span><b>${escapeHtml(authorName)}</b><small>${escapeHtml(message.channel_name || category.label)} ${pinned}</small></span></div>
        ${contentHtml}${embedHtml}${mediaHtml}
        <footer class="shop-card-footer"><small>GoldLegacy · DISCORD SYNC</small>${source ? `<a class="shop-discord-link" href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">MESAJ ORIGINAL ↗</a>` : ''}</footer>
      </div>
    </article>`;
  }
  function filteredMessages() {
    let items = [...state.messages];
    if (state.category !== 'all') items = items.filter(item => item.category_key === state.category);
    if (state.search) {
      const needle = state.search.toLocaleLowerCase('ro-RO');
      items = items.filter(item => [item.content, item.category_label, item.author_username, ...(item.embeds || []).flatMap(embed => [embed.title, embed.description, ...(embed.fields || []).flatMap(field => [field.name, field.value])]), ...(item.attachments || []).map(file => file.name)].join(' ').toLocaleLowerCase('ro-RO').includes(needle));
    }
    items.sort((a, b) => {
      const diff = new Date(a.discord_created_at).getTime() - new Date(b.discord_created_at).getTime();
      return state.sort === 'oldest' ? diff : -diff;
    });
    return items;
  }
  function render() {
    const counts = Object.fromEntries(CATEGORIES.map(category => [category.key, state.messages.filter(item => item.category_key === category.key).length]));
    $('#shopTotalCount').textContent = String(state.messages.length);
    $('#countAll').textContent = String(state.messages.length);
    CATEGORIES.forEach(category => {
      const target = document.getElementById(category.countId);
      if (target) target.textContent = String(counts[category.key] || 0);
    });
    const status = state.lastPayload?.sync || {};
    const led = $('#shopStatusLed');
    if (led) led.className = `shop-status-led ${status.connected ? 'is-online' : 'is-offline'}`;
    $('#shopStatusTitle').textContent = status.connected ? 'Bot conectat la Discord' : 'Feed arhivat';
    const lastSync = status.lastFullSyncAt ? formatDate(status.lastFullSyncAt) : 'Import inițial în curs sau încă neefectuat';
    $('#shopStatusDetail').textContent = status.lastError ? 'Există o problemă la sincronizare' : lastSync;
    $('#shopSyncLabel').textContent = status.connected ? 'DISCORD GATEWAY CONECTAT' : 'ULTIMELE MESAJE SALVATE';
    const items = filteredMessages();
    $('#shopResultsLabel').textContent = state.category === 'all' ? `Toate anunțurile · ${items.length}` : `${CATEGORIES.find(item => item.key === state.category)?.label || 'Categorie'} · ${items.length}`;
    root.setAttribute('aria-busy', 'false');
    if (!items.length) {
      root.innerHTML = `<div class="shop-empty"><span class="shop-category-icon">✦</span><b>${state.messages.length ? 'Nu există rezultate pentru filtrul ales.' : 'Magazinul se sincronizează.'}</b><small>${state.messages.length ? 'Schimbă categoria sau caută alt termen.' : 'Mesajele din canalele Discord vor apărea aici după importul inițial.'}</small></div>`;
      return;
    }
    root.innerHTML = items.map(renderMessage).join('');
  }
  async function load({ quiet = false } = {}) {
    if (state.loading) { state.pendingReload = true; return; }
    state.loading = true;
    try {
      const response = await fetch('/api/public/shop', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || 'Magazinul nu poate fi încărcat.');
      state.messages = Array.isArray(data.messages) ? data.messages : [];
      state.lastPayload = data;
      render();
    } catch (error) {
      console.warn('GoldLegacy shop:', error.message);
      if (!quiet) root.innerHTML = `<div class="shop-error"><span>!</span><b>Nu am putut încărca magazinul.</b><small>${escapeHtml(error.message)}</small></div>`;
    } finally {
      state.loading = false;
      if (state.pendingReload) {
        state.pendingReload = false;
        queueMicrotask(() => load({ quiet: true }));
      }
    }
  }
  function requestShopReload() { load({ quiet: true }); }
  $('#shopCategories')?.addEventListener('click', event => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    state.category = button.dataset.category;
    document.querySelectorAll('.shop-category').forEach(item => item.classList.toggle('active', item === button));
    render();
  });
  $('#shopSearch')?.addEventListener('input', event => { state.search = event.target.value.trim(); render(); });
  $('#shopSort')?.addEventListener('change', event => { state.sort = event.target.value; render(); });
  document.addEventListener('keydown', event => {
    if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) { event.preventDefault(); $('#shopSearch')?.focus(); }
  });
  load();
  // Server-Sent Events: pagina se reîncarcă numai când serverul confirmă o schimbare
  // în unul dintre canalele Discord urmărite. EventSource se reconectează automat.
  if ('EventSource' in window) {
    const stream = new EventSource('/api/public/shop/stream');
    let streamOpenedOnce = false;
    stream.addEventListener('shop-update', requestShopReload);
    stream.addEventListener('open', () => {
      // La reconectare recuperăm orice mesaj schimbat cât timp fluxul a fost întrerupt.
      if (streamOpenedOnce) requestShopReload();
      streamOpenedOnce = true;
    });
    window.addEventListener('pagehide', () => stream.close(), { once: true });
  }
  // Nu folosim polling sau refresh la focus: actualizările vin numai prin evenimente SSE.
})();
