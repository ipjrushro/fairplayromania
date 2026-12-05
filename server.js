const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = __dirname;
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

// Ierarhia GoldLegacy, în ordinea comunicată de conducere.
// Staff Member până la Trial Admin sunt Staff; Administrator și toate gradele deasupra sunt Conducere.
const STAFF_GRADES = [
  { key: 'staff_member', label: 'Staff Member', group: 'staff', rank: 10, defaultRoleId: '1399802374217928705' },
  { key: 'helper', label: 'Helper', group: 'staff', rank: 20, defaultRoleId: '1384596980650610889' },
  { key: 'moderator', label: 'Moderator', group: 'staff', rank: 30, defaultRoleId: '1384596978289217536' },
  { key: 'senior_moderator', label: 'Senior Moderator', group: 'staff', rank: 40, defaultRoleId: '1569121373744533625' },
  { key: 'head_of_moderator', label: 'Head of Moderator', group: 'staff', rank: 50, defaultRoleId: '1384596976401907845' },
  { key: 'trial_admin', label: 'Trial Admin', group: 'staff', rank: 60, defaultRoleId: '1569121743656722432' },
  { key: 'administrator', label: 'Administrator', group: 'conducere', rank: 70, defaultRoleId: '1384596975369851061' },
  { key: 'supervisor', label: 'Supervisor', group: 'conducere', rank: 80, defaultRoleId: '1384596974044577965' },
  { key: 'owner', label: 'Owner', group: 'conducere', rank: 90, defaultRoleId: '1569122284541841429' },
  { key: 'community_manager', label: 'Community Manager', group: 'conducere', rank: 100, defaultRoleId: '1384596971288789122' },
  { key: 'gold_team', label: 'Gold Team', group: 'conducere', rank: 110, defaultRoleId: '1569122500170883153' },
  { key: 'inspect_staff', label: 'Inspect Staff', group: 'conducere', rank: 120, defaultRoleId: '1569122701229031564' },
  { key: 'inspect_server', label: 'Inspect Server', group: 'conducere', rank: 130, defaultRoleId: '1569122842241531975' },
  { key: 'co_fondator_comunitate', label: 'Co fondator Comunitate', group: 'conducere', rank: 140, defaultRoleId: '1569122993655914636' },
  { key: 'co_fondator', label: 'Co Fondator', group: 'conducere', rank: 150, defaultRoleId: '1384596966654214174' },
  { key: 'fondator_comunitate', label: 'Fondator Comunitate', group: 'conducere', rank: 160, defaultRoleId: '1569123135968780429' },
  { key: 'fondator', label: 'Fondator', group: 'conducere', rank: 170, defaultRoleId: '1384596963290382406' }
];
const GRADE_BY_KEY = new Map(STAFF_GRADES.map(grade => [grade.key, grade]));
const DEFAULT_GRADE_ROLE_MAP = Object.fromEntries(STAFF_GRADES.map(grade => [grade.key, grade.defaultRoleId]));
const STAFF_APPLICATION_TYPES = [
  { key: 'helper', label: 'Helper', defaultOpen: true },
  { key: 'helper_advanced', label: 'Helper Avansat', defaultOpen: false },
  { key: 'moderator', label: 'Moderator', defaultOpen: false },
  { key: 'reentry', label: 'Reintrare Staff', defaultOpen: true }
];
const APPLICATION_TYPE_BY_KEY = new Map(STAFF_APPLICATION_TYPES.map(item => [item.key, item]));
// Destinații Discord furnizate de conducerea GoldLegacy: canal de evidență și chat pentru programarea testelor.
const STAFF_APPLICATION_LOG_CHANNEL_ID = '1576714337865834736';
const STAFF_TESTER_CHAT_CHANNEL_ID = '1576714041030615040';
const GoldLegacy_DISCORD_GUILD_ID = '1292570139547406356';
const MEDIA_TEAM_ROLE_ID = '1292570139568509072';
const ROLE_RANK = { none: 0, staff: 1, conducere: 2, owner: 3 };
// ID-urile de bootstrap acordă acces de recuperare la nivelul Coordonator Staff,
// fără să afișeze artificial gradul Fondator Comunitate.
const BOOTSTRAP_GRADE = 'inspect_staff';
const ACCESS_MODES = new Set(['discord', 'site', 'disabled']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(payload));
}

function getConfig() {
  return {
    supabaseUrl: (process.env.SUPABASE_URL || '').replace(/\/$/, ''),
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    discordBotToken: process.env.DISCORD_BOT_TOKEN || '',
    discordGuildId: process.env.DISCORD_GUILD_ID || '',
    // Opțional, doar ca acces de recuperare. Nu este necesar în configurarea normală.
    bootstrapIds: (process.env.GoldLegacy_BOOTSTRAP_DISCORD_IDS || '').split(',').map(x => x.trim()).filter(Boolean)
  };
}

function normalizeGradeRoleMap(input) {
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const result = {};
  for (const grade of STAFF_GRADES) {
    const value = String(source[grade.key] || '').trim();
    result[grade.key] = /^\d{5,30}$/.test(value) ? value : '';
  }
  return result;
}

function defaultGradeRoleMap() {
  return { ...DEFAULT_GRADE_ROLE_MAP };
}

function defaultStaffApplicationSettings() {
  return Object.fromEntries(STAFF_APPLICATION_TYPES.map(item => [item.key, item.defaultOpen]));
}

async function getStaffApplicationSettings() {
  const settings = defaultStaffApplicationSettings();
  try {
    const rows = await supabaseRest('staff_application_settings', 'select=application_type,is_open,updated_at,updated_by&limit=20');
    for (const row of rows || []) {
      if (APPLICATION_TYPE_BY_KEY.has(row.application_type)) settings[row.application_type] = row.is_open === true;
    }
    return { settings, configured: true };
  } catch (error) {
    console.error('Nu am putut citi setările de recrutare GoldLegacy:', error.message);
    return { settings, configured: false, error: error.message };
  }
}

function publicStaffApplicationSettings(data) {
  return {
    settings: data.settings,
    types: STAFF_APPLICATION_TYPES.map(item => ({ key: item.key, label: item.label, isOpen: data.settings[item.key] === true })),
    configured: Boolean(data.configured)
  };
}

async function getAdminSettings() {
  try {
    const rows = await supabaseRest('GoldLegacy_admin_settings', 'select=id,discord_role_map,updated_at,updated_by&id=eq.1&limit=1');
    if (rows?.[0]) {
      const storedRoleMap = normalizeGradeRoleMap(rows[0].discord_role_map);
      const roleMap = defaultGradeRoleMap();
      for (const [gradeKey, roleId] of Object.entries(storedRoleMap)) {
        if (roleId) roleMap[gradeKey] = roleId;
      }
      return { roleMap, updatedAt: rows[0].updated_at || null };
    }
  } catch (error) {
    console.error('Nu am putut citi setările GoldLegacy; folosesc maparea inițială:', error.message);
  }
  return { roleMap: defaultGradeRoleMap(), updatedAt: null };
}

function getGrade(key) {
  return GRADE_BY_KEY.get(String(key || '')) || null;
}

function gradeForLegacyRole(role) {
  if (role === 'staff') return 'staff_member';
  if (role === 'conducere') return 'inspect_staff';
  if (role === 'owner') return 'fondator_comunitate';
  return null;
}

function categoryForGrade(key) {
  return getGrade(key)?.group || 'none';
}

function rankForGrade(key) {
  return getGrade(key)?.rank || 0;
}

function gradeLabel(key) {
  return getGrade(key)?.label || 'Fără acces';
}

function getBearer(req) {
  const value = req.headers.authorization || '';
  const match = value.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : '';
}

async function readJsonBody(req, maxBytes = 30_000) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (Buffer.byteLength(body) > maxBytes) {
        reject(new Error('Cererea este prea mare.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try { resolve(JSON.parse(body)); }
      catch { reject(new Error('Corpul cererii nu este JSON valid.')); }
    });
    req.on('error', reject);
  });
}

async function supabaseRest(table, query = '', options = {}) {
  const cfg = getConfig();
  if (!cfg.supabaseUrl || !cfg.serviceKey) throw new Error('Lipsește SUPABASE_URL sau SUPABASE_SERVICE_ROLE_KEY în hosting.');
  const url = `${cfg.supabaseUrl}/rest/v1/${table}${query ? `?${query}` : ''}`;
  const headers = {
    apikey: cfg.serviceKey,
    Authorization: `Bearer ${cfg.serviceKey}`,
    Accept: 'application/json'
  };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.prefer) headers.Prefer = options.prefer;
  const response = await fetch(url, {
    method: options.method || 'GET', headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) {
    const message = data?.message || data?.hint || data?.details || `Supabase REST a răspuns cu ${response.status}.`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}

async function verifyUser(req) {
  const cfg = getConfig();
  const token = getBearer(req);
  if (!token) return { error: 'Trebuie să te autentifici cu Discord.', status: 401 };
  if (!cfg.supabaseUrl || !cfg.anonKey) return { error: 'Autentificarea Supabase nu este configurată pe server.', status: 503 };
  const response = await fetch(`${cfg.supabaseUrl}/auth/v1/user`, {
    headers: { apikey: cfg.anonKey, Authorization: `Bearer ${token}` }
  });
  if (!response.ok) return { error: 'Sesiunea nu este validă. Reconectează-te cu Discord.', status: 401 };
  const user = await response.json();
  if (!user?.id) return { error: 'Nu am putut identifica utilizatorul autentificat.', status: 401 };
  return { user, token };
}

function getDiscordId(user, profile) {
  const identity = Array.isArray(user.identities)
    ? user.identities.find(item => item.provider === 'discord')
    : null;
  const identityData = identity?.identity_data || {};
  return String(identityData.sub || identityData.id || profile?.discord_id || identity?.id || '').trim() || null;
}

async function getProfile(userId) {
  const rows = await supabaseRest('profiles', `select=id,username,avatar_url,discord_id&id=eq.${encodeURIComponent(userId)}&limit=1`);
  return rows?.[0] || null;
}

async function getSiteAccess(userId) {
  const rows = await supabaseRest('staff_access', `select=user_id,access_mode,site_role,site_grade,note,updated_at,updated_by&user_id=eq.${encodeURIComponent(userId)}&limit=1`);
  return rows?.[0] || null;
}

async function fetchDiscordMember(discordId, gradeRoleMap) {
  const cfg = getConfig();
  if (!cfg.discordBotToken || !cfg.discordGuildId) {
    return { configured: false, inGuild: false, roles: [], mappedRole: null, mappedGrade: null, error: 'Sincronizarea Discord nu este configurată în hosting.' };
  }
  if (!discordId) return { configured: true, inGuild: false, roles: [], mappedRole: null, mappedGrade: null, error: 'Contul nu are un ID Discord verificabil.' };
  const response = await fetch(`https://discord.com/api/v10/guilds/${encodeURIComponent(cfg.discordGuildId)}/members/${encodeURIComponent(discordId)}`, {
    headers: { Authorization: `Bot ${cfg.discordBotToken}` }
  });
  if (response.status === 404) return { configured: true, inGuild: false, roles: [], mappedRole: null, mappedGrade: null, error: null };
  if (response.status === 401 || response.status === 403) {
    return { configured: true, inGuild: false, roles: [], mappedRole: null, mappedGrade: null, error: 'Botul Discord nu are acces la lista membrilor serverului.' };
  }
  if (!response.ok) {
    return { configured: true, inGuild: false, roles: [], mappedRole: null, mappedGrade: null, error: `Discord API a răspuns cu ${response.status}.` };
  }
  const member = await response.json();
  const roles = Array.isArray(member.roles) ? member.roles.map(String) : [];
  const reverseMap = new Map(Object.entries(normalizeGradeRoleMap(gradeRoleMap)).filter(([, id]) => id).map(([gradeKey, id]) => [id, gradeKey]));
  const mappedGrade = roles.map(id => reverseMap.get(id)).filter(Boolean).sort((a, b) => rankForGrade(b) - rankForGrade(a))[0] || null;
  return { configured: true, inGuild: true, roles, mappedGrade, mappedRole: categoryForGrade(mappedGrade), error: null };
}

function discordApiErrorMessage(status, payload) {
  const code = Number(payload?.code || 0);
  if (code === 50007) return 'Membrul are mesajele private dezactivate sau botul nu îi poate trimite DM.';
  if (code === 50001 || status === 403) return 'Botul nu are permisiunea necesară pentru această acțiune în Discord.';
  if (status === 401) return 'Tokenul botului Discord este invalid. Verifică DISCORD_BOT_TOKEN în Render.';
  return payload?.message || `Discord API a răspuns cu ${status}.`;
}

async function discordBotRequest(route, options = {}) {
  const cfg = getConfig();
  if (!cfg.discordBotToken) throw new Error('Botul Discord nu este configurat în Render (DISCORD_BOT_TOKEN).');
  const url = route.startsWith('https://') ? route : `https://discord.com/api/v10${route}`;
  const headers = { Authorization: `Bot ${cfg.discordBotToken}` };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
    const raw = await response.text().catch(() => '');
    let payload = null;
    try { payload = raw ? JSON.parse(raw) : null; } catch { payload = { message: raw }; }

    if (response.status === 429 && attempt < 3) {
      const retrySeconds = Number(payload?.retry_after || response.headers.get('retry-after') || 1);
      await new Promise(resolve => setTimeout(resolve, Math.min(10000, Math.max(250, retrySeconds * 1000))));
      continue;
    }
    if (!response.ok) {
      const error = new Error(discordApiErrorMessage(response.status, payload));
      error.status = response.status;
      error.discordCode = Number(payload?.code || 0);
      throw error;
    }
    return payload;
  }
  throw new Error('Discord limitează temporar notificările. Încearcă din nou.');
}

