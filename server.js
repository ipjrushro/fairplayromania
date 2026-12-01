const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

// Ierarhia FairPlay, în ordinea comunicată de conducere.
// Primele 9 grade sunt Staff; Coordonator Staff și toate gradele deasupra sunt Conducere.
const STAFF_GRADES = [
  { key: 'staff_member', label: 'Staff Member', group: 'staff', rank: 10, defaultRoleId: '1576607753361690754' },
  { key: 'helper_in_teste', label: 'Helper în Teste', group: 'staff', rank: 20, defaultRoleId: '1292570139547406364' },
  { key: 'helper_avansat', label: 'Helper Avansat', group: 'staff', rank: 30, defaultRoleId: '1575623118037196951' },
  { key: 'moderator', label: 'Moderator', group: 'staff', rank: 40, defaultRoleId: '1292570139547406363' },
  { key: 'administrator', label: 'Administrator', group: 'staff', rank: 50, defaultRoleId: '1576699537052016760' },
  { key: 'head_of_staff', label: 'Head of Staff', group: 'staff', rank: 60, defaultRoleId: '1292570139547406362' },
  { key: 'owner_staff', label: 'Owner', group: 'staff', rank: 70, defaultRoleId: '1576174783849046127' },
  { key: 'manager_staff', label: 'Manager Staff', group: 'staff', rank: 80, defaultRoleId: '1576174951671664722' },
  { key: 'technical_support', label: 'Technical Support', group: 'staff', rank: 90, defaultRoleId: '1576174427761156188' },
  { key: 'coordonator_staff', label: 'Coordonator Staff', group: 'conducere', rank: 100, defaultRoleId: '1574540967145635861' },
  { key: 'coordinator_server', label: 'Coordinator Server', group: 'conducere', rank: 110, defaultRoleId: '1292570139555922077' },
  { key: 'co_fondator', label: 'Co-Fondator', group: 'conducere', rank: 120, defaultRoleId: '1292570139547406361' },
  { key: 'fondator', label: 'Fondator', group: 'conducere', rank: 130, defaultRoleId: '1576698629589049384' },
  { key: 'fondator_comunitate', label: 'Fondator Comunitate', group: 'conducere', rank: 140, defaultRoleId: '1292570139547406358' }
];
const GRADE_BY_KEY = new Map(STAFF_GRADES.map(grade => [grade.key, grade]));
const DEFAULT_GRADE_ROLE_MAP = Object.fromEntries(STAFF_GRADES.map(grade => [grade.key, grade.defaultRoleId]));
const ROLE_RANK = { none: 0, staff: 1, conducere: 2, owner: 3 };
// ID-urile de bootstrap acordă acces de recuperare la nivelul Coordonator Staff,
// fără să afișeze artificial gradul Fondator Comunitate.
const BOOTSTRAP_GRADE = 'coordonator_staff';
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
    bootstrapIds: (process.env.FAIRPLAY_BOOTSTRAP_DISCORD_IDS || '').split(',').map(x => x.trim()).filter(Boolean)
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

async function getAdminSettings() {
  try {
    const rows = await supabaseRest('fairplay_admin_settings', 'select=id,discord_role_map,updated_at,updated_by&id=eq.1&limit=1');
    if (rows?.[0]) return { roleMap: normalizeGradeRoleMap(rows[0].discord_role_map), updatedAt: rows[0].updated_at || null };
  } catch (error) {
    console.error('Nu am putut citi setările FairPlay; folosesc maparea inițială:', error.message);
  }
  return { roleMap: defaultGradeRoleMap(), updatedAt: null };
}

function getGrade(key) {
  return GRADE_BY_KEY.get(String(key || '')) || null;
}

