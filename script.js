const menuToggle = document.getElementById('menuToggle');
const nav = document.getElementById('nav');
menuToggle?.addEventListener('click', () => nav.classList.toggle('open'));

document.getElementById('themeToggle')?.addEventListener('click', () => {
  document.body.classList.toggle('light');
});

document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', event => {
    const target = link.getAttribute('href');
    if (target && target.length > 1 && !document.querySelector(target)) {
      event.preventDefault();
    }
    nav?.classList.remove('open');
  });
});

const config = window.GoldLegacy_CONFIG || {};
const supabaseLib = window.supabase;
let GoldLegacySupabase = null;

if (supabaseLib?.createClient && config.supabaseUrl && config.supabaseAnonKey) {
  GoldLegacySupabase = supabaseLib.createClient(
    config.supabaseUrl,
    config.supabaseAnonKey
  );
}

const loginButtons = [
  document.getElementById('discordLogin'),
  document.getElementById('discordCta')
].filter(Boolean);

function showLoggedIn(user) {
  const meta = user?.user_metadata || {};
  const label = meta.custom_claims?.global_name || meta.full_name || meta.name || user?.email || 'Contul meu';
  const avatarUrl = meta.avatar_url || '';

  const makeAvatar = () => {
    const box = document.createElement('span');
    box.className = 'acc-avatar';
    if (avatarUrl) {
      const img = document.createElement('img');
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.src = avatarUrl;
      img.onerror = () => { img.remove(); box.textContent = label.charAt(0).toUpperCase(); };
      box.append(img);
    } else {
      box.textContent = label.charAt(0).toUpperCase();
    }
    return box;
  };

  const topBtn = document.getElementById('discordLogin');
  if (topBtn) {
    topBtn.classList.add('account');
    topBtn.setAttribute('aria-label', 'Meniu cont');
    topBtn.setAttribute('aria-haspopup', 'true');
    const name = document.createElement('span');
    name.className = 'acc-name';
    name.textContent = label;
    const chev = document.createElement('i');
    chev.className = 'acc-chev';
    chev.textContent = '▾';
    topBtn.replaceChildren(makeAvatar(), name, chev);

    if (!document.getElementById('accMenu')) {
      const menu = document.createElement('div');
      menu.className = 'acc-menu';
      menu.id = 'accMenu';
      const head = document.createElement('div');
      head.className = 'acc-head';
      const info = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = label;
      const small = document.createElement('small');
      small.textContent = 'Conectat prin Discord';
      info.append(strong, small);
      head.append(makeAvatar(), info);
      const adminLink = document.createElement('a');
      adminLink.className = 'acc-admin';
      adminLink.id = 'accAdminLink';
      adminLink.href = '/admin.html';
      adminLink.textContent = 'Panou Admin';
      adminLink.hidden = true;

      const out = document.createElement('button');
      out.className = 'acc-out';
      out.type = 'button';
      out.textContent = 'Deconectare';
      out.addEventListener('click', signOutNow);
      menu.append(head, adminLink, out);
      topBtn.parentElement.append(menu);
      document.addEventListener('click', e => {
        if (!menu.contains(e.target) && !topBtn.contains(e.target)) {
          menu.classList.remove('open');
          topBtn.classList.remove('open');
        }
      });
    }
  }

  const cta = document.getElementById('discordCta');
  if (cta) {
    cta.textContent = '✓ Ești conectat';
    cta.setAttribute('aria-label', 'Ești conectat cu Discord');
  }
}

async function refreshAdminMenuAccess(authSession) {
  const menuLink = document.getElementById('accAdminLink');
  const footerLink = document.getElementById('footerAdminLink');
  const platformCard = document.getElementById('platformAdminCard');
  if (!authSession?.access_token) {
    if (menuLink) menuLink.hidden = true;
    if (footerLink) footerLink.hidden = true;
    if (platformCard) platformCard.hidden = true;
    return;
  }
  try {
    const response = await fetch('/api/admin/me', {
      headers: { Authorization: `Bearer ${authSession.access_token}` },
      cache: 'no-store'
    });
    const data = await response.json().catch(() => ({}));
    const allowed = response.ok && data?.access?.allowed === true;
    if (menuLink) menuLink.hidden = !allowed;
    if (footerLink) footerLink.hidden = !allowed;
    if (platformCard) platformCard.hidden = !allowed;
  } catch (error) {
    console.warn('Nu am putut verifica accesul la Panou Admin:', error.message);
    if (menuLink) menuLink.hidden = true;
    if (footerLink) footerLink.hidden = true;
    if (platformCard) platformCard.hidden = true;
  }
}

async function signOutNow() {
  if (!GoldLegacySupabase) return;
  const { error } = await GoldLegacySupabase.auth.signOut();
  if (error) alert('Deconectarea nu a reușit: ' + error.message);
  else location.reload();
}

async function saveProfile(user) {
  if (!GoldLegacySupabase || !user) return;

  const discordIdentity = user.identities?.find(identity => identity.provider === 'discord');
  const profile = {
    id: user.id,
    username: user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.user_metadata?.preferred_username ||
      null,
    avatar_url: user.user_metadata?.avatar_url || null,
    discord_id: discordIdentity?.id || user.user_metadata?.provider_id || null
  };

  const { error } = await GoldLegacySupabase
    .from('profiles')
    .upsert(profile, { onConflict: 'id' });

  if (error) console.error('Nu am putut salva profilul GoldLegacy:', error.message);
}