function applicationDecisionMessage(application, status, candidateMessage = '') {
  const definition = APPLICATION_TYPE_BY_KEY.get(application.application_type);
  const label = definition?.label || application.application_type || 'Staff';
  let message;

  if (status === 'approved' && application.application_type === 'reentry') {
    message = [
      `✅ Cererea ta de **${label}** a fost acceptată!`,
      '🎉 Felicitări!!!',
      '',
      'Conducerea a aprobat revenirea ta în echipa GoldLegacy.',
      `Pentru stabilirea următorilor pași, ia legătura cu echipa în canalul <#${STAFF_TESTER_CHAT_CHANNEL_ID}>.`
    ].join('\n');
  } else if (status === 'approved') {
    message = [
      `✅ Cererea ta de **${label}** a fost acceptată!`,
      '🎉 Felicitări!!! 🎉',
      '',
      '⚠️ Ai **24 de ore** la dispoziție pentru a susține testele.',
      '',
      `Programează testul sau contactează un Tester Staff în canalul <#${STAFF_TESTER_CHAT_CHANNEL_ID}>.`,
      '',
      '🎙️ Când ești gata de teste, intră în canalul de voce indicat de echipă. Un Tester Staff va fi anunțat și te va prelua.'
    ].join('\n');
  } else {
    message = [
      '📋 **Rezultatul aplicației Staff — GoldLegacy**',
      '',
      '❌ **Verdict: RESPINSĂ**',
      `**Cerere:** ${label}`,
      '',
      'Din păcate, cererea ta nu a fost acceptată de Conducere.',
      'Îți mulțumim pentru timpul acordat și pentru interesul față de echipa GoldLegacy.',
      '',
      'Te încurajăm să recitești regulamentul și condițiile de recrutare înainte de a trimite o nouă aplicație.'
    ].join('\n');
  }

  const extra = String(candidateMessage || '').trim().slice(0, 900);
  if (extra) message += `\n\n💬 **Mesaj din partea Conducerii:**\n${extra}`;
  return message;
}

async function sendDiscordUserDm(discordId, content) {
  if (!/^\d{15,25}$/.test(String(discordId || ''))) throw new Error('Aplicația nu conține un Discord ID valid pentru candidat.');
  const dm = await discordBotRequest('/users/@me/channels', {
    method: 'POST', body: { recipient_id: String(discordId) }
  });
  if (!dm?.id) throw new Error('Discord nu a putut deschide conversația privată cu acest candidat.');
  await discordBotRequest(`/channels/${encodeURIComponent(dm.id)}/messages`, {
    method: 'POST', body: { content, allowed_mentions: { parse: [] } }
  });
  return true;
}

async function sendApplicationDecisionLog({ application, status, discordId, username, reviewerName, dmStatus }) {
  const label = APPLICATION_TYPE_BY_KEY.get(application.application_type)?.label || application.application_type || 'Staff';
  const accepted = status === 'approved';
  const embed = {
    title: accepted ? 'Aplicație Staff acceptată' : 'Aplicație Staff respinsă',
    description: `**Candidat:** ${String(username || 'Membru GoldLegacy').slice(0, 100)}\n**Discord ID:** \`${String(discordId || 'indisponibil')}\`\n**Evaluator:** ${String(reviewerName || 'Conducere').slice(0, 100)}`,
    color: accepted ? 0xF5B900 : 0xFF394F,
    fields: [
      { name: 'Tip aplicație', value: String(label).slice(0, 100), inline: true },
      { name: 'Verdict', value: accepted ? 'ACCEPTATĂ' : 'RESPINSĂ', inline: true },
      { name: 'Notificare privată', value: dmStatus === 'sent' ? 'Trimisă cu succes' : 'Netreusită — verifică DM-ul candidatului', inline: false }
    ],
    footer: { text: 'GoldLegacy ROMANIA ROLEPLAY • STAFF RECRUITMENT' },
    timestamp: new Date().toISOString()
  };
  await discordBotRequest(`/channels/${STAFF_APPLICATION_LOG_CHANNEL_ID}/messages`, {
    method: 'POST', body: { embeds: [embed], allowed_mentions: { parse: [] } }
  });
  return true;
}

async function sendApplicationDecisionNotifications({ application, status, candidateMessage, username, reviewerName, sendLog = true }) {
  const result = { dmStatus: 'failed', dmError: null, logStatus: sendLog ? 'failed' : 'sent', logError: null };
  const content = applicationDecisionMessage(application, status, candidateMessage);
  try {
    await sendDiscordUserDm(application.discord_id, content);
    result.dmStatus = 'sent';
  } catch (error) {
    result.dmError = error.message || 'Nu am putut trimite mesajul privat.';
  }

  if (sendLog) {
    try {
      await sendApplicationDecisionLog({
        application, status, discordId: application.discord_id, username, reviewerName, dmStatus: result.dmStatus
      });
      result.logStatus = 'sent';
    } catch (error) {
      result.logError = error.message || 'Nu am putut publica evidența în canalul Discord.';
    }
  }
  return result;
}

async function saveDiscordSync(userId, discordId, member) {
  if (!member.configured || member.error || !discordId) return;
  await supabaseRest('discord_role_sync', 'on_conflict=user_id', {
    method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: userId, discord_id: discordId, discord_roles: member.roles,
      mapped_role: member.mappedRole, mapped_grade: member.mappedGrade,
      in_guild: member.inGuild, synced_at: new Date().toISOString(), last_error: null
    }
  });
}


// Importă lista completă a membrilor serverului prin endpoint-ul paginat Discord.
// Endpoint-ul cere privilegiul GUILD_MEMBERS activat în Developer Portal.
async function discordApiGet(url) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch(url, {
      headers: { Authorization: `Bot ${getConfig().discordBotToken}` }
    });
    if (response.status !== 429) return response;
    const body = await response.json().catch(() => ({}));
    const retrySeconds = Number(body.retry_after || response.headers.get('retry-after') || 1);
    await new Promise(resolve => setTimeout(resolve, Math.min(10000, Math.max(250, retrySeconds * 1000))));
  }
  throw new Error('Discord limitează temporar sincronizarea. Încearcă din nou peste câteva secunde.');
}


// Evenimente Discord -> site. Canalul se configurează din Control Center;
// botul are nevoie de View Channel + Read Message History.
const EVENTS_SYNC_INTERVAL_MS = 60_000;
let eventsSyncLastAttempt = 0;
let eventsSyncInFlight = null;
let eventsSyncLastResult = null;

async function getDiscordEventsSettings() {
  try {
    const rows = await supabaseRest('GoldLegacy_events_settings', 'select=id,discord_channel_id,last_synced_at,last_sync_count,last_sync_error,updated_at,updated_by&id=eq.1&limit=1');
    return { configured: true, ...(rows?.[0] || { discord_channel_id: null, last_synced_at: null, last_sync_count: 0, last_sync_error: null }) };
  } catch (error) {
    return { configured: false, discord_channel_id: null, last_synced_at: null, last_sync_count: 0, last_sync_error: error.message };
  }
}

function romanianLocalDateToUtc(year, month, day, hour, minute) {
  // Transformă ora locală Europe/Bucharest în UTC fără a depinde de fusul serverului Render.
  const localGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date(localGuess));
  const get = type => Number(parts.find(part => part.type === type)?.value || 0);
  const represented = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), 0);
  const offset = represented - localGuess;
  return new Date(localGuess - offset);
}

function parseRomanianDateParts(text) {
  const value = String(text || '').toLocaleLowerCase('ro');
  let match = value.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (match) return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  match = value.match(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d{2})\b/);
  if (match) return { year: Number(match[3]), month: Number(match[2]), day: Number(match[1]) };
  const months = {
    ianuarie: 1, ian: 1, februarie: 2, feb: 2, martie: 3, mar: 3,
    aprilie: 4, apr: 4, mai: 5, iunie: 6, iun: 6, iulie: 7, iul: 7,
    august: 8, aug: 8, septembrie: 9, sept: 9, sep: 9, octombrie: 10, oct: 10,
    noiembrie: 11, nov: 11, decembrie: 12, dec: 12
  };
  match = value.match(/\b(\d{1,2})\s+(ianuarie|ian|februarie|feb|martie|mar|aprilie|apr|mai|iunie|iun|iulie|iul|august|aug|septembrie|sept|sep|octombrie|oct|noiembrie|nov|decembrie|dec)\s+(20\d{2})\b/);
  if (match) return { year: Number(match[3]), month: months[match[2]], day: Number(match[1]) };
  return null;
}

function parseEventStartAt(message, embeds) {
  const textParts = [message?.content || ''];
  const fieldPairs = [];
  for (const embed of embeds) {
    if (embed?.title) textParts.push(embed.title);
    if (embed?.description) textParts.push(embed.description);
    for (const field of (embed?.fields || [])) {
      const name = String(field?.name || '').trim();
      const value = String(field?.value || '').trim();
      fieldPairs.push({ name, value });
      textParts.push(`${name}: ${value}`);
    }
    if (embed?.footer?.text) textParts.push(embed.footer.text);
  }
  const allText = textParts.join('\n');
  const unix = allText.match(/<t:(\d{10})(?::[tTdDfFR])?>/);
  if (unix) {
    const parsed = new Date(Number(unix[1]) * 1000);
    if (Number.isFinite(parsed.getTime())) return parsed;
  }

  const dateField = fieldPairs.find(field => /data|dată|ziua|când|cand|when|date/i.test(field.name));
  const timeField = fieldPairs.find(field => /ora|time|începe|incepe|start/i.test(field.name));
  let dateParts = parseRomanianDateParts(`${dateField?.value || ''}\n${allText}`);
  // Formatul GoldLegacy folosit în canal poate conține doar „Ora: 20:20”,
  // fără o dată explicită. În acest caz folosim data mesajului Discord
  // (fusul Europe/Bucharest), iar dacă ora anunțată a trecut deja în ziua
  // publicării, presupunem următoarea zi pentru eveniment.
  const messageTimestamp = message?.timestamp ? new Date(message.timestamp) : null;
  const messageLocalParts = messageTimestamp && Number.isFinite(messageTimestamp.getTime())
    ? new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit'
      }).format(messageTimestamp).split('-').map(Number)
    : null;
  // Câmpul „Ora” are prioritate. La căutarea generică eliminăm mai întâi datele,
  // ca 05.12.2026 să nu fie confundat cu ora 05:12.
  const explicitTimeSource = timeField?.value || '';
  const explicitTimeMatch = explicitTimeSource.match(/\b(\d{1,2})[:.](\d{2})\b/)
    || allText.match(/(?:ora|time|începe(?:\s+la)?|incepe(?:\s+la)?|start(?:\s+la)?)\s*[:\-]?\s*(\d{1,2})[:.](\d{2})/i);
  const withoutDate = allText
    .replace(/\b20\d{2}[-/.]\d{1,2}[-/.]\d{1,2}\b/g, ' ')
    .replace(/\b\d{1,2}[./-]\d{1,2}[./-]20\d{2}\b/g, ' ')
    .replace(/\b\d{1,2}\s+(ianuarie|ian|februarie|feb|martie|mar|aprilie|apr|mai|iunie|iun|iulie|iul|august|aug|septembrie|sept|sep|octombrie|oct|noiembrie|nov|decembrie|dec)\s+20\d{2}\b/gi, ' ');
  const timeMatch = explicitTimeMatch || withoutDate.match(/\b(\d{1,2})[:.](\d{2})\b/);
  if (!timeMatch) return null;
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (!dateParts && messageLocalParts?.length === 3) {
    const [year, month, day] = messageLocalParts;
    dateParts = { year, month, day };
    const publishedHour = Number(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Bucharest', hour: '2-digit', hourCycle: 'h23'
    }).format(messageTimestamp));
    const publishedMinute = Number(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Bucharest', minute: '2-digit'
    }).format(messageTimestamp));
    if (hour * 60 + minute <= publishedHour * 60 + publishedMinute) {
      const nextDay = new Date(Date.UTC(year, month - 1, day + 1));
      dateParts = { year: nextDay.getUTCFullYear(), month: nextDay.getUTCMonth() + 1, day: nextDay.getUTCDate() };
    }
  }
  if (!dateParts) return null;
  const { year, month, day } = dateParts;
  if (year < 2020 || month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const parsed = romanianLocalDateToUtc(year, month, day, hour, minute);
  if (parsed.getFullYear() < 2020 || !Number.isFinite(parsed.getTime())) return null;
  return parsed;
}

function extractDiscordEvent(message) {
  const embeds = Array.isArray(message?.embeds) ? message.embeds : [];
  const startAt = parseEventStartAt(message, embeds);
  if (!startAt) return null; // Nu afișăm conversații obișnuite sau anunțuri fără dată și oră.

  const firstEmbed = embeds[0] || {};
  const content = String(message?.content || '').trim();
  const title = String(firstEmbed.title || content.split(/\r?\n/).find(line => line.trim()) || 'Eveniment GoldLegacy')
    .replace(/\*{1,2}/g, '').slice(0, 180);
  const description = String(firstEmbed.description || content || '')
    .replace(/https?:\/\/\S+/g, link => link.length > 240 ? `${link.slice(0, 237)}...` : link)
    .slice(0, 4000);

  const imageEmbed = embeds.find(embed => embed?.image?.url || embed?.thumbnail?.url) || firstEmbed;
  let imageUrl = imageEmbed.image?.url || imageEmbed.thumbnail?.url || null;
  if (!imageUrl) {
    const attachment = (message?.attachments || []).find(item => String(item.content_type || '').startsWith('image/') || /\.(png|jpe?g|webp|gif)(?:\?|$)/i.test(item.url || ''));
    imageUrl = attachment?.url || null;
  }
  if (!/^https:\/\//i.test(String(imageUrl || ''))) imageUrl = null;

  const prizes = [];
  for (const embed of embeds) {
    for (const field of (embed?.fields || [])) {
      const name = String(field?.name || '').trim();
      const value = String(field?.value || '').trim();
      if (value && /prem|recompens|reward|prize|locul\s*[1-5]/i.test(name)) {
        const lines = value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
        if (/^(premii?|recompense?|rewards?|prizes?)$/i.test(name)) prizes.push(...lines);
        else prizes.push(`${name}: ${lines.join(' · ')}`);
      }
    }
  }
  if (!prizes.length) {
    const source = [content, ...embeds.map(embed => embed?.description || '')].join('\n');
    const lines = source.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      if (/^(?:🎁\s*)?(?:premii?|recompense?|premiul\s*(?:total|general)?|prizes?)\s*[:\-]/i.test(lines[i])) {
        const first = lines[i].replace(/^[^:：-]+[:：-]\s*/, '').trim();
        if (first) prizes.push(first);
        for (let j = i + 1; j < Math.min(lines.length, i + 6); j++) {
          if (/^(?:📅|data|ora|⏰|regulament|detalii)\b/i.test(lines[j])) break;
          prizes.push(lines[j]);
        }
        break;
      }
    }
  }
  const sourceUrl = message?.id && message?.channel_id
    ? `https://discord.com/channels/${getConfig().discordGuildId}/${message.channel_id}/${message.id}` : null;
  const expiresAt = new Date(startAt.getTime() + 14 * 24 * 60 * 60 * 1000);
  return {
    discord_message_id: String(message.id),
    discord_channel_id: String(message.channel_id),
    title,
    description,
    image_url: imageUrl,
    prizes: prizes.slice(0, 12),
    starts_at: startAt.toISOString(),
    expires_at: expiresAt.toISOString(),
    source_url: sourceUrl,
    discord_created_at: message.timestamp || null,
    synced_at: new Date().toISOString()
  };
}