function gradeForLegacyRole(role) {
  if (role === 'staff') return 'staff_member';
  if (role === 'conducere') return 'coordonator_staff';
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
  // minim de Conducere (Coordonator Staff), nu Fondator Comunitate.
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
    if (req.method === 'GET' && pathname === '/api/admin/me') {
      const context = await getAuthedContext(req);
      if (context.error) return sendJson(res, context.status || 401, { error: context.error });
      return sendJson(res, 200, {
        ok: true,
        user: {
          id: context.user.id,
          username: context.access.profile?.username || context.user.user_metadata?.full_name || context.user.user_metadata?.name || 'Membru FairPlay',
          avatarUrl: context.access.profile?.avatar_url || context.user.user_metadata?.avatar_url || null,
          discordId: context.access.discordId
        },
        access: publicAccess(context.access)
      });
    }

    if (req.method === 'GET' && pathname === '/api/admin/staff') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const [profiles, overrides, syncs, settings] = await Promise.all([
        supabaseRest('profiles', 'select=id,username,avatar_url,discord_id&order=username.asc&limit=500'),
        supabaseRest('staff_access', 'select=user_id,access_mode,site_role,site_grade,note,updated_at&limit=1000'),
        supabaseRest('discord_role_sync', 'select=user_id,discord_id,discord_roles,mapped_role,mapped_grade,in_guild,synced_at,last_error&limit=1000'),
        getAdminSettings()
      ]);
      const overrideById = new Map((overrides || []).map(row => [row.user_id, row]));
      const syncById = new Map((syncs || []).map(row => [row.user_id, row]));
      const cfg = getConfig();
      const items = (profiles || []).map(profile => {
        const override = overrideById.get(profile.id) || null;
        const sync = syncById.get(profile.id) || null;
        const mode = override?.access_mode || 'discord';
        let grade = null;
        let source = 'discord';
        if (mode === 'disabled') { grade = null; source = 'site'; }
        else if (mode === 'site') { grade = getGrade(override?.site_grade)?.key || gradeForLegacyRole(override?.site_role); source = 'site'; }
        else if (cfg.bootstrapIds.includes(String(profile.discord_id || ''))) { grade = BOOTSTRAP_GRADE; source = 'bootstrap'; }
        else { grade = legacySyncedGrade(sync); source = 'discord'; }
        const role = categoryForGrade(grade);
        return {
          id: profile.id, username: profile.username || 'Membru fără nume', avatarUrl: profile.avatar_url || null,
          discordId: profile.discord_id || sync?.discord_id || null,
          role, roleLabel: role === 'conducere' ? 'Conducere' : role === 'staff' ? 'Staff' : 'Fără acces',
          grade, gradeLabel: gradeLabel(grade), gradeRank: rankForGrade(grade), source, mode,
          siteGrade: override?.site_grade || gradeForLegacyRole(override?.site_role),
          discordGrade: legacySyncedGrade(sync), inGuild: sync?.in_guild ?? null,
          lastSyncedAt: sync?.synced_at || null, note: override?.note || ''
        };
      });
      items.sort((a, b) => (b.gradeRank - a.gradeRank) || a.username.localeCompare(b.username, 'ro'));
      return sendJson(res, 200, {
        ok: true, items, grades: STAFF_GRADES,
        stats: {
          total: items.filter(item => item.role !== 'none').length,
          profiles: items.length,
          staff: items.filter(item => item.role === 'staff').length,
          leadership: items.filter(item => item.role === 'conducere').length,
          discordLinked: items.filter(item => item.discordId).length
        },
        discordConfigured: Boolean(cfg.discordBotToken && cfg.discordGuildId && Object.values(settings.roleMap).some(Boolean))
      });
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
      await supabaseRest('fairplay_admin_settings', 'on_conflict=id', {
        method: 'POST', prefer: 'resolution=merge-duplicates,return=representation',
        body: { id: 1, discord_role_map: roleMap, updated_by: manager.user.id, updated_at: new Date().toISOString() }
      });
      const changed = STAFF_GRADES.filter(grade => roleMap[grade.key]).map(grade => grade.key);
      await writeAudit(manager.user.id, 'settings.discord_roles.update', null, { configuredRoleCount: configured.length, grades: changed });
      return sendJson(res, 200, { ok: true, message: 'ID-urile rolurilor Discord au fost salvate în FairPlay.', roleMap, configuredRoleCount: configured.length });
    }

    if (req.method === 'POST' && pathname === '/api/admin/sync') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const cfg = getConfig();
      const settings = await getAdminSettings();
      if (!cfg.discordBotToken || !cfg.discordGuildId) {
        return sendJson(res, 503, { error: 'Lipsește DISCORD_BOT_TOKEN sau DISCORD_GUILD_ID din Environment-ul hostingului. Acestea sunt secrete tehnice și rămân în Render.' });
      }
      if (!Object.values(settings.roleMap).some(Boolean)) {
        return sendJson(res, 503, { error: 'Nu există ID-uri de rol configurate. Intră în Roluri & permisiuni și salvează maparea.' });
      }
      const profiles = await supabaseRest('profiles', 'select=id,discord_id&discord_id=not.is.null&limit=250');
      let synced = 0, notFound = 0, failed = 0;
      for (const profile of profiles || []) {
        try {
          const member = await fetchDiscordMember(profile.discord_id, settings.roleMap);
          if (member.error) { failed++; continue; }
          await saveDiscordSync(profile.id, profile.discord_id, member);
          synced++;
          if (!member.inGuild) notFound++;
        } catch (error) {
          console.error('Eroare sync Discord:', error.message);
          failed++;
        }
      }
      await writeAudit(manager.user.id, 'discord.sync', null, { synced, notFound, failed });
      return sendJson(res, 200, { ok: true, synced, notFound, failed, scanned: (profiles || []).length });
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

    if (req.method === 'GET' && pathname === '/api/admin/applications') {
      const manager = await requireManager(req, res);
      if (!manager) return;
      const [applications, profiles] = await Promise.all([
        supabaseRest('staff_applications', 'select=id,user_id,discord_id,application_type,status,payload,submitted_at,reviewed_at,reviewer_note&order=submitted_at.desc&limit=250'),
        supabaseRest('profiles', 'select=id,username,avatar_url,discord_id&limit=1000')
      ]);
      const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
      const items = (applications || []).map(item => {
        const profile = profileMap.get(item.user_id) || {};
        return {
          id: String(item.id), userId: item.user_id,
          username: profile.username || 'Membru FairPlay', avatarUrl: profile.avatar_url || null,
          discordId: item.discord_id || profile.discord_id || null,
          applicationType: item.application_type,
          applicationTypeLabel: item.application_type === 'helper' ? 'Helper' : 'Reintrare Staff',
          status: item.status, payload: item.payload || {}, submittedAt: item.submitted_at,
          reviewedAt: item.reviewed_at, reviewerNote: item.reviewer_note || ''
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
      if (!/^\d{1,20}$/.test(id)) return sendJson(res, 400, { error: 'ID-ul aplicației nu este valid.' });
      if (!['approved', 'rejected'].includes(status)) return sendJson(res, 400, { error: 'Alege acceptare sau respingere.' });
      const rows = await supabaseRest('staff_applications', `select=id,user_id,application_type,status,payload&id=eq.${encodeURIComponent(id)}&limit=1`);
      const application = rows?.[0];
      if (!application) return sendJson(res, 404, { error: 'Aplicația nu a fost găsită.' });
      if (application.status !== 'pending') return sendJson(res, 409, { error: 'Această aplicație a fost deja soluționată.' });

      let assignedGrade = null;
      if (status === 'approved') {
        if (application.application_type === 'helper') assignedGrade = 'helper_in_teste';
        else {
          const previousLabel = String(application.payload?.previousGrade || '');
          assignedGrade = STAFF_GRADES.find(grade => grade.group === 'staff' && grade.label === previousLabel)?.key || 'staff_member';
        }
        await supabaseRest('staff_access', 'on_conflict=user_id', {
          method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
          body: {
            user_id: application.user_id, access_mode: 'site', site_role: 'staff', site_grade: assignedGrade,
            note: `Acceptat prin aplicația ${application.application_type === 'helper' ? 'Helper' : 'Reintrare Staff'}.`,
            updated_by: manager.user.id, updated_at: new Date().toISOString()
          }
        });
      }

      await supabaseRest('staff_applications', `id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH', prefer: 'return=minimal',
        body: { status, reviewer_note: reviewerNote, reviewed_by: manager.user.id, reviewed_at: new Date().toISOString() }
      });
      await writeAudit(manager.user.id, 'staff.application.review', application.user_id, {
        applicationId: id, applicationType: application.application_type, status,
        assignedGrade, reviewerNote
      });
      return sendJson(res, 200, { ok: true, status, assignedGrade, gradeLabel: assignedGrade ? gradeLabel(assignedGrade) : null });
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

    if (req.method === 'GET' && pathname === '/api/staff/applications/mine') {
      const rows = await supabaseRest('staff_applications', `select=id,application_type,status,payload,submitted_at,reviewed_at,reviewer_note&user_id=eq.${encodeURIComponent(user.id)}&order=submitted_at.desc&limit=5`);
      const latest = rows?.[0] || null;
      return sendJson(res, 200, {
        ok: true,
        latest: latest ? {
          id: String(latest.id), applicationType: latest.application_type,
          applicationTypeLabel: latest.application_type === 'helper' ? 'Helper' : 'Reintrare Staff',
          status: latest.status, submittedAt: latest.submitted_at,
          reviewedAt: latest.reviewed_at, reviewerNote: latest.reviewer_note || ''
        } : null
      });
    }

    if (req.method === 'POST' && pathname === '/api/staff/applications') {
      const body = await readJsonBody(req, 12_000);
      const applicationType = String(body.applicationType || '');
      const payload = body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload) ? body.payload : {};
      if (!['helper', 'reentry'].includes(applicationType)) return sendJson(res, 400, { error: 'Tipul aplicației nu este valid sau înscrierile sunt închise.' });

      const profile = await getProfile(user.id).catch(() => null);
      const identity = Array.isArray(user.identities) ? user.identities.find(item => item.provider === 'discord') : null;
      const identityData = identity?.identity_data || {};
      const discordId = String(identityData.sub || identityData.id || identity?.id || user.user_metadata?.provider_id || profile?.discord_id || '').trim();
      if (!discordId) return sendJson(res, 400, { error: 'Nu am putut verifica identitatea Discord. Reconectează-te prin Discord și încearcă din nou.' });

      const clean = value => String(value || '').trim();
      const limited = (value, max) => clean(value).slice(0, max);
      let storedPayload;
      if (applicationType === 'helper') {
        const hours = Number(payload.playedHours);
        const motivation = limited(payload.motivation, 1600);
        if (!Number.isInteger(hours) || hours < 20 || hours > 10000) return sendJson(res, 400, { error: 'Pentru aplicația Helper ai nevoie de minimum 20 de ore jucate pe server.' });
        if (motivation.length < 40) return sendJson(res, 400, { error: 'Motivația trebuie să conțină cel puțin 40 de caractere.' });
        storedPayload = {
          playedHours: hours,
          experience: limited(payload.experience, 100),
          motivation,
          availability: limited(payload.availability, 80)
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
          username: meta.global_name || meta.full_name || meta.name || meta.preferred_username || profile?.username || 'Membru FairPlay',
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

async function handleRequest(req, res) {
  const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
  if (pathname.startsWith('/api/admin/')) return handleAdminApi(req, res, pathname);
  if (pathname.startsWith('/api/staff/')) return handleStaffApi(req, res, pathname);

  if (pathname === '/config.js') {
    const cfg = getConfig();
    res.writeHead(200, {
      'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    return res.end(`window.FAIRPLAY_CONFIG = ${JSON.stringify({ supabaseUrl: cfg.supabaseUrl, supabaseAnonKey: cfg.anonKey })};`);
  }

  const routeAliases = { '/aplica': '/aplica.html' };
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
  console.log('FairPlay site running');
});
