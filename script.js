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

const config = window.FAIRPLAY_CONFIG || {};
const supabaseLib = window.supabase;
let fairplaySupabase = null;

if (supabaseLib?.createClient && config.supabaseUrl && config.supabaseAnonKey) {
  fairplaySupabase = supabaseLib.createClient(
    config.supabaseUrl,
    config.supabaseAnonKey
  );
}

const loginButtons = [
  document.getElementById('discordLogin'),
  document.getElementById('discordCta')
].filter(Boolean);

function showLoggedIn(user) {
  const label = user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    'Contul meu';

  loginButtons.forEach(button => {
    button.textContent = `Cont: ${label}`;
    button.setAttribute('aria-label', 'Apasă pentru deconectare');
  });
}

async function saveProfile(user) {
  if (!fairplaySupabase || !user) return;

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

  const { error } = await fairplaySupabase
    .from('profiles')
    .upsert(profile, { onConflict: 'id' });

  if (error) console.error('Nu am putut salva profilul FairPlay:', error.message);
}

async function handleLoginClick(event) {
  event.preventDefault();

  if (!fairplaySupabase) {
    alert('Conexiunea Supabase nu este configurată. Verifică variabilele Render.');
    return;
  }

  const { data } = await fairplaySupabase.auth.getSession();

  if (data.session) {
    const { error } = await fairplaySupabase.auth.signOut();
    if (error) alert('Deconectarea nu a reușit: ' + error.message);
    else location.reload();
    return;
  }

  const { error } = await fairplaySupabase.auth.signInWithOAuth({
    provider: 'discord',
    options: {
      redirectTo: window.location.origin,
      scopes: 'identify email'
    }
  });

  if (error) alert('Autentificarea Discord nu a putut porni: ' + error.message);
}

loginButtons.forEach(button => button.addEventListener('click', handleLoginClick));

if (fairplaySupabase) {
  fairplaySupabase.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
      showLoggedIn(session.user);
      if (event === 'SIGNED_IN') {
        // Defer the database write to avoid doing Supabase work inside the auth callback.
        setTimeout(() => saveProfile(session.user), 0);
      }
    }
  });

  fairplaySupabase.auth.getSession().then(({ data, error }) => {
    if (error) console.error('Nu am putut verifica sesiunea:', error.message);
    if (data.session?.user) showLoggedIn(data.session.user);
  });
}

// The Discord invite and FiveM connect links will be set when their final URLs are supplied.