async function persistDiscordEventImage(imageUrl, messageId, previous = null) {
  const cfg = getConfig();
  const source = String(imageUrl || '').trim();
  if (!source || !/^https:\/\//i.test(source)) return { imageUrl: null, sourceUrl: null };
  if (previous?.image_source_url === source && String(previous?.image_url || '').includes('/storage/v1/object/public/GoldLegacy-event-images/')) {
    return { imageUrl: previous.image_url, sourceUrl: source };
  }
  let parsed;
  try { parsed = new URL(source); } catch { return { imageUrl: source, sourceUrl: source }; }
  const allowedHosts = new Set(['cdn.discordapp.com', 'media.discordapp.net', 'images-ext-1.discordapp.net', 'images-ext-2.discordapp.net']);
  if (!allowedHosts.has(parsed.hostname.toLowerCase())) return { imageUrl: source, sourceUrl: source };
  try {
    const response = await fetch(source, { redirect: 'error' });
    if (!response.ok) return { imageUrl: source, sourceUrl: source };
    const contentType = String(response.headers.get('content-type') || '').split(';')[0].toLowerCase();
    const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
    if (!extensions[contentType]) return { imageUrl: source, sourceUrl: source };
    const declaredLength = Number(response.headers.get('content-length') || 0);
    if (declaredLength > 8 * 1024 * 1024) return { imageUrl: source, sourceUrl: source };
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > 8 * 1024 * 1024) return { imageUrl: source, sourceUrl: source };
    const hash = crypto.createHash('sha256').update(`${messageId}:${source}`).digest('hex').slice(0, 24);
    const objectPath = `${hash}.${extensions[contentType]}`;
    const upload = await fetch(`${cfg.supabaseUrl}/storage/v1/object/GoldLegacy-event-images/${objectPath}`, {
      method: 'POST',
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        'Content-Type': contentType,
        'x-upsert': 'true'
      },
      body: bytes
    });
    if (!upload.ok) {
      const details = await upload.text().catch(() => '');
      console.warn('Nu am putut arhiva imaginea evenimentului în Supabase Storage:', details.slice(0, 160));
      return { imageUrl: source, sourceUrl: source };
    }
    return { imageUrl: `${cfg.supabaseUrl}/storage/v1/object/public/GoldLegacy-event-images/${objectPath}`, sourceUrl: source };
  } catch (error) {
    console.warn('Imaginea Discord nu a putut fi arhivată:', error.message);
    return { imageUrl: source, sourceUrl: source };
  }
}

async function syncDiscordEvents(force = false) {
  if (eventsSyncInFlight) return eventsSyncInFlight;
  if (!force && Date.now() - eventsSyncLastAttempt < EVENTS_SYNC_INTERVAL_MS) return eventsSyncLastResult || { skipped: true, synced: 0 };
  eventsSyncLastAttempt = Date.now();
  eventsSyncInFlight = (async () => {
    const settings = await getDiscordEventsSettings();
    if (!settings.configured) throw new Error('Rulează migrarea SQL pentru integrarea Evenimente.');
    // Curățarea expirărilor nu depinde de disponibilitatea Discord sau de existența canalului.
    await supabaseRest('GoldLegacy_discord_events', `expires_at=lt.${encodeURIComponent(new Date().toISOString())}`, { method: 'DELETE', prefer: 'return=minimal' });
    const channelId = String(settings.discord_channel_id || '').trim();
    if (!channelId) return { configured: false, synced: 0, message: 'Adaugă ID-ul canalului Discord în Admin → Evenimente.' };
    const cfg = getConfig();
    if (!cfg.discordBotToken || !cfg.discordGuildId) throw new Error('Botul Discord nu este configurat în Render (DISCORD_BOT_TOKEN / DISCORD_GUILD_ID).');

    const channelResponse = await discordApiGet(`https://discord.com/api/v10/channels/${encodeURIComponent(channelId)}`);
    if (channelResponse.status === 401) throw new Error('Token Discord invalid. Verifică DISCORD_BOT_TOKEN în Render.');
    if (channelResponse.status === 403) throw new Error('Botul nu are acces la canal. Acordă-i View Channel și Read Message History.');
    if (channelResponse.status === 404) throw new Error('Canalul Discord nu a fost găsit. Verifică ID-ul canalului.');
    if (!channelResponse.ok) throw new Error(`Discord nu a putut verifica canalul (${channelResponse.status}).`);
    const channel = await channelResponse.json();
    if (String(channel.guild_id || '') !== String(cfg.discordGuildId)) throw new Error('Canalul selectat nu aparține serverului Discord configurat în GoldLegacy.');

    const allMessages = [];
    let before = null;
    for (let page = 0; page < 5; page++) {
      const query = new URLSearchParams({ limit: '100' });
      if (before) query.set('before', before);
      const response = await discordApiGet(`https://discord.com/api/v10/channels/${encodeURIComponent(channelId)}/messages?${query}`);
      if (response.status === 401) throw new Error('Token Discord invalid.');
      if (response.status === 403) throw new Error('Botul nu poate citi mesajele canalului. Activează View Channel și Read Message History.');
      if (response.status === 404) throw new Error('Canalul de evenimente nu mai există sau botul nu îl poate accesa.');
      if (!response.ok) throw new Error(`Nu am putut citi mesajele Discord (${response.status}).`);
      const batch = await response.json();
      if (!Array.isArray(batch) || !batch.length) break;
      allMessages.push(...batch);
      before = String(batch[batch.length - 1].id || '');
      if (batch.length < 100 || !before) break;
    }

    const rows = allMessages.map(extractDiscordEvent).filter(Boolean);
    const nowIso = new Date().toISOString();
    if (rows.length) {
      const previousRows = await supabaseRest('GoldLegacy_discord_events', `select=discord_message_id,image_url,image_source_url&discord_message_id=in.(${rows.map(row => encodeURIComponent(row.discord_message_id)).join(',')})`).catch(() => []);
      const previousById = new Map((previousRows || []).map(row => [String(row.discord_message_id), row]));
      for (const row of rows) {
        const savedImage = await persistDiscordEventImage(row.image_url, row.discord_message_id, previousById.get(row.discord_message_id));
        row.image_url = savedImage.imageUrl;
        row.image_source_url = savedImage.sourceUrl;
      }
      // Evenimentele sunt identificate prin ID-ul mesajului Discord; editarea unui mesaj actualizează cardul.
      for (let index = 0; index < rows.length; index += 100) {
        await supabaseRest('GoldLegacy_discord_events', 'on_conflict=discord_message_id', {
          method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: rows.slice(index, index + 100)
        });
      }
    }
    await supabaseRest('GoldLegacy_discord_events', `expires_at=lt.${encodeURIComponent(nowIso)}`, { method: 'DELETE', prefer: 'return=minimal' });
    await supabaseRest('GoldLegacy_events_settings', 'on_conflict=id', {
      method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
      body: { id: 1, discord_channel_id: channelId, last_synced_at: nowIso, last_sync_count: rows.length, last_sync_error: null }
    });
    return { configured: true, synced: rows.length, scanned: allMessages.length, lastSyncedAt: nowIso, channelName: channel.name || null };
  })();

  try {
    eventsSyncLastResult = await eventsSyncInFlight;
    return eventsSyncLastResult;
  } catch (error) {
    const settings = await getDiscordEventsSettings().catch(() => null);
    if (settings?.configured) {
      await supabaseRest('GoldLegacy_events_settings', 'on_conflict=id', {
        method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
        body: { id: 1, discord_channel_id: settings.discord_channel_id || null, last_sync_error: error.message }
      }).catch(() => {});
    }
    eventsSyncLastResult = { synced: 0, error: error.message };
    throw error;
  } finally {
    eventsSyncInFlight = null;
  }
}