async function handleLoginClick(event) {
  event.preventDefault();

  if (!GoldLegacySupabase) {
    alert('Conexiunea Supabase nu este configurată. Verifică variabilele Render.');
    return;
  }

  const { data } = await GoldLegacySupabase.auth.getSession();

  if (data.session) {
    // Logat: butonul din meniu deschide dropdown-ul, butonul din hero nu face nimic.
    if (event.currentTarget.id === 'discordLogin') {
      const menu = document.getElementById('accMenu');
      const open = menu?.classList.toggle('open');
      event.currentTarget.classList.toggle('open', !!open);
    }
    return;
  }

  const { error } = await GoldLegacySupabase.auth.signInWithOAuth({
    provider: 'discord',
    options: {
      redirectTo: window.location.origin,
      scopes: 'identify email'
    }
  });

  if (error) alert('Autentificarea Discord nu a putut porni: ' + error.message);
}

loginButtons.forEach(button => button.addEventListener('click', handleLoginClick));

if (GoldLegacySupabase) {
  GoldLegacySupabase.auth.onAuthStateChange((event, authSession) => {
    if (authSession?.user) {
      showLoggedIn(authSession.user);
      // Verificarea este făcută prin endpoint-ul serverului, nu prin roluri stocate în browser.
      setTimeout(() => refreshAdminMenuAccess(authSession), 0);
      if (event === 'SIGNED_IN') {
        setTimeout(() => saveProfile(authSession.user), 0);
      }
    } else if (event === 'SIGNED_OUT') {
      refreshAdminMenuAccess(null);
    }
  });

  GoldLegacySupabase.auth.getSession().then(({ data, error }) => {
    if (error) console.error('Nu am putut verifica sesiunea:', error.message);
    if (data.session?.user) {
      showLoggedIn(data.session.user);
      refreshAdminMenuAccess(data.session);
    }
  });
}



// Evenimentele sunt sincronizate pe server din canalul Discord configurat de Conducere.
(() => {
  const host = document.getElementById('publicEventsList');
  if (!host) return;
  const escapeEvent = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const dateTime = value => {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return 'Data urmează să fie confirmată';
    return new Intl.DateTimeFormat('ro-RO', { timeZone: 'Europe/Bucharest', weekday: 'short', day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
  };
  const dateBadge = value => {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return { day: '—', month: 'EVENT' };
    const parts = new Intl.DateTimeFormat('ro-RO', { timeZone: 'Europe/Bucharest', day: '2-digit', month: 'short' }).formatToParts(date);
    return { day: parts.find(item => item.type === 'day')?.value || '—', month: (parts.find(item => item.type === 'month')?.value || 'EVENT').replace('.', '').toUpperCase() };
  };
  function render(events) {
    if (!events.length) {
      host.innerHTML = '<div class="events-empty"><span>✦</span><b>Nu există evenimente programate momentan.</b><small>Urmărește Discordul GoldLegacy pentru următorul anunț.</small></div>';
      return;
    }
    host.innerHTML = events.map(event => {
      const badge = dateBadge(event.startsAt);
      const isActive = event.status === 'active';
      const image = event.imageUrl ? `<div class="public-event-image"><img src="${escapeEvent(event.imageUrl)}" alt="Imagine ${escapeEvent(event.title)}" loading="lazy" referrerpolicy="no-referrer"><span class="public-event-image-glow"></span></div>` : '';
      const prizes = Array.isArray(event.prizes) && event.prizes.length
        ? `<div class="public-event-prizes"><small>PREMII</small><ul>${event.prizes.map(prize => `<li>${escapeEvent(prize)}</li>`).join('')}</ul></div>` : '';
      const source = event.sourceUrl && /^https:\/\/discord\.com\//i.test(event.sourceUrl)
        ? `<a class="public-event-source" href="${escapeEvent(event.sourceUrl)}" target="_blank" rel="noopener noreferrer">ANUNȚ ORIGINAL PE DISCORD ↗</a>` : '';
      return `<article class="public-event-card ${isActive ? 'is-upcoming' : 'is-finished'}">
        ${image}
        <div class="public-event-body">
          <div class="public-event-topline"><span class="public-event-status ${isActive ? 'active' : 'finished'}"><i></i>${isActive ? 'EVENIMENT ACTIV' : 'EVENIMENT ÎNCHEIAT'}</span><span class="public-event-index">GoldLegacy / EVENT</span></div>
          <div class="public-event-main"><span class="public-event-date"><b>${badge.day}</b><small>${badge.month}</small></span><div class="public-event-heading"><h3>${escapeEvent(event.title)}</h3><p>${escapeEvent(dateTime(event.startsAt))}</p></div></div>
          ${event.description ? `<p class="public-event-description">${escapeEvent(event.description)}</p>` : ''}
          ${prizes}
          ${source}
        </div>
      </article>`;
    }).join('');
  }
  async function load() {
    try {
      const response = await fetch('/api/public/events', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || 'Evenimentele nu pot fi încărcate.');
      render(Array.isArray(data.events) ? data.events : []);
    } catch (error) {
      host.innerHTML = '<div class="events-empty"><span>!</span><b>Nu am putut încărca evenimentele.</b><small>Revino în câteva momente.</small></div>';
      console.warn('GoldLegacy events:', error.message);
    }
  }
  load();
  window.setInterval(load, 60_000);
})();

// The Discord invite and FiveM connect links will be set when their final URLs are supplied.