function mapDiscordMember(member, gradeRoleMap) {
  const user = member?.user || {};
  const roles = Array.isArray(member?.roles) ? member.roles.map(String) : [];
  const reverseMap = new Map(
    Object.entries(normalizeGradeRoleMap(gradeRoleMap))
      .filter(([, id]) => id)
      .map(([gradeKey, id]) => [id, gradeKey])
  );
  const mappedGrade = roles
    .map(id => reverseMap.get(id))
    .filter(Boolean)
    .sort((a, b) => rankForGrade(b) - rankForGrade(a))[0] || null;
  const avatarUrl = user.id && user.avatar
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.webp?size=128`
    : null;
  const username = String(user.username || 'Membru Discord').slice(0, 100);
  const displayName = String(member.nick || user.global_name || user.username || 'Membru Discord').slice(0, 100);
  return {
    configured: true,
    inGuild: true,
    roles,
    mappedGrade,
    mappedRole: categoryForGrade(mappedGrade),
    error: null,
    discordId: String(user.id || ''),
    username,
    displayName,
    avatarUrl,
    joinedAt: member.joined_at || null
  };
}

async function fetchAllDiscordGuildMembers(gradeRoleMap) {
  const cfg = getConfig();
  if (!cfg.discordBotToken || !cfg.discordGuildId) {
    throw new Error('Lipsește DISCORD_BOT_TOKEN sau DISCORD_GUILD_ID din Environment-ul hostingului.');
  }

  const members = [];
  let after = '';
  let pages = 0;
  const maxPages = 250;

  while (pages < maxPages) {
    const query = new URLSearchParams({ limit: '1000' });
    if (after) query.set('after', after);
    const url = `https://discord.com/api/v10/guilds/${encodeURIComponent(cfg.discordGuildId)}/members?${query}`;
    const response = await discordApiGet(url);

    if (response.status === 401) throw new Error('Tokenul botului Discord este invalid. Verifică DISCORD_BOT_TOKEN în Render.');
    if (response.status === 403) {
      throw new Error('Discord a refuzat lista membrilor (403). Activează Server Members Intent în Discord Developer Portal → aplicația botului → Bot → Privileged Gateway Intents. Acest intent este obligatoriu pentru importul listei complete.');
    }
    if (response.status === 404) throw new Error('Serverul Discord nu a fost găsit. Verifică DISCORD_GUILD_ID și asigură-te că botul se află pe server.');
    if (!response.ok) {
      const details = await response.text().catch(() => '');
      throw new Error(`Discord API a răspuns cu ${response.status}${details ? `: ${details.slice(0, 180)}` : ''}.`);
    }

    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('Discord a returnat un răspuns neașteptat pentru lista membrilor.');
    if (!batch.length) break;
    members.push(...batch);
    pages++;

    if (batch.length < 1000) break;
    const lastId = String(batch[batch.length - 1]?.user?.id || '');
    if (!/^\d{5,30}$/.test(lastId) || lastId === after) {
      throw new Error('Paginarea Discord nu a putut continua în siguranță.');
    }
    after = lastId;
  }

  if (pages >= maxPages && members.length && members.length % 1000 === 0) {
    throw new Error('Serverul are prea mulți membri pentru limita de siguranță a unei sincronizări.');
  }

  const seen = new Set();
  const uniqueMembers = members.filter(member => {
    const id = String(member?.user?.id || '');
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const mapped = uniqueMembers.map(member => mapDiscordMember(member, gradeRoleMap));
  return {
    members: uniqueMembers,
    mappedMembers: mapped,
    staffMembers: mapped.filter(member => member.mappedGrade),
    pages
  };
}

async function saveDiscordStaffDirectory(staffMembers, generation) {
  const now = new Date().toISOString();
  const rows = staffMembers.map(member => ({
    discord_id: member.discordId,
    username: member.username,
    display_name: member.displayName,
    avatar_url: member.avatarUrl,
    discord_roles: member.roles,
    mapped_role: member.mappedRole,
    mapped_grade: member.mappedGrade,
    in_guild: true,
    is_staff: true,
    synced_at: now,
    sync_generation: generation
  }));

  for (let index = 0; index < rows.length; index += 400) {
    await supabaseRest('discord_staff_directory', 'on_conflict=discord_id', {
      method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
      body: rows.slice(index, index + 400)
    });
  }

  // Dezactivează înregistrările vechi care nu au mai fost incluse în sincronizarea completă.
  await supabaseRest('discord_staff_directory', `sync_generation=neq.${encodeURIComponent(generation)}`, {
    method: 'PATCH', prefer: 'return=minimal',
    body: { in_guild: false, is_staff: false, synced_at: now }
  });
}

async function resolveAccess(user, options = {}) {
  const profile = await getProfile(user.id).catch(() => null);
  const discordId = getDiscordId(user, profile);
  const cfg = getConfig();
  const manual = await getSiteAccess(user.id).catch(() => null);

  // Un override explicit de dezactivare sau de grad setat din site are prioritate
  // inclusiv față de conturile de recuperare configurate în Render.
  if (manual?.access_mode === 'disabled') {
    return { allowed: false, role: 'none', grade: null, gradeLabel: 'Fără acces', gradeRank: 0, roleLabel: 'Fără acces', source: 'site', reason: 'Accesul a fost dezactivat de conducere.', profile, discordId, discord: null, manual };
  }
  if (manual?.access_mode === 'site') {
    const grade = getGrade(manual.site_grade)?.key || gradeForLegacyRole(manual.site_role);
    const role = categoryForGrade(grade);
    return {
      allowed: role !== 'none', role, grade, gradeLabel: gradeLabel(grade), gradeRank: rankForGrade(grade),
      roleLabel: role === 'conducere' ? 'Conducere' : role === 'staff' ? 'Staff' : 'Fără acces',
      source: 'site', reason: role === 'none' ? 'Nu ai un grad administrativ activ.' : null, profile, discordId, discord: null, manual
    };
  }

  // Contul de bootstrap este doar o cale de recuperare: îi oferă nivelul
  // minim de Conducere (Inspect Staff), nu Fondator Comunitate.
  if (discordId && cfg.bootstrapIds.includes(discordId)) {
    const grade = BOOTSTRAP_GRADE;
    return {
      allowed: true, role: 'conducere', grade, gradeLabel: gradeLabel(grade), gradeRank: rankForGrade(grade),
      roleLabel: 'Conducere', source: 'bootstrap', profile, discordId,
      discord: { configured: Boolean(cfg.discordBotToken && cfg.discordGuildId), inGuild: true, mappedRole: 'conducere', mappedGrade: grade, roles: [] }, manual
    };
  }

  const settings = options.settings || await getAdminSettings();
  const discord = options.discordOverride || await fetchDiscordMember(discordId, settings.roleMap);
  if (discord.configured && !discord.error) {
    await saveDiscordSync(user.id, discordId, discord).catch(error => console.error('Nu am putut salva sincronizarea Discord:', error.message));
  }
  const grade = getGrade(discord.mappedGrade)?.key || null;
  const role = categoryForGrade(grade);
  return {
    allowed: role !== 'none', role, grade, gradeLabel: gradeLabel(grade), gradeRank: rankForGrade(grade),
    roleLabel: role === 'conducere' ? 'Conducere' : role === 'staff' ? 'Staff' : 'Fără acces',
    source: 'discord', reason: discord.error || (discord.inGuild ? 'Rolurile tale Discord nu sunt mapate pentru panou.' : 'Nu ai acces prin rolurile Discord configurate.'),
    profile, discordId, discord, manual
  };
}

async function getAuthedContext(req) {
  const verified = await verifyUser(req);
  if (verified.error) return verified;
  const access = await resolveAccess(verified.user);
  return { user: verified.user, access, token: verified.token };
}

async function requireManager(req, res) {
  const context = await getAuthedContext(req);
  if (context.error) {
    sendJson(res, context.status || 401, { error: context.error });
    return null;
  }
  if (!context.access.allowed || context.access.role !== 'conducere') {
    sendJson(res, 403, { error: 'Ai nevoie de un grad de la Coordonator Staff în sus pentru această acțiune.', access: publicAccess(context.access) });
    return null;
  }
  return context;
}

function publicAccess(access) {
  const cfg = getConfig();
  return {
    allowed: access.allowed, role: access.role, roleLabel: access.roleLabel,
    grade: access.grade || null, gradeLabel: access.gradeLabel || 'Fără acces', gradeRank: access.gradeRank || 0,
    source: access.source, reason: access.reason || null,
    discordConfigured: Boolean(cfg.discordBotToken && cfg.discordGuildId),
    discordInGuild: access.discord?.inGuild ?? null,
    discordSyncError: access.discord?.error || null
  };
}

async function writeAudit(actorId, action, targetUserId = null, details = {}) {
  await supabaseRest('admin_audit_log', '', {
    method: 'POST', prefer: 'return=minimal',
    body: { actor_id: actorId, action, target_user_id: targetUserId, details }
  });
}

function legacySyncedGrade(sync) {
  if (getGrade(sync?.mapped_grade)) return sync.mapped_grade;
  return gradeForLegacyRole(sync?.mapped_role);
}

async function handleAdminApi(req, res, pathname) {
  try {
    if (req.method === 'GET' && pathname === '/api/admin/events/settings') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const settings = await getDiscordEventsSettings();
      let recentEvents = [];
      if (settings.configured) {
        recentEvents = await supabaseRest('GoldLegacy_discord_events', 'select=discord_message_id,title,starts_at,expires_at,image_url,prizes,source_url,synced_at&order=starts_at.asc&limit=12').catch(() => []);
      }
      return sendJson(res, 200, { ok: true, configured: settings.configured, channelId: settings.discord_channel_id || '', lastSyncedAt: settings.last_synced_at || null, lastSyncCount: settings.last_sync_count || 0, lastSyncError: settings.last_sync_error || null, recentEvents });
    }

    if (req.method === 'POST' && pathname === '/api/admin/events/settings') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const body = await readJsonBody(req);
      const channelId = String(body.channelId || '').trim();
      if (channelId && !/^\d{15,25}$/.test(channelId)) return sendJson(res, 400, { error: 'ID-ul canalului Discord trebuie să conțină doar 15–25 cifre.' });
      await supabaseRest('GoldLegacy_events_settings', 'on_conflict=id', {
        method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
        body: { id: 1, discord_channel_id: channelId || null, updated_by: manager.user.id, updated_at: new Date().toISOString(), last_sync_error: null }
      });
      await writeAudit(manager.user.id, 'events.channel.update', null, { channelId: channelId || null });
      eventsSyncLastAttempt = 0;
      return sendJson(res, 200, { ok: true, channelId, message: channelId ? 'Canalul Discord a fost salvat.' : 'Conectarea canalului a fost eliminată.' });
    }

    if (req.method === 'POST' && pathname === '/api/admin/events/sync') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const result = await syncDiscordEvents(true);
      await writeAudit(manager.user.id, 'events.discord.sync', null, { synced: result.synced || 0, scanned: result.scanned || 0 });
      return sendJson(res, 200, { ok: true, ...result });
    }
    if (req.method === 'GET' && pathname === '/api/admin/me') {
      const context = await getAuthedContext(req);
      if (context.error) return sendJson(res, context.status || 401, { error: context.error });
      return sendJson(res, 200, {
        ok: true,
        user: {
          id: context.user.id,
          username: context.access.profile?.username || context.user.user_metadata?.full_name || context.user.user_metadata?.name || 'Membru GoldLegacy',
          avatarUrl: context.access.profile?.avatar_url || context.user.user_metadata?.avatar_url || null,
          discordId: context.access.discordId
        },
        access: publicAccess(context.access)
      });
    }

    if (req.method === 'GET' && pathname === '/api/admin/staff') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const [profiles, overrides, syncs, directory, settings, leaveRequests] = await Promise.all([
        supabaseRest('profiles', 'select=id,username,avatar_url,discord_id&order=username.asc&limit=5000'),
        supabaseRest('staff_access', 'select=user_id,access_mode,site_role,site_grade,note,updated_at&limit=5000'),
        supabaseRest('discord_role_sync', 'select=user_id,discord_id,discord_roles,mapped_role,mapped_grade,in_guild,synced_at,last_error&limit=5000'),
        supabaseRest('discord_staff_directory', 'select=discord_id,username,display_name,avatar_url,discord_roles,mapped_role,mapped_grade,in_guild,is_staff,synced_at&is_staff=eq.true&in_guild=eq.true&limit=5000'),
        getAdminSettings(),
        supabaseRest('staff_leave_requests', 'select=discord_id,request_type,starts_at,ends_at,status&status=eq.approved&limit=2000').catch(() => [])
      ]);
      const activeLeaveByDiscord = new Map((leaveRequests || []).filter(item => { const now = Date.now(); return new Date(item.starts_at).getTime() <= now && new Date(item.ends_at).getTime() >= now; }).map(item => [String(item.discord_id), item]));
      const profileById = new Map((profiles || []).map(row => [row.id, row]));
      const profileByDiscord = new Map((profiles || []).filter(row => row.discord_id).map(row => [String(row.discord_id), row]));
      const overrideById = new Map((overrides || []).map(row => [row.user_id, row]));
      const syncById = new Map((syncs || []).map(row => [row.user_id, row]));
      const cfg = getConfig();
      const itemsByKey = new Map();

      const makeItem = (profile, discordRow, sync, override) => {
        const discordId = String(profile?.discord_id || discordRow?.discord_id || sync?.discord_id || '').trim() || null;
        const mode = override?.access_mode || 'discord';
        let grade = null;
        let source = 'discord';
        if (mode === 'disabled') { grade = null; source = 'site'; }
        else if (mode === 'site') {
          grade = getGrade(override?.site_grade)?.key || gradeForLegacyRole(override?.site_role);
          source = 'site';
        } else if (discordId && cfg.bootstrapIds.includes(discordId)) {
          grade = BOOTSTRAP_GRADE;
          source = 'bootstrap';
        } else {
          grade = getGrade(discordRow?.mapped_grade)?.key || legacySyncedGrade(sync);
          source = 'discord';
        }
        const role = categoryForGrade(grade);
        const username = profile?.username || discordRow?.display_name || discordRow?.username || 'Membru Discord';
        return {
          id: profile?.id || null,
          username,
          avatarUrl: profile?.avatar_url || discordRow?.avatar_url || null,
          discordId,
          role,
          roleLabel: role === 'conducere' ? 'Conducere' : role === 'staff' ? 'Staff' : 'Fără acces',
          grade,
          gradeLabel: gradeLabel(grade),
          gradeRank: rankForGrade(grade),
          source,
          mode,
          siteGrade: override?.site_grade || gradeForLegacyRole(override?.site_role),
          discordGrade: getGrade(discordRow?.mapped_grade)?.key || legacySyncedGrade(sync),
          inGuild: discordRow?.in_guild ?? sync?.in_guild ?? null,
          lastSyncedAt: discordRow?.synced_at || sync?.synced_at || null,
          note: override?.note || '',
          linkedToSite: Boolean(profile?.id),
          absence: discordId && activeLeaveByDiscord.has(discordId) ? (activeLeaveByDiscord.get(discordId).request_type === 'concediu' ? 'Concediu' : 'Învoire') : null
        };
      };

      // Mai întâi toate persoanele găsite direct în Discord care au unul dintre gradele GoldLegacy.
      for (const discordRow of directory || []) {
        const profile = profileByDiscord.get(String(discordRow.discord_id)) || null;
        const sync = profile ? syncById.get(profile.id) : null;
        const override = profile ? overrideById.get(profile.id) : null;
        const item = makeItem(profile, discordRow, sync, override);
        itemsByKey.set(item.discordId || item.id, item);
      }

      // Adaugă și conturile asociate cu site-ul care au override manual / bootstrap
      // sau o ultimă sincronizare validă, chiar dacă nu apar în directorul Discord curent.
      for (const profile of profiles || []) {
        const sync = syncById.get(profile.id) || null;
        const override = overrideById.get(profile.id) || null;
        const discordId = String(profile.discord_id || sync?.discord_id || '').trim();
        const discordRow = discordId ? (directory || []).find(row => String(row.discord_id) === discordId) : null;
        if (discordRow) continue;
        const hasBootstrap = discordId && cfg.bootstrapIds.includes(discordId);
        const hasUsefulRecord = Boolean(override || hasBootstrap || (sync?.in_guild && legacySyncedGrade(sync)));
        if (!hasUsefulRecord) continue;
        const item = makeItem(profile, null, sync, override);
        itemsByKey.set(item.discordId || item.id, item);
      }

      const items = Array.from(itemsByKey.values());
      items.sort((a, b) => (b.gradeRank - a.gradeRank) || a.username.localeCompare(b.username, 'ro'));
      const activeItems = items.filter(item => item.role !== 'none');
      return sendJson(res, 200, {
        ok: true, items, grades: STAFF_GRADES,
        stats: {
          total: activeItems.length,
          profiles: items.filter(item => item.linkedToSite).length,
          staff: activeItems.filter(item => item.role === 'staff').length,
          leadership: activeItems.filter(item => item.role === 'conducere').length,
          discordLinked: activeItems.filter(item => item.discordId).length,
          unlinked: activeItems.filter(item => !item.linkedToSite).length
        },
        discordConfigured: Boolean(cfg.discordBotToken && cfg.discordGuildId && Object.values(settings.roleMap).some(Boolean))
      });
    }

    if (req.method === 'GET' && pathname === '/api/admin/staff-docs') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const rows = await supabaseRest('staff_document_entries', 'select=discord_id,name_override,category,ticket_count,recommendation,grade_key,grade_since,updated_by,updated_at&order=updated_at.desc&limit=5000');
      return sendJson(res, 200, { ok: true, items: rows || [] });
    }

    if (req.method === 'POST' && pathname === '/api/admin/staff-docs') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const body = await readJsonBody(req, 180_000);
      if (!Array.isArray(body.items) || body.items.length > 500) {
        return sendJson(res, 400, { error: 'Lista documentului nu este validă (maximum 500 membri).' });
      }
      const seen = new Set();
      const now = new Date();
      const today = now.toISOString().slice(0, 10);
      const rows = [];
      for (const raw of body.items) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
        const discordId = String(raw.discordId || '').trim();
        const gradeKey = String(raw.gradeKey || '').trim();
        if (!/^\d{5,30}$/.test(discordId)) return sendJson(res, 400, { error: `Discord ID invalid în document: ${discordId || '(gol)'}.` });
        if (seen.has(discordId)) return sendJson(res, 400, { error: `Membrul ${discordId} apare de mai multe ori în document.` });
        seen.add(discordId);
        const grade = getGrade(gradeKey);
        if (!grade || !['staff', 'conducere'].includes(grade.group)) {
          return sendJson(res, 400, { error: `Grad invalid pentru membrul ${discordId}. Reîncarcă directorul Staff.` });
        }
        const category = String(raw.category || '').trim().slice(0, 80);
        const nameOverride = String(raw.nameOverride || '').trim().slice(0, 100);
        let ticketCount = null;
        if (raw.ticketCount !== null && raw.ticketCount !== undefined && String(raw.ticketCount).trim() !== '') {
          ticketCount = Number(raw.ticketCount);
          if (!Number.isSafeInteger(ticketCount) || ticketCount < 0 || ticketCount > 1000000) {
            return sendJson(res, 400, { error: `Numărul de tickete pentru ${discordId} trebuie să fie un număr întreg între 0 și 1.000.000.` });
          }
        }
        const recommendation = raw.recommendation ? String(raw.recommendation) : null;
        if (recommendation && !['up', 'down', 'remain'].includes(recommendation)) {
          return sendJson(res, 400, { error: `Recomandare invalidă pentru membrul ${discordId}.` });
        }
        const gradeSince = raw.gradeSince ? String(raw.gradeSince).trim() : null;
        const parsedGradeDate = gradeSince ? new Date(`${gradeSince}T00:00:00Z`) : null;
        const validGradeDate = !gradeSince || (/^\d{4}-\d{2}-\d{2}$/.test(gradeSince)
          && !Number.isNaN(parsedGradeDate.getTime())
          && parsedGradeDate.toISOString().slice(0, 10) === gradeSince
          && gradeSince <= today);
        if (!validGradeDate) {
          return sendJson(res, 400, { error: `Data intrării în grad pentru ${discordId} nu este validă sau este în viitor.` });
        }
        rows.push({
          discord_id: discordId,
          name_override: nameOverride,
          category,
          ticket_count: ticketCount,
          recommendation,
          grade_key: gradeKey,
          grade_since: gradeSince,
          updated_by: manager.user.id,
          updated_at: now.toISOString()
        });
      }
      if (rows.length) {
        await supabaseRest('staff_document_entries', 'on_conflict=discord_id', {
          method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: rows
        });
      }
      await writeAudit(manager.user.id, 'staff.docs.update', null, { members: rows.length });
      return sendJson(res, 200, { ok: true, saved: rows.length, message: `Documentul Staff a fost salvat pentru ${rows.length} membri.` });
    }

    if (req.method === 'GET' && pathname === '/api/admin/settings') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const [settings] = await Promise.all([getAdminSettings()]);
      const cfg = getConfig();
      return sendJson(res, 200, {
        ok: true,
        grades: STAFF_GRADES,
        roleMap: settings.roleMap,
        updatedAt: settings.updatedAt,
        discordBotConfigured: Boolean(cfg.discordBotToken && cfg.discordGuildId),
        configuredRoleCount: Object.values(settings.roleMap).filter(Boolean).length
      });
    }

    if (req.method === 'POST' && pathname === '/api/admin/settings') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const body = await readJsonBody(req);
      if (!body.roleMap || typeof body.roleMap !== 'object' || Array.isArray(body.roleMap)) {
        return sendJson(res, 400, { error: 'Maparea rolurilor nu este validă.' });
      }
      for (const grade of STAFF_GRADES) {
        const rawId = String(body.roleMap[grade.key] || '').trim();
        if (rawId && !/^\d{5,30}$/.test(rawId)) {
          return sendJson(res, 400, { error: `ID-ul Discord pentru gradul ${grade.label} nu este valid. Folosește doar cifrele din Copy Role ID.` });
        }
      }
      const roleMap = normalizeGradeRoleMap(body.roleMap);
      const previousSettings = await getAdminSettings();
      if (manager.access.source === 'discord' && manager.access.grade && previousSettings.roleMap[manager.access.grade] !== roleMap[manager.access.grade]) {
        return sendJson(res, 403, { error: 'Nu poți schimba maparea propriului grad Discord din sesiunea curentă. Păstrează ID-ul gradului tău sau cere altui membru din Conducere să facă modificarea.' });
      }
      const configured = Object.values(roleMap).filter(Boolean);
      if (new Set(configured).size !== configured.length) {
        return sendJson(res, 400, { error: 'Același ID Discord este folosit la mai multe grade. Fiecare rol trebuie să aibă un ID unic.' });
      }
      if (!STAFF_GRADES.filter(grade => grade.group === 'conducere').some(grade => roleMap[grade.key])) {
        return sendJson(res, 400, { error: 'Păstrează cel puțin un rol Discord mapat la categoria Conducere pentru a nu bloca administrarea panoului.' });
      }
      await supabaseRest('GoldLegacy_admin_settings', 'on_conflict=id', {
        method: 'POST', prefer: 'resolution=merge-duplicates,return=representation',
        body: { id: 1, discord_role_map: roleMap, updated_by: manager.user.id, updated_at: new Date().toISOString() }
      });
      const changed = STAFF_GRADES.filter(grade => roleMap[grade.key]).map(grade => grade.key);
      await writeAudit(manager.user.id, 'settings.discord_roles.update', null, { configuredRoleCount: configured.length, grades: changed });
      return sendJson(res, 200, { ok: true, message: 'ID-urile rolurilor Discord au fost salvate în GoldLegacy.', roleMap, configuredRoleCount: configured.length });
    }

    if (req.method === 'POST' && pathname === '/api/admin/sync') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const cfg = getConfig();
      const settings = await getAdminSettings();
      if (!cfg.discordBotToken || !cfg.discordGuildId) {
        return sendJson(res, 503, { error: 'Lipsește DISCORD_BOT_TOKEN sau DISCORD_GUILD_ID din Environment-ul hostingului. Acestea rămân secrete în Render.' });
      }
      if (!Object.values(settings.roleMap).some(Boolean)) {
        return sendJson(res, 503, { error: 'Nu există ID-uri de rol configurate. Intră în Roluri & permisiuni și salvează maparea.' });
      }

      const result = await fetchAllDiscordGuildMembers(settings.roleMap);
      const generation = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      await saveDiscordStaffDirectory(result.staffMembers, generation);

      // Sincronizează și profilurile deja autentificate pe site pentru ca accesul lor
      // la panou să reflecte aceeași stare ca directorul importat din Discord.
      const profiles = await supabaseRest('profiles', 'select=id,discord_id&discord_id=not.is.null&limit=5000');
      const memberByDiscord = new Map(result.mappedMembers.map(member => [member.discordId, member]));
      const syncRows = (profiles || []).map(profile => {
        const member = memberByDiscord.get(String(profile.discord_id)) || null;
        return {
          user_id: profile.id,
          discord_id: String(profile.discord_id),
          discord_roles: member?.roles || [],
          mapped_role: member?.mappedRole || null,
          mapped_grade: member?.mappedGrade || null,
          in_guild: Boolean(member),
          synced_at: new Date().toISOString(),
          last_error: null
        };
      });
      for (let index = 0; index < syncRows.length; index += 400) {
        await supabaseRest('discord_role_sync', 'on_conflict=user_id', {
          method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
          body: syncRows.slice(index, index + 400)
        });
      }

      await writeAudit(manager.user.id, 'discord.sync', null, {
        scanned: result.members.length,
        pages: result.pages,
        staffFound: result.staffMembers.length,
        linkedProfilesSynced: syncRows.length,
        failed: 0
      });
      return sendJson(res, 200, {
        ok: true,
        synced: result.staffMembers.length,
        staffFound: result.staffMembers.length,
        memberCount: result.members.length,
        scanned: result.members.length,
        pages: result.pages,
        linkedProfilesSynced: syncRows.length,
        failed: 0
      });
    }

    if (req.method === 'POST' && pathname === '/api/admin/staff/update') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const body = await readJsonBody(req);
      const targetId = String(body.userId || '').trim();
      const mode = String(body.mode || '');
      const grade = body.grade == null ? null : String(body.grade);
      const note = String(body.note || '').slice(0, 500);
      if (!UUID_RE.test(targetId)) return sendJson(res, 400, { error: 'ID-ul utilizatorului nu este valid.' });
      if (!ACCESS_MODES.has(mode) || (mode === 'site' && !getGrade(grade))) {
        return sendJson(res, 400, { error: 'Modul sau gradul selectat nu este valid.' });
      }
      if (targetId === manager.user.id) return sendJson(res, 403, { error: 'Nu îți poți modifica propriul acces.' });

      const targetRows = await supabaseRest('profiles', `select=id,username,discord_id&id=eq.${encodeURIComponent(targetId)}&limit=1`);
      if (!targetRows?.length) return sendJson(res, 404, { error: 'Membrul nu a fost găsit. Trebuie să se autentifice o dată pe site.' });
      const targetProfile = targetRows[0];
      const existing = await getSiteAccess(targetId).catch(() => null);
      const syncRows = await supabaseRest('discord_role_sync', `select=mapped_role,mapped_grade&user_id=eq.${encodeURIComponent(targetId)}&limit=1`).catch(() => []);
      const sync = syncRows?.[0] || null;
      let targetGrade = existing?.access_mode === 'site'
        ? (getGrade(existing.site_grade)?.key || gradeForLegacyRole(existing.site_role))
        : existing?.access_mode === 'disabled' ? null : legacySyncedGrade(sync);
      const cfg = getConfig();
      if (cfg.bootstrapIds.includes(String(targetProfile.discord_id || ''))) targetGrade = BOOTSTRAP_GRADE;
      else if ((!existing || existing.access_mode === 'discord') && cfg.discordBotToken && cfg.discordGuildId && targetProfile.discord_id) {
        const settings = await getAdminSettings();
        const liveTarget = await fetchDiscordMember(targetProfile.discord_id, settings.roleMap);
        if (liveTarget.error) return sendJson(res, 503, { error: 'Nu pot verifica rolul Discord actual al membrului. Verifică botul și permisiunile înainte să modifici accesul.' });
        targetGrade = liveTarget.mappedGrade;
        await saveDiscordSync(targetId, targetProfile.discord_id, liveTarget).catch(error => console.error('Nu am putut salva sincronizarea Discord:', error.message));
      }

      const managerRank = rankForGrade(manager.access.grade);
      const targetRank = rankForGrade(targetGrade);
      if (targetRank >= managerRank) return sendJson(res, 403, { error: 'Poți administra doar membrii cu grad inferior gradului tău.' });
      if (mode === 'site' && rankForGrade(grade) >= managerRank) {
        return sendJson(res, 403, { error: 'Nu poți acorda un grad egal sau superior gradului tău.' });
      }

      const siteRole = mode === 'site' ? categoryForGrade(grade) : null;
      await supabaseRest('staff_access', 'on_conflict=user_id', {
        method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
        body: {
          user_id: targetId, access_mode: mode, site_role: siteRole,
          site_grade: mode === 'site' ? grade : null, note,
          updated_by: manager.user.id, updated_at: new Date().toISOString()
        }
      });
      await writeAudit(manager.user.id, 'staff.access.update', targetId, {
        mode, grade: mode === 'site' ? grade : null,
        gradeLabel: mode === 'site' ? gradeLabel(grade) : null, note
      });
      return sendJson(res, 200, { ok: true, message: 'Permisiunile și gradul au fost actualizate.' });
    }

    if (req.method === 'GET' && pathname === '/api/admin/leave-requests') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const [rows, profiles] = await Promise.all([
        supabaseRest('staff_leave_requests', 'select=id,user_id,discord_id,request_type,starts_at,ends_at,reason,status,reviewer_note,submitted_at,reviewed_at,notification_status,notification_error&order=submitted_at.desc&limit=300'),
        supabaseRest('profiles', 'select=id,username&limit=2000')
      ]);
      const names = new Map((profiles || []).map(x => [x.id, x.username || 'Membru']));
      return sendJson(res, 200, { ok: true, items: (rows || []).map(row => ({ ...row, username: names.get(row.user_id) || 'Membru GoldLegacy' })) });
    }

    if (req.method === 'POST' && pathname === '/api/admin/leave-requests/decision') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      const status = String(body.status || '');
      const reviewerNote = String(body.reviewerNote || '').trim().slice(0, 800);
      if (!UUID_RE.test(id) || !['approved', 'rejected'].includes(status)) return sendJson(res, 400, { error: 'Cererea sau decizia nu este validă.' });
      const rows = await supabaseRest('staff_leave_requests', `select=id,user_id,discord_id,request_type,starts_at,ends_at,reason,status&id=eq.${encodeURIComponent(id)}&limit=1`);
      const request = rows?.[0];
      if (!request) return sendJson(res, 404, { error: 'Solicitarea nu a fost găsită.' });
      if (request.status !== 'pending') return sendJson(res, 409, { error: 'Această solicitare a fost deja soluționată.' });
      const reviewedAt = new Date().toISOString();
      await supabaseRest('staff_leave_requests', `id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { status, reviewer_note: reviewerNote, reviewed_by: manager.user.id, reviewed_at: reviewedAt } });
      let dmStatus = 'sent', dmError = null;
      try {
        const typeLabel = request.request_type === 'concediu' ? 'concediu' : 'învoire';
        const fmt = value => new Date(value).toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Bucharest' });
        const message = ['📋 **GoldLegacy — răspuns solicitare**', '', status === 'approved' ? '✅ **Solicitarea ta a fost ACCEPTATĂ.**' : '❌ **Solicitarea ta a fost RESPINSĂ.**', `**Tip:** ${typeLabel}`, `**Perioadă:** ${fmt(request.starts_at)} – ${fmt(request.ends_at)}`, reviewerNote ? `**Mesaj din partea Conducerii:** ${reviewerNote}` : '', '', 'GoldLegacy România Roleplay'].filter(Boolean).join('\n');
        await sendDiscordUserDm(request.discord_id, message);
      } catch (error) { dmStatus = 'failed'; dmError = error.message || 'Nu am putut trimite mesajul privat.'; }
      await supabaseRest('staff_leave_requests', `id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { notification_status: dmStatus, notification_error: dmError } });
      await writeAudit(manager.user.id, `staff.leave.${status}`, request.user_id, { requestId: id, requestType: request.request_type, dmStatus });
      return sendJson(res, 200, { ok: true, dmStatus, dmError });
    }

    if (req.method === 'GET' && pathname === '/api/admin/application-settings') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const data = await getStaffApplicationSettings();
      return sendJson(res, 200, { ok: true, ...publicStaffApplicationSettings(data), updatedAt: data.updatedAt || null });
    }

    if (req.method === 'POST' && pathname === '/api/admin/application-settings') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const body = await readJsonBody(req);
      const input = body.settings;
      if (!input || typeof input !== 'object' || Array.isArray(input)) {
        return sendJson(res, 400, { error: 'Setările aplicațiilor nu sunt valide.' });
      }
      const settings = {};
      for (const type of STAFF_APPLICATION_TYPES) {
        if (typeof input[type.key] !== 'boolean') {
          return sendJson(res, 400, { error: `Starea pentru ${type.label} trebuie să fie deschisă sau închisă.` });
        }
        settings[type.key] = input[type.key];
      }
      const now = new Date().toISOString();
      const rows = STAFF_APPLICATION_TYPES.map(type => ({
        application_type: type.key, is_open: settings[type.key], updated_at: now, updated_by: manager.user.id
      }));
      await supabaseRest('staff_application_settings', 'on_conflict=application_type', {
        method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: rows
      });
      await writeAudit(manager.user.id, 'staff.application_settings.update', null, { settings });
      return sendJson(res, 200, {
        ok: true, message: 'Starea aplicațiilor a fost actualizată.',
        ...publicStaffApplicationSettings({ settings, configured: true })
      });
    }

    if (req.method === 'GET' && pathname === '/api/admin/applications') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const [applications, profiles] = await Promise.all([
        supabaseRest('staff_applications', 'select=id,user_id,discord_id,application_type,status,payload,submitted_at,reviewed_at,reviewer_note,candidate_message,notification_status,notification_error,notification_sent_at,notification_log_status,notification_log_error&order=submitted_at.desc&limit=250'),
        supabaseRest('profiles', 'select=id,username,avatar_url,discord_id&limit=1000')
      ]);
      const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
      const items = (applications || []).map(item => {
        const profile = profileMap.get(item.user_id) || {};
        return {
          id: String(item.id), userId: item.user_id,
          username: profile.username || 'Membru GoldLegacy', avatarUrl: profile.avatar_url || null,
          discordId: item.discord_id || profile.discord_id || null,
          applicationType: item.application_type,
          applicationTypeLabel: APPLICATION_TYPE_BY_KEY.get(item.application_type)?.label || item.application_type,
          status: item.status, payload: item.payload || {}, submittedAt: item.submitted_at,
          reviewedAt: item.reviewed_at, reviewerNote: item.reviewer_note || '',
          candidateMessage: item.candidate_message || '',
          notificationStatus: item.notification_status || 'not_sent',
          notificationError: item.notification_error || null,
          notificationSentAt: item.notification_sent_at || null,
          notificationLogStatus: item.notification_log_status || 'not_sent',
          notificationLogError: item.notification_log_error || null
        };
      });
      return sendJson(res, 200, {
        ok: true, items,
        stats: {
          total: items.length,
          pending: items.filter(item => item.status === 'pending').length,
          approved: items.filter(item => item.status === 'approved').length,
          rejected: items.filter(item => item.status === 'rejected').length
        }
      });
    }

    if (req.method === 'POST' && pathname === '/api/admin/applications/update') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      const status = String(body.status || '');
      const reviewerNote = String(body.reviewerNote || '').trim().slice(0, 1000);
      const candidateMessage = String(body.candidateMessage || '').trim().slice(0, 900);
      if (!/^\d{1,20}$/.test(id)) return sendJson(res, 400, { error: 'ID-ul aplicației nu este valid.' });
      if (!['approved', 'rejected'].includes(status)) return sendJson(res, 400, { error: 'Alege acceptare sau respingere.' });
      const rows = await supabaseRest('staff_applications', `select=id,user_id,discord_id,application_type,status,payload&id=eq.${encodeURIComponent(id)}&limit=1`);
      const application = rows?.[0];
      if (!application) return sendJson(res, 404, { error: 'Aplicația nu a fost găsită.' });
      if (application.status !== 'pending') return sendJson(res, 409, { error: 'Această aplicație a fost deja soluționată.' });

      // Acceptarea unei aplicații NU acordă automat un grad sau acces Staff pe site.
      // Candidatul primește doar verdictul și instrucțiunile pentru testare; gradul real
      // este recunoscut după atribuirea rolului corespunzător în Discord sau printr-o
      // decizie separată, explicită, în Management Staff.
      const assignedGrade = null;

      const reviewedAt = new Date().toISOString();
      await supabaseRest('staff_applications', `id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH', prefer: 'return=minimal',
        body: {
          status, reviewer_note: reviewerNote, candidate_message: candidateMessage,
          reviewed_by: manager.user.id, reviewed_at: reviewedAt,
          notification_status: 'pending', notification_error: null,
          notification_log_status: 'pending', notification_log_error: null
        }
      });

      const profile = await getProfile(application.user_id).catch(() => null);
      const meta = manager.user.user_metadata || {};
      const reviewerName = manager.access?.profile?.username || meta.global_name || meta.full_name || meta.name || 'Conducere';
      const notification = await sendApplicationDecisionNotifications({
        application, status, candidateMessage,
        username: profile?.username || 'Membru GoldLegacy', reviewerName, sendLog: true
      });
      const notificationSentAt = notification.dmStatus === 'sent' ? new Date().toISOString() : null;
      await supabaseRest('staff_applications', `id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH', prefer: 'return=minimal',
        body: {
          notification_status: notification.dmStatus,
          notification_error: notification.dmError,
          notification_sent_at: notificationSentAt,
          notification_log_status: notification.logStatus,
          notification_log_error: notification.logError
        }
      });
      await writeAudit(manager.user.id, 'staff.application.review', application.user_id, {
        applicationId: id, applicationType: application.application_type, status,
        assignedGrade, reviewerNote, candidateMessage,
        discordDmStatus: notification.dmStatus, discordLogStatus: notification.logStatus
      });
      return sendJson(res, 200, {
        ok: true, status, assignedGrade, gradeLabel: assignedGrade ? gradeLabel(assignedGrade) : null,
        notification: {
          dmStatus: notification.dmStatus, dmError: notification.dmError,
          logStatus: notification.logStatus, logError: notification.logError,
          sentAt: notificationSentAt
        }
      });
    }

    if (req.method === 'POST' && pathname === '/api/admin/applications/notify') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      if (!/^\d{1,20}$/.test(id)) return sendJson(res, 400, { error: 'ID-ul aplicației nu este valid.' });
      const rows = await supabaseRest('staff_applications', `select=id,user_id,discord_id,application_type,status,payload,candidate_message,notification_status,notification_log_status&id=eq.${encodeURIComponent(id)}&limit=1`);
      const application = rows?.[0];
      if (!application) return sendJson(res, 404, { error: 'Aplicația nu a fost găsită.' });
      if (application.status === 'pending') return sendJson(res, 409, { error: 'Mai întâi trebuie să soluționezi aplicația.' });
      if (application.notification_status === 'sent') return sendJson(res, 409, { error: 'Mesajul privat a fost deja trimis cu succes.' });

      const profile = await getProfile(application.user_id).catch(() => null);
      const meta = manager.user.user_metadata || {};
      const reviewerName = manager.access?.profile?.username || meta.global_name || meta.full_name || meta.name || 'Conducere';
      const notification = await sendApplicationDecisionNotifications({
        application, status: application.status, candidateMessage: application.candidate_message || '',
        username: profile?.username || 'Membru GoldLegacy', reviewerName,
        sendLog: application.notification_log_status !== 'sent'
      });
      const notificationSentAt = notification.dmStatus === 'sent' ? new Date().toISOString() : null;
      await supabaseRest('staff_applications', `id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH', prefer: 'return=minimal',
        body: {
          notification_status: notification.dmStatus,
          notification_error: notification.dmError,
          notification_sent_at: notificationSentAt,
          notification_log_status: notification.logStatus,
          notification_log_error: notification.logError
        }
      });
      await writeAudit(manager.user.id, 'staff.application.notification.retry', application.user_id, {
        applicationId: id, discordDmStatus: notification.dmStatus, discordLogStatus: notification.logStatus
      });
      return sendJson(res, 200, {
        ok: true,
        notification: {
          dmStatus: notification.dmStatus, dmError: notification.dmError,
          logStatus: notification.logStatus, logError: notification.logError,
          sentAt: notificationSentAt
        }
      });
    }

    if (req.method === 'GET' && pathname === '/api/admin/activity') {
      const context = await getAuthedContext(req);
      if (context.error) return sendJson(res, context.status || 401, { error: context.error });
      if (!context.access.allowed) return sendJson(res, 403, { error: 'Nu ai acces la panoul administrativ.' });
      const isManager = context.access.role === 'conducere';
      const query = isManager
        ? 'select=id,actor_id,action,target_user_id,details,created_at&order=created_at.desc&limit=60'
        : `select=id,actor_id,action,target_user_id,details,created_at&actor_id=eq.${encodeURIComponent(context.user.id)}&order=created_at.desc&limit=30`;
      const logs = await supabaseRest('admin_audit_log', query);
      const profiles = await supabaseRest('profiles', 'select=id,username&limit=500');
      const names = new Map((profiles || []).map(profile => [profile.id, profile.username || 'Membru']));
      return sendJson(res, 200, {
        ok: true,
        items: (logs || []).map(log => ({
          id: log.id, actor: names.get(log.actor_id) || 'Membru', action: log.action,
          target: names.get(log.target_user_id) || null, details: log.details || {}, createdAt: log.created_at
        }))
      });
    }

    return sendJson(res, 404, { error: 'Endpoint inexistent.' });
  } catch (error) {
    console.error('Admin API error:', error);
    const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 500;
    return sendJson(res, status, { error: error.message || 'A apărut o eroare internă.' });
  }
}


async function handleStaffApi(req, res, pathname) {
  try {
    const verified = await verifyUser(req);
    if (verified.error) return sendJson(res, verified.status || 401, { error: verified.error });
    const user = verified.user;

    if (req.method === 'GET' && pathname === '/api/staff/leave-requests/mine') {
      const rows = await supabaseRest('staff_leave_requests', `select=id,request_type,starts_at,ends_at,reason,status,reviewer_note,submitted_at,reviewed_at,notification_status&user_id=eq.${encodeURIComponent(user.id)}&order=submitted_at.desc&limit=30`);
      return sendJson(res, 200, { ok: true, items: rows || [] });
    }

    if (req.method === 'POST' && pathname === '/api/staff/leave-requests') {
      const accessContext = await getAuthedContext(req);
      if (accessContext.error) return sendJson(res, accessContext.status || 401, { error: accessContext.error });
      if (!accessContext.access.allowed || !['staff', 'conducere'].includes(accessContext.access.role)) return sendJson(res, 403, { error: 'Doar membrii Staff pot trimite solicitări de concediu sau învoire.' });
      const body = await readJsonBody(req);
      const requestType = String(body.requestType || '');
      const startsAt = new Date(body.startsAt);
      const endsAt = new Date(body.endsAt);
      const reason = String(body.reason || '').trim().slice(0, 1000);
      if (!['concediu', 'invoire'].includes(requestType) || !Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt || !reason) return sendJson(res, 400, { error: 'Completează corect tipul, perioada și motivul solicitării.' });
      if (startsAt.getTime() < Date.now() - 86400000 || endsAt.getTime() - startsAt.getTime() > 45 * 86400000) return sendJson(res, 400, { error: 'Perioada trebuie să fie viitoare și nu poate depăși 45 de zile.' });
      const profileRows = await supabaseRest('profiles', `select=id,username,discord_id&id=eq.${encodeURIComponent(user.id)}&limit=1`);
      const profile = profileRows?.[0];
      const discordId = String(accessContext.access.discordId || profile?.discord_id || '').trim();
      if (!/^\d{15,25}$/.test(discordId)) return sendJson(res, 400, { error: 'Conectează contul Discord la profil înainte să trimiți o solicitare.' });
      const pending = await supabaseRest('staff_leave_requests', `select=id&user_id=eq.${encodeURIComponent(user.id)}&status=eq.pending&limit=1`);
      if (pending?.length) return sendJson(res, 409, { error: 'Ai deja o solicitare în așteptare.' });
      const created = await supabaseRest('staff_leave_requests', '', { method: 'POST', prefer: 'return=representation', body: { user_id: user.id, discord_id: discordId, request_type: requestType, starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(), reason, status: 'pending' } });
      await writeAudit(user.id, 'staff.leave.submit', null, { requestType, requestId: created?.[0]?.id || null });
      return sendJson(res, 201, { ok: true, id: created?.[0]?.id || null });
    }

    if (req.method === 'GET' && pathname === '/api/staff/applications/mine') {
      const rows = await supabaseRest('staff_applications', `select=id,application_type,status,payload,submitted_at,reviewed_at,reviewer_note&user_id=eq.${encodeURIComponent(user.id)}&order=submitted_at.desc&limit=5`);
      const latest = rows?.[0] || null;
      return sendJson(res, 200, {
        ok: true,
        latest: latest ? {
          id: String(latest.id), applicationType: latest.application_type,
          applicationTypeLabel: APPLICATION_TYPE_BY_KEY.get(latest.application_type)?.label || latest.application_type,
          status: latest.status, submittedAt: latest.submitted_at,
          reviewedAt: latest.reviewed_at, reviewerNote: latest.reviewer_note || ''
        } : null
      });
    }

    if (req.method === 'POST' && pathname === '/api/staff/applications') {
      const body = await readJsonBody(req, 12_000);
      const applicationType = String(body.applicationType || '');
      const payload = body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload) ? body.payload : {};
      const applicationDefinition = APPLICATION_TYPE_BY_KEY.get(applicationType);
      if (!applicationDefinition) return sendJson(res, 400, { error: 'Tipul aplicației nu este valid.' });
      const applicationSettings = await getStaffApplicationSettings();
      if (applicationSettings.settings[applicationType] !== true) {
        return sendJson(res, 403, { error: `Înscrierile pentru ${applicationDefinition.label} sunt momentan închise de Conducere.` });
      }

      const profile = await getProfile(user.id).catch(() => null);
      const identity = Array.isArray(user.identities) ? user.identities.find(item => item.provider === 'discord') : null;
      const identityData = identity?.identity_data || {};
      const discordId = String(identityData.sub || identityData.id || identity?.id || user.user_metadata?.provider_id || profile?.discord_id || '').trim();
      if (!discordId) return sendJson(res, 400, { error: 'Nu am putut verifica identitatea Discord. Reconectează-te prin Discord și încearcă din nou.' });

      const clean = value => String(value || '').trim();
      const limited = (value, max) => clean(value).slice(0, max);
      let storedPayload;
      if (applicationType !== 'reentry') {
        const rawHours = clean(payload.playedHours);
        const hours = rawHours === '' ? null : Number(rawHours);
        const age = Number(payload.age);
        const requiredAnswers = { helper: 8, helper_advanced: 12, moderator: 15 }[applicationType];
        const answers = Array.isArray(payload.answers) ? payload.answers.slice(0, 20).map((entry, index) => ({
          question: limited(entry?.question, 300), answer: limited(entry?.answer, 1800)
        })) : [];
        if (!Number.isInteger(age) || age < 14 || age > 99) return sendJson(res, 400, { error: 'Introdu o vârstă validă (minimum 14 ani).' });
        if (applicationType === 'helper' && (!Number.isInteger(hours) || hours < 20 || hours > 10000)) {
          return sendJson(res, 400, { error: 'Pentru aplicația Helper ai nevoie de minimum 20 de ore jucate pe server.' });
        }
        if (hours !== null && (!Number.isInteger(hours) || hours < 0 || hours > 10000)) {
          return sendJson(res, 400, { error: 'Numărul orelor jucate nu este valid.' });
        }
        if (answers.length !== requiredAnswers || answers.some(entry => entry.question.length < 8 || entry.answer.length < 20)) {
          return sendJson(res, 400, { error: 'Completează toate întrebările aplicației. Fiecare răspuns trebuie să aibă minimum 20 de caractere.' });
        }
        storedPayload = {
          age, playedHours: hours,
          experience: limited(payload.experience, 100),
          availability: limited(payload.availability, 80),
          answers
        };
      } else {
        const previousGrade = clean(payload.previousGrade);
        const formerPeriod = limited(payload.formerPeriod, 120);
        const reason = limited(payload.reason, 1600);
        const evidence = Array.isArray(payload.evidence) ? payload.evidence.map(value => clean(value)).filter(Boolean).slice(0, 3) : [];
        const allowedPreviousGrades = new Set(STAFF_GRADES.filter(grade => grade.group === 'staff').map(grade => grade.label));
        if (!allowedPreviousGrades.has(previousGrade)) return sendJson(res, 400, { error: 'Selectează un grad Staff valid pentru reintrare.' });
        if (!formerPeriod) return sendJson(res, 400, { error: 'Completează perioada în care ai făcut parte din echipă.' });
        if (reason.length < 40) return sendJson(res, 400, { error: 'Motivul reintrării trebuie să conțină cel puțin 40 de caractere.' });
        if (evidence.length < 1) return sendJson(res, 400, { error: 'Adaugă cel puțin o dovadă pentru reintrare.' });
        for (const link of evidence) {
          let parsed;
          try { parsed = new URL(link); } catch { return sendJson(res, 400, { error: 'Unul dintre linkurile dovezilor nu este valid.' }); }
          if (!['http:', 'https:'].includes(parsed.protocol)) return sendJson(res, 400, { error: 'Dovezile trebuie să folosească linkuri HTTP sau HTTPS.' });
        }
        storedPayload = { previousGrade, formerPeriod, reason, evidence };
      }

      const pending = await supabaseRest('staff_applications', `select=id&user_id=eq.${encodeURIComponent(user.id)}&status=eq.pending&limit=1`);
      if (pending?.length) return sendJson(res, 409, { error: 'Ai deja o aplicație în așteptare. Așteaptă soluționarea ei înainte să trimiți alta.' });

      const meta = user.user_metadata || {};
      await supabaseRest('profiles', 'on_conflict=id', {
        method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
        body: {
          id: user.id,
          username: meta.global_name || meta.full_name || meta.name || meta.preferred_username || profile?.username || 'Membru GoldLegacy',
          avatar_url: meta.avatar_url || profile?.avatar_url || null,
          discord_id: discordId
        }
      });

      let created;
      try {
        created = await supabaseRest('staff_applications', '', {
          method: 'POST', prefer: 'return=representation',
          body: { user_id: user.id, discord_id: discordId, application_type: applicationType, payload: storedPayload, status: 'pending' }
        });
      } catch (error) {
        if (error.status === 409 || /unique|duplicate/i.test(error.message)) return sendJson(res, 409, { error: 'Ai deja o aplicație în așteptare. Așteaptă soluționarea ei înainte să trimiți alta.' });
        throw error;
      }
      await writeAudit(user.id, 'staff.application.submit', null, { applicationType, applicationId: created?.[0]?.id || null });
      return sendJson(res, 201, { ok: true, id: String(created?.[0]?.id || ''), status: 'pending' });
    }

    return sendJson(res, 404, { error: 'Endpoint Staff inexistent.' });
  } catch (error) {
    console.error('Staff API error:', error);
    const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 500;
    return sendJson(res, status, { error: error.message || 'A apărut o eroare internă.' });
  }
}


// GoldLegacy MEDIA TEAM — accesul este verificat server-side folosind rolul Discord dedicat.
function parseMediaChannelUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return null;
  let url;
  try { url = new URL(value); } catch { throw new Error('Linkul canalului nu este valid. Folosește un URL complet, cu https://.'); }
  if (url.protocol !== 'https:') throw new Error('Linkurile trebuie să folosească HTTPS.');
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const path = url.pathname.replace(/\/+$/, '');
  if (['youtube.com', 'm.youtube.com'].includes(host) && (/^\/@[a-z0-9._-]+$/i.test(path) || /^\/channel\/UC[a-zA-Z0-9_-]{10,}$/.test(path) || /^\/(c|user)\/[a-z0-9._-]+$/i.test(path))) {
    return { platform: 'youtube', url: `https://www.youtube.com${path}` };
  }
  if (host === 'twitch.tv' && /^\/[a-z0-9_]{2,25}$/i.test(path)) {
    return { platform: 'twitch', url: `https://www.twitch.tv${path.toLowerCase()}` };
  }
  if (host === 'tiktok.com' && /^\/@[a-z0-9._-]+$/i.test(path)) {
    return { platform: 'tiktok', url: `https://www.tiktok.com${path}` };
  }
  if (host === 'kick.com' && /^\/[a-z0-9_-]{2,30}$/i.test(path)) {
    return { platform: 'kick', url: `https://kick.com${path.toLowerCase()}` };
  }
  throw new Error('Linkul canalului trebuie să fie un canal YouTube, Twitch, TikTok sau Kick.');
}

const TIKTOK_VIDEO_HOSTS = new Set(['tiktok.com', 'www.tiktok.com', 'm.tiktok.com']);
const TIKTOK_SHORT_HOSTS = new Set(['vm.tiktok.com', 'vt.tiktok.com']);

function parseTikTokCanonicalVideo(candidate) {
  let url;
  try { url = new URL(candidate); } catch { return null; }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== 'https:' || !TIKTOK_VIDEO_HOSTS.has(host)) return null;
  const match = url.pathname.match(/^\/@[a-zA-Z0-9._-]+\/video\/(\d+)/);
  if (!match) return null;
  return {
    platform: 'tiktok', embedType: 'tiktok', embedId: match[1],
    canonicalUrl: `https://www.tiktok.com${url.pathname}`, thumbnailUrl: null
  };
}

function readLimitedResponseText(response, maxBytes = 256 * 1024) {
  return new Promise(async resolve => {
    const reader = response.body?.getReader?.();
    if (!reader) return resolve('');
    const chunks = [];
    let size = 0;
    try {
      while (size < maxBytes) {
        const { done, value } = await reader.read();
        if (done) break;
        const remaining = maxBytes - size;
        const chunk = value.subarray(0, remaining);
        chunks.push(chunk);
        size += chunk.byteLength;
        if (value.byteLength > remaining) break;
      }
    } catch { /* TikTok poate închide stream-ul după redirect sau după limita citită. */ }
    try { await reader.cancel(); } catch {}
    const merged = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
    resolve(new TextDecoder().decode(merged));
  });
}

function extractTikTokCanonicalFromHtml(html) {
  const tags = String(html || '').match(/<(?:link|meta)\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const lower = tag.toLowerCase();
    const isCanonicalLink = lower.startsWith('<link') && /\brel\s*=\s*[\"']canonical[\"']/i.test(tag);
    const isOpenGraphUrl = lower.startsWith('<meta') && /\b(?:property|name)\s*=\s*[\"'](?:og:url|twitter:url)[\"']/i.test(tag);
    if (!isCanonicalLink && !isOpenGraphUrl) continue;
    const attribute = isCanonicalLink ? 'href' : 'content';
    const match = tag.match(new RegExp(`\\b${attribute}\\s*=\\s*[\"']([^\"']+)`, 'i'));
    if (match?.[1]) {
      const value = match[1].replace(/&amp;/g, '&').replace(/\\\//g, '/');
      const parsed = parseTikTokCanonicalVideo(value);
      if (parsed) return parsed;
    }
  }
  return null;
}

async function resolveTikTokShortUrl(shortUrl) {
  let current = new URL(shortUrl.toString());
  for (let hop = 0; hop <= 6; hop++) {
    if (current.protocol !== 'https:' || !TIKTOK_SHORT_HOSTS.has(current.hostname.toLowerCase()) && !TIKTOK_VIDEO_HOSTS.has(current.hostname.toLowerCase())) {
      throw new Error('Linkul scurt TikTok a redirecționat către o adresă nepermisă. Folosește linkul direct al videoclipului.');
    }

    const direct = parseTikTokCanonicalVideo(current.href);
    if (direct) return direct;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    let response;
    try {
      response = await fetch(current.href, {
        method: 'GET', redirect: 'manual', signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; GoldLegacyMediaBot/1.0)',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Range': 'bytes=0-262143'
        }
      });
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('TikTok nu a răspuns în timp util. Încearcă linkul direct al videoclipului.');
      throw new Error('Nu am putut deschide linkul scurt TikTok. Încearcă să copiezi linkul direct al videoclipului.');
    } finally { clearTimeout(timeout); }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      try { await response.body?.cancel(); } catch {}
      if (!location) throw new Error('TikTok a trimis o redirecționare fără destinație.');
      let next;
      try { next = new URL(location, current); } catch { throw new Error('TikTok a returnat un link de redirecționare invalid.'); }
      const nextHost = next.hostname.toLowerCase();
      if (next.protocol !== 'https:' || (!TIKTOK_SHORT_HOSTS.has(nextHost) && !TIKTOK_VIDEO_HOSTS.has(nextHost))) {
        throw new Error('Linkul TikTok redirecționează în afara domeniilor TikTok. Folosește linkul direct al videoclipului.');
      }
      current = next;
      continue;
    }

    if (!response.ok) {
      try { await response.body?.cancel(); } catch {}
      throw new Error(`TikTok nu a putut deschide linkul scurt (HTTP ${response.status}). Încearcă linkul direct al videoclipului.`);
    }

    const html = await readLimitedResponseText(response);
    const canonical = extractTikTokCanonicalFromHtml(html);
    if (canonical) return canonical;
    const finalUrl = parseTikTokCanonicalVideo(current.href);
    if (finalUrl) return finalUrl;
    throw new Error('Am recunoscut TikTok, dar nu am putut identifica videoclipul din linkul scurt. Deschide clipul în TikTok și folosește Distribuie → Copiază linkul.');
  }
  throw new Error('Linkul scurt TikTok are prea multe redirecționări. Folosește linkul direct al videoclipului.');
}

async function parseMediaVideoUrl(raw) {
  const value = String(raw || '').trim();
  let url;
  try { url = new URL(value); } catch { throw new Error('Introdu un link complet către videoclip sau clip.'); }
  if (url.protocol !== 'https:') throw new Error('Linkul videoclipului trebuie să folosească HTTPS.');
  let host = url.hostname.toLowerCase().replace(/^www\./, '');
  const path = url.pathname;
  let match;

  if (['youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) {
    let id = '';
    if (host === 'youtu.be') id = path.split('/').filter(Boolean)[0] || '';
    else id = url.searchParams.get('v') || (path.match(/^\/(?:shorts|embed|live)\/([a-zA-Z0-9_-]{11})/) || [])[1] || '';
    if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) throw new Error('Nu am recunoscut videoclipul YouTube. Folosește linkul direct al videoclipului sau Short-ului.');
    return { platform: 'youtube', embedType: 'youtube', embedId: id, canonicalUrl: `https://www.youtube.com/watch?v=${id}`, thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
  }

  if (host === 'clips.twitch.tv' || host === 'twitch.tv') {
    match = host === 'clips.twitch.tv' ? path.match(/^\/([a-zA-Z0-9_-]+)/) : path.match(/^\/(?:[a-zA-Z0-9_]+\/clip\/|clip\/)([a-zA-Z0-9_-]+)/);
    if (match) return { platform: 'twitch', embedType: 'twitch_clip', embedId: match[1], canonicalUrl: `https://clips.twitch.tv/${match[1]}`, thumbnailUrl: null };
    match = host === 'twitch.tv' ? path.match(/^\/videos\/(\d+)/) : null;
    if (match) return { platform: 'twitch', embedType: 'twitch_video', embedId: match[1], canonicalUrl: `https://www.twitch.tv/videos/${match[1]}`, thumbnailUrl: null };
    throw new Error('Pentru Twitch adaugă linkul unui clip sau VOD, nu doar linkul canalului.');
  }

  if (TIKTOK_SHORT_HOSTS.has(host)) return await resolveTikTokShortUrl(url);
  if (TIKTOK_VIDEO_HOSTS.has(host)) {
    const tiktok = parseTikTokCanonicalVideo(url.href);
    if (tiktok) return tiktok;
    throw new Error('Pentru TikTok adaugă linkul direct al unui videoclip, nu linkul profilului.');
  }

  if (host === 'kick.com') {
    match = path.match(/^\/([a-zA-Z0-9_-]+)\/videos\/([a-zA-Z0-9_-]+)/i);
    if (match) return { platform: 'kick', embedType: 'external', embedId: match[2], canonicalUrl: `https://kick.com/${match[1]}/videos/${match[2]}`, thumbnailUrl: null };
    throw new Error('Pentru Kick adaugă linkul direct al unui VOD/clip. Linkul canalului poate fi salvat separat la profil.');
  }

  throw new Error('Platformă neacceptată. Sunt acceptate YouTube, Twitch, TikTok și Kick.');
}

async function getMediaTeamContext(req) {
  const verified = await verifyUser(req);
  if (verified.error) return verified;
  const profile = await getProfile(verified.user.id).catch(() => null);
  const discordId = getDiscordId(verified.user, profile);
  if (!discordId) return { error: 'Nu am putut identifica ID-ul Discord al contului. Reconectează-te cu Discord.', status: 401 };
  const member = await fetchDiscordMember(discordId, defaultGradeRoleMap());
  if (!member.configured) return { error: 'Conectarea botului Discord nu este configurată pe server.', status: 503 };
  if (member.error) return { error: member.error, status: 503 };
  if (!member.inGuild) return { error: 'Contul tău nu este membru al serverului Discord GoldLegacy.', status: 403 };
  if (!member.roles.includes(MEDIA_TEAM_ROLE_ID)) return { error: 'Portalul este disponibil doar membrilor cu rolul Media Team.', status: 403 };
  const meta = verified.user.user_metadata || {};
  return {
    user: verified.user,
    token: verified.token,
    discordId,
    displayName: String(profile?.username || meta.global_name || meta.full_name || meta.name || 'Creator GoldLegacy').slice(0, 80),
    avatarUrl: (() => { const candidate = String(profile?.avatar_url || meta.avatar_url || '').slice(0, 500); return /^https:\/\//i.test(candidate) ? candidate : ''; })(),
    profile
  };
}

async function handleMediaApi(req, res, pathname) {
  try {
    const context = await getMediaTeamContext(req);
    if (context.error) return sendJson(res, context.status || 401, { error: context.error });

    if (req.method === 'GET' && pathname === '/api/media/me') {
      const creators = await supabaseRest('GoldLegacy_media_creators', `select=platform,channel_url,updated_at&user_id=eq.${encodeURIComponent(context.user.id)}&limit=1`).catch(() => []);
      const posts = await supabaseRest('GoldLegacy_media_posts', `select=id,platform,title,description,video_url,embed_type,embed_id,created_at&user_id=eq.${encodeURIComponent(context.user.id)}&order=created_at.desc&limit=30`).catch(() => []);
      return sendJson(res, 200, { ok: true, user: { discordId: context.discordId, displayName: context.displayName, avatarUrl: context.avatarUrl }, creator: creators?.[0] || null, posts: posts || [] });
    }

    if (req.method === 'POST' && pathname === '/api/media/profile') {
      const body = await readJsonBody(req, 5000);
      const parsed = parseMediaChannelUrl(body.channelUrl);
      await supabaseRest('GoldLegacy_media_creators', 'on_conflict=user_id', {
        method: 'POST', prefer: 'resolution=merge-duplicates,return=representation',
        body: {
          user_id: context.user.id, discord_id: context.discordId,
          display_name: context.displayName, avatar_url: context.avatarUrl || null,
          platform: parsed.platform, channel_url: parsed.url, updated_at: new Date().toISOString()
        }
      });
      return sendJson(res, 200, { ok: true, message: 'Canalul a fost conectat la profilul tău Media Team.', platform: parsed.platform, channelUrl: parsed.url });
    }

    if (req.method === 'POST' && pathname === '/api/media/posts') {
      const body = await readJsonBody(req, 10_000);
      const parsed = await parseMediaVideoUrl(body.videoUrl);
      const title = String(body.title || '').trim().slice(0, 120) || `${context.displayName} · ${parsed.platform.toUpperCase()}`;
      const description = String(body.description || '').trim().slice(0, 700);
      let creator = null;
      if (String(body.channelUrl || '').trim()) creator = parseMediaChannelUrl(body.channelUrl);
      if (creator) {
        await supabaseRest('GoldLegacy_media_creators', 'on_conflict=user_id', {
          method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
          body: {
            user_id: context.user.id, discord_id: context.discordId,
            display_name: context.displayName, avatar_url: context.avatarUrl || null,
            platform: creator.platform, channel_url: creator.url, updated_at: new Date().toISOString()
          }
        });
      } else {
        await supabaseRest('GoldLegacy_media_creators', 'on_conflict=user_id', {
          method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
          body: {
            user_id: context.user.id, discord_id: context.discordId,
            display_name: context.displayName, avatar_url: context.avatarUrl || null,
            updated_at: new Date().toISOString()
          }
        });
      }
      const rows = await supabaseRest('GoldLegacy_media_posts', '', {
        method: 'POST', prefer: 'return=representation',
        body: [{
          user_id: context.user.id, discord_id: context.discordId,
          display_name: context.displayName, avatar_url: context.avatarUrl || null,
          platform: parsed.platform, title, description,
          video_url: parsed.canonicalUrl, embed_type: parsed.embedType,
          embed_id: parsed.embedId, thumbnail_url: parsed.thumbnailUrl || null,
          is_published: true
        }]
      });
      return sendJson(res, 201, { ok: true, post: rows?.[0] || null, message: 'Clipul a fost publicat pe pagina Media GoldLegacy.' });
    }

    const deleteMatch = pathname.match(/^\/api\/media\/posts\/([0-9a-f-]{36})$/i);
    if (req.method === 'DELETE' && deleteMatch) {
      await supabaseRest('GoldLegacy_media_posts', `id=eq.${encodeURIComponent(deleteMatch[1])}&user_id=eq.${encodeURIComponent(context.user.id)}`, { method: 'DELETE', prefer: 'return=minimal' });
      return sendJson(res, 200, { ok: true, message: 'Clipul a fost eliminat din pagina Media.' });
    }
    return sendJson(res, 404, { error: 'Ruta Media nu există.' });
  } catch (error) {
    console.error('Media Team API:', error.message);
    const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 500;
    return sendJson(res, status, { error: error.message || 'Nu am putut procesa solicitarea Media Team.' });
  }
}

async function handlePublicMediaApi(res) {
  try {
    const [postRows, creatorRows] = await Promise.all([
      supabaseRest('GoldLegacy_media_posts', 'select=id,discord_id,display_name,avatar_url,platform,title,description,video_url,embed_type,embed_id,thumbnail_url,created_at&is_published=eq.true&order=created_at.desc&limit=100'),
      supabaseRest('GoldLegacy_media_creators', 'select=discord_id,display_name,avatar_url,platform,channel_url,updated_at&order=updated_at.desc&limit=300')
    ]);
    const creatorByDiscord = new Map((creatorRows || []).map(row => [String(row.discord_id), row]));
    const posts = (postRows || []).map(row => ({
      id: row.id, discordId: row.discord_id, displayName: row.display_name || 'Creator GoldLegacy',
      avatarUrl: row.avatar_url || null, platform: row.platform, title: row.title,
      description: row.description || '', videoUrl: row.video_url,
      embedType: row.embed_type, embedId: row.embed_id, thumbnailUrl: row.thumbnail_url || null,
      createdAt: row.created_at, channelUrl: creatorByDiscord.get(String(row.discord_id))?.channel_url || null
    }));
    const creatorsMap = new Map();
    for (const creator of creatorRows || []) creatorsMap.set(String(creator.discord_id), creator);
    for (const post of posts) {
      if (!creatorsMap.has(post.discordId)) creatorsMap.set(post.discordId, {
        discord_id: post.discordId, display_name: post.displayName, avatar_url: post.avatarUrl,
        platform: post.platform, channel_url: null
      });
    }
    const creators = [...creatorsMap.values()].map(row => ({
      discordId: row.discord_id, displayName: row.display_name || 'Creator GoldLegacy',
      avatarUrl: row.avatar_url || null, platform: row.platform || 'youtube', channelUrl: row.channel_url || null,
      clips: posts.filter(post => post.discordId === String(row.discord_id)).length,
      weeklyClips: posts.filter(post => post.discordId === String(row.discord_id) && Date.now() - new Date(post.createdAt).getTime() <= 7 * 86400000).length
    })).sort((a, b) => b.weeklyClips - a.weeklyClips || b.clips - a.clips || a.displayName.localeCompare(b.displayName, 'ro'));
    const weekStart = Date.now() - 7 * 86400000;
    return sendJson(res, 200, {
      ok: true, posts, creators,
      stats: {
        clips: posts.length,
        clipsThisWeek: posts.filter(post => new Date(post.createdAt).getTime() >= weekStart).length,
        creators: creators.length,
        platforms: new Set(posts.map(post => post.platform)).size
      }
    });
  } catch (error) {
    console.error('Public Media feed:', error.message);
    return sendJson(res, 200, { ok: true, posts: [], creators: [], stats: { clips: 0, clipsThisWeek: 0, creators: 0, platforms: 0 }, warning: 'Pagina Media nu este configurată încă. Rulează migrarea SQL.' });
  }
}

async function handleRequest(req, res) {
  const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
  if (req.method === 'GET' && pathname === '/api/public/media') return handlePublicMediaApi(res);
  if (pathname.startsWith('/api/media/')) return handleMediaApi(req, res, pathname);
  if (req.method === 'GET' && pathname === '/api/public/staff-application-settings') {
    const data = await getStaffApplicationSettings();
    return sendJson(res, 200, { ok: true, ...publicStaffApplicationSettings(data) });
  }
  if (req.method === 'GET' && pathname === '/api/public/events') {
    // Sincronizarea este throttled: automat la cel mult un minut, fără a încetini fiecare vizită.
    try { await syncDiscordEvents(false); }
    catch (error) { console.error('Sincronizare automată evenimente Discord:', error.message); }
    try {
      const now = new Date().toISOString();
      const rows = await supabaseRest('GoldLegacy_discord_events', `select=discord_message_id,title,description,image_url,prizes,starts_at,expires_at,source_url&expires_at=gt.${encodeURIComponent(now)}&order=starts_at.asc&limit=60`);
      const current = new Date();
      const events = (rows || []).map(row => ({
        id: row.discord_message_id,
        title: row.title,
        description: row.description || '',
        imageUrl: row.image_url || null,
        prizes: Array.isArray(row.prizes) ? row.prizes : [],
        startsAt: row.starts_at,
        expiresAt: row.expires_at,
        status: new Date(row.starts_at).getTime() > current.getTime() ? 'active' : 'finished',
        sourceUrl: row.source_url || null
      }));
      events.sort((a, b) => {
        if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
        return a.status === 'active'
          ? new Date(a.startsAt) - new Date(b.startsAt)
          : new Date(b.startsAt) - new Date(a.startsAt);
      });
      return sendJson(res, 200, { ok: true, events, syncedAt: eventsSyncLastResult?.lastSyncedAt || null });
    } catch (error) {
      console.error('Nu am putut încărca evenimentele GoldLegacy:', error.message);
      return sendJson(res, 200, { ok: true, events: [], warning: 'Evenimentele nu sunt configurate încă.' });
    }
  }
  if (pathname.startsWith('/api/admin/')) return handleAdminApi(req, res, pathname);
  if (pathname.startsWith('/api/staff/')) return handleStaffApi(req, res, pathname);

  if (pathname === '/config.js') {
    const cfg = getConfig();
    res.writeHead(200, {
      'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    return res.end(`window.GoldLegacy_CONFIG = ${JSON.stringify({ supabaseUrl: cfg.supabaseUrl, supabaseAnonKey: cfg.anonKey })};`);
  }

  const routeAliases = { '/aplica': '/aplica.html', '/evenimente': '/evenimente.html', '/media': '/media.html' };
  const requested = pathname === '/' ? '/index.html' : (routeAliases[pathname] || pathname);
  const file = path.resolve(root, '.' + requested);
  if (!file.startsWith(root + path.sep) && file !== path.join(root, 'index.html')) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
      ...(pathname.startsWith('/admin') ? { 'Cache-Control': 'no-store' } : {})
    });
    res.end(data);
  });
}

http.createServer((req, res) => {
  handleRequest(req, res).catch(error => {
    console.error('Request error:', error);
    if (!res.headersSent) sendJson(res, 500, { error: 'Eroare internă.' });
    else res.end();
  });
}).listen(process.env.PORT || 3000, '0.0.0.0', () => {
  console.log('GoldLegacy site running');
  setTimeout(() => syncDiscordEvents(false).catch(error => console.error('Evenimente Discord:', error.message)), 12_000).unref?.();
  const eventsTimer = setInterval(() => syncDiscordEvents(false).catch(error => console.error('Evenimente Discord:', error.message)), EVENTS_SYNC_INTERVAL_MS);
  eventsTimer.unref?.();
});
