    const STORAGE_KEY = 'DASHBOARD_TABLETTE_FAMILLE';
    const LEGACY_STORAGE_KEYS = ['famille_dashboard_v4_24_0_state'];
    const DAYS_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    const DAYS_FULL = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
    const ROUTINE_ICONS = ['🪥', '🎒', '🛌', '🧸', '👕', '🚿', '🍽️', '📚', '👟', '🧹', '🌱', '⭐'];
    const MASCOTS = [
      { id: 'rocket', icon: '🚀', label: 'Fusée', motto: '« Cap sur les étoiles ! »' },
      { id: 'dino', icon: '🦖', label: 'Dino', motto: '« Roar ! Toujours prêt à aider ! »' },
      { id: 'explorer', icon: '🧭', label: 'Explorateur', motto: '« En route vers de nouvelles missions ! »' },
      { id: 'knight', icon: '🛡️', label: 'Chevalier', motto: '« Courage et bonne humeur ! »' },
    ];
    const DEFAULT_SURPRISE_CHALLENGES = [
      'Range 10 briques ou petits jouets avant la fin du chrono !',
      'Aide à mettre ou débarrasser la table avec le sourire !',
      'Fais un gros câlin express à Papa ou Maman !',
      'Vérifie que rien ne traîne sous ton bureau ou ton lit !',
      'Imite un robot qui range ses affaires en silence !',
    ];
    const DEFAULT_MISSIONS = [
      { title: 'Dégager le canapé & ranger le salon', tip: 'Panier de tri ou sa place, sans chercher la perfection.', min: 7 },
      { title: 'Ranger les chaussures de l’entrée', tip: 'Tout aligner ou ranger en 5 minutes chrono.', min: 5 },
      { title: 'Dégager la table & le plan de travail', tip: 'Garder, classer ou recycler en un passage.', min: 7 },
    ];
    const FLASH_IDEAS = [
      'Range 5 objets qui traînent avant la fin du chrono !',
      'Mets tous tes vêtements sales dans le panier à linge !',
      'Aligner les livres et jouets de ton coin lecture !',
      'Préparer tes affaires pour demain en un éclair !',
    ];
    const ROUTINE_PRESETS = {
      school_morning: {
        label: 'Matin d’école',
        items: [
          { icon: '🛌', text: 'Faire son lit et ranger son pyjama', moment: 'matin', stars: 1, days: [0, 1, 3, 4], type: 'recurring' },
          { icon: '🪥', text: 'Se brosser les dents et se débarbouiller', moment: 'matin', stars: 1, days: [0, 1, 3, 4], type: 'recurring' },
          { icon: '🎒', text: 'Vérifier son cartable avant de partir', moment: 'matin', stars: 1, days: [0, 1, 3, 4], type: 'recurring' },
        ],
      },
      wed_weekend: {
        label: 'Mercredi / Week-end',
        items: [
          { icon: '🧸', text: 'Trier un coin de jouets ou de jeux de société', moment: 'jour', stars: 2, days: [2, 5, 6], type: 'recurring' },
          { icon: '🌱', text: 'Aider à arroser les plantes de la maison', moment: 'jour', stars: 1, days: [2, 5, 6], type: 'recurring' },
        ],
      },
      evening: {
        label: 'Routine du soir',
        items: [
          { icon: '🧸', text: 'Ranger ses jouets avant le dîner', moment: 'soir', stars: 1, days: [0, 1, 2, 3, 4, 5, 6], type: 'recurring' },
          { icon: '📚', text: 'Préparer l’histoire du soir et son pyjama', moment: 'soir', stars: 1, days: [0, 1, 2, 3, 4, 5, 6], type: 'recurring' },
        ],
      },
    };

    // ---------- Vacances scolaires : Lille (zone B), source data.education.gouv.fr ----------
    // Liste de secours hors ligne ; remplacée par l'API au premier chargement en ligne
    const SCHOOL_BREAKS_FALLBACK = [
      ['2026-10-17', '2026-11-01'], ['2026-12-19', '2027-01-03'], ['2027-02-20', '2027-03-07'],
      ['2027-04-17', '2027-05-02'], ['2027-05-07', '2027-05-07'], ['2027-07-03', '2027-08-31'],
    ];
    const SCHOOL_BREAKS_CACHE_KEY = 'DASHBOARD_TABLETTE_FAMILLE_SCHOOL_BREAKS';
    let schoolBreaks = SCHOOL_BREAKS_FALLBACK;
    const FIXED_OWNERS = ['Papa', 'Maman', 'Hugo', 'Famille'];
    const AUTO_BACKUP_MAX = 7;
    const OFFSITE_REMINDER_DAYS = 7;
    const RECOVERY_KEY = STORAGE_KEY + '_RECOVERY';
    const SESSION_PW_KEY = 'DASHBOARD_SESSION_BACKUP_PW';
    // ---------- API vacances scolaires (début) ----------
    function parisLocalISO(value) {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
    }
    function apiBreakToInterval(rec) {
      const startMs = new Date(rec.start_date).getTime();
      const endMs = new Date(rec.end_date).getTime();
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;
      const firstDay = parisLocalISO(startMs);
      let lastDay = parisLocalISO(endMs - 3600000);
      if (lastDay < firstDay) lastDay = firstDay;
      return [firstDay, lastDay];
    }
    function loadSchoolBreaksCache() {
      try {
        const raw = localStorage.getItem(SCHOOL_BREAKS_CACHE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.breaks)) return;
        const breaks = parsed.breaks.filter((b) => Array.isArray(b) && /^\d{4}-\d{2}-\d{2}$/.test(b[0]) && /^\d{4}-\d{2}-\d{2}$/.test(b[1]));
        if (breaks.length) schoolBreaks = breaks;
      } catch {}
    }
    async function refreshSchoolBreaks() {
      const since = new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10);
      const where = `location="Lille" AND start_date>="${since}"`;
      const url = 'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records?limit=100&order_by=start_date&where=' + encodeURIComponent(where);
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 8000);
        const r = await fetch(url, { signal: ctl.signal });
        clearTimeout(timer);
        if (!r.ok) return;
        const data = await r.json();
        const seen = new Set();
        const breaks = [];
        (Array.isArray(data.results) ? data.results : []).forEach((rec) => {
          const interval = apiBreakToInterval(rec);
          if (!interval) return;
          const key = interval.join('|');
          if (seen.has(key)) return;
          seen.add(key);
          breaks.push(interval);
        });
        if (!breaks.length) return;
        breaks.sort((a, b) => a[0].localeCompare(b[0]));
        schoolBreaks = breaks;
        try { localStorage.setItem(SCHOOL_BREAKS_CACHE_KEY, JSON.stringify({ at: new Date().toISOString(), breaks })); } catch {}
        try { renderAll(); } catch {}
      } catch {}
    }
    // ---------- API vacances scolaires (fin) ----------
    loadSchoolBreaksCache();
    refreshSchoolBreaks();
    // Variable à part : ces fonctions servent déjà pendant le chargement, avant que « state » existe
    let schoolMode = 'auto';
    function isSchoolBreak(iso) {
      if (schoolMode === 'on') return true;
      if (schoolMode === 'off') return false;
      return schoolBreaks.some(([a, b]) => iso >= a && iso <= b);
    }
    function isPublicHoliday(iso) {
      if (['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'].includes(iso.slice(5))) return true;
      const e = easterDate(Number(iso.slice(0, 4)));
      return [1, 39, 50].some((n) => {
        const d = new Date(e.getFullYear(), e.getMonth(), e.getDate() + n);
        return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) === iso;
      });
    }
    function looksLikeSchool(title) { return /cartable|devoirs|école/i.test(String(title || '')); }
    function isSchoolOnly(t) { return typeof t.schoolOnly === 'boolean' ? t.schoolOnly : looksLikeSchool(t.title); }
    function isOffForSchool(t, iso) {
      return Boolean(t) && isTaskRecurring(t) && isSchoolOnly(t) && (isSchoolBreak(iso) || isPublicHoliday(iso));
    }

    function clampStars(v, def = 1) {
      const n = parseInt(v, 10);
      return Math.min(3, Math.max(1, Number.isFinite(n) ? n : def));
    }
    function hasFamilyHugoStars(t, isoDate = todayISO()) {
      return Boolean(t && Number(t.stars) > 0 && getEffectiveTaskOwner(t, isoDate) === 'Famille');
    }
    function isHugoInvolved(t, isoDate = todayISO()) {
      if (!t) return false;
      if (t.owner === 'Hugo') return true;
      if (t.ownerOverrides && t.ownerOverrides[isoDate] === 'Hugo') return true;
      if (hasFamilyHugoStars(t, isoDate)) return true;
      return Boolean(t.rotationEnabled && Array.isArray(t.rotationOwners) && t.rotationOwners.includes('Hugo') && isTaskRecurring(t));
    }
    function taskAwardsHugoStars(t, isoDate = todayISO()) {
      if (!t || !t.done) return false;
      const owner = getEffectiveTaskOwner(t, isoDate);
      return (owner === 'Hugo' || hasFamilyHugoStars(t, isoDate)) && getHugoTaskStars(t, isoDate) > 0;
    }
    function todayISO() {
      const d = new Date();
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    }
    function yesterdayISO() {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    }
    function normalizeMoment(m) {
      if (m === 'matin') return 'matin';
      if (m === 'soir') return 'soir';
      return 'jour';
    }
    function parseISODateLocal(iso) {
      const [y, m, d] = String(iso || todayISO()).split('-').map(Number);
      return new Date(y, (m || 1) - 1, d || 1);
    }
    function diffDaysISO(isoA, isoB) {
      const a = parseISODateLocal(isoA);
      const b = parseISODateLocal(isoB);
      return Math.round((a.getTime() - b.getTime()) / 86400000);
    }
    function getTaskTargetDate(t, isoToday = todayISO()) {
      return t.dueDate || t.createdDate || isoToday;
    }
    function isTaskRecurring(t) {
      const rec = t.recurrence || 'once';
      return rec !== 'once';
    }
    function matchesRecurrenceOnDate(t, isoDate) {
      const rec = t.recurrence || 'once';
      const d = parseISODateLocal(isoDate);
      const jsDay = d.getDay();
      const dayIdx = jsDay === 0 ? 6 : jsDay - 1;
      if (rec === 'daily') return true;
      if (rec === 'weekdays') return dayIdx >= 0 && dayIdx <= 4;
      if (rec === 'weekend') return dayIdx === 5 || dayIdx === 6;
      if (rec === 'weekdays_custom') return Array.isArray(t.days) && t.days.includes(dayIdx);
      if (rec === 'interval') {
        const start = t.startDate || t.createdDate || isoDate;
        const delta = diffDaysISO(isoDate, start);
        const step = Math.max(1, parseInt(t.intervalDays, 10) || 1);
        return delta >= 0 && (delta % step === 0);
      }
      if (rec === 'weekly_interval') {
        const start = t.startDate || t.createdDate || isoDate;
        const delta = diffDaysISO(isoDate, start);
        const stepDays = Math.max(1, parseInt(t.intervalWeeks, 10) || 2) * 7;
        return delta >= 0 && (delta % stepDays === 0);
      }
      if (rec === 'monthly') {
        const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        const wanted = Math.max(1, Math.min(31, parseInt(t.monthDay, 10) || 1));
        const targetDay = t.monthLast ? lastDay : Math.min(wanted, lastDay); // 29/30/31 : tombe le dernier jour des mois plus courts
        return d.getDate() === targetDay;
      }
      return false;
    }
    function isTaskSuspendedOnDate(t, isoDate = todayISO()) {
      if (isOffForSchool(t, isoDate)) return true;
      if (!t || !t.suspendEnabled) return false;
      const fromIso = t.suspendFrom || '';
      const returnIso = t.suspendReturnDate || '';
      if (!fromIso && !returnIso) return false;
      if (fromIso && isoDate < fromIso) return false;
      if (returnIso && isoDate >= returnIso) return false;
      return true;
    }
    function isTaskOverdue(t, isoToday = todayISO()) {
      if (!t || t.done || isTaskSuspendedOnDate(t, isoToday)) return false;
      if (isTaskRecurring(t)) return false;
      const refDate = getTaskTargetDate(t, isoToday);
      return refDate < isoToday;
    }
    function isTaskFuture(t, isoToday = todayISO()) {
      if (t.done) return false;
      if (isTaskSuspendedOnDate(t, isoToday)) return true;
      if (!isTaskRecurring(t)) {
        return getTaskTargetDate(t, isoToday) > isoToday;
      }
      if (isTaskOverdue(t, isoToday)) return false;
      return !matchesRecurrenceOnDate(t, isoToday);
    }
    function isTaskScheduledToday(t, dayIdx = todayDayIndex(), isoToday = todayISO()) {
      if (isTaskSuspendedOnDate(t, isoToday)) return false;
      if (isTaskOverdue(t, isoToday)) return true;
      if (!isTaskRecurring(t)) {
        return getTaskTargetDate(t, isoToday) === isoToday;
      }
      return matchesRecurrenceOnDate(t, isoToday);
    }
    // ---------- Validation en avance des tâches récurrentes (par occurrence) ----------
    function getTaskCompletions(t) {
      return t && t.completions && typeof t.completions === 'object' ? t.completions : {};
    }
    function isOccurrenceDone(t, iso) {
      if (getTaskCompletions(t)[iso]) return true;
      return iso === todayISO() && Boolean(t && t.done);
    }
    function getAdvanceCompletion(t, iso) {
      const c = getTaskCompletions(t)[iso];
      if (!c) return null;
      const atDate = String(c.at || '').slice(0, 10);
      return atDate && atDate < iso ? c : null;
    }
    function getWeekLimitIso(isoToday) {
      const d = parseISODateLocal(isoToday);
      d.setDate(d.getDate() + 7);
      return isoFromDate(d);
    }
    function getAdvanceThisWeek(t, isoToday) {
      const limit = getWeekLimitIso(isoToday);
      const comps = getTaskCompletions(t);
      const dates = Object.keys(comps).filter((d) => d > isoToday && d <= limit).sort();
      if (!dates.length) return null;
      return { iso: dates[0], c: comps[dates[0]] };
    }
    function isTaskDoneForHome(t, isoToday) {
      if (getEffectiveTaskOwner(t, isoToday) === 'Hugo' || hasFamilyHugoStars(t, isoToday)) return Boolean(t.done);
      return isOccurrenceDone(t, isoToday) || Boolean(getAdvanceThisWeek(t, isoToday));
    }
    function getHomeTasks(isoToday = todayISO(), dayIdx = todayDayIndex()) {
      const all = Array.isArray(state.tasks) ? state.tasks : [];
      const scheduled = all.filter((t) => isTaskScheduledToday(t, dayIdx, isoToday));
      const scheduledIds = new Set(scheduled.map((t) => t.id));
      const advance = all.filter((t) => isTaskRecurring(t)
        && getEffectiveTaskOwner(t, isoToday) !== 'Hugo'
        && !hasFamilyHugoStars(t, isoToday)
        && !scheduledIds.has(t.id)
        && getAdvanceThisWeek(t, isoToday));
      return [...scheduled, ...advance];
    }
    function completeOccurrenceInAdvance(taskId, occurrenceIso, by) {
      const t = (Array.isArray(state.tasks) ? state.tasks : []).find((x) => x.id === taskId);
      if (!t || !occurrenceIso) return false;
      pushUndoSnapshot();
      if (!t.completions || typeof t.completions !== 'object') t.completions = {};
      t.completions[occurrenceIso] = { by: String(by || getEffectiveTaskOwner(t, occurrenceIso) || 'Famille').slice(0, 40), at: new Date().toISOString() };
      const keys = Object.keys(t.completions).sort();
      while (keys.length > 90) delete t.completions[keys.shift()];
      saveState(); renderDashboard(); renderAllTasksPage(); renderWeekOccurrences();
      showToast(`✓ ${t.title} : fait par ${t.completions[occurrenceIso].by} ✓`);
      return true;
    }
    function renderWeekOccurrences() {
      const listEl = document.getElementById('week-occurrences-list');
      const rows = [];
      const isoToday = todayISO();
      try {
        const base = parseISODateLocal(isoToday);
        for (let i = 0; i < 7; i++) {
          const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
          const iso = isoFromDate(d);
          (Array.isArray(state.tasks) ? state.tasks : []).forEach((t) => {
            if (!isTaskRecurring(t)) return;
            if (t.recurrence === 'daily') return;
            if (getEffectiveTaskOwner(t, iso) === 'Hugo' || hasFamilyHugoStars(t, iso)) return;
            if (!matchesRecurrenceOnDate(t, iso)) return;
            rows.push({ t, iso });
          });
        }
        rows.sort((a, b) => a.iso.localeCompare(b.iso));
      } catch (e) {
        if (listEl) listEl.innerHTML = '<p class="text-xs text-rose-300">Impossible d\'afficher la semaine.</p>';
        return rows;
      }
      if (listEl) {
        listEl.innerHTML = rows.length ? rows.map(({ t, iso }) => {
          const c = getTaskCompletions(t)[iso];
          const adv = getAdvanceCompletion(t, iso);
          const dateLabel = iso.split('-').reverse().join('/');
          let status;
          const checkCircle = (on) => `<span class="w-9 h-9 rounded-full border shrink-0 flex items-center justify-center text-xs font-bold ${on ? 'bg-teal-600 border-teal-500 text-white' : 'border-white/30 text-transparent'}">✓</span>`;
          if (c) {
            const when = adv ? ' <span class="text-[11px] text-slate-400">(en avance)</span>' : '';
            status = `<span class="flex items-center gap-2">${checkCircle(true)}<span class="text-xs font-bold text-emerald-300">${escapeHtml(profileLabel(c.by))} · fait le ${escapeHtml(String(c.at).slice(0, 10).split('-').reverse().join('/'))}${when}</span></span>`;
          } else if (iso === isoToday && t.done) {
            status = `<span class="flex items-center gap-2">${checkCircle(true)}<span class="text-xs font-bold text-emerald-300">fait</span></span>`;
          } else {
            status = `<button type="button" data-occ-task="${escapeHtml(t.id)}" data-occ-date="${iso}" aria-label="Marquer comme fait" class="w-9 h-9 rounded-full border-2 border-white/30 shrink-0 flex items-center justify-center text-transparent hover:border-white/50 cursor-pointer">✓</button>`;
          }
          return `<div class="flex items-center justify-between gap-2 py-1.5 border-b border-white/[0.06] last:border-0"><span class="text-xs text-slate-300">${dateLabel} • ${escapeHtml(t.title)}</span>${status}</div>`;
        }).join('') : '<p class="text-xs text-slate-500">Aucune tâche récurrente à faire en avance cette semaine (les tâches quotidiennes sont exclues).</p>';
      }
      return rows;
    }
    let pendingOccurrence = null;
    function openOccurrenceOwnerPicker(taskId, occurrenceIso) {
      const t = (Array.isArray(state.tasks) ? state.tasks : []).find((x) => x.id === taskId);
      if (!t) return;
      pendingOccurrence = { taskId, occurrenceIso };
      const title = document.getElementById('occurrence-owner-title');
      if (title) title.textContent = `Qui a fait « ${t.title} » ?`;
      const list = document.getElementById('occurrence-owner-list');
      if (list) {
        const owners = ownerNames();
        list.innerHTML = owners.map((o) => `<button type="button" data-occ-owner="${escapeHtml(o)}" class="min-h-[44px] px-3 rounded-xl bg-white/10 text-xs font-extrabold text-white cursor-pointer">${escapeHtml(profileLabel(o))}</button>`).join('');
      }
      const m = document.getElementById('occurrence-owner-modal');
      if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
      refreshProfileLabels();
    }
    function closeOccurrenceOwnerPicker() {
      pendingOccurrence = null;
      const m = document.getElementById('occurrence-owner-modal');
      if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
    }
    function countScheduledOccurrencesBetween(t, startIso, endIso) {
      if (endIso < startIso) return 0;
      const totalDays = diffDaysISO(endIso, startIso);
      const cap = Math.min(totalDays, 730);
      let count = 0;
      const baseDate = parseISODateLocal(startIso);
      for (let offset = 0; offset <= cap; offset++) {
        const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset);
        const iso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
        if (matchesRecurrenceOnDate(t, iso)) count++;
      }
      return count;
    }
    function getEffectiveTaskOwner(t, isoDate = todayISO()) {
      { const ov = t && t.ownerOverrides && t.ownerOverrides[isoDate]; if (ov) return ov; }
      if (t && t.rotationEnabled && Array.isArray(t.rotationOwners) && t.rotationOwners.length > 0 && isTaskRecurring(t)) {
        const startIso = t.rotationStartDate || t.startDate || t.createdDate || isoDate;
        const occCount = countScheduledOccurrencesBetween(t, startIso, isoDate);
        const occIndex = Math.max(0, occCount - 1);
        const startIdx = Math.max(0, parseInt(t.rotationStartIndex, 10) || 0);
        const idx = (startIdx + occIndex) % t.rotationOwners.length;
        return t.rotationOwners[idx] || t.owner || 'Famille';
      }
      return t?.owner || 'Famille';
    }
    function describeTaskSchedule(t) {
      const rec = t.recurrence || 'once';
      let baseLabel = 'Ponctuelle';
      if (rec === 'once') {
        const dt = getTaskTargetDate(t);
        if (dt === todayISO()) baseLabel = 'Aujourd’hui';
        else {
          const p = dt.split('-');
          baseLabel = p.length === 3 ? `Le ${p[2]}/${p[1]}/${p[0]}` : dt;
        }
      } else if (rec === 'daily') baseLabel = 'Tous les jours';
      else if (rec === 'weekdays') baseLabel = 'Lun–Ven';
      else if (rec === 'weekend') baseLabel = 'Sam–Dim';
      else if (rec === 'weekdays_custom') {
        const labels = (Array.isArray(t.days) ? t.days : []).slice().sort().map(i => DAYS_SHORT[i]).filter(Boolean);
        baseLabel = labels.length ? labels.join(', ') : 'Jours précis';
      } else if (rec === 'interval') {
        const n = Math.max(1, parseInt(t.intervalDays, 10) || 1);
        baseLabel = n === 1 ? 'Tous les jours' : `Tous les ${n} jours`;
      } else if (rec === 'weekly_interval') {
        const w = Math.max(1, parseInt(t.intervalWeeks, 10) || 2);
        baseLabel = w === 1 ? 'Toutes les semaines' : `Toutes les ${w} semaines`;
      } else if (rec === 'monthly') {
        const md = Math.max(1, Math.min(31, parseInt(t.monthDay, 10) || 1));
        baseLabel = t.monthLast ? 'Le dernier jour du mois' : (md >= 29 ? `Le ${md} du mois (ou le dernier jour)` : `Le ${md} du mois`);
      }

      let desc = baseLabel;
      if (t.rotationEnabled && Array.isArray(t.rotationOwners) && t.rotationOwners.length > 0 && isTaskRecurring(t)) {
        desc += ` • 🔄 Rotation : ${t.rotationOwners.join(' → ')}`;
      }
      if (t.suspendEnabled && (t.suspendFrom || t.suspendReturnDate)) {
        const retFmt = t.suspendReturnDate ? t.suspendReturnDate.split('-').reverse().join('/') : 'indéterminée';
        desc += ` • ⏸ Suspendue / Pause (retour ${retFmt})`;
      }
      return desc;
    }
    function todayDayIndex() {
      const jsDay = new Date().getDay();
      return jsDay === 0 ? 6 : jsDay - 1;
    }
    function escapeHtml(s) {
      return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }
    function inferRoutineIcon(text = '') {
      const low = String(text).toLowerCase();
      if (low.includes('dent')) return '🪥';
      if (low.includes('sac') || low.includes('école') || low.includes('sport')) return '🎒';
      if (low.includes('pyjama') || low.includes('lit')) return '🛌';
      if (low.includes('jouet') || low.includes('lego')) return '🧸';
      return '⭐';
    }
    function normalizeRoutines(list) {
      return (Array.isArray(list) ? list : []).map((r) => ({
        ...r,
        icon: r.icon || inferRoutineIcon(r.text),
        moment: ['matin', 'jour', 'soir'].includes(r.moment) ? r.moment : 'jour',
        stars: clampStars(r.stars),
        type: r.type === 'oneoff' ? 'oneoff' : 'recurring',
        date: r.date || '',
        enabled: typeof r.enabled === 'boolean' ? r.enabled : true,
      }));
    }
    function normalizeHistory(list) {
      return (Array.isArray(list) ? list : []).map((entry) => typeof entry === 'string'
        ? { kind: 'final', label: entry, detail: 'Récompense finale réclamée', starsLabel: '', date: new Date().toLocaleDateString('fr-FR') }
        : { kind: entry.kind === 'milestone' ? 'milestone' : 'final', label: entry.label || 'Récompense', detail: entry.detail || '', starsLabel: entry.starsLabel || '', date: entry.date || new Date().toLocaleDateString('fr-FR') });
    }

    const FAMILY_HUB_MODULES = {
      maintenance: {
        icon: '🔧', title: 'Équipements & Entretien', description: 'Appareils, garanties, révisions et projets de travaux.',
        fields: [
          { key: 'name', label: 'Appareil, entretien ou projet', type: 'text', required: true, max: 100, placeholder: 'Ex. Chaudière, toiture, pose de clim...' },
          { key: 'category', label: 'Type d’entrée', type: 'select', options: ['Appareils', 'Garanties', 'Réparations', 'Planning', 'Projets'] },
          { key: 'status', label: 'Statut (projets)', type: 'select', options: ['Idée', 'Devis en cours', 'À planifier', 'Terminé'], conditional: 'Projets' },
          { key: 'warranty', label: 'Garantie / date de fin', type: 'text', max: 100, placeholder: 'Ex. 12/2027' },
          { key: 'lastService', label: 'Dernier entretien', type: 'date' },
          { key: 'cost', label: 'Coût du dernier entretien (€)', type: 'number', min: '0', step: '0.01', max: 30, placeholder: 'Ex. 120' },
          { key: 'estimate', label: 'Devis / budget estimé (€)', type: 'number', min: '0', step: '0.01', max: 30, placeholder: 'Ex. 2500' },
          { key: 'nextService', label: 'Prochain entretien / planning', type: 'date' },
          { key: 'notes', label: 'Réparations, étapes et notes', type: 'textarea', max: 1200 },
          { key: 'photo', label: 'Photo', type: 'file' },
          { key: 'document', label: 'Pièce jointe (devis, PDF ou scan)', type: 'file' },
        ],
      },
      bills: {
        icon: '🧾', title: 'Contrats & Factures Maison', description: 'Énergies, internet, assurances et justificatifs.',
        fields: [
          { key: 'name', label: 'Facture / contrat', type: 'text', required: true, max: 80, placeholder: 'Ex. Électricité' },
          { key: 'category', label: 'Catégorie', type: 'select', options: ['Énergies', 'Internet / Box', 'Assurance Habitation', 'Factures & Pièces Jointes'] },
          { key: 'amount', label: 'Montant (€)', type: 'number', required: true, min: '0', step: '0.01', max: 30, placeholder: 'Ex. 84.50' },
          { key: 'dueDate', label: 'Échéance', type: 'date' },
          { key: 'paid', label: 'Facture payée', type: 'checkbox' },
          { key: 'document', label: 'Justificatif (PDF ou scan)', type: 'file' },
          { key: 'notes', label: 'Notes', type: 'textarea', max: 500 },
        ],
      },
      contacts: {
        icon: '📇', title: "Carnet d'adresses", description: 'Numéros et adresses utiles du quotidien.',
        fields: [
          { key: 'name', label: 'Nom / cabinet', type: 'text', required: true, max: 100 },
          { key: 'category', label: 'Catégorie', type: 'select', options: ['Famille & Proches', 'Médecins', 'Artisans', 'Urgences'] },
          { key: 'phone', label: 'Téléphone', type: 'tel', max: 40, placeholder: 'Ex. 06 12 34 56 78' },
          { key: 'notes', label: 'Notes', type: 'textarea', max: 800 },
        ],
      },
      birthdays: {
        icon: '🎂', title: 'Anniversaires et cadeaux', description: 'Les dates, les idées et les cadeaux déjà achetés.',
        fields: [
          { key: 'person', label: 'Prénom / personne', type: 'text', required: true, max: 100 },
          { key: 'date', label: 'Date', type: 'date', required: true },
          { key: 'gift', label: 'Idée de cadeau', type: 'textarea', max: 1000 },
          { key: 'bought', label: 'Cadeau déjà acheté', type: 'checkbox' },
          { key: 'notes', label: 'Notes', type: 'textarea', max: 800 },
        ],
      },
      health: {
        icon: '🩺', title: 'Santé de la famille', description: 'Rendez-vous, contacts et notes importantes, sauvegardés localement.',
        fields: [
          { key: 'person', label: 'Personne', type: 'text', required: true, max: 100 },
          { key: 'name', label: 'Rendez-vous ou sujet', type: 'text', required: true, max: 120 },
          { key: 'date', label: 'Date', type: 'date' },
          { key: 'time', label: 'Heure', type: 'time' },
          { key: 'contact', label: 'Contact / téléphone', type: 'text', max: 120 },
          { key: 'notes', label: 'Notes importantes', type: 'textarea', max: 1500 },
        ],
      },
    };
    const FAMILY_HUB_ORDER = ['maintenance', 'bills', 'contacts', 'birthdays', 'health'];
    const FAMILY_HUB_GROUPS = [
      { id: 'bord', label: '📊 Tableau de bord', keys: [] },
      { id: 'maison', label: '🏠 Maison', keys: ['maintenance', 'bills'] },
      { id: 'famille', label: '👥 Foyer', keys: ['contacts', 'birthdays'] },
      { id: 'mobilite', label: '🚗 Mobilité', keys: [] },
    ];

    function emptyFamilyHub() {
      return Object.fromEntries(FAMILY_HUB_ORDER.map((key) => [key, []]));
    }
    function normalizeFamilyPhoto(value) {
      const photo = String(value || '');
      return photo.length <= 500000 && /^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+$/i.test(photo) ? photo : '';
    }
    function normalizeFamilyDocument(value) {
      const doc = String(value || '');
      return doc.length <= 500000 && /^data:(image\/[a-z0-9.+-]+|application\/pdf);base64,[a-z0-9+/=]+$/i.test(doc) ? doc : '';
    }
    function normalizeFamilyEntry(moduleKey, raw, index = 0) {
      const config = FAMILY_HUB_MODULES[moduleKey];
      if (!config || !raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
      const entry = { id: String(raw.id || `${moduleKey}-${index + 1}`).slice(0, 100) };
      config.fields.forEach((field) => {
        if (field.key === 'photo') {
          entry.photo = normalizeFamilyPhoto(raw.photo);
          return;
        }
        if (field.type === 'file') {
          entry[field.key] = normalizeFamilyDocument(raw[field.key]);
          return;
        }
        let value = raw[field.key];
        if (field.type === 'checkbox') value = value === true || value === 1 || value === 'true' || value === 'on';
        else if (value === undefined || value === null) value = '';
        else value = String(value).slice(0, field.max || (field.type === 'textarea' ? 3000 : 200));
        entry[field.key] = value;
      });
      return entry;
    }
    function normalizeFamilyHub(input) {
      const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
      const normalized = emptyFamilyHub();
      FAMILY_HUB_ORDER.forEach((key) => {
        const list = Array.isArray(source[key]) ? source[key] : [];
        normalized[key] = list.slice(0, 100).map((raw, index) => normalizeFamilyEntry(key, raw, index)).filter(Boolean);
      });
      return normalized;
    }
    function dishIngredients(value) {
      const list = Array.isArray(value) ? value : String(value || '').split(/[,;\n]/);
      return [...new Set(list.map((item) => String(item || '').trim()).filter(Boolean))].slice(0, 25);
    }
    function normalizeDishes(parsed) {
      const source = Array.isArray(parsed?.dishes) ? parsed.dishes : [];
      const dishes = [];
      source.forEach((raw, index) => {
        if (!raw || typeof raw !== 'object') return;
        const name = String(raw.name || '').trim().slice(0, 100);
        if (!name) return;
        dishes.push({
          id: String(raw.id || `dish-${index + 1}`).slice(0, 100),
          name,
          ingredients: dishIngredients(raw.ingredients),
          steps: String(raw.steps || '').slice(0, 3000),
          photo: normalizeFamilyPhoto(raw.photo),
        });
      });
      const recipes = parsed?.familyHub && Array.isArray(parsed.familyHub.recipes) ? parsed.familyHub.recipes : [];
      recipes.forEach((raw, index) => {
        if (!raw || typeof raw !== 'object') return;
        const name = String(raw.name || '').trim().slice(0, 100);
        if (!name) return;
        const recipeId = `recipe-${String(raw.id || index + 1)}`.slice(0, 100);
        const key = name.toLowerCase();
        const dish = dishes.find((item) => item.id === recipeId || item.name.toLowerCase() === key);
        if (dish) {
          dish.ingredients = [...new Set([...dish.ingredients, ...dishIngredients(raw.ingredients)])].slice(0, 25);
          if (!dish.steps && raw.steps) dish.steps = String(raw.steps).slice(0, 3000);
          if (!dish.photo) dish.photo = normalizeFamilyPhoto(raw.photo);
          return;
        }
        dishes.push({
          id: recipeId,
          name,
          ingredients: dishIngredients(raw.ingredients),
          steps: String(raw.steps || '').slice(0, 3000),
          photo: normalizeFamilyPhoto(raw.photo),
        });
      });
      return dishes.slice(0, 100);
    }
    function familyHubList(key) {
      if (!state.familyHub || typeof state.familyHub !== 'object' || Array.isArray(state.familyHub)) state.familyHub = emptyFamilyHub();
      if (!Array.isArray(state.familyHub[key])) state.familyHub[key] = [];
      return state.familyHub[key];
    }
    function newFamilyId(moduleKey) {
      return `${moduleKey}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    }
    function validateFamilyEntry(moduleKey, entry) {
      const config = FAMILY_HUB_MODULES[moduleKey];
      if (!config || !entry) return false;
      return config.fields.filter((field) => field.required).every((field) => {
        if (field.type === 'checkbox') return true;
        if (field.type === 'number') return entry[field.key] !== '' && Number.isFinite(Number(entry[field.key]));
        return String(entry[field.key] || '').trim().length > 0;
      });
    }
    function upsertFamilyEntry(moduleKey, id, values, photo, document) {
      if (!FAMILY_HUB_MODULES[moduleKey]) return null;
      const list = familyHubList(moduleKey);
      const existing = id ? list.find((entry) => entry.id === id) : null;
      if (id && !existing) return null;
      const entry = normalizeFamilyEntry(moduleKey, { ...(existing || {}), ...(values || {}) }, list.length);
      if (!validateFamilyEntry(moduleKey, entry)) return null;
      entry.id = existing ? existing.id : newFamilyId(moduleKey);
      entry.photo = normalizeFamilyPhoto(photo === undefined ? (existing?.photo || '') : photo);
      const docField = FAMILY_HUB_MODULES[moduleKey].fields.find((field) => field.type === 'file' && field.key !== 'photo');
      if (docField) entry[docField.key] = normalizeFamilyDocument(document === undefined ? (existing?.[docField.key] || '') : document);
      if (existing) Object.assign(existing, entry);
      else list.unshift(entry);
      return entry;
    }
    function deleteFamilyEntry(moduleKey, id) {
      const list = familyHubList(moduleKey);
      const index = list.findIndex((entry) => entry.id === id);
      if (index < 0) return false;
      list.splice(index, 1);
      return true;
    }
    function toggleFamilyFlag(moduleKey, id, field) {
      const config = FAMILY_HUB_MODULES[moduleKey];
      if (!config || !config.fields.some((item) => item.key === field && item.type === 'checkbox')) return false;
      const entry = familyHubList(moduleKey).find((item) => item.id === id);
      if (!entry) return false;
      entry[field] = !entry[field];
      return true;
    }
    function familyEntryTitle(moduleKey, entry) {
      if (moduleKey === 'birthdays') return entry.person || 'Anniversaire';
      if (moduleKey === 'health') return [entry.person, entry.name].filter(Boolean).join(' — ') || 'Santé';
      return entry.name || FAMILY_HUB_MODULES[moduleKey].title;
    }
    function familyFormatDate(value) {
      const date = String(value || '');
      return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.split('-').reverse().join('/') : date;
    }
    function familyFieldValue(field, value) {
      if (field.type === 'checkbox') return value ? 'Oui' : 'Non';
      if (field.key === 'amount' || field.key === 'cost') return Number.isFinite(Number(value)) ? `${Number(value).toFixed(2)} €` : String(value || '');
      if (field.type === 'date') return familyFormatDate(value);
      return String(value || '');
    }
    function familyEntryDetailsHtml(moduleKey, entry) {
      const config = FAMILY_HUB_MODULES[moduleKey];
      return config.fields.filter((field) => !['photo', 'name', 'person', 'document'].includes(field.key)).map((field) => {
        const value = entry[field.key];
        if (field.type !== 'checkbox' && (value === '' || value === undefined || value === null)) return '';
        return `<div class="family-meta-item"><span class="family-meta-label">${escapeHtml(field.label)}</span><strong>${escapeHtml(familyFieldValue(field, value))}</strong></div>`;
      }).join('');
    }
    function familyEntryHtml(moduleKey, entry) {
      const photo = entry.photo ? `<img class="family-photo" src="${escapeHtml(entry.photo)}" alt="" />` : '';
      const docBadge = entry.document ? `<a class="family-doc-badge" href="${escapeHtml(entry.document)}" target="_blank" rel="noopener" title="Ouvrir le justificatif">📎 Justificatif</a>` : '';
      const details = familyEntryDetailsHtml(moduleKey, entry);
      let toggle = '';
      if (moduleKey === 'bills') toggle = `<button type="button" class="family-small-button" data-family-toggle="paid" data-family-module="${moduleKey}" data-family-id="${escapeHtml(entry.id)}">${entry.paid ? '✅ Payée' : '⏳ Marquer payée'}</button>`;
      if (moduleKey === 'birthdays') toggle = `<button type="button" class="family-small-button" data-family-toggle="bought" data-family-module="${moduleKey}" data-family-id="${escapeHtml(entry.id)}">${entry.bought ? '🎁 Cadeau acheté' : '🎁 Marquer acheté'}</button>`;
      return `<article class="family-entry">
        <div class="family-entry-head">${photo}<div class="family-entry-heading"><h3 class="family-entry-title">${escapeHtml(familyEntryTitle(moduleKey, entry))}</h3>${docBadge}</div></div>
        ${details ? `<div class="family-entry-meta">${details}</div>` : ''}
        <div class="family-entry-actions">${toggle}<button type="button" class="family-small-button" data-family-edit="${moduleKey}" data-family-id="${escapeHtml(entry.id)}">Modifier</button><button type="button" class="family-danger-button" data-family-delete="${moduleKey}" data-family-id="${escapeHtml(entry.id)}">Supprimer</button></div>
      </article>`;
    }
    function familyFieldHtml(field, entry, wide = false) {
      const value = entry[field.key] ?? '';
      const id = `family-field-${field.key}`;
      const required = field.required ? 'required' : '';
      const label = `<label class="family-field-label" for="${id}">${escapeHtml(field.label)}${field.required ? ' *' : ''}</label>`;
      const wideClass = wide ? ' family-field-wide' : '';
      if (field.type === 'checkbox') return `<label class="family-check${wideClass}" for="${id}"><input id="${id}" data-family-field="${field.key}" type="checkbox" ${value ? 'checked' : ''} /><span>${escapeHtml(field.label)}</span></label>`;
      if (field.type === 'textarea') return `<div class="family-field${wideClass}">${label}<textarea id="${id}" data-family-field="${field.key}" class="family-input family-textarea" maxlength="${field.max || 3000}" ${required}>${escapeHtml(value)}</textarea></div>`;
      if (field.type === 'select') return `<div class="family-field${wideClass}"${field.conditional ? ` data-conditional-field="${escapeHtml(field.conditional)}"` : ''}>${label}<select id="${id}" data-family-field="${field.key}" class="family-input">${(field.options || []).map((option) => `<option value="${escapeHtml(option)}" ${option === value ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('')}</select></div>`;
      if (field.type === 'file') return `<div class="family-field${wideClass}">${label}<input id="${id}" data-family-field="${field.key}" type="file" accept="${field.key === 'document' ? 'image/*,.pdf' : 'image/*'}" class="family-input" /></div>`;
      const min = field.min !== undefined ? `min="${escapeHtml(field.min)}"` : '';
      const step = field.step !== undefined ? `step="${escapeHtml(field.step)}"` : '';
      const placeholder = field.placeholder ? `placeholder="${escapeHtml(field.placeholder)}"` : '';
      return `<div class="family-field${wideClass}">${label}<input id="${id}" data-family-field="${field.key}" type="${field.type}" value="${escapeHtml(value)}" maxlength="${field.max || 200}" ${min} ${step} ${placeholder} class="family-input" ${required} /></div>`;
    }
    function familyNextBirthday(value, fromIso = todayISO()) {
      const iso = String(value || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
      const [, month, day] = iso.split('-').map(Number);
      if (month < 1 || month > 12 || day < 1 || day > 31) return '';
      const from = /^\d{4}-\d{2}-\d{2}$/.test(fromIso) ? fromIso : todayISO();
      const year = Number(from.slice(0, 4));
      const makeDate = (y) => {
        const lastDay = new Date(y, month, 0).getDate();
        return `${y}-${String(month).padStart(2, '0')}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
      };
      let next = makeDate(year);
      if (next < from) next = makeDate(year + 1);
      return next;
    }
    function familyProfileShortcutsHtml() {
      const uploaded = (state.profilePhotos && typeof state.profilePhotos === 'object') ? state.profilePhotos : {};
      const profiles = homeFamilyProfiles().map((profile) => {
        const visual = homeProfileVisual(profile, uploaded);
        return `<button type="button" class="home-profile-button" data-home-profile="${escapeHtml(profile.key)}" aria-label="Ouvrir l’espace de ${escapeHtml(profile.label)}"><span class="home-profile-photo">${visual}</span><span class="home-profile-label">${escapeHtml(profile.label)}</span></button>`;
      }).join('');
      return `<div class="family-profile-shortcuts"><div class="home-family-avatars">${profiles}</div><button type="button" class="home-add-member" data-family-jump="settings" data-family-add-profile="1" title="Gérer les profils famille" aria-label="Gérer les profils famille">＋</button></div>`;
    }
    function familyDashboardStats() {
      const today = todayISO();
      const byDate = (key) => (a, b) => String(a[key] || '9999-12-31').localeCompare(String(b[key] || '9999-12-31'));
      const bills = familyHubList('bills').filter((entry) => !entry.paid).sort(byDate('dueDate'));
      const health = familyHubList('health').filter((entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry.date || '') && entry.date >= today)
        .sort((a, b) => `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`));
      const maintenance = familyHubList('maintenance').filter((entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry.nextService || '') && entry.nextService >= today).sort(byDate('nextService'));
      const birthdays = familyHubList('birthdays').map((entry) => ({ entry, next: familyNextBirthday(entry.date, today) }))
        .filter((item) => item.next)
        .sort((a, b) => a.next.localeCompare(b.next));
      return { today, bills, health, maintenance, birthdays, contacts: familyHubList('contacts').length };
    }
    function familyDashboardAmount(value) {
      const amount = Number(value);
      return Number.isFinite(amount) ? `${amount.toFixed(2)} €` : '';
    }
    function familyDashboardItem(moduleKey, entry, title, detail, tone = '') {
      return `<div class="family-dash-row${tone ? ` ${tone}` : ''}"><div><strong>${escapeHtml(title)}</strong>${detail ? `<small>${escapeHtml(detail)}</small>` : ''}</div></div>`;
    }
    function familyDashboardCard(title, tab, body, cls = '', actionLabel = 'Ouvrir →', footer = '', badge = '') {
      const actionAttribute = tab === 'budget' ? 'data-family-jump="budget"' : tab === 'mobilite' ? 'data-family-open-mobilite="accueil"' : `data-family-hub-tab="${tab}"`;
      const action = tab && actionLabel ? `<button type="button" ${actionAttribute}>${actionLabel}</button>` : '';
      const footerContent = [footer, action].filter(Boolean).join('');
      const badgeHtml = badge ? `<span class="family-card-badge">${escapeHtml(badge)}</span>` : '';
      return `<section class="panel-card family-dash-card ${cls}"><div class="pd-head"><h3>${title}</h3>${badgeHtml}</div>${body}${footerContent ? `<div class="family-card-footer">${footerContent}</div>` : ''}</section>`;
    }
    let familySharedMaintenanceFilter = 'all';
    function familySharedMaintenanceEntries() {
      const home = familyHubList('maintenance').map((entry, index) => ({
        key: `home-${entry.id || index}`,
        kind: 'home',
        id: String(entry.id || ''),
        index,
        title: entry.name || 'Entretien maison',
        date: entry.lastService || entry.nextService || '',
        detail: [entry.category, entry.nextService ? `Prochain : ${familyFormatDate(entry.nextService)}` : ''].filter(Boolean).join(' · '),
        cost: Math.max(0, Number(entry.cost) || 0),
      }));
      const vehicles = petObjectEntries(mobiliteData().maintenance).map(({ value: entry, index }) => ({
        key: `vehicle-${entry.id || index}`,
        kind: 'vehicle',
        id: String(entry.id || ''),
        index,
        title: entry.type || 'Entretien véhicule',
        date: entry.date || entry.nextDate || '',
        detail: [mobiliteVehicleLabel(entry.vehicleId), entry.garage, entry.nextDate ? `Prochain : ${mobiliteDateLabel(entry.nextDate)}` : ''].filter(Boolean).join(' · '),
        cost: Math.max(0, mobiliteNumber(entry.cost)),
      }));
      return [...home, ...vehicles].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    }
    function familySharedMaintenanceCard() {
      const entries = familySharedMaintenanceEntries();
      const filtered = entries.filter((entry) => familySharedMaintenanceFilter === 'all' || entry.kind === familySharedMaintenanceFilter);
      const rows = filtered.slice(0, 3).map((entry) => {
        const isHome = entry.kind === 'home';
        const cost = entry.cost > 0 ? ` · ${familyDashboardAmount(entry.cost)}` : '';
        const detail = [isHome ? 'Maison' : 'Véhicule', entry.detail, cost].filter(Boolean).join(' · ');
        return `<div class="family-dash-row"><div><strong>${escapeHtml(entry.title)}</strong><small>${escapeHtml(detail)}</small></div></div>`;
      }).join('');
      const filters = [['all', 'Tous'], ['vehicle', 'Véhicules'], ['home', 'Maison']].map(([value, label]) => `<button type="button" data-family-maintenance-filter="${value}" aria-pressed="${familySharedMaintenanceFilter === value}" class="${familySharedMaintenanceFilter === value ? 'fin-active' : ''}">${label}</button>`).join('');
      const upcoming = entries.filter((entry) => String(entry.detail || '').includes('Prochain')).length;
      return `<section class="panel-card family-dash-card family-shared-maintenance"><div class="pd-head"><h3>🔧 Entretien</h3><span class="family-card-badge">${upcoming} à prévoir</span></div><div class="pd-tabs family-maintenance-filters" role="group" aria-label="Filtrer les entretiens">${filters}</div><div class="family-dash-list">${rows || '<p class="pd-empty">Aucun entretien pour ce filtre.</p>'}</div><div class="family-shared-actions"><button type="button" data-family-hub-tab="maison">Ouvrir le carnet commun →</button></div></section>`;
    }
    function familyUniverseHtml() {
      const vehicleCount = mobiliteData().vehicles.length;
      const mobiliteLinks = [['accueil', 'Tableau de bord'], ['vehicules', 'Véhicules'], ['suivi', 'Suivi & Rappels'], ['documents', 'Documents']]
        .map(([view, label]) => `<button type="button" data-family-open-mobilite="${view}">${label}</button>`).join('');
      return `<div class="family-universe-grid">
        <section class="panel-card family-universe-card"><div class="pd-head"><h3>⌂ Foyer</h3><span class="family-description">Espace commun</span></div><p class="family-description">Les profils servent de filtres, pas de pages séparées.</p><div class="family-universe-links"><button type="button" data-family-jump="tasks">✓ Tâches</button><button type="button" data-family-jump="agenda">📅 Agenda</button><button type="button" data-family-hub-tab="maison">🏠 Maison</button><button type="button" data-family-hub-tab="famille">👥 Foyer</button></div></section>
        <section class="panel-card family-universe-card family-mobilite-universe"><div class="pd-head"><h3>🚗 Mobilité</h3><span class="family-description">${vehicleCount} véhicules</span></div><p class="family-description">Sous-menu de Maison &amp; Famille</p><div class="family-universe-links">${mobiliteLinks}</div></section>
      </div>`;
    }
    function familyDashboardHtml() {
      const stats = familyDashboardStats();
      const data = mobiliteData();
      const vehicles = petObjectEntries(data.vehicles).map(({ value }) => value);
      const mobilityDeadlines = petObjectEntries(data.deadlines).filter(({ value }) => value.date || (value.mileage !== '' && value.mileage !== null && value.mileage !== undefined));
      const birthdays = stats.birthdays.slice(0, 3).map(({ entry, next }) => familyDashboardItem('birthdays', entry, entry.person || 'Anniversaire', [`Prochain : ${familyFormatDate(next)}`, entry.gift ? `Cadeau : ${entry.gift}` : '', entry.bought ? 'Cadeau acheté' : 'Cadeau à prévoir'].filter(Boolean).join(' · '))).join('');
      const contacts = familyHubList('contacts').slice(0, 3);
      const contactRows = contacts.map((entry) => `<div class="family-dash-row"><div><strong>${escapeHtml(entry.name || 'Contact')}</strong><small>${escapeHtml([entry.category, entry.phone].filter(Boolean).join(' · '))}</small></div></div>`).join('');
      const vehicleRows = vehicles.slice(0, 3).map((vehicle) => {
        const next = mobilityDeadlines.find(({ value }) => String(value.vehicleId || '') === String(vehicle.id || ''))?.value;
        const status = next ? `${next.type || 'Échéance'}${next.date ? ` · ${mobiliteDateLabel(next.date)}` : ''}` : 'Statut OK';
        const detail = [vehicle.owner, status].filter(Boolean).join(' · ');
        const photoSrc = normalizeFamilyPhoto(vehicle.photo);
        const photo = photoSrc ? `<img class="family-vehicle-photo" src="${escapeHtml(photoSrc)}" alt="" />` : '<span class="family-vehicle-photo family-vehicle-photo-empty">🚗</span>';
        return `<div class="family-dash-row family-vehicle-row"><div class="family-vehicle-line"><span class="family-vehicle-photo-button">${photo}</span><div><strong>🚗 ${escapeHtml(vehicle.name || 'Véhicule')}</strong><small>${escapeHtml(detail)}</small></div></div></div>`;
      }).join('');
      const empty = (text) => `<p class="pd-empty">${escapeHtml(text)}</p>`;
      const mobilityBody = `<div class="family-dash-list">${vehicleRows || empty('Aucun véhicule enregistré.')}</div>`;
      const contactsBody = `<button type="button" class="family-emergency-button" data-family-emergency="112">🚨 URGENCE · 112 / SAMU</button><div class="family-dash-list">${contactRows || empty('Aucun contact enregistré.')}</div>`;
      return `<div class="family-dash-grid">
        ${familySharedMaintenanceCard()}
        ${familyDashboardCard('🎂 Prochains anniversaires', 'famille', birthdays ? `<div class="family-dash-list">${birthdays}</div>` : empty('Aucun anniversaire renseigné.'), 'family-birthdays', 'Ouvrir →', '<button type="button" data-family-add="birthdays">＋ Ajouter</button>', `${stats.birthdays.length} à venir`)}
        ${familyDashboardCard('🚗 Mobilité', 'mobilite', mobilityBody, 'family-mobilite-card', 'Ouvrir Mobilité →', '', `${vehicles.length} véhicule${vehicles.length > 1 ? 's' : ''}`)}
        ${familyDashboardCard('📇 Contacts & Urgences', 'famille', contactsBody, 'family-contacts-card', 'Ouvrir →', '<button type="button" data-family-hub-tab="famille">Voir tous les contacts →</button>', `${stats.contacts} enregistré${stats.contacts > 1 ? 's' : ''}`)}
      </div>`;
    }
    const FAMILY_MAISON_FILTERS = {
      maintenance: [['all', 'Tous'], ['Appareils', 'Appareils'], ['Garanties', 'Garanties'], ['Réparations', 'Réparations'], ['Planning', 'Planning', '📅'], ['Projets', 'Projets', '🏗️']],
      bills: [['all', 'Tous'], ['Énergies', 'Énergies'], ['Internet / Box', 'Internet / Box'], ['Assurance Habitation', 'Assurance Habitation'], ['Factures & Pièces Jointes', 'Factures & Pièces Jointes', '📎']],
    };
    const familyMaisonFilters = { maintenance: 'all', bills: 'all' };
    function familyMaisonEmpty(moduleKey, title, text) {
      const icon = moduleKey === 'maintenance' ? '🛠️' : '🧾';
      return `<div class="family-maison-empty"><span class="family-maison-empty-icon" aria-hidden="true">${icon}</span><p class="family-maison-empty-title">${escapeHtml(title)}</p><p class="family-maison-empty-text">${escapeHtml(text)}</p></div>`;
    }
    function familyMaisonCard(moduleKey) {
      const config = FAMILY_HUB_MODULES[moduleKey];
      const entries = familyHubList(moduleKey);
      const activeFilter = familyMaisonFilters[moduleKey];
      const filtered = activeFilter === 'all' ? entries : entries.filter((entry) => entry.category === activeFilter);
      const filters = FAMILY_MAISON_FILTERS[moduleKey].map(([value, label, icon]) => `<button type="button" data-family-maison-filter="${moduleKey}" data-filter-value="${escapeHtml(value)}" aria-pressed="${activeFilter === value}" class="${activeFilter === value ? 'fin-active' : ''}">${icon ? `${icon} ` : ''}${escapeHtml(label)}</button>`).join('');
      let statusBadge = '', syncBadge = '', emptyTitle = '', emptyText = '', footer = '', projectHint = '';
      if (moduleKey === 'maintenance') {
        const upcoming = entries.filter((entry) => entry.nextService).length;
        statusBadge = `<span class="family-card-badge">${upcoming} à prévoir</span>`;
        syncBadge = '<span class="family-sync-badge">📅 Synchro Agenda ✓</span>';
        emptyTitle = 'Aucun équipement, entretien ou projet en cours';
        emptyText = 'Ajoutez vos appareils, garanties, révisions ou projets de travaux (toiture, cuisine, clim...). Devis, plannings et budgets synchronisés avec Agenda, Tâches et Budget.';
        projectHint = '<div class="family-card-sync-bar family-project-hint">💡 Projets (toiture, cuisine, clim...) : Devis reliés à Budget, plannings à l’Agenda, étapes aux Tâches</div>';
        footer = `<div class="family-card-sync-bar">📅 Rappels &amp; Planning : ${upcoming} révision${upcoming > 1 ? 's' : ''} programmée · Synchronisé avec l’Agenda général ✓</div>`;
      } else {
        const unpaid = entries.filter((entry) => !entry.paid).length;
        const docs = entries.filter((entry) => entry.document).length;
        statusBadge = `<span class="family-card-badge">${unpaid} à payer</span>`;
        syncBadge = '<span class="family-sync-badge">🗂️ Synchro Budget ✓</span>';
        emptyTitle = 'Aucun contrat ou facture enregistré';
        emptyText = 'Enregistrez vos abonnements, contrats et factures domestiques avec leurs documents (PDF, scans). Tous les paiements et montants sont automatiquement synchronisés avec l’onglet Budget.';
        footer = `<div class="family-card-sync-bar">📁 Coffre-fort &amp; Justificatifs : ${docs} document${docs > 1 ? 's' : ''} · Archives &amp; traces synchronisées avec Budget ✓</div>`;
      }
      const list = filtered.length ? filtered.map((entry) => familyEntryHtml(moduleKey, entry)).join('') : familyMaisonEmpty(moduleKey, activeFilter === 'all' ? emptyTitle : 'Aucun élément dans cette catégorie', activeFilter === 'all' ? emptyText : 'Changez de filtre pour voir les autres entrées.');
      return `<section class="panel-card family-card family-maison-card">
        <div class="family-card-head"><h2 class="family-card-title">${config.icon} ${escapeHtml(config.title)}</h2><div class="family-card-head-badges">${statusBadge}${syncBadge}</div><button type="button" class="family-small-button family-maison-add" data-family-add="${moduleKey}">+ Ajouter</button></div>
        <div class="family-maison-filters" role="group" aria-label="Filtrer les entrées">${filters}</div>
        <div class="family-list family-maison-list">${list}</div>
        ${projectHint}
        ${footer}
      </section>`;
    }
    function familyMaisonView() {
      return `<div class="family-grid family-maison-grid">${familyMaisonCard('maintenance')}${familyMaisonCard('bills')}</div>`;
    }
    const FAMILY_FOYER_FILTERS = {
      contacts: [['all', 'Tous'], ['Famille & Proches', 'Famille & Proches'], ['Médecins', 'Médecins'], ['Artisans', 'Artisans'], ['Urgences', 'Urgences']],
      birthdays: [['all', 'Tous'], ['upcoming', 'À venir'], ['gift', 'Idées cadeaux'], ['bought', 'Achetés']],
    };
    const familyFoyerFilters = { contacts: 'all', birthdays: 'all' };
    function familyFoyerFiltersHtml(moduleKey) {
      const activeFilter = familyFoyerFilters[moduleKey];
      return FAMILY_FOYER_FILTERS[moduleKey].map(([value, label]) => `<button type="button" data-family-foyer-filter="${moduleKey}" data-filter-value="${escapeHtml(value)}" aria-pressed="${activeFilter === value}" class="${activeFilter === value ? 'fin-active' : ''}">${escapeHtml(label)}</button>`).join('');
    }
    function familyContactEntryHtml(entry) {
      const phone = entry.phone ? `<a class="family-contact-phone" href="tel:${escapeHtml(String(entry.phone).replace(/[^0-9+]/g, ''))}">📞 ${escapeHtml(entry.phone)}</a>` : '';
      const meta = [entry.category, entry.notes].filter(Boolean).map(escapeHtml).join(' · ');
      return `<article class="family-entry family-contact-entry"><div class="family-entry-head"><div class="family-entry-heading"><h3 class="family-entry-title">${escapeHtml(entry.name || 'Contact')}</h3>${meta ? `<div class="family-entry-meta">${meta}</div>` : ''}${phone}</div></div><div class="family-entry-actions"><button type="button" class="family-small-button" data-family-edit="contacts" data-family-id="${escapeHtml(entry.id)}">Modifier</button><button type="button" class="family-danger-button" data-family-delete="contacts" data-family-id="${escapeHtml(entry.id)}">Supprimer</button></div></article>`;
    }
    function familyBirthdayEntryHtml(entry) {
      const today = todayISO();
      const next = familyNextBirthday(entry.date, today);
      const birthYear = Number(String(entry.date || '').slice(0, 4)) || 0;
      const nextYear = next ? Number(next.slice(0, 4)) : 0;
      const age = birthYear && nextYear ? nextYear - birthYear : 0;
      const meta = [entry.date ? `${familyFormatDate(entry.date)}${age ? ` (${age} ans)` : ''}` : '', next ? `Prochain : ${familyFormatDate(next)}` : ''].filter(Boolean).join(' · ');
      const status = entry.bought ? '<span class="family-birthday-status family-birthday-bought">✅ Cadeau acheté</span>' : '<span class="family-birthday-status">🎁 Cadeau à prévoir</span>';
      const action = entry.bought ? '' : `<button type="button" class="family-small-button family-birthday-buy" data-family-toggle="bought" data-family-module="birthdays" data-family-id="${escapeHtml(entry.id)}">Marquer acheté</button>`;
      return `<article class="family-birthday-card" data-family-open-edit="birthdays" data-family-id="${escapeHtml(entry.id)}" role="button" tabindex="0" aria-label="Modifier l'anniversaire de ${escapeHtml(entry.person || '')}"><div class="family-birthday-head"><span class="family-birthday-dot" aria-hidden="true"></span><h3 class="family-birthday-name">${escapeHtml(entry.person || 'Anniversaire')}</h3><span class="family-birthday-open" aria-hidden="true">✏️ ›</span></div>${meta ? `<p class="family-birthday-meta">${escapeHtml(meta)}</p>` : ''}${status}${action}</article>`;
    }
    function familyFoyerView() {
      const contacts = familyHubList('contacts');
      const contactFilter = familyFoyerFilters.contacts;
      const filteredContacts = contactFilter === 'all' ? contacts : contacts.filter((entry) => entry.category === contactFilter);
      const contactsList = filteredContacts.length ? filteredContacts.map(familyContactEntryHtml).join('') : `<div class="family-maison-empty"><span class="family-maison-empty-icon" aria-hidden="true">📇</span><p class="family-maison-empty-title">Aucun contact enregistré</p><p class="family-maison-empty-text">Enregistrez les numéros et adresses utiles du quotidien : famille, voisins, médecins, artisans et professionnels de la maison.</p></div>`;
      const contactsCard = `<section class="panel-card family-card family-maison-card family-foyer-card">
        <div class="family-card-head"><h2 class="family-card-title">📇 Carnet d'adresses</h2><div class="family-card-head-badges"><span class="family-card-badge">${contacts.length} enregistré${contacts.length > 1 ? 's' : ''}</span></div><button type="button" class="family-small-button family-maison-add" data-family-add="contacts">+ Ajouter</button></div>
        <div class="family-maison-filters family-foyer-filters" role="group" aria-label="Filtrer les contacts">${familyFoyerFiltersHtml('contacts')}</div>
        <div class="family-list family-maison-list">${contactsList}</div>
        <div class="family-card-sync-bar family-urgences-bar">📞 Urgences : 112 (SAMU/Secours) · Centre Anti-poison · Médecin de garde</div>
      </section>`;
      const birthdays = familyHubList('birthdays').map((entry) => ({ entry, next: familyNextBirthday(entry.date, todayISO()) }));
      const birthdayFilter = familyFoyerFilters.birthdays;
      let filteredBirthdays = birthdays;
      if (birthdayFilter === 'upcoming') filteredBirthdays = birthdays.filter((item) => item.next);
      else if (birthdayFilter === 'gift') filteredBirthdays = birthdays.filter((item) => item.entry.gift);
      else if (birthdayFilter === 'bought') filteredBirthdays = birthdays.filter((item) => item.entry.bought);
      filteredBirthdays = filteredBirthdays.slice().sort((a, b) => String(a.next || '9999').localeCompare(String(b.next || '9999')));
      const upcomingCount = birthdays.filter((item) => item.next).length;
      const birthdaysList = filteredBirthdays.length ? filteredBirthdays.map((item) => familyBirthdayEntryHtml(item.entry)).join('') : `<div class="family-maison-empty"><span class="family-maison-empty-icon" aria-hidden="true">🎂</span><p class="family-maison-empty-title">Aucun anniversaire enregistré</p><p class="family-maison-empty-text">Ajoutez les anniversaires de la famille pour suivre les idées et budgets cadeaux.</p></div>`;
      const birthdaysCard = `<section class="panel-card family-card family-maison-card family-foyer-card">
        <div class="family-card-head"><h2 class="family-card-title">🎂 Anniversaires &amp; Cadeaux</h2><div class="family-card-head-badges"><span class="family-card-badge">${upcomingCount} à venir</span></div><button type="button" class="family-small-button family-maison-add" data-family-add="birthdays">+ Ajouter</button></div>
        <div class="family-maison-filters family-foyer-filters" role="group" aria-label="Filtrer les anniversaires">${familyFoyerFiltersHtml('birthdays')}</div>
        <div class="family-list family-maison-list family-birthday-list">${birthdaysList}</div>
        <div class="family-card-sync-bar">🎁 Les idées et budgets cadeaux sont synchronisés avec l’onglet Budget ✓</div>
      </section>`;
      return `<div class="family-grid family-maison-grid family-foyer-grid">${contactsCard}${birthdaysCard}</div>`;
    }
    function renderFamilyHub() {
      const root = document.getElementById('tab-family');
      if (!root) return;
      const isDashboard = familyHubTab === 'bord';
      const group = FAMILY_HUB_GROUPS.find((item) => item.id === familyHubTab && item.keys.length) || FAMILY_HUB_GROUPS[1];
      const nav = FAMILY_HUB_GROUPS.map((item) => `<button type="button" role="tab" data-family-hub-tab="${item.id}" aria-selected="${familyHubTab === item.id}" aria-pressed="${familyHubTab === item.id}" class="${familyHubTab === item.id ? 'fin-active' : ''}">${item.label}</button>`).join('');
      const notebooks = familyHubTab === 'maison' ? familyMaisonView() : familyHubTab === 'famille' ? familyFoyerView() : `<div class="family-grid">${group.keys.map((key) => {
        const config = FAMILY_HUB_MODULES[key];
        const entries = familyHubList(key);
        return `<section class="panel-card family-card p-4">
          <div class="family-card-head"><h2 class="family-card-title">${config.icon} ${escapeHtml(config.title)}</h2><button type="button" class="family-small-button" data-family-add="${key}">+ Ajouter</button></div>
          <p class="family-description">${escapeHtml(config.description)}</p>
          <div class="family-list">${entries.length ? entries.map((entry) => familyEntryHtml(key, entry)).join('') : '<p class="family-empty">Aucun élément pour le moment.</p>'}</div>
        </section>`;
      }).join('')}</div>`;
      root.innerHTML = `<div class="tk-bar family-topbar"><div class="family-topbar-main"><h2 class="font-display text-xl font-extrabold text-white">🏠 Maison &amp; famille</h2><div class="pd-tabs family-hub-nav" role="tablist">${nav}</div></div>${familyProfileShortcutsHtml()}</div>${isDashboard ? `<div class="family-dash">${familyDashboardHtml()}</div>` : notebooks}`;
    }
    function updateFamilyPhotoPreview() {
      const box = document.getElementById('family-entry-photo-preview');
      if (!box) return;
      box.innerHTML = `${familyEditorPhoto ? `<img src="${escapeHtml(familyEditorPhoto)}" alt="Aperçu de la photo" />` : ''}${familyEditorDocument ? `<span class="family-doc-badge">📎 ${familyEditorDocument.startsWith('data:application/pdf') ? 'PDF joint' : 'Scan joint'}</span>` : ''}`;
      box.classList.toggle('hidden', !familyEditorPhoto && !familyEditorDocument);
    }
    const FAMILY_FIELD_SECTIONS = [
      { key: 'infos', icon: '', label: 'Informations', wide: ['name', 'person'] },
      { key: 'planning', icon: '📅', label: 'Planification & rappels', wide: [] },
      { key: 'details', icon: '🔎', label: 'Détails', wide: ['gift'] },
      { key: 'flags', icon: '✅', label: 'Statuts', wide: [] },
      { key: 'notes', icon: '📝', label: 'Notes & précisions', wide: ['notes'] },
      { key: 'pieces', icon: '📎', label: 'Photos & pièces jointes', wide: ['photo', 'document'] },
    ];
    const FAMILY_FIELD_SECTION_OF = {
      name: 'infos', person: 'infos', category: 'infos', status: 'infos',
      lastService: 'planning', nextService: 'planning', dueDate: 'planning', date: 'planning', time: 'planning',
      warranty: 'details', cost: 'details', estimate: 'details', amount: 'details', phone: 'details', contact: 'details', gift: 'details',
      paid: 'flags', bought: 'flags',
      notes: 'notes',
      photo: 'pieces', document: 'pieces',
    };
    function familyFieldsSectionsHtml(config, entry) {
      return FAMILY_FIELD_SECTIONS.map((section) => {
        const fields = config.fields.filter((field) => (FAMILY_FIELD_SECTION_OF[field.key] || 'details') === section.key);
        if (!fields.length) return '';
        const wideSet = new Set(section.wide);
        const fieldsHtml = fields.map((field) => familyFieldHtml(field, entry || {}, wideSet.has(field.key))).join('');
        return `<section class="family-modal-section"><h4 class="family-modal-section-title">${section.icon ? `${section.icon} ` : ''}${escapeHtml(section.label)}</h4><div class="family-modal-section-grid">${fieldsHtml}</div></section>`;
      }).join('');
    }
    const ACTION_FIELD_SECTIONS = [
      { key: 'infos', icon: '', label: 'Informations', types: ['text', 'select', 'vehicleSelect', 'tel', 'email'] },
      { key: 'planning', icon: '📅', label: 'Planification & rappels', types: ['date', 'time', 'datetime-local'] },
      { key: 'details', icon: '🔎', label: 'Détails & notes', types: ['number', 'textarea'] },
      { key: 'pieces', icon: '📎', label: 'Pièces jointes', types: ['file'] },
    ];
    function actionFieldSectionOf(field) {
      if (field.vehicleSelect) return 'infos';
      if (field.type === 'file') return 'pieces';
      if (field.type === 'date' || field.type === 'time' || field.type === 'datetime-local') return 'planning';
      if (field.type === 'number' || field.type === 'textarea') return 'details';
      return 'infos';
    }
    function actionFieldsSectionsHtml(fields, renderField) {
      return ACTION_FIELD_SECTIONS.map((section) => {
        const sectionFields = fields.filter((field) => actionFieldSectionOf(field) === section.key);
        if (!sectionFields.length) return '';
        const fieldsHtml = sectionFields.map(renderField).join('');
        return `<section class="family-modal-section action-modal-section"><h4 class="family-modal-section-title">${section.icon ? `${section.icon} ` : ''}${escapeHtml(section.label)}</h4><div class="family-modal-section-grid">${fieldsHtml}</div></section>`;
      }).join('');
    }
    function syncFamilyEntryConditional() {
      const form = document.getElementById('family-entry-fields');
      if (!form) return;
      const categorySelect = form.querySelector('[data-family-field="category"]');
      const categoryValue = categorySelect ? categorySelect.value : '';
      form.querySelectorAll('[data-conditional-field]').forEach((wrapper) => {
        wrapper.classList.toggle('hidden', wrapper.dataset.conditionalField !== categoryValue);
      });
    }
    function familyEntrySyncHint(moduleKey) {
      const hints = {
        maintenance: 'Devis / budget → onglet Budget · Date ou rappel → Agenda · Étapes à faire → Tâches. Aucun doublon : la trace reste ici.',
        bills: 'Montants et paiements → onglet Budget. Trace contractuelle et justificatifs (PDF, scans) conservés ici.',
      };
      const hint = document.getElementById('family-entry-sync-hint');
      if (!hint) return;
      hint.textContent = hints[moduleKey] || '';
      hint.classList.toggle('hidden', !hints[moduleKey]);
    }
    function openFamilyEditor(moduleKey, id = '') {
      const config = FAMILY_HUB_MODULES[moduleKey];
      if (!config) return;
      const entry = id ? familyHubList(moduleKey).find((item) => item.id === id) : null;
      if (id && !entry) return;
      document.getElementById('family-entry-module').value = moduleKey;
      document.getElementById('family-entry-id').value = entry?.id || '';
      document.getElementById('family-entry-title').textContent = `${entry ? 'Modifier' : 'Ajouter'} : ${config.title}`;
      document.getElementById('family-entry-submit').textContent = entry ? 'Enregistrer les modifications ✓' : 'Ajouter au carnet ✓';
      document.getElementById('family-entry-fields').innerHTML = familyFieldsSectionsHtml(config, entry);
      syncFamilyEntryConditional();
      familyEntrySyncHint(moduleKey);
      familyEditorPhoto = entry?.photo || '';
      familyEditorDocument = entry?.document || '';
      updateFamilyPhotoPreview();
      document.getElementById('family-entry-delete')?.classList.toggle('hidden', !entry);
      const modal = document.getElementById('family-entry-modal');
      modal.classList.remove('hidden'); modal.classList.add('flex');
    }
    function closeFamilyEditor() {
      const modal = document.getElementById('family-entry-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
      familyEditorPhoto = '';
      familyEditorDocument = '';
    }
    let familyEditorPhoto = '';
    let familyEditorDocument = '';
    let familyHubTab = 'bord';

    document.getElementById('tab-family')?.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) {
        const editableCard = event.target.closest('[data-family-open-edit]');
        if (editableCard) openFamilyEditor(editableCard.dataset.familyOpenEdit, editableCard.dataset.familyId || '');
        return;
      }
      if (button.dataset.homeProfile) { openHomeProfileUniverse(button.dataset.homeProfile); return; }
      if (button.dataset.familyEmergency) { window.location.href = `tel:${String(button.dataset.familyEmergency).replace(/\D/g, '')}`; return; }
      if (button.dataset.familyHubTab) {
        const tab = button.dataset.familyHubTab;
        if (tab === 'mobilite') { familyHubTab = 'bord'; openMobilitePage('accueil'); return; }
        familyHubTab = tab; renderFamilyHub(); return;
      }
      if (button.dataset.familyOpenMobilite) { openMobilitePage(button.dataset.familyOpenMobilite); return; }
      if (button.dataset.familyMaintenanceFilter) { familySharedMaintenanceFilter = button.dataset.familyMaintenanceFilter; renderFamilyHub(); return; }
      if (button.dataset.familyMaisonFilter) { familyMaisonFilters[button.dataset.familyMaisonFilter] = button.dataset.filterValue || 'all'; renderFamilyHub(); return; }
      if (button.dataset.familyFoyerFilter) { familyFoyerFilters[button.dataset.familyFoyerFilter] = button.dataset.filterValue || 'all'; renderFamilyHub(); return; }
      if (button.dataset.familyJump) {
        state.activeTab = button.dataset.familyJump;
        saveState(); renderNavigation();
        if (button.dataset.familyAddProfile) setTimeout(() => document.getElementById('settings-profiles')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
        if (state.activeTab === 'tasks') renderAllTasksPage();
        if (state.activeTab === 'agenda') renderAgenda();
        return;
      }
      if (button.dataset.familyAdd) { openFamilyEditor(button.dataset.familyAdd); return; }
      if (button.dataset.familyEdit) { openFamilyEditor(button.dataset.familyEdit, button.dataset.familyId || ''); return; }
      if (button.dataset.familyDelete) {
        const moduleKey = button.dataset.familyDelete;
        const entry = familyHubList(moduleKey).find((item) => item.id === button.dataset.familyId);
        if (entry && window.confirm(`Supprimer « ${familyEntryTitle(moduleKey, entry)} » ?`)) {
          deleteFamilyEntry(moduleKey, button.dataset.familyId); saveState(); renderFamilyHub(); showToast('✓ Élément supprimé');
        }
        return;
      }
      if (button.dataset.familyToggle) {
        if (toggleFamilyFlag(button.dataset.familyModule, button.dataset.familyId, button.dataset.familyToggle)) { saveState(); renderFamilyHub(); }
        return;
      }
    });
    document.getElementById('family-entry-cancel')?.addEventListener('click', closeFamilyEditor);
    document.getElementById('family-entry-delete')?.addEventListener('click', () => {
      const moduleKey = document.getElementById('family-entry-module').value;
      const id = document.getElementById('family-entry-id').value;
      const entry = id ? familyHubList(moduleKey).find((item) => item.id === id) : null;
      if (!entry) return;
      if (window.confirm(`Supprimer « ${familyEntryTitle(moduleKey, entry)} » ?`)) {
        deleteFamilyEntry(moduleKey, id); saveState(); closeFamilyEditor(); renderFamilyHub(); showToast('✓ Élément supprimé');
      }
    });
    document.getElementById('family-entry-close')?.addEventListener('click', closeFamilyEditor);
    document.getElementById('family-entry-fields')?.addEventListener('change', (event) => {
      if (event.target.dataset.familyField === 'category') syncFamilyEntryConditional();
    });
    document.getElementById('family-entry-fields')?.addEventListener('change', (event) => {
      const input = event.target;
      const fieldKey = input.dataset.familyField;
      if (fieldKey !== 'photo' && fieldKey !== 'document') return;
      const file = input.files && input.files[0];
      if (!file) return;
      const readFile = fieldKey === 'document' ? fileToDocumentDataUrl : fileToPhotoDataUrl;
      readFile(file).then((dataUrl) => {
        if (fieldKey === 'photo') familyEditorPhoto = dataUrl; else familyEditorDocument = dataUrl;
        updateFamilyPhotoPreview(); showToast('✓ Fichier prêt à enregistrer');
      }).catch(() => showToast('Fichier illisible'));
    });
    document.getElementById('family-entry-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const moduleKey = document.getElementById('family-entry-module').value;
      const id = document.getElementById('family-entry-id').value;
      const values = {};
      document.querySelectorAll('#family-entry-fields [data-family-field]').forEach((field) => {
        if (field.dataset.familyField === 'photo' || field.dataset.familyField === 'document') return;
        values[field.dataset.familyField] = field.type === 'checkbox' ? field.checked : field.value;
      });
      const entry = upsertFamilyEntry(moduleKey, id, values, familyEditorPhoto, familyEditorDocument);
      if (!entry) { showToast('⚠️ Remplis les champs obligatoires'); return; }
      if (!saveState()) return;
      closeFamilyEditor(); renderFamilyHub(); showToast('✓ Enregistré sur cette tablette');
    });

    const DEFAULT_STATE = {
      activeTab: 'home',
      appMode: 'complet',
      budget: { abonnements: [], depenses: [], plafonds: { courses: 0, cantine: 0, autres: 0 }, plafondsPersonnels: {}, objectifs: [], categories: [{ id: 'courses', label: 'Courses' }, { id: 'cantine', label: 'Cantine' }, { id: 'autres', label: 'Autres' }] },
      themeMode: 'dark',
      nightDim: false,
      wakeLockEnabled: true,
      nightStartHour: 0,
      nightEndHour: 7,
      notes: '',
      noteList: [],
      weatherPlace: { name: 'Lille', lat: 50.6292, lon: 3.0573 },
      familyChallenge: { active: false, title: '', target: 5, progress: 0, reward: '', completedAt: '' },
      dishes: [],
      mealsNext: [], mealsWeek: '', aisles: {},
      stock: [],
      products: {},
      familyHub: { maintenance: [], bills: [], contacts: [], birthdays: [], health: [] },
      mealTip: 'Prévoir d’allumer le four à 19h15',
      missionIndex: 0,
      missionCompletions: [],
      missions: DEFAULT_MISSIONS.map(m => ({ ...m })),
      parentPinHash: '',
      customMissions: [],
      dog: { lastWalkAt: null, lastBy: null, walks: [], parcours: [], lieux: [], idNumber: '', antipuceLast: '', antipuceNext: '', vaccins: [], nextVaccin: '', vermifugeNext: '', groomingNext: '', walkNotes: '', dietNotes: '', observations: '', meals: [], kibbleGrams: 4200, rationGrams: 500, rdv: { at: '', time: '', title: '', practitioner: '', clinic: '', address: '', motif: '' }, rdvs: [], vermifugeLast: '', groomingLast: '', weightIdealMin: 31, weightIdealMax: 34, treatments: [], consultations: [], docs: [], weights: [], profileBreed: '', profileSex: '', profileBirthDate: '', profileWeightTarget: '', profileSigns: '', clinicName: '', clinicPractitioner: '', clinicPhone: '', clinicEmergency: '', clinicAddress: '', emergencyClinicName: '', emergencyPhone: '', insurance: { provider: '', contract: '', coverage: '', active: true }, notifications: { meals: true, walks: true, care: true, stock: true, sms: false }, units: 'metric', language: 'fr' },
      mobilite: {
        vehicles: [
          { id: 'veh-mg-luxury', name: 'MG ZS Hybrid+ Luxury', owner: 'Papa', color: 'Blanche', fuel: 'Hybrid+', plate: '', year: '', mileage: '', tank: '', photo: '' },
          { id: 'veh-mg-confort', name: 'MG ZS Hybrid+ Confort', owner: 'Maman', color: 'Verte', fuel: 'Hybrid+', plate: '', year: '', mileage: '', tank: '', photo: '' },
          { id: 'veh-clio', name: 'Renault Clio IV', owner: 'Papa', color: 'Blanche', fuel: 'Essence', plate: '', year: '', mileage: '', tank: '', photo: '' },
        ],
        fills: [], maintenance: [], deadlines: [], insurance: [], fines: [], documents: [], contacts: [],
      },
      customMembers: [],
      profileNames: {},
      lastTaskDate: todayISO(),
      history: {},
      lastBilanNudge: '',
      firstUseAt: todayISO(),
      lastBackupAt: '',
      autoBackup: true,
      autoBackups: [],
      backupEncryption: false,
      soundEnabled: true,
      textSize: 'normal',
      highContrast: false,
      seasonDecor: true,
      accentColor: 'teal',
      ssDelayMin: 5,
      ssBrightness: 'mid',
      ssInfo: true,
      tasks: [
        { id: '0-late', title: 'Vider le lave-vaisselle', owner: 'Famille', moment: 'matin', recurrence: 'once', done: false, createdDate: yesterdayISO() },
        { id: '1', title: 'Ranger chambre & pyjama', owner: 'Hugo', moment: 'soir', recurrence: 'daily', done: false, createdDate: todayISO() },
        { id: '2', title: 'Sortie du chien', owner: 'Papa', moment: 'jour', recurrence: 'daily', done: true, createdDate: todayISO() },
        { id: '3', title: 'Mettre la table', owner: 'Famille', moment: 'soir', recurrence: 'daily', done: false, createdDate: todayISO() },
        { id: '4', title: 'Sac d’école prêt pour demain', owner: 'Hugo', moment: 'soir', recurrence: 'weekdays', done: true, createdDate: todayISO() },
        { id: '5', title: 'Lancer la machine de blanc', owner: 'Maman', moment: 'matin', recurrence: 'once', done: false, createdDate: todayISO() },
        { id: '6', title: 'Sortir les poubelles (bac vert)', owner: 'Papa', moment: 'soir', recurrence: 'once', done: false, createdDate: todayISO() },
        { id: '7', title: 'Acheter du pain frais', owner: 'Papa', moment: 'matin', recurrence: 'weekend', done: true, createdDate: todayISO() },
      ],
      hugo: {
        stars: 0, totalStars: 0, goal: 15, step1Req: 5, step2Req: 10,
        step1Reward: '10 min de jeu libre', step2Reward: 'Choix du dessert du soir',
        step1Claimed: false, step2Claimed: false,
        reward: 'Choix du film & soirée pop-corn', missionStars: 1, flashStars: 2,
        soundEnabled: true, mascotId: 'rocket', surpriseChallenges: DEFAULT_SURPRISE_CHALLENGES.slice(),
        surpriseIndex: 0, wheelAngle: 0, flashIndex: 0, lastRoutineDate: todayISO(),
        step1Celebrated: false, step2Celebrated: false, rewardHistory: [],
        routines: [
          { id: 'h-1', icon: '🛌', text: 'Ranger son pyjama et s’habiller', moment: 'matin', stars: 1, days: [0,1,2,3,4,5,6], type: 'recurring', date: '', done: false, enabled: true, skippedDates: [] },
          { id: 'h-2', icon: '🧸', text: 'Ranger ses jouets avant le dîner', moment: 'soir', stars: 1, days: [0,1,2,3,4,5,6], type: 'recurring', date: '', done: false, enabled: true, skippedDates: [] },
        ],
      },
      meals: DAYS_FULL.map((day, idx) => ({
        day,
        lunch: idx === todayDayIndex() ? 'Pâtes & légumes rôtis' : 'Déjeuner maison',
        dinner: idx === todayDayIndex() ? 'Soupe maison & tartines' : 'Soupe & tartines',
      })),
      groceries: [
        { id: 'g-1', text: 'Pain complet', checked: false },
        { id: 'g-2', text: 'Lait', checked: false },
        { id: 'g-3', text: 'Pommes', checked: false },
      ],
      agenda: [
        { id: 'a-1', title: 'Entraînement foot Hugo ⚽', date: todayISO(), time: '17:00', who: 'Hugo' },
        { id: 'a-2', title: 'Petit tour au drive 🛒', date: todayISO(), time: '18:30', who: 'Papa' },
        { id: 'a-3', title: 'Temps calme & lecture 📖', date: todayISO(), time: '20:00', who: 'Famille' },
      ],
      timers: {
        t1: { sec: 600, baseSec: 600, running: false, label: '🍳 Cuisine / Cuisson' },
        t2: { sec: 300, baseSec: 300, running: false, label: '⚡ Rangement éclair' },
        t3: { sec: 900, baseSec: 900, running: false, label: '🛁 Routine du soir' },
      },
    };

    function readStoredStateRaw() {
      let raw = null;
      try {
        raw = localStorage.getItem(STORAGE_KEY);
      } catch {}
      if (raw) return { raw, fromLegacy: false };
      for (const legacyKey of LEGACY_STORAGE_KEYS) {
        try {
          const legacyRaw = localStorage.getItem(legacyKey);
          if (legacyRaw) {
            try { localStorage.setItem(STORAGE_KEY, legacyRaw); } catch {}
            return { raw: legacyRaw, fromLegacy: true };
          }
        } catch {}
      }
      return { raw: null, fromLegacy: false };
    }

    // ---------- Historique des journées ----------
    function buildDayRecord(tasks, iso) {
      const rows = [];
      (Array.isArray(tasks) ? tasks : []).forEach((t) => {
        if (!t || isTaskSuspendedOnDate(t, iso)) return;
        let scheduled;
        if (isTaskRecurring(t)) scheduled = matchesRecurrenceOnDate(t, iso);
        else scheduled = getTaskTargetDate(t, iso) === iso;
        if (!scheduled) return;
        rows.push({ t: String(t.title || '').slice(0, 80), o: getEffectiveTaskOwner(t, iso), d: (t.done || Boolean(getTaskCompletions(t)[iso])) ? 1 : 0 });
      });
      return rows;
    }
    function ensureDayHistory(targetState, iso) {
      if (!targetState.history || typeof targetState.history !== 'object') targetState.history = {};
      if (!targetState.history[iso]) targetState.history[iso] = { tasks: [], stars: 0 };
      return targetState.history[iso];
    }
    function pruneHistory(targetState, keep = 120) {
      const keys = Object.keys(targetState.history || {}).sort();
      while (keys.length > keep) delete targetState.history[keys.shift()];
    }
    // ---------- Repas : cette semaine et la suivante ----------
    function isRealMeal(v) { return Boolean(v && v.trim()) && !['Déjeuner maison', 'Soupe & tartines'].includes(v.trim()); }
    function blankMeals(model) { return model.map((m) => ({ day: m.day, lunch: '', dinner: '' })); }
    function rollMealWeeks(target, iso) {
      const d = parseISODateLocal(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      const monday = isoFromDate(d);
      if (!Array.isArray(target.mealsNext) || target.mealsNext.length !== 7) target.mealsNext = blankMeals(target.meals);
      if (!target.mealsWeek || target.mealsWeek >= monday) { target.mealsWeek = target.mealsWeek || monday; return false; }
      // Mémoire des repas passés (90 jours), pour le tableau de bord
      const limit = parseISODateLocal(monday); limit.setDate(limit.getDate() - 90);
      const served = [];
      target.meals.forEach((m, i) => {
        const day = parseISODateLocal(target.mealsWeek); day.setDate(day.getDate() + i);
        [m.lunch, m.dinner].filter(isRealMeal).forEach((name) => served.push({ date: isoFromDate(day), name: name.trim() }));
      });
      target.mealLog = [...(Array.isArray(target.mealLog) ? target.mealLog : []), ...served].filter((x) => x.date >= isoFromDate(limit));
      target.meals = diffDaysISO(monday, target.mealsWeek) === 7 ? target.mealsNext : blankMeals(target.meals);
      target.mealsNext = blankMeals(target.meals);
      target.mealsWeek = monday;
      return true;
    }

    function applyDailyRolloverIfNeeded(targetState, isoToday = todayISO()) {
      schoolMode = targetState.vacationMode || 'auto';
      const newMealWeek = rollMealWeeks(targetState, isoToday);
      const prevTaskDate = targetState.lastTaskDate || isoToday;
      const isNewTaskDay = prevTaskDate < isoToday;
      if (isNewTaskDay) {
        try {
          const rec = ensureDayHistory(targetState, prevTaskDate);
          rec.tasks = buildDayRecord(targetState.tasks, prevTaskDate);
          pruneHistory(targetState);
        } catch {}
        targetState.tasks = (Array.isArray(targetState.tasks) ? targetState.tasks : []).map((t) => {
          if (t.ownerOverrides) {
            const kept = Object.fromEntries(Object.entries(t.ownerOverrides).filter(([d]) => d >= isoToday));
            if (Object.keys(kept).length) t = { ...t, ownerOverrides: kept }; else { t = { ...t }; delete t.ownerOverrides; }
          }
          const rec = t.recurrence || 'once';
          const cDate = t.createdDate || isoToday;
          let nextDone = Boolean(t.done);
          let nextCreated = cDate;
          if (rec !== 'once' && t.done) {
            nextDone = false;
            nextCreated = isoToday;
          }
          return {
            ...t,
            moment: normalizeMoment(t.moment),
            recurrence: rec,
            done: nextDone,
            createdDate: nextCreated,
          };
        });
        targetState.lastTaskDate = isoToday;
      }

      const prevRoutineDate = targetState.hugo?.lastRoutineDate || prevTaskDate || isoToday;
      const isNewRoutineDay = prevRoutineDate < isoToday;
      if (targetState.hugo) {
        if (isNewRoutineDay) {
          targetState.hugo.routines = (Array.isArray(targetState.hugo.routines) ? targetState.hugo.routines : []).map((r) => ({
            ...r,
            done: false,
          }));
        }
        targetState.hugo.lastRoutineDate = isoToday;
      }
      return newMealWeek || isNewTaskDay || isNewRoutineDay;
    }

    function normalizeBudget(b, isoToday) {
      const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : 0; };
      const src = b && typeof b === 'object' ? b : {};
      const defaultCats = [{ id: 'courses', label: 'Courses' }, { id: 'cantine', label: 'Cantine' }, { id: 'autres', label: 'Autres' }];
      const categories = (Array.isArray(src.categories) ? src.categories : [])
        .filter((c) => c && c.id && c.label)
        .map((c) => ({ id: String(c.id).slice(0, 30), label: String(c.label).slice(0, 30) }))
        .slice(0, 20);
      const cats = categories.length ? categories : defaultCats;
      const catIds = cats.map((c) => c.id);
      const plafondsSrc = (src && src.plafonds) || {};
      const plafonds = {};
      Object.entries(plafondsSrc).forEach(([k, v]) => { plafonds[String(k).slice(0, 30)] = num(v); });
      return {
        abonnements: (Array.isArray(src.abonnements) ? src.abonnements : []).slice(0, 100).map((s, i) => {
          const qui = String((s && s.qui) || 'Famille').slice(0, 40);
          const type = s && s.type === 'personnelle' ? 'personnelle'
            : s && s.type === 'familiale' ? 'familiale'
            : (qui === 'Famille' ? 'familiale' : 'personnelle');
          return {
            id: String((s && s.id) || `sub-${i}`),
            nom: String((s && s.nom) || '').slice(0, 60),
            montant: num(s && s.montant),
            qui,
            type,
          };
        }),
        depenses: (Array.isArray(src.depenses) ? src.depenses : []).slice(0, 500).map((d, i) => {
          const qui = String((d && d.qui) || 'Famille').slice(0, 40);
          const type = d && d.type === 'personnelle' ? 'personnelle'
            : d && d.type === 'familiale' ? 'familiale'
            : (qui === 'Famille' ? 'familiale' : 'personnelle');
          return {
            id: String((d && d.id) || `exp-${i}`),
            montant: num(d && d.montant),
            categorie: d && catIds.includes(d.categorie) ? d.categorie : (catIds.includes('autres') ? 'autres' : (catIds[0] || 'autres')),
            date: d && /^\d{4}-\d{2}-\d{2}$/.test(String(d.date)) ? String(d.date) : isoToday,
            qui,
            type,
            note: String((d && d.note) || '').slice(0, 120),
            ...(d && (d.source === 'mobilite' || d.source === 'maison' || d.mobiliteId) ? {
              source: d.source === 'maison' ? 'maison' : 'mobilite',
              mobiliteKind: String(d.mobiliteKind || ''),
              mobiliteId: String(d.mobiliteId || ''),
              vehicleId: String(d.vehicleId || ''),
            } : {}),
          };
        }),
        plafonds,
        plafondsPersonnels: (() => {
          const srcPP = (src && src.plafondsPersonnels) || {};
          const out = {};
          Object.entries(srcPP).forEach(([who, v]) => {
            const n = num(v);
            if (n > 0 && String(who).trim()) out[String(who).slice(0, 40)] = n;
          });
          return out;
        })(),
        objectifs: (Array.isArray(src && src.objectifs) ? src.objectifs : []).slice(0, 50).map((o, i) => ({
          id: String((o && o.id) || `obj-${i}`),
          nom: String((o && o.nom) || '').slice(0, 60),
          cible: num(o && o.cible),
          epargne: num(o && o.epargne),
        })),
        categories: cats,
      };
    }
    function petObjectEntries(list) {
      return (Array.isArray(list) ? list : [])
        .map((value, index) => ({ value, index }))
        .filter(({ value }) => value && typeof value === 'object' && !Array.isArray(value));
    }
    function normalizePetObjectList(list) {
      return petObjectEntries(list).map(({ value }) => value);
    }
    function normalizePetDog(dog) {
      const source = dog && typeof dog === 'object' && !Array.isArray(dog) ? dog : {};
      const objectOrEmpty = (value) => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
      return {
        ...DEFAULT_STATE.dog,
        ...source,
        rdv: { ...DEFAULT_STATE.dog.rdv, ...objectOrEmpty(source.rdv) },
        insurance: { ...DEFAULT_STATE.dog.insurance, ...objectOrEmpty(source.insurance) },
        notifications: { ...DEFAULT_STATE.dog.notifications, ...objectOrEmpty(source.notifications) },
        walks: normalizePetObjectList(source.walks),
        parcours: normalizePetObjectList(source.parcours),
        lieux: normalizePetObjectList(source.lieux),
        vaccins: normalizePetObjectList(source.vaccins),
        meals: normalizePetObjectList(source.meals),
        rdvs: normalizePetObjectList(source.rdvs),
        treatments: normalizePetObjectList(source.treatments),
        consultations: normalizePetObjectList(source.consultations),
        docs: normalizePetObjectList(source.docs),
        weights: normalizePetObjectList(source.weights),
      };
    }
    function normalizeMobilite(mobilite) {
      const source = mobilite && typeof mobilite === 'object' && !Array.isArray(mobilite) ? mobilite : {};
      return {
        ...structuredClone(DEFAULT_STATE.mobilite),
        ...source,
        vehicles: Array.isArray(source.vehicles) ? normalizePetObjectList(source.vehicles).map((vehicle) => ({ ...vehicle, photo: normalizeFamilyPhoto(vehicle?.photo) })) : structuredClone(DEFAULT_STATE.mobilite.vehicles),
        fills: normalizePetObjectList(source.fills),
        maintenance: normalizePetObjectList(source.maintenance),
        deadlines: normalizePetObjectList(source.deadlines),
        insurance: normalizePetObjectList(source.insurance),
        fines: normalizePetObjectList(source.fines),
        documents: normalizePetObjectList(source.documents),
        contacts: normalizePetObjectList(source.contacts),
      };
    }
    function normalizeImportedState(parsed) {
      const isoToday = todayISO();
      const allowedOwners = [...FIXED_OWNERS, ...normalizeCustomMembers(parsed.customMembers).map((m) => m.name)];
      const normalizedTasks = (Array.isArray(parsed.tasks) ? parsed.tasks : DEFAULT_STATE.tasks).map((t) => ({
        ...t,
        moment: normalizeMoment(t.moment),
        recurrence: t.recurrence || 'once',
        done: Boolean(t.done),
        createdDate: t.createdDate || isoToday,
        ownerOverrides: (() => {
          if (!t.ownerOverrides || typeof t.ownerOverrides !== 'object') return undefined;
          const o = Object.fromEntries(Object.entries(t.ownerOverrides).filter(([d, v]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && allowedOwners.includes(v)));
          return Object.keys(o).length ? o : undefined;
        })(),
        completions: (() => {
          if (!t.completions || typeof t.completions !== 'object') return undefined;
          const out = {};
          Object.entries(t.completions).forEach(([d, c]) => {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !c || typeof c !== 'object') return;
            out[d] = { by: String(c.by || 'Famille').slice(0, 40), at: String(c.at || '').slice(0, 30) };
          });
          return Object.keys(out).length ? out : undefined;
        })(),
      }));
      const mergedTimers = {
        t1: { ...DEFAULT_STATE.timers.t1, ...(parsed.timers?.t1 || {}) },
        t2: { ...DEFAULT_STATE.timers.t2, ...(parsed.timers?.t2 || {}) },
        t3: { ...DEFAULT_STATE.timers.t3, ...(parsed.timers?.t3 || {}) },
      };
      Object.entries(parsed.timers || {}).forEach(([id, t]) => {
        if (!/^c-\d+$/.test(id) || !t || typeof t !== 'object' || Object.keys(mergedTimers).length >= 9) return;
        const base60 = Math.max(60, Math.min(5940, Number(t.baseSec) || 300));
        mergedTimers[id] = {
          sec: Math.max(0, Math.min(5940, Number(t.sec) || 0)), baseSec: base60,
          running: Boolean(t.running), endAt: t.endAt ? Number(t.endAt) : null,
          label: String(t.label || '⏱ Chrono').slice(0, 32),
        };
      });
      const base = {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        lastTaskDate: parsed.lastTaskDate || isoToday,
        tasks: normalizedTasks,
        familyHub: normalizeFamilyHub(parsed.familyHub),
        dishes: normalizeDishes(parsed),
        history: (parsed.history && typeof parsed.history === 'object' && !Array.isArray(parsed.history)) ? parsed.history : {},
        missions: normalizeMissions(parsed),
        missionCompletions: normalizeMissionCompletions(parsed.missionCompletions, allowedOwners),
        parentPin: /^\d{4}$/.test(String(parsed.parentPin || '')) ? String(parsed.parentPin) : undefined,
        parentPinHash: /^(sha256:[0-9a-f]{64}|fnv:[0-9a-f]{8})$/.test(String(parsed.parentPinHash || '')) ? String(parsed.parentPinHash) : '',
        autoBackups: (Array.isArray(parsed.autoBackups) ? parsed.autoBackups : [])
          .filter((b) => b && /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || '')))
          .slice(0, AUTO_BACKUP_MAX)
          .map((b) => ({ date: String(b.date), at: String(b.at || '') })),
        soundEnabled: parsed.soundEnabled !== false,
        backupEncryption: Boolean(parsed.backupEncryption),
        textSize: ['normal', 'large', 'xlarge'].includes(parsed.textSize) ? parsed.textSize : 'normal',
        highContrast: Boolean(parsed.highContrast),
        seasonDecor: parsed.seasonDecor !== false,
        appMode: parsed.appMode === 'essentiel' ? 'essentiel' : 'complet',
        budget: normalizeBudget(parsed.budget, isoToday),
        accentColor: ['teal', 'rose', 'amber'].includes(parsed.accentColor) ? parsed.accentColor : 'teal',
        customMembers: normalizeCustomMembers(parsed.customMembers),
        profileNames: normalizeProfileNames(parsed.profileNames),
        notes: typeof parsed.notes === 'string' ? parsed.notes : '',
        noteList: (() => {
          const list = normalizeNoteList(parsed.noteList);
          if (!list.length && typeof parsed.notes === 'string' && parsed.notes.trim()) return [{ id: 'legacy-note', text: parsed.notes.trim().slice(0, 140), author: 'Famille', createdAt: '' }];
          return list;
        })(),
        weatherPlace: (() => {
          const p = parsed.weatherPlace;
          if (p && typeof p.name === 'string' && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon))) {
            return { name: p.name.slice(0, 60), lat: Number(p.lat), lon: Number(p.lon) };
          }
          return { ...DEFAULT_STATE.weatherPlace };
        })(),
        familyChallenge: (() => {
          const c = parsed.familyChallenge;
          if (!c || typeof c !== 'object') return { ...DEFAULT_STATE.familyChallenge };
          return {
            active: Boolean(c.active),
            title: String(c.title || '').slice(0, 60),
            target: Math.max(1, Math.min(99, parseInt(c.target, 10) || 5)),
            progress: Math.max(0, parseInt(c.progress, 10) || 0),
            reward: String(c.reward || '').slice(0, 60),
            completedAt: typeof c.completedAt === 'string' ? c.completedAt : '',
          };
        })(),
        mealTip: typeof parsed.mealTip === 'string' ? parsed.mealTip : DEFAULT_STATE.mealTip,
        dog: normalizePetDog(parsed.dog),
        mobilite: normalizeMobilite(parsed.mobilite),
        hugo: {
          ...structuredClone(DEFAULT_STATE.hugo),
          ...(parsed.hugo || {}),
          step1Claimed: Boolean(parsed.hugo?.step1Claimed),
          step2Claimed: Boolean(parsed.hugo?.step2Claimed),
          lastRoutineDate: parsed.hugo?.lastRoutineDate || parsed.lastTaskDate || isoToday,
          routines: normalizeRoutines(parsed.hugo?.routines || DEFAULT_STATE.hugo.routines),
          rewardHistory: normalizeHistory(parsed.hugo?.rewardHistory),
        },
        timers: mergedTimers,
      };
      applyDailyRolloverIfNeeded(base, isoToday);
      return base;
    }

    function loadState() {
      let raw = null;
      try { raw = readStoredStateRaw().raw; } catch {}
      if (!raw) return structuredClone(DEFAULT_STATE);
      try {
        return normalizeImportedState(JSON.parse(raw));
      } catch {
        try { localStorage.setItem(RECOVERY_KEY, raw); } catch {}
        return structuredClone(DEFAULT_STATE);
      }
    }

    let state = loadState();
    let currentHomeWeather = null;

    // ---------- Code parent : stockage par hash (SHA-256 via Web Crypto, repli FNV-1a) ----------
    function fnv1a(str) {
      let h = 0x811c9dc5;
      for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
      return (h >>> 0).toString(16).padStart(8, '0');
    }
    async function hashPin(pin) {
      const input = 'famille-v1:' + pin;
      if (window.crypto && crypto.subtle) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
        return 'sha256:' + Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
      return 'fnv:' + fnv1a(input);
    }
    if (state.parentPin && /^\d{4}$/.test(String(state.parentPin))) {
      hashPin(String(state.parentPin)).then((h) => { state.parentPinHash = h; delete state.parentPin; saveState(); });
    }

    const undoStack = [];
    let currentFilter = 'all';
    let currentMomentFilter = 'all';
    let cfgDraftDays = [0,1,2,3,4,5,6];
    let quickDraftDays = [0,1,2,3,4,5,6];
    let quickTaskType = 'recurring';
    let activeKidView = 'missions';
    let kidMomentFilter = 'now';
    let mascotSpeechOverride = '';
    let pendingJsonImport = null;
    let wheelSpinTimeout = null;
    let wheelDrawing = false;

    let missionSec = (DEFAULT_MISSIONS[0].min || 7) * 60;
    let missionRunning = false;
    let missionEndAt = null, flashEndAt = null, surpriseEndAt = null;
    function kidRemain(endAt, fallback) {
      return endAt ? Math.max(0, Math.ceil((endAt - Date.now()) / 1000)) : fallback;
    }
    let missionInt = null;
    let missionCompletionContext = null;

    let flashSeconds = 180, flashRunning = false, flashInterval = null;
    let surpriseSeconds = 120, surpriseRunning = false, surpriseInterval = null;

    function playTimerChime() {
      try { closeScreensaver(); } catch {}
      if (!state.soundEnabled && !state.hugo?.soundEnabled) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        for (let burst = 0; burst < 3; burst++) {
          [0, 0.18].forEach((offset, i) => {
            const t0 = now + burst * 0.7 + offset;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(i === 0 ? 880 : 1174.66, t0);
            gain.gain.setValueAtTime(0.22, t0);
            gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t0);
            osc.stop(t0 + 0.15);
          });
        }
      } catch {}
    }

    function playReminderChime(force = false) {
      if (!force && !state.soundEnabled) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        [659.25, 987.77].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.16);
          gain.gain.setValueAtTime(0.12, now + i * 0.16);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.16);
          osc.stop(now + i * 0.16 + 0.36);
        });
      } catch {}
    }

    function applyComfortPrefs() {
      const root = document.documentElement;
      root.style.fontSize = state.textSize === 'xlarge' ? '20px' : state.textSize === 'large' ? '18px' : '';
      root.classList.toggle('high-contrast', Boolean(state.highContrast));
      root.setAttribute('data-accent', state.accentColor || 'teal');
      syncComfortSettingsUI();
      renderSeasonDecor();
    }

    const SEASON_ICONS = { hiver: '❄️', printemps: '🌸', ete: '☀️', automne: '🍂' };
    function currentSeason(date = new Date()) {
      const m = date.getMonth();
      if (m >= 2 && m <= 4) return 'printemps';
      if (m >= 5 && m <= 7) return 'ete';
      if (m >= 8 && m <= 10) return 'automne';
      return 'hiver';
    }
    function renderSeasonDecor() {
      const box = document.getElementById('season-decor');
      if (!box) return 0;
      box.textContent = '';
      if (!state.seasonDecor) return 0;
      const icon = SEASON_ICONS[currentSeason()] || '❄️';
      for (let i = 0; i < 10; i++) {
        const s = document.createElement('span');
        s.textContent = icon;
        s.style.left = `${(i * 97) % 100}%`;
        s.style.animationDuration = `${12 + (i % 5) * 4}s`;
        s.style.animationDelay = `${(i % 6) * 3}s`;
        box.appendChild(s);
      }
      return 10;
    }

    function syncComfortSettingsUI() {
      const sndBtn = document.getElementById('btn-toggle-reminder-sound');
      if (sndBtn) {
        sndBtn.textContent = state.soundEnabled ? 'Actif ✓' : 'Désactivé';
        sndBtn.className = `min-h-[44px] px-4 rounded-xl text-xs font-extrabold cursor-pointer ${state.soundEnabled ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-slate-300'}`;
      }
      const ts = document.getElementById('cfg-text-size');
      if (ts) ts.value = state.textSize || 'normal';
      const hcBtn = document.getElementById('btn-toggle-contrast');
      if (hcBtn) {
        hcBtn.textContent = state.highContrast ? 'Actif ✓' : 'Désactivé';
        hcBtn.className = `min-h-[44px] px-4 rounded-xl text-xs font-extrabold cursor-pointer ${state.highContrast ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-slate-300'}`;
      }
      const seasonBtn = document.getElementById('btn-toggle-season');
      if (seasonBtn) {
        seasonBtn.textContent = state.seasonDecor ? 'Activé ✓' : 'Désactivé';
        seasonBtn.className = `min-h-[44px] px-4 rounded-xl text-xs font-extrabold cursor-pointer ${state.seasonDecor ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-slate-300'}`;
      }
      const modeBtn = document.getElementById('btn-toggle-app-mode');
      if (modeBtn) {
        modeBtn.textContent = state.appMode === 'essentiel' ? 'Activé ✓' : 'Désactivé';
        modeBtn.className = `min-h-[44px] px-4 rounded-xl text-xs font-extrabold cursor-pointer ${state.appMode === 'essentiel' ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-slate-300'}`;
      }
      document.querySelectorAll('[data-accent-choice]').forEach((btn) => {
        const active = btn.getAttribute('data-accent-choice') === (state.accentColor || 'teal');
        btn.classList.toggle('ring-2', active);
        btn.classList.toggle('ring-white', active);
      });
    }

    function saveState() {
      try {
        petRebuildSync();
        mobiliteRebuildSync();
        mobiliteBudgetSync();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        return true;
      } catch {
        try { showToast('⚠️ Sauvegarde impossible : stockage du navigateur plein. Exportez une sauvegarde JSON dans les Réglages.'); } catch {}
        return false;
      }
    }
    function pushUndoSnapshot() {
      try { undoStack.push(JSON.stringify(state)); if (undoStack.length > 25) undoStack.shift(); syncUndoButton(); } catch {}
    }
    function syncUndoButton() {
      const dis = undoStack.length === 0;
      ['btn-undo-global', 'btn-undo-kid', 'btn-pet-undo', 'btn-mobilite-undo'].forEach((id) => { const b = document.getElementById(id); if (b) b.disabled = dis; });
    }
    function performUndo() {
      if (!undoStack.length) return;
      state = normalizeImportedState(JSON.parse(undoStack.pop()));
      saveState(); renderAll();
      const petModal = document.getElementById('pet-page-modal');
      if (petModal && !petModal.classList.contains('hidden')) renderPetPage();
      const mobiliteModal = document.getElementById('mobilite-page-modal');
      if (mobiliteModal && !mobiliteModal.classList.contains('hidden')) renderMobilitePage();
      showToast('↶ Dernière action annulée');
    }
    function showToast(msg) {
      const box = document.getElementById('toast-box');
      if (!box) return;
      const el = document.createElement('div');
      el.className = 'px-4 py-2 rounded-full bg-[#1A2528] border border-amber-500/35 text-white text-xs sm:text-sm font-semibold shadow-xl';
      el.textContent = msg;
      box.appendChild(el);
      setTimeout(() => el.remove(), 2400);
    }
    function spawnStars(x, y, count = 6) {
      for (let i = 0; i < count; i++) {
        const s = document.createElement('span');
        s.className = 'star-burst-piece';
        s.textContent = i % 2 === 0 ? '⭐' : '✨';
        s.style.left = `${(x || window.innerWidth / 2) + (Math.random() - 0.5) * 90}px`;
        s.style.top = `${(y || window.innerHeight / 2) + (Math.random() - 0.5) * 30}px`;
        document.body.appendChild(s);
        setTimeout(() => s.remove(), 920);
      }
    }
    function formatClock(sec) {
      const safe = Math.max(0, Number(sec) || 0);
      return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
    }
    function formatElapsedAgo(isoStr) {
      if (!isoStr) return '';
      const diffMs = Date.now() - new Date(isoStr).getTime();
      if (Number.isNaN(diffMs) || diffMs < 0) return '';
      const mins = Math.floor(diffMs / 60000);
      if (mins < 1) return 'à l’instant';
      if (mins < 60) return `il y a ${mins} min`;
      const hrs = Math.floor(mins / 60);
      const remMin = mins % 60;
      return remMin > 0 ? `il y a ${hrs} h ${remMin}` : `il y a ${hrs} h`;
    }
    function normalizeMissions(parsed) {
      let list = Array.isArray(parsed.missions) ? parsed.missions : [...DEFAULT_MISSIONS, ...(Array.isArray(parsed.customMissions) ? parsed.customMissions : [])];
      list = list.filter(m => m && String(m.title || '').trim()).slice(0, 40).map(m => ({
        title: String(m.title).trim().slice(0, 65), tip: String(m.tip || '').slice(0, 90), min: Math.max(1, Math.min(60, parseInt(m.min, 10) || 7)),
        date: /^\d{4}-\d{2}-\d{2}$/.test(String(m.date || '')) ? String(m.date) : '',
        days: Array.isArray(m.days) ? [...new Set(m.days.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : [],
        doneDates: Array.isArray(m.doneDates) ? m.doneDates.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(String(d))).slice(-8) : [],
      }));
      return list.length ? list : DEFAULT_MISSIONS.map(m => ({ ...m }));
    }
    function normalizeMissionCompletions(list, allowedOwners = []) {
      const allowed = new Set(allowedOwners);
      return (Array.isArray(list) ? list : []).slice(-100).map((entry, index) => {
        if (!entry || typeof entry !== 'object') return null;
        const participants = [...new Set((Array.isArray(entry.participants) ? entry.participants : [])
          .map(value => String(value || '').trim().slice(0, 40))
          .filter(value => value && (!allowed.size || allowed.has(value))))].slice(0, 12);
        const parsedStars = parseInt(entry.hugoStars, 10);
        return {
          id: String(entry.id || `mission-completion-${index}`).slice(0, 80),
          date: /^\d{4}-\d{2}-\d{2}$/.test(String(entry.date || '')) ? String(entry.date) : '',
          mission: String(entry.mission || '').trim().slice(0, 65),
          participants,
          hugoStars: participants.includes('Hugo') ? Math.max(0, Math.min(3, Number.isFinite(parsedStars) ? parsedStars : 1)) : 0,
          source: String(entry.source || '').slice(0, 20),
        };
      }).filter(Boolean);
    }
    function getAllMissions() {
      if (!Array.isArray(state.missions) || !state.missions.length) state.missions = normalizeMissions(state);
      return state.missions;
    }
    function dowIdx(iso) { const d = parseISODateLocal(iso).getDay(); return d === 0 ? 6 : d - 1; }
    function missionMode(m) { return m.date ? 'date' : ((Array.isArray(m.days) && m.days.length) ? 'days' : 'rotation'); }
    function isMissionProgrammedFor(m, iso) {
      if (m.date) return m.date === iso;
      if (Array.isArray(m.days) && m.days.length) return m.days.includes(dowIdx(iso));
      return false;
    }
    function missionRotationPool() {
      const all = getAllMissions();
      const r = all.filter(m => missionMode(m) === 'rotation');
      return r.length ? r : all;
    }
    function advanceMission() {
      const iso = todayISO(); const cur = getCurrentMission();
      if (isMissionProgrammedFor(cur, iso)) cur.doneDates = [...(cur.doneDates || []).slice(-7), iso];
      else state.missionIndex = (state.missionIndex || 0) + 1;
    }
    function getCurrentMission() {
      const iso = todayISO();
      const prog = getAllMissions().find(m => isMissionProgrammedFor(m, iso) && !(m.doneDates || []).includes(iso));
      if (prog) return prog;
      const pool = missionRotationPool();
      const startIso = state.missionRotationStart || '2024-01-01';
      const days = Math.max(0, Math.round((parseISODateLocal(iso) - parseISODateLocal(startIso)) / 86400000));
      const idx = (((days + (state.missionIndex || 0)) % pool.length) + pool.length) % pool.length;
      return pool[idx];
    }
    function isCurrentMissionDoneToday() {
      const iso = todayISO();
      const cur = getCurrentMission();
      return (Array.isArray(state.missionCompletions) ? state.missionCompletions : []).some(c => c.date === iso && c.mission === cur.title);
    }
    function addHugoStars(delta, cx, cy, burst = 5) {
      const amt = Number(delta) || 0;
      try { ensureDino(); state.hugo.wallet = Math.max(0, (Number(state.hugo.wallet) || 0) + amt); } catch {}
      try { const dh = ensureDayHistory(state, todayISO()); dh.stars = Math.max(0, (Number(dh.stars) || 0) + amt); } catch {}
      if (amt > 0) {
        const prevStars = state.hugo.stars;
        state.hugo.stars += amt;
        state.hugo.totalStars += amt;
        if (burst > 0) spawnStars(cx, cy, burst);
        if (prevStars < state.hugo.goal && state.hugo.stars >= state.hugo.goal) {
          showToast('🎁 Coffre d’Hugo prêt ! Tu peux réclamer ta récompense !');
        }
      } else if (amt < 0) {
        state.hugo.stars = Math.max(0, state.hugo.stars + amt);
        state.hugo.totalStars = Math.max(0, state.hugo.totalStars + amt);
      }
    }

    function normalizeMissionParticipants(value) {
      const allowed = ownerNames();
      const list = Array.isArray(value) ? value : [value];
      return [...new Set(list.map(name => String(name || '').trim()).filter(name => allowed.includes(name)))].slice(0, 12);
    }
    function completeMission(participants, hugoStars = 0, source = 'dashboard', cx, cy) {
      const selected = normalizeMissionParticipants(participants);
      if (!selected.length) { showToast('Sélectionne au moins une personne.'); return null; }
      const current = getCurrentMission();
      const includesHugo = selected.includes('Hugo');
      const parsedStars = parseInt(hugoStars, 10);
      const stars = includesHugo ? Math.max(1, Math.min(3, Number.isFinite(parsedStars) ? parsedStars : clampStars(state.hugo.missionStars))) : 0;
      pushUndoSnapshot();
      missionRunning = false;
      if (missionInt) { clearInterval(missionInt); missionInt = null; }
      missionEndAt = null;
      const completion = {
        id: `mission-completion-${Date.now()}`,
        date: todayISO(),
        mission: current.title,
        participants: selected,
        hugoStars: stars,
        source: String(source || 'dashboard').slice(0, 20),
      };
      state.missionCompletions = [...(Array.isArray(state.missionCompletions) ? state.missionCompletions : []), completion].slice(-100);
      if (stars > 0) addHugoStars(stars, cx, cy, 5);
      const iso = todayISO();
      if (isMissionProgrammedFor(current, iso)) current.doneDates = [...(current.doneDates || []).slice(-7), iso];
      missionSec = (getCurrentMission().min || 7) * 60;
      saveState(); renderDashboard(); renderKidSpace();
      const names = selected.map(profileLabel).join(', ');
      showToast(`Mission validée • ${names}${stars ? ` • +${stars} ⭐ pour Hugo` : ''}`);
      return completion;
    }
    function syncMissionCompletionStars() {
      const container = document.getElementById('mission-completion-participants');
      const row = document.getElementById('mission-completion-stars-row');
      const stars = document.getElementById('mission-completion-stars');
      if (!row || !stars) return;
      const hugoInput = container ? Array.from(container.querySelectorAll('input[data-mission-participant]')).find(input => input.value === 'Hugo') : null;
      const selected = Boolean(hugoInput && hugoInput.checked);
      row.classList.toggle('hidden', !selected);
      if (!selected) stars.value = String(clampStars(state.hugo.missionStars || 1));
      else if (!['1', '2', '3'].includes(stars.value)) stars.value = String(clampStars(state.hugo.missionStars || 1));
    }
    function openMissionCompletionModal(source = 'dashboard') {
      const modal = document.getElementById('mission-completion-modal');
      if (!modal) return;
      const remaining = missionRunning ? kidRemain(missionEndAt, missionSec) : 0;
      missionCompletionContext = { source, resumeSeconds: remaining };
      missionRunning = false;
      if (missionInt) { clearInterval(missionInt); missionInt = null; }
      missionEndAt = null;
      missionSec = remaining || missionSec;
      document.getElementById('mission-completion-mission').textContent = getCurrentMission().title;
      const container = document.getElementById('mission-completion-participants');
      container.innerHTML = ownerNames().map(name => `
        <label class="family-check min-h-[48px] rounded-xl bg-white/5 px-3 cursor-pointer">
          <input type="checkbox" data-mission-participant value="${escapeHtml(name)}" />
          <span>${escapeHtml(profileLabel(name))}</span>
        </label>`).join('');
      document.getElementById('mission-completion-stars').value = String(clampStars(state.hugo.missionStars || 1));
      syncMissionCompletionStars();
      modal.classList.remove('hidden'); modal.classList.add('flex');
      renderDashboard(); renderKidSpace();
    }
    function closeMissionCompletionModal(resume = false) {
      const modal = document.getElementById('mission-completion-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
      const context = missionCompletionContext;
      missionCompletionContext = null;
      if (resume && context && context.resumeSeconds > 0) {
        missionRunning = true;
        missionEndAt = Date.now() + context.resumeSeconds * 1000;
        if (!missionInt) missionInt = setInterval(tickMissionTimer, 1000);
        renderDashboard(); renderKidSpace();
      }
    }
    function confirmMissionCompletion() {
      const container = document.getElementById('mission-completion-participants');
      const selected = container ? Array.from(container.querySelectorAll('input[data-mission-participant]')).filter(input => input.checked).map(input => input.value) : [];
      const stars = document.getElementById('mission-completion-stars')?.value || '0';
      const completion = completeMission(selected, stars, missionCompletionContext?.source || 'dashboard');
      if (completion) closeMissionCompletionModal(false);
    }

    const badgeClasses = { Hugo: 'badge-hugo', Papa: 'badge-papa', Maman: 'badge-maman', Famille: 'badge-famille' };
    // ---------- Profils famille (début) ----------
    function customMembers() { return Array.isArray(state.customMembers) ? state.customMembers : []; }
    function customNames() { return customMembers().map((m) => m.name); }
    function isCustomMember(name) { return customMembers().some((m) => m.name === name); }
    function memberColor(name) { const m = customMembers().find((x) => x.name === name); return m ? m.color : null; }
    function profileLabel(name) {
      const key = String(name || '');
      return state?.profileNames?.[key] || key;
    }
    function renameFixedOwner(key, value) {
      if (!['Papa', 'Maman', 'Hugo'].includes(key)) return false;
      const name = String(value || '').trim().replace(/\s+/g, ' ').slice(0, 20);
      if (!name) { showToast('Donne un prénom'); return false; }
      const previous = profileLabel(key);
      const labels = FIXED_OWNERS.filter((owner) => owner !== key).map((owner) => profileLabel(owner)).concat(customNames());
      if (labels.some((label) => String(label).toLowerCase() === name.toLowerCase())) { showToast('Ce nom existe déjà'); return false; }
      if (!state.profileNames || typeof state.profileNames !== 'object') state.profileNames = {};
      state.profileNames[key] = name;
      saveState(); renderOwnerControls(); renderProfilesUI(); renderAll();
      showToast(`✓ ${previous} est maintenant affiché comme ${name}`);
      return true;
    }
    function ownerNames() { return [...FIXED_OWNERS, ...customNames()]; }
    function selectOwnerNames() { return ['Famille', 'Papa', 'Maman', 'Hugo', ...customNames()]; }
    function badgeClass(name) {
      if (FIXED_OWNERS.includes(name)) return badgeClasses[name];
      if (isCustomMember(name)) return 'text-white';
      return 'bg-slate-700 text-white';
    }
    function badgeStyle(name) { const c = memberColor(name); return c ? `background:${c};color:#fff;` : ''; }
    const PILL_STYLES = { Papa: 'bg-blue-950/80 text-blue-200', Maman: 'bg-pink-950/80 text-pink-200', Hugo: 'bg-amber-950/80 text-amber-200', Famille: 'bg-teal-950/80 text-teal-200' };
    const FILTER_STYLES = { all: 'bg-slate-700 text-white', Famille: 'bg-teal-950/80 text-teal-300 hover:bg-teal-900', Papa: 'bg-blue-950/80 text-blue-300 hover:bg-blue-900', Maman: 'bg-pink-950/80 text-pink-300 hover:bg-pink-900', Hugo: 'bg-amber-950/80 text-amber-300 hover:bg-amber-900' };
    function pillStyle(name) { const c = memberColor(name); return c ? `background:${c}26;color:${c};` : ''; }
    function barClass(name) { return { Papa: 'bg-blue-600', Maman: 'bg-pink-600', Hugo: 'bg-amber-500', Famille: 'bg-teal-600' }[name] || ''; }
    function barStyleInline(name) { const c = memberColor(name); return c ? `background:${c};` : ''; }
    function normalizeProfileNames(input) {
      const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
      const output = {};
      ['Papa', 'Maman', 'Hugo'].forEach((key) => {
        const value = String(source[key] || '').trim().replace(/\s+/g, ' ').slice(0, 20);
        if (value) output[key] = value;
      });
      return output;
    }
    function normalizeCustomMembers(list) {
      if (!Array.isArray(list)) return [];
      const seen = new Set(['papa', 'maman', 'hugo', 'famille']);
      const out = [];
      list.forEach((m) => {
        if (!m || typeof m.name !== 'string') return;
        const name = m.name.trim().replace(/\s+/g, ' ').slice(0, 20);
        const key = name.toLowerCase();
        if (!name || seen.has(key)) return;
        if (!/^#[0-9a-fA-F]{6}$/.test(String(m.color || ''))) return;
        seen.add(key);
        out.push({ name, color: String(m.color) });
      });
      return out;
    }
    // ---------- Profils famille (fin) ----------

    function getHugoTaskStars(t, isoDate = todayISO()) {
      if (!isHugoInvolved(t, isoDate)) return 0;
      const linkedR = t.hugoRoutineId ? state.hugo.routines.find(r => r.id === t.hugoRoutineId) : null;
      const raw = t.stars ?? linkedR?.stars ?? 1;
      return clampStars(raw);
    }

    function ensureTaskLinkedToRoutine(r, isoToday = todayISO()) {
      const rStars = clampStars(r.stars);
      r.stars = rStars;
      const existing = state.tasks.find(t => t.hugoRoutineId === r.id);
      const targetRec = r.type === 'oneoff' ? 'once' : 'weekdays_custom';
      const targetDue = r.type === 'oneoff' ? (r.date || isoToday) : isoToday;
      if (existing && existing.owner !== 'Hugo' && isHugoInvolved(existing)) {
        // Tâche en rotation : on garde propriétaire, rotation et récurrence, on synchronise seulement le contenu
        existing.title = r.text;
        existing.moment = normalizeMoment(r.moment);
        existing.stars = rStars;
        existing.done = Boolean(r.done);
        return existing;
      }
      // Ancien lien laissé par une réattribution d'un jour : la tâche reste à son responsable
      if (existing && existing.owner !== 'Hugo') return existing;
      if (existing) {
        existing.title = r.text;
        existing.owner = 'Hugo';
        existing.moment = normalizeMoment(r.moment);
        existing.stars = rStars;
        existing.recurrence = targetRec;
        existing.days = r.type === 'recurring' ? (r.days || [0,1,2,3,4,5,6]).slice() : undefined;
        existing.dueDate = targetDue;
        existing.createdDate = r.type === 'oneoff' ? targetDue : (existing.createdDate || isoToday);
        existing.done = Boolean(r.done);
        return existing;
      }
      const created = {
        id: `t-hugo-${r.id}`,
        hugoRoutineId: r.id,
        title: r.text,
        owner: 'Hugo',
        moment: normalizeMoment(r.moment),
        stars: rStars,
        recurrence: targetRec,
        days: r.type === 'recurring' ? (r.days || [0,1,2,3,4,5,6]).slice() : undefined,
        dueDate: targetDue,
        createdDate: targetDue,
        done: Boolean(r.done),
      };
      state.tasks.unshift(created);
      return created;
    }

    function ensureRoutineLinkedToTask(t, isoToday = todayISO()) {
      const tStars = clampStars(t.stars);
      t.stars = tStars;
      if (t.hugoRoutineId) {
        const existing = state.hugo.routines.find(r => r.id === t.hugoRoutineId);
        if (existing) {
          existing.text = t.title;
          existing.moment = normalizeMoment(t.moment);
          existing.stars = tStars;
          existing.done = Boolean(t.done);
          if (t.recurrence === 'once') {
            existing.type = 'oneoff';
            existing.date = getTaskTargetDate(t, isoToday);
          } else {
            existing.type = 'recurring';
            existing.days = Array.isArray(t.days) && t.days.length ? t.days.slice() : [0,1,2,3,4,5,6];
          }
          return existing;
        }
      }
      const rId = `r-${t.id}`;
      t.hugoRoutineId = rId;
      const isOnce = (t.recurrence || 'once') === 'once';
      const newRoutine = {
        id: rId,
        icon: inferRoutineIcon(t.title),
        text: t.title,
        moment: normalizeMoment(t.moment),
        stars: tStars,
        type: isOnce ? 'oneoff' : 'recurring',
        date: isOnce ? getTaskTargetDate(t, isoToday) : '',
        days: isOnce ? [todayDayIndex()] : (Array.isArray(t.days) && t.days.length ? t.days.slice() : [0,1,2,3,4,5,6]),
        done: Boolean(t.done),
        enabled: true,
        skippedDates: [],
      };
      state.hugo.routines.push(newRoutine);
      return newRoutine;
    }

    function syncHugoTasksBidirectional(origin = 'both') {
      const isoToday = todayISO();
      state.hugo.routines = normalizeRoutines(state.hugo.routines);

      if (origin === 'routines') {
        const activeIds = new Set(state.hugo.routines.map(r => r.id));
        state.tasks = state.tasks.filter((t) => {
          if (!isHugoInvolved(t) || !t.hugoRoutineId || activeIds.has(t.hugoRoutineId)) return true;
          const standaloneFamilyStar = (t.owner || 'Famille') === 'Famille' && Number(t.stars) > 0 && !t.rotationEnabled;
          if (standaloneFamilyStar) {
            delete t.hugoRoutineId;
            delete t.stars;
            return true;
          }
          return false;
        });
        state.hugo.routines.forEach(r => ensureTaskLinkedToRoutine(r, isoToday));
      } else if (origin === 'tasks') {
        const hugoTasks = state.tasks.filter(t => isHugoInvolved(t));
        const keptRoutineIds = new Set();
        hugoTasks.forEach(t => {
          const r = ensureRoutineLinkedToTask(t, isoToday);
          keptRoutineIds.add(r.id);
        });
        state.hugo.routines = state.hugo.routines.filter(r => keptRoutineIds.has(r.id));
      } else {
        state.hugo.routines.forEach(r => {
          const linked = state.tasks.find(t => t.hugoRoutineId === r.id);
          if (linked) {
            r.done = Boolean(linked.done);
            r.text = linked.title;
            r.moment = normalizeMoment(linked.moment);
            const s = clampStars(linked.stars ?? r.stars);
            r.stars = s;
            linked.stars = s;
          } else {
            ensureTaskLinkedToRoutine(r, isoToday);
          }
        });
        state.tasks.filter(t => isHugoInvolved(t)).forEach(t => {
          const linkedR = state.hugo.routines.find(r => r.id === t.hugoRoutineId);
          if (linkedR) {
            t.done = Boolean(linkedR.done);
            t.title = linkedR.text;
            t.moment = normalizeMoment(linkedR.moment);
            const s = clampStars(t.stars ?? linkedR.stars);
            t.stars = s;
            linkedR.stars = s;
          } else {
            ensureRoutineLinkedToTask(t, isoToday);
          }
        });
      }
    }

    function deleteTaskWithStarConsistency(taskId) {
      const target = state.tasks.find(x => x.id === taskId);
      if (!target) return false;
      const wasHugoDone = taskAwardsHugoStars(target);
      const starRefund = wasHugoDone ? getHugoTaskStars(target) : 0;
      state.tasks = state.tasks.filter(x => x.id !== taskId);
      if (target.hugoRoutineId) state.hugo.routines = state.hugo.routines.filter(r => r.id !== target.hugoRoutineId);
      if (isHugoInvolved(target)) {
        syncHugoTasksBidirectional('tasks');
      }
      if (starRefund > 0) {
        addHugoStars(-starRefund, 0, 0, 0);
        showToast(`Tâche supprimée • −${starRefund} ⭐ ajustée(s)`);
      }
      return true;
    }

    function toggleHugoTaskDone(taskOrRoutine, nextDone, clickEvent = null) {
      pushUndoSnapshot();
      const isoToday = todayISO();
      let r = null;
      let t = null;
      if (taskOrRoutine && 'hugoRoutineId' in taskOrRoutine) {
        t = taskOrRoutine;
        r = state.hugo.routines.find(x => x.id === t.hugoRoutineId) || ensureRoutineLinkedToTask(t, isoToday);
      } else {
        r = taskOrRoutine;
        t = state.tasks.find(x => x.hugoRoutineId === r.id) || ensureTaskLinkedToRoutine(r, isoToday);
      }
      const prevDone = Boolean(r.done);
      const targetDone = typeof nextDone === 'boolean' ? nextDone : !prevDone;
      if (prevDone === targetDone) return;

      const starValue = clampStars(t.stars ?? r.stars);
      r.stars = starValue;
      t.stars = starValue;
      r.done = targetDone;
      t.done = targetDone;
      addHugoStars(targetDone ? starValue : -starValue, clickEvent?.clientX, clickEvent?.clientY, targetDone ? 5 : 0);
      saveState();
      renderDashboard();
      renderAllTasksPage();
      renderKidSpace();
    }

    // ---------- Bilan de la semaine ----------
    let bilanWeekOffset = 0;
    function mondayOf(iso) {
      const d = parseISODateLocal(iso);
      const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
      d.setDate(d.getDate() - idx);
      return d;
    }
    function isoFromDate(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
    function computeWeekReport(offset) {
      const today = todayISO();
      const start = mondayOf(today);
      start.setDate(start.getDate() + offset * 7);
      const days = [];
      const people = {};
      ownerNames().forEach((n) => { people[n] = { p: 0, d: 0 }; });
      const missed = {};
      let stars = 0, planned = 0, done = 0;
      for (let i = 0; i < 7; i++) {
        const d = new Date(start); d.setDate(start.getDate() + i);
        const iso = isoFromDate(d);
        let rows = null, st = 0;
        if (iso === today) { rows = buildDayRecord(state.tasks, iso); st = Number(state.history?.[iso]?.stars) || 0; }
        else if (state.history?.[iso]) { rows = state.history[iso].tasks || []; st = Number(state.history[iso].stars) || 0; }
        const future = iso > today;
        let dp = 0, dd = 0;
        (rows || []).forEach((r) => {
          dp++; if (r.d) dd++;
          const o = people[r.o] ? r.o : 'Famille';
          people[o].p++; if (r.d) people[o].d++;
          if (!r.d && iso !== today) { missed[r.t] = (missed[r.t] || 0) + 1; }
        });
        planned += dp; done += dd; stars += st;
        days.push({ iso, label: DAYS_SHORT[i], hasData: Boolean(rows) && dp > 0, planned: dp, done: dd, future, isToday: iso === today });
      }
      const topMissed = Object.entries(missed).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).slice(0, 5);
      return { start, end: (() => { const e = new Date(start); e.setDate(e.getDate() + 6); return e; })(), days, people, planned, done, stars, topMissed };
    }
    function renderBilan() {
      const rep = computeWeekReport(bilanWeekOffset);
      const fmt = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
      document.getElementById('bilan-range').textContent = `${fmt(rep.start)} → ${fmt(rep.end)}${bilanWeekOffset === 0 ? ' • semaine en cours' : ''}`;
      document.getElementById('bilan-next').disabled = bilanWeekOffset >= 0;
      document.getElementById('bilan-next').classList.toggle('opacity-30', bilanWeekOffset >= 0);
      const pct = (d, p) => p ? Math.round((d / p) * 100) : 0;
      const totalPct = pct(rep.done, rep.planned);
      let html = '';
      if (!rep.planned) {
        html += `<div class="rounded-xl bg-white/[0.03] border border-white/10 p-4 text-sm text-slate-300">Pas encore de données pour cette semaine. L'historique se remplit chaque soir : revenez demain pour voir apparaître la journée d'aujourd'hui.</div>`;
      } else {
        html += `<div class="grid grid-cols-3 gap-2">
          <div class="rounded-xl bg-white/[0.03] border border-white/10 p-3 text-center"><div class="text-xs text-slate-400">Tâches faites</div><div class="font-display text-2xl font-extrabold text-white tabular-nums">${rep.done}<span class="text-base text-slate-400"> / ${rep.planned}</span></div></div>
          <div class="rounded-xl bg-white/[0.03] border border-white/10 p-3 text-center"><div class="text-xs text-slate-400">Réussite</div><div class="font-display text-2xl font-extrabold text-teal-300 tabular-nums">${totalPct} %</div></div>
          <div class="rounded-xl bg-white/[0.03] border border-white/10 p-3 text-center"><div class="text-xs text-slate-400">Étoiles d'Hugo</div><div class="font-display text-2xl font-extrabold text-amber-300 tabular-nums">${rep.stars} ⭐</div></div>
        </div>`;
        html += `<div class="rounded-xl bg-white/[0.03] border border-white/10 p-3"><div class="text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-2">Jour par jour</div><div class="grid grid-cols-7 gap-2 items-end">` +
          rep.days.map((d) => {
            const h = d.hasData ? Math.max(6, pct(d.done, d.planned)) : 0;
            return `<div class="flex flex-col items-center gap-1"><div class="text-xs text-slate-400 tabular-nums">${d.hasData ? pct(d.done, d.planned) + ' %' : (d.future ? '' : '—')}</div><div class="w-full h-20 rounded-lg bg-white/5 flex items-end overflow-hidden"><div class="w-full ${d.isToday ? 'bg-amber-400' : 'bg-teal-500'}" style="height:${h}%"></div></div><div class="text-xs font-bold ${d.isToday ? 'text-amber-300' : 'text-slate-300'}">${d.label}</div></div>`;
          }).join('') + `</div></div>`;
        html += `<div class="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2"><div class="text-xs font-extrabold uppercase tracking-wider text-slate-300">Par personne</div>` +
          Object.keys(rep.people).filter((k) => rep.people[k].p > 0).map((k) => {
            const v = rep.people[k];
            return `<div class="flex items-center gap-2"><span class="w-20 text-sm font-bold text-white">${escapeHtml(profileLabel(k))}</span><div class="flex-1 h-3 rounded-full bg-white/10 overflow-hidden"><div class="h-full ${barClass(k)}" style="width:${pct(v.d, v.p)}%;${barStyleInline(k)}"></div></div><span class="w-24 text-right text-sm tabular-nums text-slate-200">${v.d} / ${v.p} • ${pct(v.d, v.p)} %</span></div>`;
          }).join('') + `</div>`;
        if (rep.topMissed.length) {
          html += `<div class="rounded-xl bg-white/[0.03] border border-white/10 p-3"><div class="text-xs font-extrabold uppercase tracking-wider text-rose-300 mb-2">À améliorer : tâches les plus oubliées</div><ul class="space-y-1">` +
            rep.topMissed.map(([t, n]) => `<li class="flex items-center justify-between gap-2 text-sm text-slate-200"><span class="truncate">${escapeHtml(t)}</span><span class="shrink-0 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 text-xs font-bold">${n} fois</span></li>`).join('') + `</ul></div>`;
        } else {
          html += `<div class="rounded-xl bg-teal-500/10 border border-teal-400/30 p-3 text-sm text-teal-200 font-semibold">🎉 Aucune tâche oubliée sur les jours déjà terminés. Bravo la famille !</div>`;
        }
      }
      document.getElementById('bilan-body').innerHTML = html;
    }
    function openBilan() { bilanWeekOffset = 0; renderBilan(); const m = document.getElementById('bilan-modal'); m.classList.remove('hidden'); m.classList.add('flex'); }
    function closeBilan() { const m = document.getElementById('bilan-modal'); m.classList.add('hidden'); m.classList.remove('flex'); }
    document.getElementById('btn-open-bilan').addEventListener('click', openBilan);
    document.getElementById('bilan-close').addEventListener('click', closeBilan);
    document.getElementById('bilan-modal').addEventListener('click', (e) => { if (e.target.id === 'bilan-modal') closeBilan(); });
    document.getElementById('bilan-prev').addEventListener('click', () => { bilanWeekOffset -= 1; renderBilan(); });
    document.getElementById('bilan-next').addEventListener('click', () => { if (bilanWeekOffset < 0) { bilanWeekOffset += 1; renderBilan(); } });

    // ---------- Sauvegarde ----------
    function backupReferenceDate() {
      return String(state.lastBackupAt || '').slice(0, 10) || state.firstUseAt || todayISO();
    }
    function backupDaysAgo() { return diffDaysISO(todayISO(), backupReferenceDate()); }
    // ---------- Sauvegarde chiffrée (AES-GCM + PBKDF2, mot de passe jamais stocké) ----------
    const ENCRYPTED_FORMAT = 'tableau-famille-chiffre';
    function isEncryptedBackup(obj) { return !!obj && typeof obj === 'object' && obj.format === ENCRYPTED_FORMAT; }
    function b64FromBytes(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); }
    function bytesFromB64(b64) { const s = atob(b64); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; }
    async function deriveBackupKey(password, saltB64) {
      const baseKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: bytesFromB64(saltB64), iterations: 100000, hash: 'SHA-256' }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    }
    async function encryptBackupText(plaintext, password) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveBackupKey(password, b64FromBytes(salt));
      const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plaintext));
      return JSON.stringify({ format: ENCRYPTED_FORMAT, version: 1, salt: b64FromBytes(salt), iv: b64FromBytes(iv), data: b64FromBytes(new Uint8Array(data)) });
    }
    async function decryptBackupText(envelope, password) {
      const key = await deriveBackupKey(password, envelope.salt);
      const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytesFromB64(envelope.iv) }, key, bytesFromB64(envelope.data));
      return new TextDecoder().decode(data);
    }
    let backupPasswordMode = null;
    let pendingBackupExport = null;
    let pendingEncryptedImport = null;
    let pendingImportFileName = '';
    function recoveryRaw() { try { return localStorage.getItem(RECOVERY_KEY); } catch { return null; } }
    function restoreRecovery() {
      const raw = recoveryRaw();
      if (!raw) { showToast('Aucune copie de secours disponible'); return; }
      let parsed;
      try { parsed = normalizeImportedState(JSON.parse(raw)); } catch { showToast('Copie de secours illisible ou incompatible avec cette version'); return; }
      if (!window.confirm('Restaurer la copie de secours ? Les données actuelles seront remplacées.')) return;
      pushUndoSnapshot();
      state = parsed;
      try { localStorage.removeItem(RECOVERY_KEY); } catch {}
      saveState(); renderOwnerControls(); renderProfilesUI(); renderAll(); renderBackupUI();
      showToast('Copie de secours restaurée ✓');
    }
    function exportBackup(rawText, run) {
      if (!state.backupEncryption) { run(rawText); return; }
      let sessionPw = null;
      try { sessionPw = sessionStorage.getItem(SESSION_PW_KEY); } catch {}
      if (sessionPw) {
        encryptBackupText(rawText, sessionPw).then((encrypted) => run(encrypted)).catch(() => showToast('Chiffrement impossible'));
        return;
      }
      pendingBackupExport = { rawText, run };
      openBackupPasswordModal('export');
    }
    function openBackupPasswordModal(mode) {
      backupPasswordMode = mode;
      const input = document.getElementById('backup-password-input');
      const confirm = document.getElementById('backup-password-confirm');
      const err = document.getElementById('backup-password-error');
      if (input) input.value = '';
      if (confirm) confirm.value = '';
      if (err) err.textContent = '';
      const rem = document.getElementById('backup-password-remember');
      if (rem) rem.checked = false;
      const remWrap = document.getElementById('backup-password-remember-wrap');
      if (remWrap) remWrap.classList.toggle('hidden', mode !== 'export');
      const title = document.getElementById('backup-password-title');
      if (title) title.textContent = mode === 'export' ? '🔐 Chiffrer la sauvegarde' : '🔐 Déchiffrer la sauvegarde';
      const help = document.getElementById('backup-password-help');
      if (help) help.textContent = mode === 'export'
        ? 'Choisis un mot de passe (4 caractères minimum). Il sera nécessaire pour importer cette sauvegarde : note-le dans un endroit sûr, sans lui le fichier reste illisible !'
        : 'Cette sauvegarde est chiffrée. Saisis son mot de passe pour la déchiffrer.';
      const confirmWrap = document.getElementById('backup-password-confirm-wrap');
      if (confirmWrap) confirmWrap.classList.toggle('hidden', mode !== 'export');
      const m = document.getElementById('backup-password-modal');
      if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
      if (input) setTimeout(() => input.focus(), 50);
    }
    function closeBackupPasswordModal() {
      backupPasswordMode = null;
      pendingBackupExport = null;
      pendingEncryptedImport = null;
      const m = document.getElementById('backup-password-modal');
      if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
    }
    async function confirmBackupPassword() {
      const input = document.getElementById('backup-password-input');
      const confirm = document.getElementById('backup-password-confirm');
      const err = document.getElementById('backup-password-error');
      const pw = input ? input.value : '';
      const fail = (msg) => { if (err) err.textContent = msg; };
      if (backupPasswordMode === 'export') {
        if (pw.length < 4) { fail('Choisis un mot de passe d’au moins 4 caractères'); return; }
        if (pw !== (confirm ? confirm.value : '')) { fail('Les deux mots de passe ne correspondent pas'); return; }
        const remCheck = document.getElementById('backup-password-remember');
        if (remCheck && remCheck.checked) { try { sessionStorage.setItem(SESSION_PW_KEY, pw); } catch {} }
        const pending = pendingBackupExport;
        closeBackupPasswordModal();
        if (!pending) return;
        try {
          const encrypted = await encryptBackupText(pending.rawText, pw);
          Promise.resolve(pending.run(encrypted)).catch(() => showToast('Opération impossible'));
        } catch { showToast('Chiffrement impossible'); }
      } else if (backupPasswordMode === 'import') {
        const env = pendingEncryptedImport;
        if (!env) return;
        try {
          const rawObj = JSON.parse(await decryptBackupText(env, pw));
          const fileName = pendingImportFileName;
          closeBackupPasswordModal();
          showImportSummary(rawObj, fileName);
        } catch { fail('Mot de passe incorrect ou fichier illisible'); }
      }
    }
    function syncBackupEncryptionUI() {
      const b = document.getElementById('btn-toggle-backup-encryption');
      if (!b) return;
      b.textContent = state.backupEncryption ? 'Actif ✓' : 'Désactivé';
      b.className = `min-h-[44px] px-4 rounded-xl text-xs font-extrabold cursor-pointer ${state.backupEncryption ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-slate-300'}`;
    }
    function syncSessionPwUI() {
      const st = document.getElementById('session-pw-status');
      if (!st) return;
      let pw = null;
      try { pw = sessionStorage.getItem(SESSION_PW_KEY); } catch {}
      st.textContent = pw ? 'Mémorisé pour cette session (effacé à la fermeture)' : 'Non mémorisé';
      const b = document.getElementById('btn-forget-session-pw');
      if (b) b.classList.toggle('hidden', !pw);
    }
    let storageWarned = false;
    async function updateStorageIndicator() {
      const el = document.getElementById('storage-usage');
      try {
        if (navigator.storage && navigator.storage.estimate) {
          const { usage = 0, quota = 0 } = await navigator.storage.estimate();
          const pct = quota ? Math.min(100, Math.round((usage / quota) * 100)) : 0;
          if (el) {
            el.textContent = `Stockage utilisé : ${pct} %${quota ? ` (${Math.round(usage / 1048576)} Mo / ${Math.round(quota / 1048576)} Mo)` : ''}`;
            el.className = `text-xs font-bold py-1 ${pct >= 80 ? 'text-rose-300' : 'text-slate-400'}`;
          }
          if (pct >= 80 && !storageWarned) { storageWarned = true; showToast('⚠️ Stockage presque plein : fais une sauvegarde et libère de la place'); }
          return pct;
        }
      } catch {}
      if (el) el.textContent = '';
      return null;
    }
    function downloadBackup() {
      exportBackup(JSON.stringify(state, null, 2), (text) => {
        try {
          const blob = new Blob([text], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = `tableau-famille-sauvegarde-${todayISO()}.json`;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          state.lastBackupAt = new Date().toISOString();
          saveState(); renderBackupUI();
          showToast('💾 Sauvegarde téléchargée');
        } catch (e) { showToast('Impossible de télécharger la sauvegarde'); }
      });
    }
    function offsiteDaysAgo() { return diffDaysISO(todayISO(), String(state.lastOffsiteAt || '').slice(0, 10) || state.firstUseAt || todayISO()); }
    // Partage Android (Drive, e-mail, Quick Share) ; sinon téléchargement, à copier soi-même
    async function shareTextFile(name, text) {
      const file = new File([text], name, { type: 'text/plain' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: name }); return 'shared'; }
        catch (e) { if (e.name === 'AbortError') return 'cancel'; }
      }
      const url = URL.createObjectURL(file); const a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      return 'downloaded';
    }
    function shareBackup() {
      exportBackup(JSON.stringify(state), async (text) => {
        const res = await shareTextFile(`tableau-famille-sauvegarde-${todayISO()}.txt`, text);
        if (res === 'cancel') return;
        if (res === 'downloaded' && !window.confirm('Le fichier est dans Téléchargements. L’as-tu copié ailleurs que sur la tablette ?')) return;
        state.lastOffsiteAt = new Date().toISOString(); saveState(); renderBackupUI(); showToast('Copie hors tablette notée ✓');
      });
    }
    function renderBackupUI() {
      const chip = document.getElementById('btn-backup-reminder');
      if (chip) { chip.classList.toggle('hidden', offsiteDaysAgo() < OFFSITE_REMINDER_DAYS); chip.title = 'Envoyer une copie de sauvegarde hors de la tablette'; }
      const st = document.getElementById('backup-status');
      if (st) {
        const lastAuto = state.autoBackups[0];
        const autoTxt = lastAuto ? `dernière copie auto : ${lastAuto.date.split('-').reverse().join('/')} • ${state.autoBackups.length} copie(s) conservée(s)` : 'aucune copie automatique pour le moment';
        const last = state.lastBackupAt ? new Date(state.lastBackupAt).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : null;
        const off = state.lastOffsiteAt ? `copie hors tablette il y a ${offsiteDaysAgo()} j` : 'aucune copie hors tablette';
        st.textContent = `${autoTxt}${last ? ` • dernier export : ${last}` : ''} • ${off}`;
        st.className = `text-xs font-bold ${offsiteDaysAgo() >= OFFSITE_REMINDER_DAYS ? 'text-amber-300' : 'text-slate-400'}`;
      }
      const b = document.getElementById('btn-toggle-auto-backup');
      if (b) {
        b.textContent = state.autoBackup ? 'Actif ✓' : 'Désactivé';
        b.className = `min-h-[44px] px-4 rounded-xl text-xs font-extrabold cursor-pointer ${state.autoBackup ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-slate-300'}`;
      }
      const list = document.getElementById('auto-backup-list');
      if (list) {
        list.innerHTML = state.autoBackups.length ? state.autoBackups.map((entry) => {
          const label = entry.date.split('-').reverse().join('/');
          return `<div class="flex items-center justify-between gap-2 py-1.5 border-b border-white/[0.06] last:border-0"><span class="text-xs font-bold text-slate-200">${label}</span><span class="flex gap-1.5"><button type="button" data-auto-backup-action="download" data-date="${entry.date}" class="min-h-[36px] px-2.5 rounded-lg bg-white/10 text-white text-xs font-bold cursor-pointer">JSON</button><button type="button" data-auto-backup-action="restore" data-date="${entry.date}" class="min-h-[36px] px-2.5 rounded-lg bg-teal-600 text-white text-xs font-bold cursor-pointer">Restaurer</button><button type="button" data-auto-backup-action="delete" data-date="${entry.date}" class="min-h-[36px] px-2.5 rounded-lg bg-rose-950 text-rose-200 text-xs font-bold cursor-pointer">Suppr.</button></span></div>`;
        }).join('') : '<p class="text-xs text-slate-500 py-1">Une copie sera créée automatiquement chaque soir après 18 h.</p>';
      }
      syncBackupEncryptionUI();
      syncSessionPwUI();
      const rs = document.getElementById('recovery-status');
      if (rs) rs.textContent = recoveryRaw() ? 'Copie disponible ✓' : 'Aucune copie pour le moment';
      const rb = document.getElementById('btn-restore-recovery');
      if (rb) rb.classList.toggle('hidden', !recoveryRaw());
      updateStorageIndicator();
    }
    // ---------- Copies automatiques (début) ----------
    function autoBackupKey(iso) { return STORAGE_KEY + '_AUTO_' + iso; }
    function createAutoBackup() {
      const iso = todayISO();
      if (state.autoBackups.some((b) => b.date === iso)) return false;
      try { localStorage.setItem(autoBackupKey(iso), JSON.stringify(state)); } catch { showToast('Stockage plein : copie automatique impossible'); return false; }
      state.autoBackups.unshift({ date: iso, at: new Date().toISOString() });
      while (state.autoBackups.length > AUTO_BACKUP_MAX) {
        const old = state.autoBackups.pop();
        try { localStorage.removeItem(autoBackupKey(old.date)); } catch {}
      }
      saveState(); renderBackupUI();
      showToast(`💾 Copie automatique du ${iso.split('-').reverse().join('/')}`);
      return true;
    }
    function maybeAutoBackup() {
      if (!state.autoBackup) return;
      if (new Date().getHours() < 18) return;
      createAutoBackup();
    }
    function restoreAutoBackup(iso) {
      if (!window.confirm(`Restaurer la copie du ${iso.split('-').reverse().join('/')} ?\nLes données actuelles seront remplacées.`)) return;
      try {
        const raw = localStorage.getItem(autoBackupKey(iso));
        if (!raw) { showToast('Copie introuvable'); renderBackupUI(); return; }
        const parsed = JSON.parse(raw);
        parsed.autoBackups = state.autoBackups;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        window.location.reload();
      } catch { showToast('Restauration impossible'); }
    }
    function deleteAutoBackup(iso) {
      if (!window.confirm(`Supprimer la copie du ${iso.split('-').reverse().join('/')} ?`)) return;
      try { localStorage.removeItem(autoBackupKey(iso)); } catch {}
      state.autoBackups = state.autoBackups.filter((b) => b.date !== iso);
      saveState(); renderBackupUI(); showToast('Copie supprimée');
    }
    function downloadAutoBackup(iso) {
      const raw = localStorage.getItem(autoBackupKey(iso));
      if (!raw) { showToast('Copie introuvable'); renderBackupUI(); return; }
      exportBackup(raw, (text) => {
        try {
          const blob = new Blob([text], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = `tableau-famille-sauvegarde-${iso}.json`;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          showToast('💾 Copie téléchargée');
        } catch { showToast('Impossible de télécharger la copie'); }
      });
    }
    // ---------- Copies automatiques (fin) ----------

    document.getElementById('tp-month-last').addEventListener('change', (e) => {
      document.getElementById('tp-month-day').disabled = e.target.checked;
      updateTaskPlannerSummary();
    });


    // ---------- Suppression d'une tâche (confirmation si elle est récurrente) ----------
    let deleteTaskId = null;
    function afterTaskChange() { saveState(); renderDashboard(); renderAllTasksPage(); renderKidSpace(); }
    function requestDeleteTask(t) {
      if (!t) return;
      if (!isTaskRecurring(t)) {
        pushUndoSnapshot(); deleteTaskWithStarConsistency(t.id); afterTaskChange();
        showToast('Tâche supprimée (↶ pour annuler)');
        return;
      }
      deleteTaskId = t.id;
      document.getElementById('dt-task').textContent = t.title;
      document.getElementById('dt-note').textContent = `Cette tâche revient ${describeTaskSchedule ? '(' + String(describeTaskSchedule(t)).toLowerCase() + ')' : 'régulièrement'} : la supprimer l’efface pour toujours.`;
      const canSkip = !t.done && !isTaskSuspendedOnDate(t, todayISO());
      document.getElementById('dt-skip').classList.toggle('hidden', !canSkip);
      const m = document.getElementById('delete-task-modal'); m.classList.remove('hidden'); m.classList.add('flex');
    }
    function closeDeleteTask() { const m = document.getElementById('delete-task-modal'); m.classList.add('hidden'); m.classList.remove('flex'); deleteTaskId = null; }
    document.getElementById('delete-task-modal').addEventListener('click', (e) => {
      if (e.target.id === 'delete-task-modal' || e.target.closest('#dt-cancel')) { closeDeleteTask(); return; }
      const t = state.tasks.find(x => x.id === deleteTaskId); if (!t) { closeDeleteTask(); return; }
      if (e.target.closest('#dt-skip')) {
        pushUndoSnapshot();
        const d = parseISODateLocal(todayISO()); d.setDate(d.getDate() + 1);
        t.suspendEnabled = true; t.suspendFrom = todayISO(); t.suspendReturnDate = isoFromDate(d);
        if (isHugoInvolved(t)) syncHugoTasksBidirectional('tasks');
        closeDeleteTask(); afterTaskChange(); showToast('⏭ Pas aujourd’hui : elle revient demain');
      } else if (e.target.closest('#dt-delete')) {
        pushUndoSnapshot(); deleteTaskWithStarConsistency(t.id);
        closeDeleteTask(); afterTaskChange(); showToast('Tâche supprimée pour toujours (↶ pour annuler)');
      }
    });

    // ---------- Réattribution d'une tâche pour aujourd'hui ----------

    let reassignTaskId = null;
    function openReassign(taskId) {
      const t = state.tasks.find(x => x.id === taskId); if (!t) return;
      reassignTaskId = taskId; renderReassign();
      const m = document.getElementById('reassign-modal'); m.classList.remove('hidden'); m.classList.add('flex');
    }
    function closeReassign() { const m = document.getElementById('reassign-modal'); m.classList.add('hidden'); m.classList.remove('flex'); reassignTaskId = null; }
    function renderReassign() {
      const t = state.tasks.find(x => x.id === reassignTaskId); if (!t) return;
      const iso = todayISO(); const eff = getEffectiveTaskOwner(t, iso); const base = t.owner || 'Famille';
      document.getElementById('ra-task').textContent = t.title;
      document.getElementById('ra-owners').innerHTML = ownerNames().map((o) => `<button type="button" data-ra-owner="${escapeHtml(o)}" class="min-h-[54px] rounded-xl font-extrabold text-base cursor-pointer border-2 ${o === eff ? 'border-amber-300 ring-2 ring-white/60' : 'border-transparent'} ${badgeClass(o)}" style="${badgeStyle(o)}">${escapeHtml(profileLabel(o))}${o === eff ? ' ✓' : ''}</button>`).join('');
      const overridden = Boolean(t.ownerOverrides && t.ownerOverrides[iso]);
      const recurringTask = isTaskRecurring(t);
      document.getElementById('ra-note').textContent = recurringTask ? `Valable uniquement aujourd’hui : la récurrence et le responsable habituel (${profileLabel(base)}) ne changent pas.` : `Cette tâche ne revient pas : le responsable change définitivement (actuellement ${profileLabel(base)}).`;
      const rb = document.getElementById('ra-reset');
      rb.classList.toggle('hidden', !recurringTask || !overridden); rb.textContent = `↩ Revenir à ${profileLabel(base)}`; rb.dataset.raOwner = base;
      refreshProfileLabels();
    }
    function reassignTaskToday(taskId, newOwner) {
      const t = state.tasks.find(x => x.id === taskId); if (!t || !ownerNames().includes(newOwner)) return;
      const iso = todayISO();
      const before = getEffectiveTaskOwner(t, iso);
      if (before === newOwner) { closeReassign(); return; }
      if (!isTaskRecurring(t)) {
        const hadHugo = isHugoInvolved(t);
        const hadStarsOnce = taskAwardsHugoStars(t) ? getHugoTaskStars(t) : 0;
        pushUndoSnapshot();
        t.owner = newOwner; delete t.ownerOverrides;
        if (newOwner === 'Hugo' && t.stars === undefined) t.stars = 1;
        if (!['Hugo', 'Famille'].includes(newOwner) && !t.rotationEnabled) delete t.stars;
        const newStarsOnce = taskAwardsHugoStars(t) ? getHugoTaskStars(t) : 0;
        if (newStarsOnce !== hadStarsOnce) addHugoStars(newStarsOnce - hadStarsOnce, 0, 0, 0);
        if (hadHugo && !isHugoInvolved(t) && t.hugoRoutineId) { state.hugo.routines = state.hugo.routines.filter(r => r.id !== t.hugoRoutineId); delete t.hugoRoutineId; }
        syncHugoTasksBidirectional('tasks');
        saveState(); closeReassign(); renderAll();
        showToast(`↔ « ${t.title} » : ${profileLabel(newOwner)}`);
        return;
      }
      const hadStars = taskAwardsHugoStars(t) ? getHugoTaskStars(t) : 0;
      pushUndoSnapshot();
      if (!t.ownerOverrides) t.ownerOverrides = {};
      const hasRotation = Boolean(t.rotationEnabled && Array.isArray(t.rotationOwners) && t.rotationOwners.length > 0);
      if (newOwner === (t.owner || 'Famille') && !hasRotation) delete t.ownerOverrides[iso]; else t.ownerOverrides[iso] = newOwner;
      if (!Object.keys(t.ownerOverrides).length) delete t.ownerOverrides;
      if (newOwner === 'Hugo' && t.stars === undefined) t.stars = 1;
      const newStars = taskAwardsHugoStars(t) ? getHugoTaskStars(t) : 0;
      if (newStars !== hadStars) addHugoStars(newStars - hadStars, 0, 0, 0);
      syncHugoTasksBidirectional('tasks');
      saveState(); closeReassign(); renderAll();
      showToast(`↔ « ${t.title} » : ${profileLabel(newOwner)} aujourd’hui`);
    }
    document.getElementById('reassign-modal').addEventListener('click', (e) => {
      if (e.target.id === 'reassign-modal' || e.target.closest('#ra-close')) { closeReassign(); return; }
      const b = e.target.closest('[data-ra-owner]'); if (b) reassignTaskToday(reassignTaskId, b.dataset.raOwner);
    });

    // ---------- Confirmation parent ----------
    let pcCallback = null;
    function parentPinSet() { return Boolean(state.parentPinHash) || /^\d{4}$/.test(String(state.parentPin || '')); }
    function requireParent(message, cb, opts = {}) {
      if (!parentPinSet() && !opts.force) { cb(); return; }
      pcCallback = cb;
      document.getElementById('pc-msg').textContent = message + (parentPinSet() ? ' Saisis le code parent.' : ' Un parent confirme ?');
      document.getElementById('pc-pin-wrap').classList.toggle('hidden', !parentPinSet());
      document.getElementById('pc-pin').value = ''; document.getElementById('pc-err').textContent = '';
      const m = document.getElementById('parent-confirm-modal'); m.classList.remove('hidden'); m.classList.add('flex');
      if (parentPinSet()) setTimeout(() => document.getElementById('pc-pin').focus(), 50);
    }
    function closeParentConfirm() { const m = document.getElementById('parent-confirm-modal'); m.classList.add('hidden'); m.classList.remove('flex'); pcCallback = null; }
    async function submitParentConfirm() {
      const entered = document.getElementById('pc-pin').value;
      let ok = true;
      if (parentPinSet()) {
        if (state.parentPin) ok = entered === String(state.parentPin);
        else ok = (await hashPin(entered)) === state.parentPinHash;
      }
      if (!ok) {
        document.getElementById('pc-err').textContent = 'Code incorrect'; document.getElementById('pc-pin').value = ''; return;
      }
      const cb = pcCallback; closeParentConfirm(); if (cb) cb();
    }
    document.getElementById('pc-ok').addEventListener('click', submitParentConfirm);
    document.getElementById('pc-cancel').addEventListener('click', closeParentConfirm);
    document.getElementById('pc-pin').addEventListener('keydown', (e) => { if (e.key === 'Enter') submitParentConfirm(); });
    document.getElementById('kid-cfg-pin').addEventListener('change', async (e) => {
      const v = String(e.target.value || '').replace(/\D/g, '').slice(0, 4);
      e.target.value = '';
      if (v && v.length < 4) { showToast('Le code doit avoir 4 chiffres'); return; }
      if (v) {
        state.parentPinHash = await hashPin(v);
        showToast('Code parent enregistré');
      } else {
        state.parentPinHash = '';
        showToast('Code parent supprimé');
      }
      delete state.parentPin;
      e.target.placeholder = state.parentPinHash ? '•••• • toucher pour modifier' : 'Aucun';
      saveState();
    });

    // ---------- Gestion et programmation des missions (page Tâches) ----------
    let tasksPageView = 'bord';
    function resetMissionTimerToCurrent() {
      missionRunning = false; if (missionInt) { clearInterval(missionInt); missionInt = null; } missionEndAt = null;
      missionSec = (getCurrentMission().min || 7) * 60;
    }
    function setTasksPageView(v) {
      tasksPageView = v;
      document.getElementById('tab-tasks').dataset.view = v;
      document.getElementById('tasks-dash').classList.toggle('hidden', v !== 'bord');
      document.getElementById('tasks-liste').classList.toggle('hidden', v !== 'tasks');
      document.getElementById('missions-page').classList.toggle('hidden', v !== 'missions');
      [['tpv-bord', 'bord'], ['tpv-tasks', 'tasks'], ['tpv-missions', 'missions']].forEach(([id, key]) => {
        const b = document.getElementById(id); const on = key === v;
        b.className = `min-h-[44px] px-4 rounded-xl text-sm font-extrabold cursor-pointer ${on ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'}`;
        b.setAttribute('aria-selected', String(on));
      });
      if (v === 'missions') renderMissionsPage();
    }
    function fmtMissionDate(iso) { return parseISODateLocal(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }); }
    function missionRowHtml(m, i, cur, iso) {
      const mode = missionMode(m);
      const isCur = cur === m;
      const doneToday = isMissionProgrammedFor(m, iso) && (m.doneDates || []).includes(iso);
      const tag = isCur ? '<span class="px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black">⚡ Mission du jour</span>'
        : doneToday ? '<span class="px-2.5 py-1 rounded-full bg-teal-500/25 text-teal-200 border border-teal-400/40 text-xs font-black">✓ Faite aujourd’hui</span>'
        : (m.date && m.date < iso) ? '<span class="px-2.5 py-1 rounded-full bg-white/10 text-slate-400 text-xs font-bold">Date passée</span>' : '';
      const whenCtl = mode === 'date'
        ? `<input type="date" data-m-date="${i}" value="${m.date}" aria-label="Date de la mission" class="min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white" />`
        : mode === 'days'
          ? `<div class="flex flex-wrap gap-1.5">${DAYS_SHORT.map((d, di) => `<button type="button" data-m-day="${i}:${di}" aria-pressed="${m.days.includes(di)}" class="min-h-[44px] min-w-[46px] px-2 rounded-lg text-xs font-extrabold cursor-pointer ${m.days.includes(di) ? 'bg-teal-500 text-slate-950' : 'bg-white/10 text-slate-200'}">${d}</button>`).join('')}</div>`
          : `<span class="text-xs text-slate-400">Tourne avec les autres missions « rotation ».</span>`;
      const opts = [3, 5, 7, 10, 15, 20];
      return `<div class="rounded-xl border p-3 space-y-2 ${isCur ? 'border-amber-400 bg-amber-400/10' : 'border-white/10 bg-white/[0.03]'}">
        <div class="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <input data-m-title="${i}" value="${escapeHtml(m.title)}" maxlength="65" aria-label="Titre de la mission" class="flex-1 min-w-[160px] min-h-[44px] px-3 rounded-xl bg-white/5 border border-white/10 text-sm font-bold text-white" />
          <select data-m-min="${i}" aria-label="Durée" class="min-h-[44px] px-2.5 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white">${(opts.includes(m.min) ? opts : [...opts, m.min].sort((a, b) => a - b)).map(o => `<option value="${o}" ${o === m.min ? 'selected' : ''}>${o} min</option>`).join('')}</select>
          <button type="button" data-m-del="${i}" aria-label="Supprimer la mission" class="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 text-rose-300 font-extrabold cursor-pointer">🗑</button>
        </div>
        <input data-m-tip="${i}" value="${escapeHtml(m.tip || '')}" maxlength="90" placeholder="Conseil (facultatif)" aria-label="Conseil" class="w-full min-h-[40px] px-3 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-200" />
        <div class="flex flex-wrap items-center gap-2">
          <label class="text-xs font-bold text-slate-400" for="m-mode-${i}">Quand ?</label>
          <select id="m-mode-${i}" data-m-mode="${i}" class="min-h-[44px] px-2.5 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white"><option value="rotation" ${mode === 'rotation' ? 'selected' : ''}>🔁 Rotation</option><option value="date" ${mode === 'date' ? 'selected' : ''}>📅 Un jour précis</option><option value="days" ${mode === 'days' ? 'selected' : ''}>🗓 Jours de la semaine</option></select>
          ${whenCtl}
          ${tag}
          ${mode === 'rotation' && !isCur ? `<button type="button" data-m-use="${i}" class="min-h-[44px] px-3 rounded-xl bg-white/10 text-white hover:bg-white/20 text-xs font-extrabold cursor-pointer">Choisir pour aujourd’hui</button>` : ''}
        </div>
      </div>`;
    }
    function renderMissionsPage() {
      const box = document.getElementById('missions-page'); if (!box) return;
      const list = getAllMissions(); const cur = getCurrentMission(); const iso = todayISO();
      box.innerHTML = `<div class="rounded-xl bg-white/[0.04] border border-white/10 p-3 text-xs text-slate-300 leading-relaxed">
          <strong class="text-white">Comment ça marche :</strong> une mission « 📅 jour précis » ou « 🗓 jours de la semaine » devient la mission du jour à la date prévue, avant les autres. Une fois faite (ou passée avec « Changer ↷ »), les missions en « 🔁 rotation » reprennent.</div>`
        + list.map((m, i) => missionRowHtml(m, i, cur, iso)).join('')
        + `<div class="rounded-xl bg-white/[0.04] border border-dashed border-white/15 p-3 space-y-2">
          <div class="text-xs font-extrabold uppercase tracking-wider text-slate-300">➕ Nouvelle mission</div>
          <div class="flex flex-wrap sm:flex-nowrap gap-2">
            <input id="m-new-title" type="text" maxlength="65" placeholder="Ex. Ranger la salle de jeux" aria-label="Titre de la nouvelle mission" class="flex-1 min-w-[160px] min-h-[46px] px-3 rounded-xl bg-white/5 border border-white/10 text-sm font-bold text-white" />
            <select id="m-new-min" aria-label="Durée" class="min-h-[46px] px-2.5 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white"><option value="3">3 min</option><option value="5">5 min</option><option value="7" selected>7 min</option><option value="10">10 min</option><option value="15">15 min</option><option value="20">20 min</option></select>
            <button id="m-add" type="button" class="min-h-[46px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer">Ajouter</button>
          </div>
          <input id="m-new-tip" type="text" maxlength="90" placeholder="Conseil (facultatif)" aria-label="Conseil de la nouvelle mission" class="w-full min-h-[44px] px-3 rounded-xl bg-white/5 border border-white/10 text-sm text-white" />
          <div class="text-xs text-slate-500">La mission ajoutée est en rotation : programme-la ensuite avec « Quand ? ».</div>
        </div>`;
    }
    let lastMissionKey = '';
    let missionTextTimer = null;
    function refreshMissionTexts() { clearTimeout(missionTextTimer); missionTextTimer = setTimeout(() => { renderDashboard(); renderKidSpace(); }, 250); }
    function resyncMissionTimerIfIdle() { if (!missionRunning) missionSec = (getCurrentMission().min || 7) * 60; }
    (function setupMissionsPage() {
      const box = document.getElementById('missions-page');
      box.addEventListener('input', (e) => {
        const t = e.target.closest('[data-m-title]'), tp = e.target.closest('[data-m-tip]');
        if (t) { const m = getAllMissions()[+t.dataset.mTitle]; if (m && t.value.trim()) { m.title = t.value.trim().slice(0, 65); saveState(); refreshMissionTexts(); } }
        if (tp) { const m = getAllMissions()[+tp.dataset.mTip]; if (m) { m.tip = tp.value.slice(0, 90); saveState(); refreshMissionTexts(); } }
      });
      box.addEventListener('change', (e) => {
        const sel = e.target.closest('[data-m-min]'), mode = e.target.closest('[data-m-mode]'), dt = e.target.closest('[data-m-date]');
        const list = getAllMissions();
        if (sel) { const m = list[+sel.dataset.mMin]; if (!m) return; m.min = Math.max(1, Math.min(60, parseInt(sel.value, 10) || 7)); saveState(); resyncMissionTimerIfIdle(); renderMissionsPage(); refreshMissionTexts(); return; }
        if (mode) {
          const m = list[+mode.dataset.mMode]; if (!m) return;
          pushUndoSnapshot(); m.date = ''; m.days = []; m.doneDates = [];
          if (mode.value === 'date') m.date = todayISO();
          if (mode.value === 'days') m.days = [dowIdx(todayISO())];
          saveState(); resyncMissionTimerIfIdle(); renderMissionsPage(); refreshMissionTexts(); return;
        }
        if (dt) { const m = list[+dt.dataset.mDate]; if (!m) return; if (/^\d{4}-\d{2}-\d{2}$/.test(dt.value)) { m.date = dt.value; m.doneDates = []; saveState(); resyncMissionTimerIfIdle(); renderMissionsPage(); refreshMissionTexts(); } }
      });
      box.addEventListener('click', (e) => {
        const list = getAllMissions();
        const use = e.target.closest('[data-m-use]'), del = e.target.closest('[data-m-del]'), day = e.target.closest('[data-m-day]');
        if (day) {
          const [mi, di] = day.dataset.mDay.split(':').map(Number); const m = list[mi]; if (!m) return;
          const has = m.days.includes(di);
          if (has && m.days.length === 1) { showToast('Garde au moins un jour (ou choisis « Rotation »)'); return; }
          m.days = has ? m.days.filter(x => x !== di) : [...m.days, di].sort(); m.doneDates = [];
          saveState(); resyncMissionTimerIfIdle(); renderMissionsPage(); refreshMissionTexts(); return;
        }
        if (use) {
          const m = list[+use.dataset.mUse]; if (!m) return;
          const pool = missionRotationPool(); state.missionIndex = Math.max(0, pool.indexOf(m));
          resetMissionTimerToCurrent(); saveState(); renderMissionsPage(); refreshMissionTexts(); return;
        }
        if (del) {
          const i = +del.dataset.mDel;
          if (list.length <= 1) { showToast('Il faut garder au moins une mission'); return; }
          pushUndoSnapshot(); list.splice(i, 1);
          state.missionIndex = Math.max(0, Math.min(state.missionIndex || 0, missionRotationPool().length - 1));
          resetMissionTimerToCurrent(); saveState(); renderMissionsPage(); refreshMissionTexts(); showToast('Mission supprimée (↶ pour annuler)'); return;
        }
        if (e.target.closest('#m-add')) {
          const t = document.getElementById('m-new-title').value.trim();
          if (!t) { showToast('Écris le titre de la mission'); document.getElementById('m-new-title').focus(); return; }
          if (list.length >= 40) { showToast('Maximum 40 missions'); return; }
          pushUndoSnapshot();
          list.push({ title: t.slice(0, 65), tip: document.getElementById('m-new-tip').value.trim().slice(0, 90), min: Math.max(1, parseInt(document.getElementById('m-new-min').value, 10) || 7), date: '', days: [], doneDates: [] });
          saveState(); renderMissionsPage(); refreshMissionTexts(); showToast('Mission ajoutée ✓ (programme-la avec « Quand ? »)');
          box.scrollTop = box.scrollHeight;
        }
      });
      box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'm-new-title') document.getElementById('m-add').click(); });
      document.getElementById('tpv-bord').addEventListener('click', () => setTasksPageView('bord'));
      document.getElementById('tpv-tasks').addEventListener('click', () => setTasksPageView('tasks'));
      document.getElementById('tpv-missions').addEventListener('click', () => setTasksPageView('missions'));
      document.getElementById('kid-cfg-open-missions').addEventListener('click', () => {
        const m = document.getElementById('kid-parent-settings-modal'); m.classList.add('hidden'); m.classList.remove('flex');
        closeKidSpace();
        document.querySelector('#bottom-nav [data-tab="tasks"]')?.click(); setTasksPageView('missions');
      });
      setTasksPageView('bord');
    })();

    (function setupShopSettings() {
      const root = document.getElementById('kid-cfg-shop');
      root.addEventListener('click', (e) => {
        ensureDino(); const cfg = state.hugo.shopCfg;
        const gift = e.target.closest('[data-shop-gift]');
        if (gift) { pushUndoSnapshot(); state.hugo.wallet = Math.max(0, state.hugo.wallet + (parseInt(gift.dataset.shopGift, 10) || 0)); saveState(); renderShopSettings(); renderDinoWallet(); return; }
        if (e.target.closest('#shop-toggle-open')) { cfg.open = !cfg.open; saveState(); renderShopSettings(); renderDinoItems && renderDinoItems(); return; }
        if (e.target.closest('#shop-toggle-seasons')) { cfg.allSeasons = !cfg.allSeasons; saveState(); renderShopSettings(); return; }
        if (e.target.closest('#shop-reset-prices')) { pushUndoSnapshot(); cfg.prices = {}; saveState(); renderShopSettings(); showToast('Prix remis à leur valeur d’origine'); }
      });
      root.addEventListener('change', (e) => {
        ensureDino(); const cfg = state.hugo.shopCfg;
        const pr = e.target.closest('[data-shop-price]'), vis = e.target.closest('[data-shop-visible]');
        if (pr) {
          const v = Math.max(0, Math.min(99, parseInt(pr.value, 10)));
          const it = dinoItemById(pr.dataset.shopPrice);
          if (Number.isNaN(v)) { pr.value = priceOf(it); return; }
          if (v === it.price) delete cfg.prices[it.id]; else cfg.prices[it.id] = v;
          pr.value = v; saveState();
        }
        if (vis) { if (vis.checked) delete cfg.hidden[vis.dataset.shopVisible]; else cfg.hidden[vis.dataset.shopVisible] = true; saveState(); }
      });
    })();

    // ---------- Budget familial ----------
    const BUDGET_CATS = [{ id: 'courses', label: 'Courses' }, { id: 'cantine', label: 'Cantine' }, { id: 'autres', label: 'Autres' }];
    const fmtEUR = (n) => (Number(n) || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
    function budgetMonthKey(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; }
    function budgetFixesTotal(budget) { return (budget.abonnements || []).reduce((a, s) => a + (Number(s.montant) || 0), 0); }
    function budgetMonthDepenses(budget, monthKey) { return (budget.depenses || []).filter((d) => String(d.date || '').startsWith(monthKey)); }
    function budgetVariablesTotal(budget, monthKey) { return budgetMonthDepenses(budget, monthKey).reduce((a, d) => a + (Number(d.montant) || 0), 0); }
    function budgetCategorySpent(budget, cat, monthKey) { return budgetMonthDepenses(budget, monthKey).filter((d) => d.categorie === cat).reduce((a, d) => a + (Number(d.montant) || 0), 0); }
    function budgetOverspend(budget, cat, monthKey) {
      const plafond = Number((budget.plafonds || {})[cat]) || 0;
      return plafond > 0 && budgetCategorySpent(budget, cat, monthKey) > plafond;
    }
    function budgetSpentByPerson(budget, who, monthKey) {
      return budgetMonthDepenses(budget, monthKey).filter((d) => d.qui === who && (d.type || 'personnelle') === 'personnelle').reduce((a, d) => a + (Number(d.montant) || 0), 0);
    }
    function budgetAbonnementsPersonnels(budget, who) {
      return (budget.abonnements || []).filter((s) => s.qui === who && (s.type || 'familiale') === 'personnelle').reduce((a, s) => a + (Number(s.montant) || 0), 0);
    }
    function budgetPersonnelTotal(budget, who, monthKey) {
      return budgetSpentByPerson(budget, who, monthKey) + budgetAbonnementsPersonnels(budget, who);
    }
    function budgetPersonalOverspend(budget, who, monthKey) {
      const plafond = Number((budget.plafondsPersonnels || {})[who]) || 0;
      return plafond > 0 && budgetPersonnelTotal(budget, who, monthKey) > plafond;
    }
    function budgetAlerts(budget, monthKey, owners) {
      const alerts = [];
      budgetCategories(budget).forEach((c) => {
        const plafond = Number((budget.plafonds || {})[c.id]) || 0;
        const spent = budgetCategorySpent(budget, c.id, monthKey);
        if (plafond > 0 && spent > plafond) alerts.push({ scope: 'categorie', label: c.label, spent, plafond });
      });
      (owners || []).forEach((who) => {
        const plafond = Number((budget.plafondsPersonnels || {})[who]) || 0;
        const spent = budgetPersonnelTotal(budget, who, monthKey);
        if (plafond > 0 && spent > plafond) alerts.push({ scope: 'personne', label: who, spent, plafond });
      });
      return alerts;
    }
    // ---------- Analyses financières ----------
    function budgetShare(part, total) { return total > 0 ? Math.round((part / total) * 100) : 0; }
    function budgetPct(part, total) { return Math.min(100, budgetShare(part, total)); }
    function budgetLastMonths(n = 6, endKey = null) {
      const arr = [];
      const now = new Date();
      let y = now.getFullYear(), m = now.getMonth();
      if (endKey) { const p = String(endKey).split('-'); y = Number(p[0]); m = Number(p[1]) - 1; }
      for (let i = n - 1; i >= 0; i--) {
        const d = new Date(y, m - i, 1);
        arr.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleDateString('fr-FR', { month: 'short' }) });
      }
      return arr;
    }
    function budgetMonthlyTotals(budget, months, includeFixes = false) {
      const fixes = includeFixes ? budgetFixesTotal(budget) : 0;
      return months.map((m) => ({ ...m, total: budgetVariablesTotal(budget, m.key) + fixes }));
    }
    function budgetTrendSvg(months) {
      const max = Math.max(1, ...months.map((m) => m.total));
      const w = 600, h = 170, barW = 42;
      const gap = (w - months.length * barW) / (months.length + 1);
      const bars = months.map((m, i) => {
        const bh = Math.max(2, Math.round((m.total / max) * (h - 40)));
        const x = Math.round(gap + i * (barW + gap));
        const y = h - 24 - bh;
        return `<rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="4" fill="#00bba7"></rect>`
          + `<text x="${x + barW / 2}" y="${y - 5}" text-anchor="middle" font-size="11" fill="#E2E8EA">${Math.round(m.total)}</text>`
          + `<text x="${x + barW / 2}" y="${h - 6}" text-anchor="middle" font-size="11" fill="#94a3b8">${escapeHtml(m.label)}</text>`;
      }).join('');
      return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Tendances des dépenses variables">${bars}</svg>`;
    }
    function budgetPerformanceSvg(months) {
      const w = 600, h = 150, padX = 34, padTop = 18, padBottom = 24;
      const max = Math.max(1, ...months.map((m) => m.total));
      const n = months.length;
      const x = (i) => padX + (n <= 1 ? 0 : (i * (w - 2 * padX)) / (n - 1));
      const y = (v) => padTop + (h - padTop - padBottom) * (1 - v / max);
      const pts = months.map((m, i) => `${x(i).toFixed(1)},${y(m.total).toFixed(1)}`).join(' ');
      const area = `${padX},${h - padBottom} ${pts} ${x(n - 1).toFixed(1)},${h - padBottom}`;
      const dots = months.map((m, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(m.total).toFixed(1)}" r="4" fill="#E7B958"></circle>`
        + `<text x="${x(i).toFixed(1)}" y="${(y(m.total) - 10).toFixed(1)}" text-anchor="middle" font-size="11" fill="#F8FAFC">${Math.round(m.total)}</text>`
        + `<text x="${x(i).toFixed(1)}" y="${h - 8}" text-anchor="middle" font-size="11" fill="#8CA0B8">${escapeHtml(m.label)}</text>`).join('');
      return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Performance des depenses sur 6 mois"><defs><linearGradient id="finArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E7B958" stop-opacity="0.35"></stop><stop offset="100%" stop-color="#E7B958" stop-opacity="0.02"></stop></linearGradient></defs>`
        + `<polygon points="${area}" fill="url(#finArea)"></polygon><polyline points="${pts}" fill="none" stroke="#E7B958" stroke-width="2.5"></polyline>${dots}</svg>`;
    }
    function budgetDonutSvg(items, centerLabel) {
      const list = (items || []).map((i) => ({ label: String(i.label || ''), value: Number(i.value) || 0, color: i.color || '#94A3B8' }));
      const total = list.reduce((a, i) => a + i.value, 0);
      const R = 15.9155;
      let offset = 0;
      const segments = total > 0 ? list.filter((i) => i.value > 0).map((i) => {
        const pct = (i.value / total) * 100;
        const seg = `<circle cx="21" cy="21" r="${R}" fill="none" stroke="${i.color}" stroke-width="5" stroke-dasharray="${pct.toFixed(2)} ${(100 - pct).toFixed(2)}" stroke-dashoffset="${(25 - offset).toFixed(2)}"></circle>`;
        offset += pct;
        return seg;
      }).join('') : '';
      const base = total > 0
        ? `<circle cx="21" cy="21" r="${R}" fill="none" stroke="#1A2740" stroke-width="5"></circle>`
        : `<circle cx="21" cy="21" r="${R}" fill="none" stroke="#22314B" stroke-width="5"></circle>`;
      return `<svg viewBox="0 0 42 42" width="120" role="img" aria-label="Repartition par categorie">${base}${segments}`
        + `<text x="21" y="20.5" text-anchor="middle" font-size="4.2" font-weight="700" fill="#F8FAFC">${escapeHtml(centerLabel || fmtEUR(total))}</text>`
        + `<text x="21" y="25.5" text-anchor="middle" font-size="2.8" fill="#8CA0B8">Total</text></svg>`;
    }
    function budgetStatusBadge(level, label) {
      const cls = level === 'over' ? 'fin-badge-over' : level === 'warn' ? 'fin-badge-warn' : 'fin-badge-ok';
      return `<span class="fin-badge ${cls}">${escapeHtml(label)}</span>`;
    }
    function budgetPaginate(items, page, perPage) {
      const list = Array.isArray(items) ? items : [];
      const size = perPage > 0 ? perPage : 8;
      const pages = Math.max(1, Math.ceil(list.length / size));
      const current = Math.min(Math.max(0, Number(page) || 0), pages - 1);
      return { items: list.slice(current * size, current * size + size), page: current, pages, total: list.length };
    }
    function budgetMonthProjection(budget, monthKey) {
      const now = new Date();
      const fixes = budgetFixesTotal(budget);
      const variables = budgetVariablesTotal(budget, monthKey);
      if (monthKey !== budgetMonthKey(now)) {
        return { fixes, variables, pace: variables, projected: fixes + variables, isCurrent: false };
      }
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const day = now.getDate();
      const pace = day > 0 ? Math.round((variables / day) * daysInMonth) : variables;
      return { fixes, variables, pace, projected: fixes + pace, isCurrent: true };
    }
    function budgetSubUpdate(budget, id, patch) {
      return {
        ...budget,
        abonnements: (budget.abonnements || []).map((s) => (s.id === id ? { ...s, ...patch } : s)),
      };
    }
    function budgetSavingsTotals(budget) {
      const objectifs = budget.objectifs || [];
      const cible = objectifs.reduce((a, o) => a + (Number(o.cible) || 0), 0);
      const epargne = objectifs.reduce((a, o) => a + (Number(o.epargne) || 0), 0);
      return { cible, epargne, pct: budgetShare(epargne, cible) };
    }
    function enforceAppMode() {
      if (state.appMode === 'essentiel' && state.activeTab === 'budget') state.activeTab = 'home';
    }
    function checkBudgetAlerts() {
      const budget = state.budget || {};
      const monthKey = budgetMonthKey();
      const check = (key, level, label, spent, plafond) => {
        if (level === 'ok') return;
        const k = `${key}:${level}`;
        if (budgetAlerted.has(k)) return;
        budgetAlerted.add(k);
        showToast(level === 'over'
          ? `⚠️ ${label} : ${fmtEUR(spent)} dépensés / ${fmtEUR(plafond)} prévus`
          : `⏰ ${label} : ${fmtEUR(spent)} / ${fmtEUR(plafond)} (80 % atteint)`);
      };
      budgetCategories(budget).forEach((c) => {
        check(c.id, budgetAlertLevel(budget, c.id, monthKey), c.label, budgetCategorySpent(budget, c.id, monthKey), Number((budget.plafonds || {})[c.id]) || 0);
      });
      const persons = ['Papa', 'Maman', ...normalizeCustomMembers(state.customMembers).map((m) => m.name)];
      persons.forEach((who) => {
        const plafond = Number((budget.plafondsPersonnels || {})[who]) || 0;
        check(`perso:${who}`, budgetAlertLevelFor(plafond, budgetPersonnelTotal(budget, who, monthKey)), profileLabel(who), budgetPersonnelTotal(budget, who, monthKey), plafond);
      });
    }
    // ---------- Budget v2 : individualisation, filtres, mois, CSV ----------
    let budgetViewKey = budgetMonthKey();
    let budgetHighlightId = '';
    let budgetFilterQui = 'all';
    let budgetFilterCat = 'all';
    let budgetPage = 'overview';
    const budgetPager = { depenses: 0, abonnements: 0, epargne: 0, plafonds: 0 };
    let budgetEditingId = null;
    let budgetEditingSubId = null;
    const budgetAlerted = new Set();
    function budgetCategories(budget) {
      const cats = (budget && Array.isArray(budget.categories)) ? budget.categories : [];
      const clean = cats.filter((c) => c && c.id && c.label).map((c) => ({ id: String(c.id), label: String(c.label).slice(0, 30) }));
      return clean.length ? clean : [{ id: 'courses', label: 'Courses' }, { id: 'cantine', label: 'Cantine' }, { id: 'autres', label: 'Autres' }];
    }
    function budgetCatLabel(budget, id) {
      const c = budgetCategories(budget).find((x) => x.id === id);
      return c ? c.label : String(id || '');
    }
    function budgetShiftMonth(key, delta) {
      const p = String(key).split('-');
      const d = new Date(Number(p[0]), Number(p[1]) - 1 + delta, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }
    function budgetFilterDepenses(depenses, filters) {
      const f = filters || {};
      return (depenses || []).filter((d) => {
        if (f.qui && f.qui !== 'all' && d.qui !== f.qui) return false;
        if (f.categorie && f.categorie !== 'all' && d.categorie !== f.categorie) return false;
        if (f.type && f.type !== 'all' && d.type !== f.type) return false;
        return true;
      });
    }
    function budgetToCSV(budget, monthKey) {
      const rows = [['date', 'montant', 'categorie', 'type', 'qui', 'note']];
      budgetMonthDepenses(budget, monthKey).forEach((d) => {
        rows.push([d.date, String(d.montant), budgetCatLabel(budget, d.categorie), d.type || 'familiale', d.qui || '', d.note || '']);
      });
      return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
    }
    function budgetAlertLevelFor(plafond, spent) {
      const p = Number(plafond) || 0;
      if (p <= 0) return 'ok';
      if (spent > p) return 'over';
      if (spent >= p * 0.8) return 'warn';
      return 'ok';
    }
    function budgetAlertLevel(budget, cat, monthKey) {
      return budgetAlertLevelFor((budget.plafonds || {})[cat], budgetCategorySpent(budget, cat, monthKey));
    }
    function downloadBudgetCSV() {
      const csv = budgetToCSV(state.budget || {}, budgetViewKey);
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `budget-${budgetViewKey}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast('✓ Export CSV téléchargé');
    }
    function monthlyReportFileName(monthKey) { return `tableau-famille-rapport-${monthKey}.txt`; }
    function buildMonthlyReportText(budget, monthKey, monthLabel) {
      const fixes = budgetFixesTotal(budget);
      const variables = budgetVariablesTotal(budget, monthKey);
      const total = fixes + variables;
      const prevKey = budgetShiftMonth(monthKey, -1);
      const prevTotal = fixes + budgetVariablesTotal(budget, prevKey);
      const months = budgetMonthlyTotals(budget, budgetLastMonths(6, monthKey));
      const avg6 = months.length ? Math.round(months.reduce((a, m) => a + m.total, 0) / months.length) : 0;
      const projection = budgetMonthProjection(budget, monthKey);
      const savings = budgetSavingsTotals(budget);
      const cats = budgetCategories(budget);
      const owners = ['Papa', 'Maman', ...normalizeCustomMembers(state.customMembers).map((m) => m.name)];
      const lines = [];
      lines.push(`RAPPORT MENSUEL — ${monthLabel}`);
      lines.push(`Total du mois : ${fmtEUR(total)}`);
      lines.push(`- Charges fixes (abonnements) : ${fmtEUR(fixes)}`);
      lines.push(`- Dépenses variables : ${fmtEUR(variables)}`);
      lines.push(`Mois précédent : ${fmtEUR(prevTotal)} (écart : ${total >= prevTotal ? '+' : ''}${fmtEUR(total - prevTotal)})`);
      lines.push(`Moyenne 6 mois (variables) : ${fmtEUR(avg6)}`);
      lines.push(`Fin de mois estimé : ${fmtEUR(projection.projected)}`);
      lines.push('Répartition par catégorie :');
      cats.forEach((c) => {
        const spent = budgetCategorySpent(budget, c.id, monthKey);
        lines.push(`- ${c.label} : ${fmtEUR(spent)} (${budgetPct(spent, variables)} %)`);
      });
      lines.push('Par personne :');
      owners.forEach((who) => lines.push(`- ${profileLabel(who)} : ${fmtEUR(budgetPersonnelTotal(budget, who, monthKey))}`));
      lines.push(`Abonnements (${(budget.abonnements || []).length}) : ${fmtEUR(fixes)}/mois`);
      (budget.abonnements || []).forEach((s) => lines.push(`- ${s.nom} : ${fmtEUR(s.montant)} (${profileLabel(s.qui || 'Famille')})`));
      lines.push(`Épargne globale : ${fmtEUR(savings.epargne)} / ${fmtEUR(savings.cible)} (${savings.pct} %)`);
      const alerts = budgetAlerts(budget, monthKey, owners);
      lines.push(alerts.length ? `Alertes : ${alerts.length}` : 'Alertes : aucune');
      alerts.forEach((a) => lines.push(`- ${a.label} : ${fmtEUR(a.spent)} / ${fmtEUR(a.plafond)}`));
      return lines.join('\n');
    }
    function reportContext() {
      const budget = state.budget || normalizeBudget(null, todayISO());
      const monthKey = budgetViewKey;
      const monthLabel = new Date(Number(monthKey.split('-')[0]), Number(monthKey.split('-')[1]) - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
      return { budget, monthKey, monthLabel };
    }
    function downloadMonthlyReport() {
      const ctx = reportContext();
      try {
        const blob = new Blob([buildMonthlyReportText(ctx.budget, ctx.monthKey, ctx.monthLabel)], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = monthlyReportFileName(ctx.monthKey);
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        showToast('📋 Rapport téléchargé');
      } catch (e) { showToast('Impossible de télécharger le rapport'); }
    }
    async function shareMonthlyReport() {
      const ctx = reportContext();
      const res = await shareTextFile(monthlyReportFileName(ctx.monthKey), buildMonthlyReportText(ctx.budget, ctx.monthKey, ctx.monthLabel));
      if (res === 'downloaded') showToast('📋 Rapport dans les téléchargements');
      else if (res === 'shared') showToast('📋 Rapport partagé');
    }
    function openBudgetEditExpense(id) {
      const d = ((state.budget && state.budget.depenses) || []).find((x) => x.id === id);
      if (!d) return;
      if (d.source === 'mobilite' || d.source === 'maison' || d.mobiliteId) { showToast('Modifie cette dépense depuis Maison & Famille'); return; }
      budgetEditingId = id;
      const budget = state.budget;
      const setVal = (gid, v) => { const el = document.getElementById(gid); if (el) el.value = v; };
      setVal('budget-edit-amount', d.montant);
      setVal('budget-edit-date', d.date);
      setVal('budget-edit-note', d.note || '');
      const catSel = document.getElementById('budget-edit-category');
      if (catSel) catSel.innerHTML = budgetCategories(budget).map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === d.categorie ? 'selected' : ''}>${escapeHtml(c.label)}</option>`).join('');
      const typeSel = document.getElementById('budget-edit-type');
      if (typeSel) typeSel.value = d.type || 'familiale';
      const whoSel = document.getElementById('budget-edit-who');
      if (whoSel) {
        const owners = ['Papa', 'Maman', 'Famille', ...normalizeCustomMembers(state.customMembers).map((m) => m.name)];
        whoSel.innerHTML = owners.map((o) => `<option value="${escapeHtml(o)}" ${o === d.qui ? 'selected' : ''}>${escapeHtml(profileLabel(o))}</option>`).join('');
      }
      const m = document.getElementById('budget-edit-modal');
      if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
    }
    function closeBudgetEditModal() {
      budgetEditingId = null;
      const m = document.getElementById('budget-edit-modal');
      if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
    }
    function openBudgetSubEditModal(id) {
      const s = ((state.budget && state.budget.abonnements) || []).find((x) => x.id === id);
      if (!s) return;
      budgetEditingSubId = id;
      const setVal = (gid, v) => { const el = document.getElementById(gid); if (el) el.value = v; };
      setVal('budget-sub-edit-name', s.nom);
      setVal('budget-sub-edit-amount', s.montant);
      setVal('budget-sub-edit-type', s.type || 'familiale');
      const whoSel = document.getElementById('budget-sub-edit-who');
      if (whoSel) {
        const owners = ['Famille', 'Papa', 'Maman', ...normalizeCustomMembers(state.customMembers).map((m) => m.name)];
        whoSel.innerHTML = owners.map((o) => `<option value="${escapeHtml(o)}" ${o === (s.qui || 'Famille') ? 'selected' : ''}>${escapeHtml(profileLabel(o))}</option>`).join('');
      }
      const m = document.getElementById('budget-sub-edit-modal');
      if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
    }
    function closeBudgetSubEditModal() {
      budgetEditingSubId = null;
      const m = document.getElementById('budget-sub-edit-modal');
      if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
    }
    function renderBudget() {
      mobiliteBudgetSync();
      const section = document.getElementById('tab-budget');
      if (!section) return;
      const budget = state.budget || normalizeBudget(null, todayISO());
      const monthKey = budgetViewKey;
      const monthLabel = new Date(Number(monthKey.split('-')[0]), Number(monthKey.split('-')[1]) - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
      const cats = budgetCategories(budget);
      const fixes = budgetFixesTotal(budget);
      const variables = budgetVariablesTotal(budget, monthKey);
      const monthExpAll = budgetMonthDepenses(budget, monthKey);
      const monthExp = budgetFilterDepenses(monthExpAll, { qui: budgetFilterQui, categorie: budgetFilterCat });
      const owners = ['Papa', 'Maman', ...normalizeCustomMembers(state.customMembers).map((m) => m.name)];
      const months = budgetMonthlyTotals(budget, budgetLastMonths(6, monthKey));
      const monthsWithFixes = budgetMonthlyTotals(budget, budgetLastMonths(6, monthKey), true);
      const avg6WithFixes = monthsWithFixes.length ? Math.round(monthsWithFixes.reduce((a, m) => a + m.total, 0) / monthsWithFixes.length) : 0;
      const avg6 = months.length ? Math.round(months.reduce((a, m) => a + m.total, 0) / months.length) : 0;
      const maxMonth = months.reduce((a, m) => (m.total > a.total ? m : a), months[0] || { total: 0, label: '' });
      const savings = budgetSavingsTotals(budget);
      const alerts = budgetAlerts(budget, monthKey, owners);
      const byDateDesc = (a, b) => String(b.date).localeCompare(String(a.date));
      const sortedExp = monthExp.slice().sort(byDateDesc);
      const recentExp = monthExpAll.slice().sort(byDateDesc).slice(0, 3);
      const expPage = budgetPaginate(sortedExp, budgetPager.depenses, 8);
      budgetPager.depenses = expPage.page;
      const subsPage = budgetPaginate(budget.abonnements || [], budgetPager.abonnements, 8);
      budgetPager.abonnements = subsPage.page;
      const catsPage = budgetPaginate(cats, budgetPager.plafonds, 6);
      budgetPager.plafonds = catsPage.page;
      const objPage = budgetPaginate(budget.objectifs || [], budgetPager.epargne, 5);
      budgetPager.epargne = objPage.page;
      const pagerControls = (key, p) => p.pages <= 1 ? '' : `<div class="flex items-center justify-between gap-2" style="margin-top:8px">
        <button type="button" data-budget-shift="${key}" data-delta="-1" aria-label="Page précédente" class="min-h-[40px] px-3 rounded-xl bg-white/10 text-white font-bold cursor-pointer">‹</button>
        <span class="fin-muted text-xs">Page ${p.page + 1} / ${p.pages} · ${p.total} élément(s)</span>
        <button type="button" data-budget-shift="${key}" data-delta="1" aria-label="Page suivante" class="min-h-[40px] px-3 rounded-xl bg-white/10 text-white font-bold cursor-pointer">›</button>
      </div>`;
      const catOptions = (selected) => cats.map((c) => `<option value="${escapeHtml(c.id)}"${c.id === selected ? ' selected' : ''}>${escapeHtml(c.label)}</option>`).join('');
      const ownerOptions = (selected) => owners.map((o) => `<option value="${escapeHtml(o)}"${o === selected ? ' selected' : ''}>${escapeHtml(profileLabel(o))}</option>`).join('');
      const typeBadge = (t) => t === 'personnelle' ? budgetStatusBadge('warn', '👤 perso') : budgetStatusBadge('ok', '🏠 famille');
      const kpiCard = (label, value, gold) => `<div class="fin-card"><div class="fin-kpi-label">${label}</div><div class="fin-kpi-value${gold ? ' fin-gold' : ''}">${value}</div></div>`;
      const linkedExpense = (d) => d.source === 'mobilite' || d.source === 'maison' || Boolean(d.mobiliteId);
      const linkedLabel = (d) => d.source === 'maison' ? '🏠 Synchronisé avec Maison &amp; Famille' : '🚗 Synchronisé avec Mobilité';
      const expActions = (d) => linkedExpense(d)
        ? '<span class="fin-muted text-xs">Géré dans Maison &amp; Famille</span>'
        : `<span class="flex gap-1">
              <button type="button" data-budget-edit-exp="${escapeHtml(d.id)}" aria-label="Modifier" class="min-h-[36px] px-2 rounded-lg bg-white/10 text-white text-xs font-bold cursor-pointer">✏️</button>
              <button type="button" data-budget-del-exp="${escapeHtml(d.id)}" class="min-h-[36px] px-2 rounded-lg bg-rose-950 text-rose-200 text-xs font-bold cursor-pointer">Suppr.</button>
            </span>`;
      const expTable = (list, withActions) => list.length ? `<table class="fin-table"><thead><tr><th>Date</th><th>Catégorie</th><th>Qui</th><th>Type</th><th>Montant</th>${withActions ? '<th></th>' : ''}</tr></thead><tbody>${list.map((d) => `<tr${d.id === budgetHighlightId ? ' class="budget-highlight"' : ''}>
            <td class="fin-muted" style="white-space:nowrap">${escapeHtml(String(d.date).split('-').reverse().join('/'))}</td>
            <td>${escapeHtml(budgetCatLabel(budget, d.categorie))}${d.note ? `<div class="fin-muted" style="font-size:11px">${escapeHtml(d.note)}</div>` : ''}${linkedExpense(d) ? `<div class="fin-muted" style="font-size:11px">${linkedLabel(d)}</div>` : ''}</td>
            <td>${escapeHtml(profileLabel(d.qui))}</td>
            <td>${typeBadge(d.type)}</td>
            <td class="fin-gold" style="font-weight:700;white-space:nowrap">${fmtEUR(d.montant)}</td>
            ${withActions ? `<td>${expActions(d)}</td>` : ''}
          </tr>`).join('')}</tbody></table>` : '<p class="fin-muted text-sm">Aucune dépense pour ce mois/filtre.</p>';
      const subsTable = subsPage.total > 0 ? `<table class="fin-table"><thead><tr><th>Nom</th><th>Montant</th><th>Type</th><th>Qui</th><th></th></tr></thead><tbody>${subsPage.items.map((s) => `<tr>
            <td>${escapeHtml(s.nom)}</td>
            <td class="fin-gold" style="font-weight:700;white-space:nowrap">${fmtEUR(s.montant)}/mois</td>
            <td>${typeBadge(s.type)}</td>
            <td>${escapeHtml(profileLabel(s.qui || 'Famille'))}</td>
            <td><span class="flex gap-1">
              <button type="button" data-budget-edit-sub="${escapeHtml(s.id)}" aria-label="Modifier" class="min-h-[36px] px-2 rounded-lg bg-white/10 text-white text-xs font-bold cursor-pointer">✏️</button>
              <button type="button" data-budget-del-sub="${escapeHtml(s.id)}" class="min-h-[36px] px-3 rounded-lg bg-rose-950 text-rose-200 text-xs font-bold cursor-pointer">Suppr.</button>
            </span></td>
          </tr>`).join('')}</tbody></table>` : '<p class="fin-muted text-sm">Aucun abonnement pour le moment.</p>';
      const catRows = cats.map((c) => {
        const spent = budgetCategorySpent(budget, c.id, monthKey);
        const pct = budgetPct(spent, variables);
        return `<div class="py-1"><div class="flex items-center justify-between gap-2"><span class="text-sm text-slate-200">${escapeHtml(c.label)}</span><span class="fin-muted text-xs">${fmtEUR(spent)} · ${pct} %</span></div><div class="h-2 w-full overflow-hidden rounded-full bg-white/10 mt-1"><div class="h-2 rounded-full bg-teal-500" style="width:${pct}%"></div></div></div>`;
      }).join('');
      const personRows = owners.map((who) => {
        const spent = budgetPersonnelTotal(budget, who, monthKey);
        const pct = budgetPct(spent, variables);
        return `<div class="py-1"><div class="flex items-center justify-between gap-2"><span class="text-sm text-slate-200">${escapeHtml(profileLabel(who))}</span><span class="fin-muted text-xs">${fmtEUR(spent)} · ${pct} %</span></div><div class="h-2 w-full overflow-hidden rounded-full bg-white/10 mt-1"><div class="h-2 rounded-full bg-amber-500" style="width:${pct}%"></div></div></div>`;
      }).join('');
      const plafondsHtml = catsPage.items.map((c) => {
        const plafond = Number((budget.plafonds || {})[c.id]) || 0;
        const spent = budgetCategorySpent(budget, c.id, monthKey);
        const pct = plafond > 0 ? Math.min(100, Math.round((spent / plafond) * 100)) : 0;
        const over = budgetOverspend(budget, c.id, monthKey);
        return `<div class="py-1.5 border-b border-white/[0.06] last:border-0">
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm font-bold text-white">${escapeHtml(c.label)}</span>
            <span class="text-xs ${over ? 'text-rose-300' : 'fin-muted'}">${fmtEUR(spent)}${plafond > 0 ? ` / ${fmtEUR(plafond)}` : ''}</span>
          </div>
          ${plafond > 0 ? `<div class="h-2 w-full overflow-hidden rounded-full bg-white/10 mt-1"><div class="h-2 rounded-full ${over ? 'bg-rose-500' : 'bg-teal-500'}" style="width:${pct}%"></div></div>` : ''}
          <div class="flex items-center gap-2 mt-1">
            <label class="text-xs fin-muted" for="budget-plafond-${escapeHtml(c.id)}">Plafond €/mois</label>
            <input id="budget-plafond-${escapeHtml(c.id)}" data-budget-plafond="${escapeHtml(c.id)}" type="number" min="0" step="1" value="${plafond}" class="w-24 min-h-[40px] px-2 rounded-xl bg-[#182428] border border-white/10 text-xs font-bold text-white" />
          </div>
        </div>`;
      }).join('');
      const personsHtml = owners.map((who) => {
        const plafond = Number((budget.plafondsPersonnels || {})[who]) || 0;
        const spent = budgetPersonnelTotal(budget, who, monthKey);
        const pct = plafond > 0 ? Math.min(100, Math.round((spent / plafond) * 100)) : 0;
        const over = budgetPersonalOverspend(budget, who, monthKey);
        return `<div class="py-1.5 border-b border-white/[0.06] last:border-0">
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm font-bold text-white">${escapeHtml(profileLabel(who))}</span>
            <span class="text-xs ${over ? 'text-rose-300' : 'fin-muted'}">${fmtEUR(spent)}${plafond > 0 ? ` / ${fmtEUR(plafond)}` : ''}</span>
          </div>
          ${plafond > 0 ? `<div class="h-2 w-full overflow-hidden rounded-full bg-white/10 mt-1"><div class="h-2 rounded-full ${over ? 'bg-rose-500' : 'bg-teal-500'}" style="width:${pct}%"></div></div>` : ''}
          <div class="flex items-center gap-2 mt-1">
            <label class="text-xs fin-muted" for="budget-plafond-perso-${escapeHtml(who)}">Budget perso €/mois</label>
            <input id="budget-plafond-perso-${escapeHtml(who)}" data-budget-plafond-personnel="${escapeHtml(who)}" type="number" min="0" step="1" value="${plafond}" class="w-24 min-h-[40px] px-2 rounded-xl bg-[#182428] border border-white/10 text-xs font-bold text-white" />
          </div>
        </div>`;
      }).join('');
      const objectifsHtml = objPage.total > 0 ? objPage.items.map((o) => {
        const pct = o.cible > 0 ? Math.min(100, Math.round((o.epargne / o.cible) * 100)) : 0;
        const done = o.cible > 0 && o.epargne >= o.cible;
        return `<div class="py-2 border-b border-white/[0.06] last:border-0 space-y-1">
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm font-bold text-white">${escapeHtml(o.nom)} ${done ? '🎉' : ''}</span>
            <span class="fin-muted text-xs">${fmtEUR(o.epargne)} / ${fmtEUR(o.cible)}</span>
          </div>
          <div class="h-2 rounded-full bg-white/10"><div class="h-2 rounded-full ${done ? 'bg-emerald-500' : 'bg-teal-500'}" style="width:${pct}%"></div></div>
          <div class="flex items-center gap-2 mt-1">
            <input id="budget-verser-${escapeHtml(o.id)}" type="number" min="0" step="1" placeholder="Versement €" class="w-24 min-h-[40px] px-2 rounded-xl bg-[#182428] border border-white/10 text-xs font-bold text-white" />
            <button type="button" data-objectif-verser="${escapeHtml(o.id)}" class="min-h-[40px] px-3 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer">Verser</button>
            <button type="button" data-objectif-del="${escapeHtml(o.id)}" class="min-h-[40px] px-3 rounded-lg bg-rose-950 text-rose-200 text-xs font-bold cursor-pointer">Suppr.</button>
          </div>
        </div>`;
      }).join('') : '<p class="fin-muted text-sm">Aucun objectif d’épargne pour le moment.</p>';
      const savingsBar = `<div><div class="flex items-center justify-between text-xs"><span class="fin-muted">Épargne globale</span><span class="fin-gold" style="font-weight:700">${fmtEUR(savings.epargne)} / ${fmtEUR(savings.cible)} · ${savings.pct} %</span></div><div class="h-2 w-full overflow-hidden rounded-full bg-white/10 mt-1"><div class="h-2 rounded-full bg-emerald-500" style="width:${budgetPct(savings.epargne, savings.cible)}%"></div></div></div>`;
      const alertsCard = `<div class="fin-card">${alerts.length
        ? `<div class="fin-card-title" style="color:#FB7185;margin-bottom:6px">⚠️ Alertes du mois</div>${alerts.map((a) => `<p class="text-sm py-1" style="color:#FB7185">• ${escapeHtml(a.label)} : ${fmtEUR(a.spent)} / ${fmtEUR(a.plafond)} ${budgetStatusBadge('over', 'plafond dépassé')}</p>`).join('')}`
        : `<div class="flex items-center gap-2">${budgetStatusBadge('ok', '✅ OK')}<span class="fin-muted text-xs">Aucun dépassement ce mois-ci.</span></div>`}</div>`;
      const donutColors = ['#E7B958', '#2DD4BF', '#60A5FA', '#F472B6', '#A78BFA', '#34D399', '#FBBF24', '#94A3B8'];
      const donutItems = cats.map((c, i) => ({ label: c.label, value: budgetCategorySpent(budget, c.id, monthKey), color: donutColors[i % donutColors.length] }));
      const donutLegend = donutItems.map((i) => `<div class="flex items-center justify-between gap-2 py-1"><span class="text-sm text-slate-200"><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${i.color};margin-right:6px"></span>${escapeHtml(i.label)}</span><span class="fin-muted text-xs">${fmtEUR(i.value)} · ${budgetShare(i.value, variables)} %</span></div>`).join('');
      const expenseFormHtml = `
          <form id="budget-expense-form" class="flex flex-col gap-2">
            <div class="grid grid-cols-2 gap-2">
              <input id="budget-ex-amount" type="number" min="0" step="0.01" placeholder="Montant €" required class="min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white" />
              <select id="budget-ex-category" aria-label="Catégorie" class="min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white">${catOptions('courses')}</select>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <select id="budget-ex-type" aria-label="Type de dépense" class="min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white">
                <option value="personnelle">👤 Personnelle</option>
                <option value="familiale">🏠 Familiale</option>
              </select>
              <select id="budget-ex-who" aria-label="Qui" class="min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white">${ownerOptions('Papa')}</select>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <input id="budget-ex-date" type="date" value="${todayISO()}" class="min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white" />
              <input id="budget-ex-note" placeholder="Note (optionnel)" class="min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white" />
            </div>
            <button type="submit" class="w-full min-h-[44px] px-4 rounded-xl bg-teal-600 text-white text-xs font-extrabold cursor-pointer">Ajouter la dépense</button>
          </form>`;
      const subFormHtml = `
          <form id="budget-sub-form" class="flex flex-col gap-2">
            <input id="budget-sub-name" placeholder="Nom (ex. Internet)" class="w-full min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white" />
            <div class="grid grid-cols-2 gap-2">
              <input id="budget-sub-amount" type="number" min="0" step="0.01" placeholder="Montant €/mois" class="min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white" />
              <select id="budget-sub-type" aria-label="Type d'abonnement" class="min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white">
                <option value="familiale">🏠 Familiale</option>
                <option value="personnelle">👤 Personnelle</option>
              </select>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <select id="budget-sub-who" aria-label="Qui" class="min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white">${['Famille', ...owners].map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(profileLabel(o))}</option>`).join('')}</select>
              <button type="submit" class="min-h-[44px] px-4 rounded-xl bg-teal-600 text-white text-xs font-extrabold cursor-pointer">Ajouter</button>
            </div>
          </form>`;
      const projection = budgetMonthProjection(budget, monthKey);
      const projectionCard = `<div class="fin-card">
        <div class="fin-card-title" style="margin-bottom:6px">🔮 Fin de mois estimé</div>
        <div class="fin-kpi-value fin-gold">${fmtEUR(projection.projected)}</div>
        <p class="fin-muted text-xs" style="margin-top:2px">${projection.isCurrent ? `Rythme du mois : ${fmtEUR(projection.pace)} de variables estimées + ${fmtEUR(projection.fixes)} de charges fixes` : `Mois clos : ${fmtEUR(projection.variables)} de variables + ${fmtEUR(projection.fixes)} de charges fixes`}</p>
        <div style="margin-top:8px">${savingsBar}</div>
      </div>`;
      const statsStrip = `<div class="grid grid-cols-3 gap-2 text-center">
        <div><div class="fin-kpi-label">Moy. 6 mois</div><div class="text-sm font-extrabold text-white">${fmtEUR(avg6)}</div></div>
        <div><div class="fin-kpi-label">Plus cher</div><div class="text-sm font-extrabold text-white">${escapeHtml(maxMonth.label)} ${fmtEUR(maxMonth.total)}</div></div>
        <div><div class="fin-kpi-label">Dépenses</div><div class="text-sm font-extrabold text-white">${monthExpAll.length}</div></div>
      </div>`;
      const recentRows = recentExp.length ? recentExp.map((d) => `<div class="flex items-center justify-between gap-2 py-0.5"><span class="text-xs text-slate-200">${escapeHtml(budgetCatLabel(budget, d.categorie))} · ${escapeHtml(profileLabel(d.qui))}</span><span class="fin-gold text-xs" style="font-weight:700;white-space:nowrap">${fmtEUR(d.montant)}</span></div>`).join('') : '<p class="fin-muted text-xs">Aucune dépense ce mois-ci.</p>';
      const overviewPage = `
        <div class="fin-overview">
          <div class="fin-root">
            <div class="grid grid-cols-2 gap-2">
              ${kpiCard('Total du mois', fmtEUR(fixes + variables), true)}
              ${kpiCard('Charges fixes', fmtEUR(fixes), false)}
              ${kpiCard('Variables', fmtEUR(variables), false)}
              ${kpiCard('Épargne', `${savings.pct} %`, false)}
            </div>
            ${alertsCard}
            ${projectionCard}
          </div>
          <div class="fin-root">
            <div class="fin-card">
              <div class="flex items-center justify-between gap-2" style="margin-bottom:8px">
                <span class="fin-card-title">📈 Performance (6 mois)</span>
                ${budgetStatusBadge('ok', `Moy. ${fmtEUR(avg6)}`)}
              </div>
              ${budgetPerformanceSvg(months)}
              <div style="margin-top:8px">${statsStrip}</div>
            </div>
            <div class="fin-card">
              <div class="fin-card-title" style="margin-bottom:8px">👤 Par personne · ${monthLabel}</div>
              ${personRows}
            </div>
          </div>
          <div class="fin-root">
            <div class="fin-card">
              <div class="fin-card-title" style="margin-bottom:8px">🍩 Par catégorie · ${monthLabel}</div>
              <div style="text-align:center">${budgetDonutSvg(donutItems)}</div>
              <div style="margin-top:8px">${donutLegend}</div>
            </div>
            <div class="fin-card">
              <div class="fin-card-title" style="margin-bottom:8px">🕒 Dernières dépenses</div>
              ${recentRows}
            </div>
          </div>
        </div>`;
      const depensesPage = `
        <div class="fin-card">
          <div class="fin-card-title" style="margin-bottom:8px">➕ Nouvelle dépense</div>
          ${expenseFormHtml}
        </div>
        <div class="fin-card">
          <div class="grid grid-cols-2 gap-2" style="margin-bottom:10px">
            <select data-budget-filter-qui aria-label="Filtrer par personne" class="min-h-[40px] px-2 rounded-xl bg-[#182428] border border-white/10 text-xs font-bold text-white">
              <option value="all">Toutes les personnes</option>
              ${owners.map((o) => `<option value="${escapeHtml(o)}"${o === budgetFilterQui ? ' selected' : ''}>${escapeHtml(profileLabel(o))}</option>`).join('')}
            </select>
            <select data-budget-filter-cat aria-label="Filtrer par catégorie" class="min-h-[40px] px-2 rounded-xl bg-[#182428] border border-white/10 text-xs font-bold text-white">
              <option value="all">Toutes les catégories</option>
              ${cats.map((c) => `<option value="${escapeHtml(c.id)}"${c.id === budgetFilterCat ? ' selected' : ''}>${escapeHtml(c.label)}</option>`).join('')}
            </select>
          </div>
          <div class="fin-card-title" style="margin-bottom:8px">🧾 Dépenses · ${monthLabel} (${sortedExp.length})</div>
          ${expTable(expPage.items, true)}
          ${pagerControls('depenses', expPage)}
        </div>`;
      const abonnementsPage = `
        <div class="fin-card">
          <div class="fin-card-title" style="margin-bottom:8px">📌 Ajouter un abonnement</div>
          ${subFormHtml}
        </div>
        <div class="fin-card">
          <div class="fin-card-title" style="margin-bottom:8px">🏠 Charges fixes · <span class="fin-gold">${fmtEUR(fixes)}/mois</span> (${subsPage.total})</div>
          ${subsTable}
          ${pagerControls('abonnements', subsPage)}
        </div>`;
      const plafondsPage = `
        <div class="fin-card">
          <div class="fin-card-title" style="margin-bottom:8px">🎯 Plafonds par catégorie</div>
          ${plafondsHtml}
          ${pagerControls('plafonds', catsPage)}
          <form id="budget-cat-form" class="flex gap-2 pt-2">
            <input id="budget-cat-name" placeholder="Nouvelle catégorie" class="w-full min-h-[40px] px-3 rounded-xl bg-[#182428] border border-white/10 text-xs font-bold text-white" />
            <button type="submit" class="min-h-[40px] px-3 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer">+</button>
          </form>
        </div>
        <div class="fin-card">
          <div class="fin-card-title" style="margin-bottom:8px">👤 Plafonds personnels</div>
          ${personsHtml}
        </div>`;
      const epargnePage = `
        <div class="fin-card">${savingsBar}</div>
        <div class="fin-card">
          <div class="fin-card-title" style="margin-bottom:8px">💎 Nouvel objectif</div>
          <form id="budget-objective-form" class="flex gap-2">
            <input id="budget-obj-name" placeholder="Objectif (ex. Investissement)" class="w-full min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white" />
            <input id="budget-obj-target" type="number" min="0" step="1" placeholder="Objectif €" class="w-24 min-h-[44px] px-3 rounded-xl bg-[#182428] border border-white/10 text-sm font-bold text-white" />
            <button type="submit" class="min-h-[44px] px-4 rounded-xl bg-teal-600 text-white text-xs font-extrabold cursor-pointer">+</button>
          </form>
        </div>
        <div class="fin-card">
          <div class="fin-card-title" style="margin-bottom:8px">Objectifs d’épargne</div>
          ${objectifsHtml}
          ${pagerControls('epargne', objPage)}
        </div>`;
      const analysesPage = `
        <div class="fin-cols-2">
          <div class="fin-root">
            <div class="fin-card">
              <div class="grid grid-cols-3 gap-2 text-center">
                <div><div class="fin-kpi-label">Mois</div><div class="text-sm font-extrabold text-white">${fmtEUR(variables)}</div></div>
                <div><div class="fin-kpi-label">Moy. 6 mois</div><div class="text-sm font-extrabold text-white">${fmtEUR(avg6)}</div></div>
                <div><div class="fin-kpi-label">Plus cher</div><div class="text-sm font-extrabold text-white">${escapeHtml(maxMonth.label)} ${fmtEUR(maxMonth.total)}</div></div>
              </div>
            </div>
            <div class="fin-card">
              <div class="fin-card-title" style="margin-bottom:8px">📈 Tendances (6 mois, dépenses variables)</div>
              ${budgetTrendSvg(months)}
            </div>
            <div class="fin-card">
              <div class="fin-card-title" style="margin-bottom:8px">📈 Tendances avec abonnements (6 mois)</div>
              ${budgetTrendSvg(monthsWithFixes)}
              <p class="fin-muted text-xs" style="margin-top:4px">Moy. 6 mois : ${fmtEUR(avg6WithFixes)} · Charges fixes : ${fmtEUR(fixes)}/mois</p>
            </div>
          </div>
          <div class="fin-root">
            <div class="fin-card">
              <div class="fin-card-title" style="margin-bottom:8px">Par catégorie · ${monthLabel}</div>
              ${catRows}
            </div>
            <div class="fin-card">
              <div class="fin-card-title" style="margin-bottom:8px">Par personne · ${monthLabel}</div>
              ${personRows}
            </div>
            <div class="fin-card">${savingsBar}</div>
          </div>
        </div>`;
      const prevKey = budgetShiftMonth(monthKey, -1);
      const prevTotal = fixes + budgetVariablesTotal(budget, prevKey);
      const totalMonth = fixes + variables;
      const rapportSubsRows = (budget.abonnements || []).length ? budget.abonnements.map((s) => `<div class="flex items-center justify-between gap-2 py-0.5"><span class="text-xs text-slate-200">${escapeHtml(s.nom)} · ${escapeHtml(s.qui || 'Famille')}</span><span class="fin-gold text-xs" style="font-weight:700;white-space:nowrap">${fmtEUR(s.montant)}/mois</span></div>`).join('') : '<p class="fin-muted text-xs">Aucun abonnement.</p>';
      const rapportPage = `
        <div class="fin-root">
          <div class="fin-card">
            <div class="flex items-center justify-between gap-2" style="margin-bottom:8px">
              <span class="fin-card-title">📋 Rapport · ${monthLabel}</span>
              <span class="flex gap-2">
                <button type="button" data-budget-report-download class="min-h-[36px] px-2.5 rounded-lg bg-white/10 text-white text-xs font-bold cursor-pointer">⬇️ TXT</button>
                <button type="button" data-budget-report-share class="min-h-[36px] px-2.5 rounded-lg bg-white/10 text-white text-xs font-bold cursor-pointer">📤 Partager</button>
              </span>
            </div>
            <div class="fin-kpi-value fin-gold">${fmtEUR(totalMonth)}</div>
            <p class="fin-muted text-xs" style="margin-top:2px">Mois précédent : ${fmtEUR(prevTotal)} · Écart : ${totalMonth >= prevTotal ? '+' : ''}${fmtEUR(totalMonth - prevTotal)}</p>
          </div>
          <div class="grid grid-cols-2 gap-2">
            ${kpiCard('Charges fixes', fmtEUR(fixes), false)}
            ${kpiCard('Variables', fmtEUR(variables), false)}
            ${kpiCard('Moy. 6 mois', fmtEUR(avg6), false)}
            ${kpiCard('Épargne', `${savings.pct} %`, false)}
          </div>
          ${projectionCard}
          ${alertsCard}
          <div class="fin-card">
            <div class="fin-card-title" style="margin-bottom:8px">🍩 Par catégorie</div>
            <div style="text-align:center">${budgetDonutSvg(donutItems)}</div>
            <div style="margin-top:8px">${donutLegend}</div>
          </div>
          <div class="fin-card">
            <div class="fin-card-title" style="margin-bottom:8px">👤 Par personne</div>
            ${personRows}
          </div>
          <div class="fin-card">
            <div class="fin-card-title" style="margin-bottom:8px">📌 Abonnements · ${fmtEUR(fixes)}/mois</div>
            ${rapportSubsRows}
          </div>
        </div>`;
      const PAGES = [
        ['overview', '📊 Tableau de bord'],
        ['rapport', '📋 Rapport'],
        ['depenses', '🧾 Dépenses'],
        ['abonnements', '📌 Abonnements'],
        ['plafonds', '🎯 Plafonds'],
        ['epargne', '💎 Épargne'],
        ['analyses', '📈 Analyses'],
      ];
      const pages = { overview: overviewPage, rapport: rapportPage, depenses: depensesPage, abonnements: abonnementsPage, plafonds: plafondsPage, epargne: epargnePage, analyses: analysesPage };
      if (!pages[budgetPage]) budgetPage = 'overview';
      section.innerHTML = `
        <div class="fin-root">
          <div class="fin-hero">
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="fin-kpi-label">Centre financier · ${monthLabel}</div>
                <div class="fin-kpi-value fin-gold">${fmtEUR(fixes + variables)}</div>
              </div>
              <div class="flex items-center gap-2">
                ${alerts.length ? budgetStatusBadge('over', `${alerts.length} alerte(s)`) : budgetStatusBadge('ok', '✅ OK')}
                <button type="button" data-budget-month="-1" aria-label="Mois précédent" class="min-h-[40px] px-3 rounded-xl bg-white/10 text-white font-bold cursor-pointer">‹</button>
                <button type="button" data-budget-month="1" aria-label="Mois suivant" class="min-h-[40px] px-3 rounded-xl bg-white/10 text-white font-bold cursor-pointer">›</button>
                <button type="button" data-budget-export class="min-h-[40px] px-3 rounded-xl bg-white/10 text-xs font-bold text-white cursor-pointer">📄 CSV</button>
              </div>
            </div>
          </div>
          <div class="fin-nav">${PAGES.map(([id, label]) => `<button type="button" data-budget-page="${id}" class="fin-nav-btn${budgetPage === id ? ' fin-active' : ''}">${label}</button>`).join('')}</div>
          ${pages[budgetPage]}
        </div>`;
    }

    const budgetSectionEl = document.getElementById('tab-budget');
    if (budgetSectionEl) {
      budgetSectionEl.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!state.budget) state.budget = normalizeBudget(null, todayISO());
        const budget = state.budget;
        if (e.target.id === 'budget-sub-form') {
          const nom = String(document.getElementById('budget-sub-name').value || '').trim();
          const montant = Number(document.getElementById('budget-sub-amount').value) || 0;
          if (!nom || montant <= 0) { showToast('Nom et montant requis'); return; }
          budget.abonnements.push({
            id: `sub-${Date.now()}`, nom: nom.slice(0, 60), montant,
            type: document.getElementById('budget-sub-type').value === 'personnelle' ? 'personnelle' : 'familiale',
            qui: document.getElementById('budget-sub-who').value || 'Famille',
          });
          saveState(); renderBudget(); showToast('✓ Abonnement ajouté');
        } else if (e.target.id === 'budget-expense-form') {
          const montant = Number(document.getElementById('budget-ex-amount').value) || 0;
          if (montant <= 0) { showToast('Montant requis'); return; }
          budget.depenses.push({
            id: `exp-${Date.now()}`, montant,
            categorie: document.getElementById('budget-ex-category').value,
            type: document.getElementById('budget-ex-type').value === 'familiale' ? 'familiale' : 'personnelle',
            date: document.getElementById('budget-ex-date').value || todayISO(),
            qui: document.getElementById('budget-ex-who').value,
            note: String(document.getElementById('budget-ex-note').value || '').trim().slice(0, 120),
          });
          saveState(); renderBudget(); checkBudgetAlerts(); showToast('✓ Dépense ajoutée');
        } else if (e.target.id === 'budget-objective-form') {
          const nom = String(document.getElementById('budget-obj-name').value || '').trim();
          const cible = Number(document.getElementById('budget-obj-target').value) || 0;
          if (!nom || cible <= 0) { showToast('Nom et objectif requis'); return; }
          budget.objectifs.push({ id: `obj-${Date.now()}`, nom: nom.slice(0, 60), cible, epargne: 0 });
          saveState(); renderBudget(); showToast('✓ Objectif ajouté');
        } else if (e.target.id === 'budget-cat-form') {
          const nom = String(document.getElementById('budget-cat-name').value || '').trim();
          if (!nom) return;
          budget.categories = budgetCategories(budget);
          if (!budget.categories.some((c) => c.label.toLowerCase() === nom.toLowerCase())) {
            budget.categories.push({ id: `cat-${Date.now()}`, label: nom.slice(0, 30) });
          }
          saveState(); renderBudget(); showToast('✓ Catégorie ajoutée');
        }
      });
      budgetSectionEl.addEventListener('click', (e) => {
        if (e.target.closest('button[data-budget-report-download]')) { downloadMonthlyReport(); return; }
        if (e.target.closest('button[data-budget-report-share]')) { shareMonthlyReport(); return; }
        const pageBtn = e.target.closest('button[data-budget-page]');
        if (pageBtn) { budgetPage = pageBtn.dataset.budgetPage; renderBudget(); return; }
        const shiftBtn = e.target.closest('button[data-budget-shift]');
        if (shiftBtn) {
          const key = shiftBtn.dataset.budgetShift;
          if (key in budgetPager) budgetPager[key] = (budgetPager[key] || 0) + (Number(shiftBtn.dataset.delta) || 0);
          renderBudget(); return;
        }
        if (e.target.closest('button[data-budget-export]')) { downloadBudgetCSV(); return; }
        const monthBtn = e.target.closest('button[data-budget-month]');
        if (monthBtn) { budgetViewKey = budgetShiftMonth(budgetViewKey, Number(monthBtn.dataset.budgetMonth) || 0); renderBudget(); return; }
        const editBtn = e.target.closest('button[data-budget-edit-exp]');
        if (editBtn) { openBudgetEditExpense(editBtn.dataset.budgetEditExp); return; }
        const subEditBtn = e.target.closest('button[data-budget-edit-sub]');
        if (subEditBtn) { openBudgetSubEditModal(subEditBtn.dataset.budgetEditSub); return; }
        const subDel = e.target.closest('button[data-budget-del-sub]');
        if (subDel) {
          state.budget.abonnements = state.budget.abonnements.filter((s) => s.id !== subDel.dataset.budgetDelSub);
          saveState(); renderBudget(); showToast('Abonnement supprimé'); return;
        }
        const expDel = e.target.closest('button[data-budget-del-exp]');
        if (expDel) {
          const linked = state.budget.depenses.find((d) => d.id === expDel.dataset.budgetDelExp);
          if (linked && (linked.source === 'mobilite' || linked.source === 'maison' || linked.mobiliteId)) { showToast('Supprime cette dépense depuis Maison & Famille'); return; }
          state.budget.depenses = state.budget.depenses.filter((d) => d.id !== expDel.dataset.budgetDelExp);
          saveState(); renderBudget(); showToast('Dépense supprimée'); return;
        }
        const verserBtn = e.target.closest('button[data-objectif-verser]');
        if (verserBtn) {
          const obj = (state.budget.objectifs || []).find((o) => o.id === verserBtn.dataset.objectifVerser);
          const input = obj ? document.getElementById(`budget-verser-${obj.id}`) : null;
          const montant = input ? (Number(input.value) || 0) : 0;
          if (obj && montant > 0) {
            obj.epargne = (Number(obj.epargne) || 0) + montant;
            saveState(); renderBudget(); showToast(`✓ ${fmtEUR(montant)} versés sur « ${obj.nom} »`);
          }
          return;
        }
        const objDel = e.target.closest('button[data-objectif-del]');
        if (objDel) {
          state.budget.objectifs = (state.budget.objectifs || []).filter((o) => o.id !== objDel.dataset.objectifDel);
          saveState(); renderBudget(); showToast('Objectif supprimé');
        }
      });
      budgetSectionEl.addEventListener('change', (e) => {
        const t = e.target;
        if (t.matches('select[data-budget-filter-qui]')) { budgetFilterQui = t.value; renderBudget(); return; }
        if (t.matches('select[data-budget-filter-cat]')) { budgetFilterCat = t.value; renderBudget(); return; }
        const persoInput = t.closest('input[data-budget-plafond-personnel]');
        if (persoInput) {
          state.budget.plafondsPersonnels = state.budget.plafondsPersonnels || {};
          const who = persoInput.dataset.budgetPlafondPersonnel;
          const val = Math.max(0, Number(persoInput.value) || 0);
          if (val > 0) state.budget.plafondsPersonnels[who] = val; else delete state.budget.plafondsPersonnels[who];
          saveState(); renderBudget(); checkBudgetAlerts();
          return;
        }
        const input = t.closest('input[data-budget-plafond]');
        if (!input) return;
        state.budget.plafonds = state.budget.plafonds || {};
        state.budget.plafonds[input.dataset.budgetPlafond] = Math.max(0, Number(input.value) || 0);
        saveState(); renderBudget(); checkBudgetAlerts();
      });
    }
    document.getElementById('budget-edit-cancel')?.addEventListener('click', closeBudgetEditModal);
    document.getElementById('budget-edit-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const budget = state.budget;
      const d = ((budget && budget.depenses) || []).find((x) => x.id === budgetEditingId);
      if (!d) { closeBudgetEditModal(); return; }
      const montant = Number(document.getElementById('budget-edit-amount').value) || 0;
      if (montant <= 0) { showToast('Montant requis'); return; }
      d.montant = montant;
      d.categorie = document.getElementById('budget-edit-category').value;
      d.type = document.getElementById('budget-edit-type').value === 'personnelle' ? 'personnelle' : 'familiale';
      d.date = document.getElementById('budget-edit-date').value || d.date;
      d.qui = document.getElementById('budget-edit-who').value;
      d.note = String(document.getElementById('budget-edit-note').value || '').trim().slice(0, 120);
      saveState(); closeBudgetEditModal(); renderBudget(); checkBudgetAlerts(); showToast('✓ Dépense modifiée');
    });
    document.getElementById('budget-sub-edit-cancel')?.addEventListener('click', closeBudgetSubEditModal);
    document.getElementById('budget-sub-edit-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const budget = state.budget;
      const s = ((budget && budget.abonnements) || []).find((x) => x.id === budgetEditingSubId);
      if (!s) { closeBudgetSubEditModal(); return; }
      const nom = String(document.getElementById('budget-sub-edit-name').value || '').trim().slice(0, 60);
      const montant = Number(document.getElementById('budget-sub-edit-amount').value) || 0;
      if (!nom || montant <= 0) { showToast('Nom et montant requis'); return; }
      state.budget = budgetSubUpdate(budget, s.id, {
        nom,
        montant,
        type: document.getElementById('budget-sub-edit-type').value === 'personnelle' ? 'personnelle' : 'familiale',
        qui: document.getElementById('budget-sub-edit-who').value || 'Famille',
      });
      saveState(); closeBudgetSubEditModal(); renderBudget(); checkBudgetAlerts(); showToast('✓ Abonnement modifié');
    });
    // ---------- Reglages par onglets (v6.12) ----------
    const SETTINGS_TABS = [
      ['affichage', '⚙️ Affichage'],
      ['famille', '👥 Famille'],
      ['applications', '📱 Applications'],
      ['donnees', '💾 Données'],
    ];
    let settingsTab = 'affichage';
    function renderSettingsTabs() {
      const nav = document.getElementById('settings-tabs');
      if (nav) nav.innerHTML = SETTINGS_TABS.map(([id, label]) => `<button type="button" data-settings-tab="${id}" class="fin-nav-btn${settingsTab === id ? ' fin-active' : ''}">${label}</button>`).join('');
      document.querySelectorAll('[data-settings-group]').forEach((el) => {
        el.classList.toggle('hidden', el.dataset.settingsGroup !== settingsTab);
      });
    }
    function renderNavigation() {
      try { renderTimerPill(); } catch {}
      document.body.classList.toggle('home-active', state.activeTab === 'home');
      enforceAppMode();
      const budgetNavBtn = document.querySelector('#bottom-nav [data-tab="budget"]');
      if (budgetNavBtn) budgetNavBtn.classList.toggle('hidden', state.appMode === 'essentiel');
      document.querySelectorAll('.tab-section').forEach((sec) => sec.classList.toggle('hidden', sec.id !== `tab-${state.activeTab}`));
      const revMap = { home: 'today', tasks: 'tasks', meals: 'meals', agenda: 'agenda', stock: 'stock', timers: 'timers', settings: 'settings', budget: 'budget', family: 'family' };
      document.querySelectorAll('#bottom-nav [data-tab]').forEach((btn) => {
        const active = btn.dataset.tab === revMap[state.activeTab];
        btn.classList.toggle('text-white', active);
        btn.classList.toggle('font-bold', active);
      });
      if (state.activeTab === 'budget') renderBudget();
      if (state.activeTab === 'settings') renderSettingsTabs();
      if (state.activeTab === 'family') renderFamilyHub();
      refreshProfileLabels();
    }

    function matchesAgendaOnDate(ev, isoDate) {
      const rec = ev.recurrence || 'once';
      if (rec === 'once') return ev.date === isoDate;
      const delta = diffDaysISO(isoDate, ev.date || isoDate);
      if (delta < 0) return false;
      if (rec === 'weekly') return delta % 7 === 0;
      if (rec === 'biweekly') return delta % 14 === 0;
      if (rec === 'monthly') {
        const dEv = parseISODateLocal(ev.date || isoDate);
        const dCur = parseISODateLocal(isoDate);
        const lastD = new Date(dCur.getFullYear(), dCur.getMonth() + 1, 0).getDate();
        return Math.min(dEv.getDate(), lastD) === dCur.getDate();
      }
      return ev.date === isoDate;
    }

    function renderHugoButton() {
      const hs = state.hugo;
      const stars = Number(hs.stars) || 0;
      const g = Math.max(1, Number(hs.goal) || 15);
      const s1 = Math.max(1, Number(hs.step1Req) || 5);
      const s2 = Math.max(s1 + 1, Number(hs.step2Req) || 10);
      const steps = [
        { icon: '⏱', req: s1, claimed: Boolean(hs.step1Claimed), label: hs.step1Reward || '10 min de jeu libre', name: 'Palier 1' },
        { icon: '🍨', req: s2, claimed: Boolean(hs.step2Claimed), label: hs.step2Reward || 'Choix du dessert du soir', name: 'Palier 2' },
        { icon: '🎁', req: g, claimed: false, label: hs.reward || 'Choix du film', name: 'Coffre' },
      ];
      const badge = document.getElementById('hugo-stars-badge');
      if (badge) badge.textContent = stars >= g ? `${stars} ⭐` : `${stars} / ${g} ⭐`;
      const track = document.getElementById('hugo-steps');
      if (track) {
        const pct = Math.min(100, Math.round((stars / g) * 100));
        track.innerHTML = `<span class="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-2 rounded-full bg-black/30 overflow-hidden"><span class="block h-full rounded-full bg-white/90" style="width:${pct}%"></span></span>` +
          steps.map((st) => {
            const reached = stars >= st.req;
            const waiting = reached && (st.name === 'Coffre' || !st.claimed);
            const left = Math.min(100, Math.round((st.req / g) * 100));
            const cls = waiting ? 'bg-emerald-400 text-slate-950 ring-2 ring-white animate-pulse' : (reached ? 'bg-white text-amber-700' : 'bg-amber-950/60 text-white/80 border border-white/30');
            return `<span class="absolute top-1/2 w-6 h-6 -ml-3 -mt-3 rounded-full flex items-center justify-center text-xs leading-none ${cls}" style="left:${left}%">${reached && !waiting ? '✓' : st.icon}</span>`;
          }).join('');
      }
      const status = document.getElementById('hugo-step-status');
      if (status) {
        const waitingSteps = steps.filter(st => stars >= st.req && (st.name === 'Coffre' || !st.claimed));
        const next = steps.find(st => stars < st.req);
        let txt, cls = 'text-white/90';
        if (stars >= g) { txt = '🎁 Coffre prêt : à ouvrir !'; cls = 'text-emerald-200'; }
        else if (waitingSteps.length) { const w = waitingSteps[waitingSteps.length - 1]; txt = `${w.icon} ${w.name} atteint : à valider !`; cls = 'text-emerald-200'; }
        else if (next) { txt = `Prochain : ${next.icon} ${next.label} dans ${next.req - stars} ⭐`; }
        else { txt = '🏆 Objectif atteint'; }
        status.textContent = txt;
        status.className = `block text-xs font-bold truncate w-full ${cls}`;
      }
    }

    // ---------- Demain en un coup d'œil (à partir de 18 h) ----------
    const TOMORROW_FROM_HOUR = 18;
    let missionInPlace = false;
    document.getElementById('tomorrow-close').addEventListener('click', () => { missionInPlace = true; renderTomorrow(); });
    document.getElementById('tomorrow-open').addEventListener('click', () => { missionInPlace = false; renderTomorrow(); });
    function renderTomorrow() {
      const card = document.getElementById('tomorrow-card');
      const evening = new Date().getHours() >= TOMORROW_FROM_HOUR;
      if (!evening) missionInPlace = false; // « Demain » revient le soir suivant
      const show = evening && !missionInPlace && !missionRunning; // un chrono en cours reste visible
      card.classList.toggle('hidden', !show); card.classList.toggle('flex', show);
      document.getElementById('tomorrow-open').classList.toggle('hidden', !evening || missionRunning);
      if (!show) return;
      const d = new Date(); d.setDate(d.getDate() + 1);
      const iso = isoFromDate(d);
      document.getElementById('tomorrow-date').textContent = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
      const lines = state.agenda.filter((e) => matchesAgendaOnDate(e, iso))
        .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
        .map((e) => `📅 <strong>${escapeHtml(e.time || '--:--')}</strong> ${escapeHtml(e.title)} <span class="text-slate-400">(${escapeHtml(profileLabel(e.who || 'Famille'))})</span>`);
      // Seulement ce qui sort de l'ordinaire : les tâches de tous les jours sont déjà connues
      state.tasks.filter((t) => {
        if (isTaskSuspendedOnDate(t, iso)) return false;
        if (!isTaskRecurring(t)) return !t.done && getTaskTargetDate(t) === iso;
        if (t.recurrence === 'daily' || (t.recurrence === 'weekdays_custom' && (t.days || []).length === 7)) return false;
        return matchesRecurrenceOnDate(t, iso);
      }).forEach((t) => lines.push(`✓ ${escapeHtml(t.title)} <span class="text-slate-400">(${escapeHtml(profileLabel(getEffectiveTaskOwner(t, iso)))})</span>`));
      const meal = (todayDayIndex() === 6 ? state.mealsNext?.[0] : state.meals[todayDayIndex() + 1]) || {};
      const real = (v) => v && !['Déjeuner maison', 'Soupe & tartines'].includes(v.trim()) ? v.trim() : '';
      const meals = [real(meal.lunch) && `midi : ${escapeHtml(real(meal.lunch))}`, real(meal.dinner) && `soir : ${escapeHtml(real(meal.dinner))}`].filter(Boolean);
      if (meals.length) lines.push(`🍽️ ${meals.join(' • ')}`);
      stockSoon().forEach((x) => lines.push(`⚠️ ${escapeHtml(x.name)} <span class="text-slate-400">(${stockLimitLabel(x)})</span>`));
      document.getElementById('tomorrow-body').innerHTML = lines.length
        ? lines.map((l) => `<div class="leading-snug">${l}</div>`).join('')
        : '<div class="text-slate-400">Rien de particulier à préparer.</div>';
    }

    // ---------- Rappels proactifs (carte unique sur l'accueil) ----------
    function proactiveReminders() {
      const isoToday = todayISO();
      const overdue = (Array.isArray(state.tasks) ? state.tasks : []).filter((t) => isTaskOverdue(t, isoToday));
      const soon = stockSoon();
      const backupDue = offsiteDaysAgo() >= OFFSITE_REMINDER_DAYS;
      return { overdue, soon, backupDue };
    }
    function renderReminders() {
      const card = document.getElementById('reminders-card');
      if (!card) return;
      const r = proactiveReminders();
      if (!r.overdue.length && !r.soon.length && !r.backupDue) {
        card.classList.add('hidden'); card.classList.remove('flex');
        return;
      }
      card.classList.remove('hidden'); card.classList.add('flex');
      const rows = [];
      r.overdue.forEach((t) => rows.push(`<div class="flex items-center justify-between gap-2 py-0.5"><span class="text-sm text-slate-200">⏰ ${escapeHtml(t.title)}</span><span class="text-xs font-bold text-rose-300 whitespace-nowrap">en retard</span></div>`));
      r.soon.forEach((x) => rows.push(`<div class="flex items-center justify-between gap-2 py-0.5"><span class="text-sm text-slate-200">🥛 ${escapeHtml(x.name)}</span><span class="text-xs font-bold text-amber-300 whitespace-nowrap">${escapeHtml(stockLimitLabel(x))}</span></div>`));
      if (r.backupDue) rows.push('<div class="flex items-center justify-between gap-2 py-0.5"><span class="text-sm text-slate-200">💾 Sauvegarde hors tablette</span><button type="button" data-reminder-backup class="min-h-[36px] px-2.5 rounded-lg bg-teal-600 text-white text-xs font-bold cursor-pointer shrink-0">JSON ↓</button></div>');
      card.innerHTML = `<div class="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-amber-300">🔔 À ne pas oublier</div><div class="space-y-1 max-h-[115px] overflow-y-auto custom-scroll pr-1">${rows.join('')}</div>`;
    }

    function renderDashboard() {
      renderTomorrow();
      renderReminders();
      const now = new Date();
      renderHomeScene(now);
      renderHomeFamily();
      document.getElementById('clock-hm').textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      document.getElementById('clock-date').textContent = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
      document.getElementById('ss-clock').textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      document.getElementById('ss-date').textContent = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
      renderHugoButton();
      document.getElementById('ss-hugo-stars').textContent = String(state.hugo.stars);
      document.getElementById('ss-hugo-goal').textContent = `Objectif : ${state.hugo.goal} ⭐ — ${state.hugo.reward}`;

      const isoToday = todayISO();
      const dayIdx = todayDayIndex();
      document.getElementById('home-vacation-chip').classList.toggle('hidden', !isSchoolBreak(isoToday));
      const scheduledTasks = getHomeTasks(isoToday, dayIdx);
      const overdueHomeCount = state.tasks.filter(t => isTaskOverdue(t, isoToday)).length;
      const homeOverdueBadge = document.getElementById('home-overdue-badge');
      if (homeOverdueBadge) {
        if (overdueHomeCount > 0) {
          homeOverdueBadge.textContent = `${overdueHomeCount} en retard`;
          homeOverdueBadge.classList.remove('hidden');
        } else {
          homeOverdueBadge.classList.add('hidden');
        }
      }
      const filteredByOwner = currentFilter === 'all' ? scheduledTasks : scheduledTasks.filter(t => getEffectiveTaskOwner(t, isoToday) === currentFilter);
      const filtered = currentMomentFilter === 'all' ? filteredByOwner : filteredByOwner.filter(t => normalizeMoment(t.moment) === currentMomentFilter);
      const done = filtered.filter(t => isTaskDoneForHome(t, isoToday)).length;
      const pct = filtered.length ? Math.round((done / filtered.length) * 100) : 0;
      document.getElementById('tasks-pct').textContent = `(${done}/${filtered.length} • ${pct}%)`;
      document.getElementById('tasks-bar').style.width = `${pct}%`;
      const ssTasksEl = document.getElementById('ss-tasks-progress');
      if (ssTasksEl) ssTasksEl.textContent = `${scheduledTasks.filter(t => isTaskDoneForHome(t, isoToday)).length} / ${scheduledTasks.length} tâches`;

      const list = document.getElementById('tasks-container');
      list.innerHTML = filtered.length ? '' : '<div class="py-6 text-center text-sm text-slate-500">Aucune tâche pour ce filtre.</div>';

      const momentOrder = { matin: 0, jour: 1, soir: 2 };
      const momentLabels = { matin: 'Matin', jour: 'Journée', soir: 'Soir' };

      const ordered = filtered.slice().sort((a, b) => {
        const mA = momentOrder[normalizeMoment(a.moment)] ?? 1;
        const mB = momentOrder[normalizeMoment(b.moment)] ?? 1;
        if (mA !== mB) return mA - mB;
        const lA = isTaskOverdue(a, isoToday) ? 0 : 1;
        const lB = isTaskOverdue(b, isoToday) ? 0 : 1;
        return lA - lB;
      });

      let lastMoment = null;
      ordered.forEach((t) => {
        const mom = normalizeMoment(t.moment);
        if (mom !== lastMoment) {
          lastMoment = mom;
          const secHeader = document.createElement('div');
          secHeader.className = 'pt-2 pb-1 px-1.5 text-[13px] font-extrabold uppercase tracking-wider text-amber-300/90';
          secHeader.textContent = momentLabels[mom] || 'Journée';
          list.appendChild(secHeader);
        }

        const overdue = isTaskOverdue(t, isoToday);
        const effOwner = getEffectiveTaskOwner(t, isoToday);
        const doneToday = isTaskDoneForHome(t, isoToday);
        const row = document.createElement('div');
        row.className = `flex items-center justify-between gap-2 py-2 px-1.5 ${doneToday ? 'opacity-55' : ''}`;
        const left = document.createElement('div');
        left.className = 'flex items-center gap-2 min-w-0 flex-1';
        const chk = document.createElement('button');
        chk.type = 'button';
        chk.className = `w-9 h-9 rounded-full border shrink-0 flex items-center justify-center text-xs font-bold cursor-pointer ${doneToday ? 'bg-teal-600 border-teal-500 text-white' : 'border-white/25 text-transparent hover:border-white/50'}`;
        chk.textContent = '✓';
        chk.addEventListener('click', (e) => toggleTaskCheck(t, e));
        const recurring = isTaskRecurring(t);
        const overriddenToday = Boolean(t.ownerOverrides && t.ownerOverrides[isoToday]);
        if (effOwner !== 'Hugo' && !hasFamilyHugoStars(t, isoToday)) {
          const advToday = getAdvanceCompletion(t, isoToday);
          const advWeek = advToday ? null : getAdvanceThisWeek(t, isoToday);
          const adv = advToday || (advWeek ? advWeek.c : null);
          if (adv) {
            const advBadge = document.createElement('span');
            advBadge.className = 'inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs font-bold shrink-0 cursor-pointer';
            const planned = advWeek ? ` · pour le ${advWeek.iso.split('-').reverse().join('/')}` : '';
            advBadge.textContent = '⏩';
            advBadge.title = `Fait en avance par ${profileLabel(adv.by)}${planned}`;
            left.appendChild(advBadge);
          }
        }
        const badge = document.createElement('button');
        { badge.type = 'button'; badge.title = recurring ? 'Réattribuer pour aujourd’hui' : 'Changer le responsable'; badge.addEventListener('click', () => openReassign(t.id)); }
        badge.className = `w-fit inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[13px] leading-tight font-bold shrink-0 cursor-pointer min-h-[32px] ${overriddenToday ? 'ring-2 ring-amber-300' : ''} ${badgeClass(effOwner)}`;
        badge.style.cssText = badgeStyle(effOwner);
        badge.textContent = recurring ? `${profileLabel(effOwner)}*` : profileLabel(effOwner);
        left.append(chk, badge);
        if (overdue) {
          const lateBadge = document.createElement('span');
          lateBadge.className = 'w-fit inline-flex items-center px-1.5 py-0.5 rounded text-[13px] leading-tight font-extrabold shrink-0 bg-rose-500/20 text-rose-300 border border-rose-400/40';
          lateBadge.textContent = 'Retard';
          left.appendChild(lateBadge);
        }
        const titleWrap = document.createElement('div');
        titleWrap.className = 'min-w-0 flex-1 flex items-center gap-2';
        const title = document.createElement('span');
        title.className = `text-base sm:text-[17px] font-semibold truncate ${doneToday ? 'line-through text-slate-400' : 'text-white'}`;
        title.textContent = t.title;
        title.classList.add('cursor-pointer'); title.title = 'Modifier la tâche'; title.setAttribute('role', 'button'); title.tabIndex = 0;
        title.addEventListener('click', () => openTaskPlannerModal(t));
        title.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTaskPlannerModal(t); } });
        titleWrap.appendChild(title);
        if (effOwner === 'Hugo' || hasFamilyHugoStars(t, isoToday)) {
          const starCount = getHugoTaskStars(t, isoToday);
          const starPill = document.createElement('span');
          starPill.className = 'inline-flex items-center px-2 py-0.5 rounded-full text-[13px] font-black shrink-0 bg-amber-400/20 text-amber-300 border border-amber-400/30';
          starPill.textContent = `+${starCount} ⭐`;
          titleWrap.appendChild(starPill);
        }
        left.appendChild(titleWrap);
        const rightBtns = document.createElement('div');
        rightBtns.className = 'flex items-center shrink-0 -mr-1.5';
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'w-8 min-h-[44px] flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-white/10 text-base rounded-xl cursor-pointer transition';
        del.textContent = '✕';
        del.addEventListener('click', () => requestDeleteTask(t));
        rightBtns.append(del);
        row.append(left, rightBtns);
        list.appendChild(row);
      });

      const m = getCurrentMission();
      document.getElementById('mission-title').textContent = m.title;
      document.getElementById('mission-tip').textContent = m.tip || '';
      document.getElementById('mission-clock').textContent = `⏱️ ${formatClock(missionSec)}`;
      document.getElementById('mission-btn-start').textContent = missionRunning ? 'Pause' : 'Démarrer';
      const missionPlayBtn = document.getElementById('mission-play');
      if (missionPlayBtn) missionPlayBtn.textContent = missionRunning ? '⏸' : '▶';
      document.getElementById('ss-mission').textContent = m.title;
      const missionDoneToday = isCurrentMissionDoneToday();
      const missionTitleEl = document.getElementById('mission-title');
      if (missionTitleEl) missionTitleEl.classList.toggle('mission-done', missionDoneToday);
      ['mission-clock', 'mission-play', 'mission-check'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('hidden', missionDoneToday);
      });
      const missionNextBtn = document.getElementById('mission-next');
      if (missionNextBtn) {
        missionNextBtn.classList.toggle('hidden', !missionDoneToday);
        missionNextBtn.textContent = '🎲 Nouvelle mission';
      }

      const todayMeal = state.meals[todayDayIndex()] || { lunch: '', dinner: '' };
      if (document.activeElement !== document.getElementById('meal-lunch')) document.getElementById('meal-lunch').value = todayMeal.lunch;
      if (document.activeElement !== document.getElementById('meal-dinner')) document.getElementById('meal-dinner').value = todayMeal.dinner;
      const mealTipEl = document.getElementById('meal-tip-input');
      if (mealTipEl && document.activeElement !== mealTipEl) {
        mealTipEl.value = state.mealTip ?? 'Prévoir d’allumer le four à 19h15';
      }
      document.getElementById('ss-meal').textContent = `Soir : ${todayMeal.dinner || 'À définir'}`;

      const homeRemaining = state.groceries.filter(g => !g.checked).length;
      document.getElementById('groceries-count').textContent = `${homeRemaining} restant${homeRemaining > 1 ? 's' : ''} / ${state.groceries.length}`;
      const gBox = document.getElementById('groceries-list');
      gBox.innerHTML = state.groceries.length ? '' : '<div class="text-xs text-slate-500 py-1">Liste vide</div>';
      const sortedGroceries = state.groceries.slice().sort(byAisle);
      sortedGroceries.forEach((g) => {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-2 text-xs sm:text-sm bg-white/[0.03] rounded-lg px-2.5 py-1.5';
        const span = document.createElement('button');
        span.type = 'button';
        span.className = `text-left truncate flex-1 font-medium cursor-pointer ${g.checked ? 'line-through text-slate-500' : 'text-slate-100'}`;
        span.textContent = `• ${g.text}`;
        span.addEventListener('click', () => { g.checked = !g.checked; saveState(); renderDashboard(); renderMealsAndGroceries(); });
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'text-slate-500 hover:text-rose-400 text-xs cursor-pointer shrink-0';
        del.textContent = '✕';
        del.addEventListener('click', () => { pushUndoSnapshot(); state.groceries = state.groceries.filter(x => x.id !== g.id); saveState(); renderDashboard(); renderMealsAndGroceries(); });
        row.append(span, del);
        gBox.appendChild(row);
      });

      const todayEvs = state.agenda.filter(e => matchesAgendaOnDate(e, todayISO())).slice().sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      const ssAgendaEl = document.getElementById('ss-next-agenda');
      if (ssAgendaEl) {
        ssAgendaEl.innerHTML = todayEvs.length
          ? todayEvs.slice(0, 3).map(ev => `<div class="truncate">${escapeHtml(ev.time || '--:--')} • ${escapeHtml(ev.title)} (${escapeHtml(profileLabel(ev.who || 'Famille'))})</div>`).join('')
          : 'Aucun RDV aujourd’hui';
      }

      const aBox = document.getElementById('agenda-container');
      aBox.innerHTML = todayEvs.length ? '' : '<div class="text-xs text-slate-500 py-1">Aucun rendez-vous aujourd’hui.</div>';
      const nowHM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const nextEvId = (todayEvs.find(ev => (ev.time || '23:59') >= nowHM) || {}).id || null;
      todayEvs.forEach((e) => {
        const isNext = nextEvId && e.id === nextEvId;
        const line = document.createElement('div');
        line.className = `flex items-center justify-between gap-2 text-xs py-1.5 px-2 rounded-lg border ${isNext ? 'bg-amber-500/10 border-amber-400/45' : 'bg-white/[0.02] border-transparent'}`;
        const info = document.createElement('div');
        info.className = 'flex items-center gap-1.5 min-w-0 flex-1';
        info.innerHTML = `<span class="text-amber-400 font-bold tabular-nums shrink-0">${escapeHtml(e.time || '--:--')}</span><span class="text-slate-500">•</span><span class="text-slate-200 truncate font-medium"></span>`;
        info.lastChild.textContent = e.title;
        const right = document.createElement('div');
        right.className = 'flex items-center gap-1 shrink-0';
        const pill = document.createElement('span');
        pill.className = `px-1.5 py-0.5 rounded text-[12px] font-bold ${badgeClass(e.who || 'Famille')}`;
        pill.style.cssText = badgeStyle(e.who || 'Famille');
        pill.textContent = profileLabel(e.who || 'Famille');
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'text-slate-500 hover:text-rose-400 text-xs cursor-pointer';
        rm.textContent = '✕';
        rm.addEventListener('click', () => { pushUndoSnapshot(); state.agenda = state.agenda.filter(x => x.id !== e.id); saveState(); renderDashboard(); renderAgenda(); });
        right.append(pill, rm);
        line.append(info, right);
        aBox.appendChild(line);
      });

      renderNotes();

      const dogUndoBtn = document.getElementById('btn-dog-undo');
      if (!state.dog?.lastWalkAt) {
        document.getElementById('dog-time').textContent = 'Non sorti';
        document.getElementById('ss-dog-ago').textContent = 'Pas encore notée';
        if (dogUndoBtn) dogUndoBtn.classList.add('hidden');
      } else {
        const d = new Date(state.dog.lastWalkAt);
        const hm = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        const ago = formatElapsedAgo(state.dog.lastWalkAt);
        const elapsedHrs = (Date.now() - d.getTime()) / 3600000;
        const dogTimeEl = document.getElementById('dog-time');
        dogTimeEl.textContent = `Sorti à ${hm} • ${state.dog.lastBy}${ago ? ` (${ago})` : ''} ✓`;
        dogTimeEl.classList.remove('text-slate-300', 'text-emerald-300', 'text-amber-300');
        dogTimeEl.classList.add(elapsedHrs < 4 ? 'text-emerald-300' : (elapsedHrs >= 6 ? 'text-amber-300' : 'text-slate-300'));
        document.getElementById('ss-dog-ago').textContent = `Sorti à ${hm}`;
        document.getElementById('ss-dog-who').textContent = `Par ${state.dog.lastBy}${ago ? ` • ${ago}` : ''}`;
        if (dogUndoBtn) dogUndoBtn.classList.remove('hidden');
      }
    }

    // ---------- Repas : tableau de bord et onglets ----------
    function setMealsView(view) {
      document.getElementById('tab-meals').dataset.view = view;
      document.querySelectorAll('.pd-tabs [data-meals-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mealsView === view)));
      sizeMealsDash();
    }
    let dashWeek = 0;
    function pdDonut(rows, center, caption) {
      const total = rows.reduce((n, r) => n + r[1], 0);
      let offset = 25;
      const arcs = rows.filter((r) => r[1]).map(([, n, color]) => {
        const pct = (n / total) * 100;
        const arc = `<circle cx="21" cy="21" r="15.915" fill="none" stroke="${color}" stroke-width="7" stroke-dasharray="${pct} ${100 - pct}" stroke-dashoffset="${offset}"></circle>`;
        offset -= pct; return arc;
      }).join('');
      return `<div class="pd-donut"><svg viewBox="0 0 42 42" role="img" aria-label="${escapeHtml(caption)}">
          <circle cx="21" cy="21" r="15.915" fill="none" stroke="rgba(148,163,184,.25)" stroke-width="7"></circle>${arcs}
          <text x="21" y="23.5" text-anchor="middle" fill="currentColor" font-size="7" font-weight="900">${center}</text></svg>
        <ul>${rows.map(([label, n, color]) => `<li><i style="background:${color}"></i><span>${escapeHtml(label)}</span><b>${n}</b></li>`).join('')}</ul></div>`;
    }
    function computeMealsStats() {
      const planned = (week) => (week || []).reduce((n, m) => n + [m.lunch, m.dinner].filter(isRealMeal).length, 0);
      const open = state.groceries.filter((g) => !g.checked).sort(byAisle);
      const aisles = new Map();
      open.forEach((g) => { const a = AISLES[aisleOf(g.text)]; aisles.set(a, (aisles.get(a) || []).concat(g.text)); });
      return {
        thisWeek: planned(state.meals), nextWeek: planned(state.mealsNext),
        aisles: [...aisles], remaining: open.length,
        dishes: (state.dishes || []).map((d) => ({ name: d.name, missing: dishMissing(d), urgent: dishUrgent(d), count: d.ingredients.length }))
          .sort((a, b) => b.urgent.length - a.urgent.length || a.missing.length - b.missing.length),
      };
    }
    function renderMealsDash() {
      const s = computeMealsStats();
      const card = (title, view, action, body, cls = '') => `<div class="panel-card pd-chart ${cls}"><div class="pd-head"><h3>${title}</h3><button type="button" data-meals-view="${view}">${action} →</button></div>${body}</div>`;
      const week = dashWeek ? (state.mealsNext || []) : state.meals;
      const meal = (v) => (isRealMeal(v) ? escapeHtml(v) : '<span class="pd-empty">—</span>');
      const menu = `<div class="pd-weekbtns">${['Cette semaine', 'Semaine prochaine'].map((l, w) => `<button type="button" data-dash-week="${w}" aria-pressed="${dashWeek === w}">${l} (${w ? s.nextWeek : s.thisWeek}/14)</button>`).join('')}</div>
        <table class="pd-menu"><thead><tr><th>Jour</th><th>Midi</th><th>Soir</th></tr></thead><tbody>${week.map((m, i) => `<tr class="${!dashWeek && i === todayDayIndex() ? 'pd-today' : ''}"><th>${escapeHtml(m.day)}</th><td>${meal(m.lunch)}</td><td>${meal(m.dinner)}</td></tr>`).join('')}</tbody></table>`;
      const fill = dashWeek ? s.nextWeek : s.thisWeek;
      // Articles dans l'ordre des rayons, sans leurs titres
      const courses = s.aisles.length
        ? `<ul class="pd-shoplist">${s.aisles.flatMap(([, items]) => items).map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`
        : '<p class="pd-empty">Rien à acheter.</p>';
      const dishes = s.dishes.length
        ? `<div class="pd-list">${s.dishes.slice(0, 4).map((d) => `<p><b>${escapeHtml(d.name)}</b> <span class="${d.urgent.length ? 'pd-bad' : ''}">${d.urgent.length ? `à cuisiner vite (${escapeHtml(d.urgent.join(', '))})` : (!d.count ? 'sans ingrédients' : (d.missing.length ? `manque : ${escapeHtml(d.missing.join(', '))}` : '✓ tout en stock'))}</span></p>`).join('')}</div>`
        : '<p class="pd-empty">Ajoutez vos plats habituels pour voir ce qu’il est possible de cuisiner.</p>';
      document.getElementById('meals-dash').innerHTML = `
        ${card('Menus', 'planning', 'Modifier', menu, 'pd-main')}
        ${card('Remplissage du planning', 'planning', 'Compléter', pdDonut([['Repas prévus', fill, '#14b8a6'], ['À prévoir', 14 - fill, '#475569']], `${Math.round((fill / 14) * 100)}%`, 'Part des repas prévus'), 'pd-fill')}
        ${card(`Courses · ${s.remaining} à acheter`, 'courses', 'Gérer', courses, 'pd-shop')}
        ${card('Plats et possibilités', 'plats', 'Voir', dishes, 'pd-dishes')}`;
      sizeMealsDash();
    }
    // Hauteur libre calculée depuis l'écran : la position du menu dépend du contenu, pas fiable
    function pageRoom(page, nav) {
      let below = nav.offsetHeight + 8;
      for (let el = nav.parentElement, n = 0; el && el !== document.documentElement && n < 8 && typeof getComputedStyle === 'function'; el = el.parentElement, n++) {
        const cs = getComputedStyle(el); below += parseFloat(cs.paddingBottom) + parseFloat(cs.marginBottom);
      }
      return Math.floor(window.innerHeight - (page.getBoundingClientRect().top + window.scrollY) - below);
    }
    // Chaque onglet de Repas tient entre les onglets et le menu du bas
    function sizeMealsDash() {
      const page = document.getElementById('tab-meals'); const nav = document.getElementById('bottom-nav');
      if (!page?.offsetParent || !nav) return;
      const h = pageRoom(page, nav);
      const fits = window.innerWidth > window.innerHeight && window.innerWidth >= 900 && h > 300;
      page.classList.toggle('mv-fit', fits); page.style.height = fits ? `${h}px` : '';
    }
    window.addEventListener('resize', sizeMealsDash);
    // Quitter puis revenir sur Repas rouvre toujours le tableau de bord
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#bottom-nav [data-tab], [data-jump-tab]')) return;
      setMealsView('bord'); closeDishModal(); mealTarget = null; renderMealsDash(); setTimeout(sizeMealsDash, 0);
    });
    // Stock : tableau de bord à chaque retour, une page sans défilement en paysage
    function setStockView(v) {
      document.getElementById('tab-stock').dataset.view = v;
      document.getElementById('stock-dash').classList.toggle('hidden', v !== 'bord');
      document.getElementById('stock-liste').classList.toggle('hidden', v !== 'liste');
      document.querySelectorAll('[data-sk-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.skView === v)));
    }
    function closeStockModal() { document.getElementById('stock-modal')?.classList.add('hidden'); }
    function sizeStock() {
      const page = document.getElementById('tab-stock'); const nav = document.getElementById('bottom-nav');
      if (!page?.offsetParent || !nav) return;
      const h = pageRoom(page, nav);
      const fits = window.innerWidth > window.innerHeight && window.innerWidth >= 900 && h > 300;
      page.classList.toggle('sk-fit', fits); page.style.height = fits ? `${h}px` : '';
    }
    window.addEventListener('resize', sizeStock);
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#bottom-nav [data-tab], [data-jump-tab]')) return;
      setStockView('bord'); closeStockModal(); stockEditId = ''; stockMerging = false; stockPicked.clear(); renderStock(); setTimeout(sizeStock, 0);
    });
    document.getElementById('tab-stock').addEventListener('click', (e) => {
      const v = e.target.closest('[data-sk-view]'); if (v) { setStockView(v.dataset.skView); return; }
      const buyDelete = e.target.closest('[data-sk-buy-delete]');
      if (buyDelete) { removeGroceryItem(buyDelete.dataset.skBuyDelete); return; }
      const f = e.target.closest('[data-sk-find]');
      if (f) { document.getElementById('stock-search').value = f.dataset.skFind; document.getElementById('stock-filter').value = 'all'; setStockView('liste'); renderStock(); return; }
      const chip = e.target.closest('[data-sk-chip]');
      if (chip) { document.getElementById('stock-filter').value = chip.dataset.skChip; renderStock(); return; }
      const by = e.target.closest('[data-sk-by]');
      if (by) { stockBy = by.dataset.skBy; document.getElementById('stock-filter').value = 'all'; renderStock(); return; }
      if (e.target.closest('#btn-stock-merge')) { stockMerging = !stockMerging; stockPicked.clear(); document.getElementById('stock-merge-name').value = ''; renderStock(); return; }
      const open = e.target.closest('[data-sk-open]');
      if (open) {
        const id = open.dataset.skOpen;
        if (!stockMerging) stockEditId = id;
        else {
          if (stockPicked.has(id)) stockPicked.delete(id); else stockPicked.add(id);
          const name = document.getElementById('stock-merge-name');
          if (!name.value) name.value = stockList().find((x) => x.id === id)?.name || '';
        }
        renderStock(); return;
      }
      if (e.target.closest('#stock-edit-close') || e.target.id === 'stock-edit') { stockEditId = ''; renderStock(); return; }
      if (e.target.closest('#btn-stock-add')) document.getElementById('stock-modal').classList.remove('hidden');
      if (e.target.closest('#stock-add-cancel') || e.target.id === 'stock-modal') closeStockModal();
    });
    // En revenant sur « Produits » par l'onglet, la recherche repart de zéro
    document.querySelector('[data-sk-view="bord"]')?.addEventListener('click', () => { document.getElementById('stock-search').value = ''; document.getElementById('stock-filter').value = 'all'; renderStock(); });
    document.getElementById('stock-manual-form').addEventListener('submit', closeStockModal);
    document.getElementById('stock-import').addEventListener('change', closeStockModal);
    document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; closeStockModal(); if (stockEditId) { stockEditId = ''; renderStock(); } });
    setStockView('bord');
    // Agenda : saisie, calendrier et liste tiennent sur un écran en paysage
    function sizeAgenda() {
      const page = document.getElementById('tab-agenda'); const nav = document.getElementById('bottom-nav');
      if (!page?.offsetParent || !nav) return;
      const h = pageRoom(page, nav);
      const fits = window.innerWidth > window.innerHeight && window.innerWidth >= 900 && h > 300;
      page.classList.toggle('ag-fit', fits); page.style.height = fits ? `${h}px` : '';
    }
    // Tâches : une page sans défilement en paysage, tableau de bord à chaque retour
    function sizeTasks() {
      const page = document.getElementById('tab-tasks'); const nav = document.getElementById('bottom-nav');
      if (!page?.offsetParent || !nav) return;
      const h = pageRoom(page, nav);
      const fits = window.innerWidth > window.innerHeight && window.innerWidth >= 900 && h > 300;
      page.classList.toggle('tk-fit', fits); page.style.height = fits ? `${h}px` : '';
    }
    window.addEventListener('resize', sizeTasks);
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#bottom-nav [data-tab], [data-jump-tab]')) return;
      setTasksPageView('bord'); setTimeout(sizeTasks, 0);
    });
    document.getElementById('tasks-dash').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tk-bulk]');
      if (b) { document.getElementById(`btn-bulk-overdue-${b.dataset.tkBulk}`).click(); return; }
      const c = e.target.closest('[data-tk-check]'); if (!c) return;
      const t = state.tasks.find((x) => String(x.id) === c.dataset.tkCheck); if (t) toggleTaskCheck(t, e);
    });
    window.addEventListener('resize', sizeAgenda);
    document.addEventListener('click', (e) => { if (e.target.closest('#bottom-nav, [data-jump-tab]')) setTimeout(sizeAgenda, 0); });
    window.addEventListener('resize', sizeMealsDash);
    // Recalcule quand la page devient visible
    document.getElementById('bottom-nav').addEventListener('click', () => setTimeout(sizeMealsDash, 0));
    document.addEventListener('click', (e) => { if (e.target.closest('[data-jump-tab="meals"]')) setTimeout(sizeMealsDash, 0); });
    document.getElementById('tab-meals').addEventListener('click', (e) => {
      const w = e.target.closest('[data-dash-week]'); if (w) { dashWeek = Number(w.dataset.dashWeek); renderMealsDash(); return; }
      const b = e.target.closest('[data-meals-view]'); if (b) { setMealsView(b.dataset.mealsView); if (b.dataset.mealsView === 'bord') renderMealsDash(); }
    });
    setMealsView('bord');

    let mealWeekShown = 0;
    const shownMeals = () => (mealWeekShown ? state.mealsNext : state.meals);
    function renderMealsAndGroceries() {
      if (!state.mealsWeek || !state.mealsNext?.length) rollMealWeeks(state, todayISO());
      renderDishes();
      renderMealsDash();
      renderMealSuggestions();
      const grid = document.getElementById('meals-week-grid');
      grid.innerHTML = '';
      const todayIdx = todayDayIndex();
      [0, 1].forEach((w) => {
        const b = document.getElementById(`meal-week-${w}`); const d = parseISODateLocal(state.mealsWeek || todayISO()); d.setDate(d.getDate() + 7 * w);
        b.textContent = `${w ? 'Semaine prochaine' : 'Cette semaine'} (${d.getDate()}/${d.getMonth() + 1})`;
        b.className = `min-h-[44px] rounded-xl text-xs font-extrabold cursor-pointer ${mealWeekShown === w ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'}`;
      });
      shownMeals().forEach((m, idx) => {
        const isTodayMeal = mealWeekShown === 0 && idx === todayIdx;
        const row = document.createElement('div');
        row.className = `rounded-2xl p-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center border ${isTodayMeal ? 'bg-amber-500/10 border-amber-400/50' : 'bg-white/[0.03] border-white/10'}`;
        row.innerHTML = `
          <div class="sm:col-span-2 text-xs font-extrabold text-white flex items-center gap-1.5 flex-wrap">
            <span>${escapeHtml(m.day)}</span>
            ${isTodayMeal ? '<span class="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[13px] font-black">Aujourd’hui</span>' : ''}
          </div>
          <input type="text" data-meal-idx="${idx}" list="dish-names" data-meal-slot="lunch" value="${escapeHtml(m.lunch)}" placeholder="Midi..." class="sm:col-span-4 min-h-[44px] px-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-white" />
          <input type="text" data-meal-idx="${idx}" list="dish-names" data-meal-slot="dinner" value="${escapeHtml(m.dinner)}" placeholder="Soir..." class="sm:col-span-4 min-h-[44px] px-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-white" />
          <button type="button" data-meal-to-grocery="${idx}" class="sm:col-span-2 min-h-[44px] px-2 rounded-xl bg-teal-600/25 hover:bg-teal-600/40 border border-teal-400/40 text-teal-200 text-[13px] font-extrabold cursor-pointer truncate" aria-label="Ajouter aux courses">+ 🛒</button>
        `;
        grid.appendChild(row);
      });

      const totalCount = state.groceries.length;
      const remainingCount = state.groceries.filter(g => !g.checked).length;
      const remEl = document.getElementById('groceries-remaining-counter');
      if (remEl) remEl.textContent = `${remainingCount} restants / ${totalCount} total`;

      const gList = document.getElementById('grocery-list');
      gList.innerHTML = '';
      const gCols = document.createElement('div'); gCols.className = 'pm-cols'; gList.appendChild(gCols);
      let lastGroup = null;
      state.groceries.slice().sort(byAisle).forEach((g) => {
        const group = g.checked ? 'Dans le caddie' : AISLES[aisleOf(g.text)];
        if (group !== lastGroup) {
          lastGroup = group;
          const head = document.createElement('div');
          head.className = 'pt-1 text-xs font-extrabold uppercase text-amber-300'; head.textContent = group;
          gCols.appendChild(head);
        }
        const row = document.createElement('div');
        row.className = 'rounded-xl bg-white/[0.03] px-3 py-2 flex items-center justify-between gap-2';
        row.innerHTML = `
          <button type="button" data-toggle-grocery="${g.id}" class="flex items-center gap-2.5 text-left flex-1 cursor-pointer">
            <span class="w-7 h-7 rounded-md border flex items-center justify-center text-xs font-extrabold ${g.checked ? 'bg-teal-600 border-teal-500 text-white' : 'border-white/30'}">${g.checked ? '✓' : ''}</span>
            <span class="text-xs font-bold ${g.checked ? 'line-through text-slate-500' : 'text-white'}">${escapeHtml(g.text)}${g.qty ? ` ×${escapeHtml(g.qty)}${g.unit && g.unit !== 'pièce' ? ` ${escapeHtml(g.unit)}${Number(g.qty) > 1 ? 's' : ''}` : ''}` : ''}</span>
          </button>
          ${g.checked ? '' : `<select data-aisle="${escapeHtml(g.id)}" aria-label="Changer de rayon" style="width:5rem" class="min-h-[36px] rounded-lg bg-[#182428] border border-white/10 text-xs text-slate-300"><option value="" selected hidden>Rayon</option>${AISLES.map((a) => `<option>${a}</option>`).join('')}</select>`}
          <button type="button" data-del-grocery="${g.id}" class="text-xs font-bold text-slate-500 hover:text-rose-400 cursor-pointer">✕</button>
        `;
        gCols.appendChild(row);
      });
      renderMealSuggestions();
    }

    function formatAgendaDateGroupLabel(iso) {
      const isoToday = todayISO();
      const d = new Date();
      d.setDate(d.getDate() + 1);
      const isoTomorrow = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      if (iso === isoToday) return `Aujourd’hui (${iso})`;
      if (iso === isoTomorrow) return `Demain (${iso})`;
      const parts = String(iso || '').split('-');
      return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : (iso || 'Date non définie');
    }

    const AGENDA_CATEGORIES = {
      ecole: { label: 'École', badge: '🎒 École', cls: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40' },
      sport: { label: 'Sport', badge: '⚽ Sport', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' },
      medical: { label: 'Médical', badge: '🩺 Médical', cls: 'bg-rose-500/20 text-rose-200 border-rose-400/40' },
      famille: { label: 'Famille', badge: '👨‍👩‍👦 Famille', cls: 'bg-amber-500/20 text-amber-200 border-amber-400/40' },
      animaux: { label: 'Animaux', badge: '🐾 Animaux', cls: 'bg-orange-500/20 text-orange-200 border-orange-400/40' },
      general: { label: 'Général', badge: '📌 Général', cls: 'bg-slate-500/20 text-slate-200 border-slate-400/30' },
    };
    function getAgendaCategoryInfo(catKey) {
      return AGENDA_CATEGORIES[catKey] || AGENDA_CATEGORIES.general;
    }

    function resetAgendaForm() {
      document.getElementById('agenda-edit-id').value = '';
      document.getElementById('agenda-form-title').textContent = '➕ Nouveau rendez-vous';
      document.getElementById('agenda-submit-btn').textContent = "Ajouter à l'agenda";
      document.getElementById('agenda-cancel-edit-btn').classList.add('hidden');
      document.getElementById('agenda-delete-btn')?.classList.add('hidden');
      document.getElementById('agenda-title').value = '';
      document.getElementById('agenda-date').value = todayISO();
      document.getElementById('agenda-time').value = '17:30';
      document.getElementById('agenda-who').value = 'Famille';
      document.getElementById('agenda-category').value = 'general';
      document.getElementById('agenda-recurrence').value = 'once';
    }

    function openAgendaEntryModal() {
      const modal = document.getElementById('agenda-entry-modal');
      if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
    }
    function closeAgendaEntryModal() {
      const modal = document.getElementById('agenda-entry-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
      resetAgendaForm();
    }
    function startEditAgenda(ev) {
      document.getElementById('agenda-edit-id').value = ev.id;
      document.getElementById('agenda-form-title').textContent = '✎ Modifier le rendez-vous';
      document.getElementById('agenda-submit-btn').textContent = 'Enregistrer ✓';
      document.getElementById('agenda-cancel-edit-btn').classList.remove('hidden');
      document.getElementById('agenda-delete-btn')?.classList.remove('hidden');
      document.getElementById('agenda-title').value = ev.title || '';
      document.getElementById('agenda-date').value = ev.date || todayISO();
      document.getElementById('agenda-time').value = ev.time || '17:30';
      document.getElementById('agenda-who').value = ev.who || 'Famille';
      document.getElementById('agenda-category').value = ev.category || 'general';
      document.getElementById('agenda-recurrence').value = ev.recurrence || 'once';
      openAgendaEntryModal();
      document.getElementById('agenda-title').focus();
    }

    function nextAgendaDate(ev, fromIso) {
      if ((ev.recurrence || 'once') === 'once') return ev.date >= fromIso ? ev.date : null;
      const d = parseISODateLocal(ev.date > fromIso ? ev.date : fromIso);
      for (let i = 0; i < 400; i++) {
        const iso = isoFromDate(d);
        if (matchesAgendaOnDate(ev, iso)) return iso;
        d.setDate(d.getDate() + 1);
      }
      return null;
    }
    function agendaRow(ev, iso) {
        const catInfo = getAgendaCategoryInfo(ev.category);
        const metaParts = [];
        if (ev.time) metaParts.push(ev.time);
        metaParts.push(profileLabel(ev.who));
        if (ev.recurrence && ev.recurrence !== 'once') metaParts.push(ev.recurrence === 'weekly' ? 'Toutes les semaines' : ev.recurrence === 'biweekly' ? 'Toutes les 2 semaines' : 'Tous les mois');
        const row = document.createElement('div');
        row.className = 'ag-event-card';
        row.dataset.editAgenda = ev.id;
        row.setAttribute('role', 'button');
        row.setAttribute('tabindex', '0');
        row.setAttribute('aria-label', `Modifier ${ev.title}`);
        row.innerHTML = `
          <div class="ag-event-main">
            <div class="ag-event-title">${escapeHtml(ev.title)}</div>
            <div class="ag-event-meta">${escapeHtml(metaParts.join(' • '))}</div>
          </div>
          <span class="ag-event-badge ${catInfo.cls}">${escapeHtml(catInfo.badge)}</span>
          <span class="ag-event-chevron" aria-hidden="true">›</span>
        `;
        return row;
    }
    function renderAgenda() {
      const box = document.getElementById('agenda-all-list');
      const whoFilter = document.getElementById('agenda-filter-who')?.value || 'all';
      const today = todayISO();
      const key = (x) => `${x.iso} ${x.ev.time || ''}`;
      const all = state.agenda
        .filter(ev => whoFilter === 'all' || (ev.who || 'Famille') === whoFilter)
        .map(ev => { const next = nextAgendaDate(ev, today); return { ev, iso: next || ev.date, past: !next }; });
      const upcoming = all.filter(x => !x.past).sort((a, b) => key(a).localeCompare(key(b)));
      const past = all.filter(x => x.past).sort((a, b) => key(b).localeCompare(key(a)));
      box.innerHTML = upcoming.length ? '' : '<div class="ag-event-card" style="cursor:default"><div class="ag-event-main"><div class="ag-event-title" style="color:#94A3B8">Aucun rendez-vous à venir.</div></div></div>';
      let lastDate = null;
      upcoming.forEach(({ ev, iso }) => {
        if (iso !== lastDate) {
          lastDate = iso;
          const grp = document.createElement('div');
          grp.className = 'ag-date-group';
          grp.textContent = formatAgendaDateGroupLabel(iso);
          box.appendChild(grp);
        }
        box.appendChild(agendaRow(ev, iso));
      });
      if (past.length) {
        const det = document.createElement('details');
        det.className = 'space-y-2';
        det.innerHTML = `<summary class="cursor-pointer min-h-[44px] flex items-center text-xs font-extrabold text-slate-400">Rendez-vous passés (${past.length})</summary>`;
        past.slice(0, 20).forEach(({ ev, iso }) => det.appendChild(agendaRow(ev, iso)));
        box.appendChild(det);
      }
    }

    function timerIds() { return Object.keys(state.timers || {}).filter(id => state.timers[id] && typeof state.timers[id] === 'object'); }
    let timersSig = '';
    const timerAlerts = {};
    function timerCardHtml(id) {
      const t = state.timers[id];
      const custom = id.startsWith('c-');
      const startCls = id === 't2' ? 'bg-amber-500 text-slate-950' : 'bg-teal-600 text-white';
      return `<div class="panel-card p-5 space-y-4" data-timer-id="${id}">
        <div class="flex items-center justify-between gap-2">
          <input type="text" data-timer-label="${id}" value="${escapeHtml(t.label || '')}" maxlength="32" aria-label="Nom du chrono" class="bg-transparent font-display text-lg font-extrabold text-white outline-none border-b border-transparent focus:border-white/25 min-w-0 flex-1" />
          <span id="timer-badge-${id}" class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-white/10 text-slate-300 shrink-0">10 min</span>
          ${custom ? `<button type="button" data-timer-del="${id}" aria-label="Supprimer ce chrono" class="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 text-rose-300 font-extrabold cursor-pointer shrink-0">🗑</button>` : ''}
        </div>
        <div id="timer-display-${id}" class="font-display text-4xl font-extrabold text-white tabular-nums text-center py-2">10:00</div>
        <div class="space-y-1">
          <div class="flex items-center justify-between text-[13px] font-extrabold text-slate-400 tabular-nums"><span>Temps restant</span><span id="timer-pct-${id}">100%</span></div>
          <div class="w-full h-2.5 rounded-full bg-white/10 overflow-hidden"><div id="timer-bar-${id}" class="h-full bg-teal-400 rounded-full transition-all duration-300" style="width: 100%;"></div></div>
        </div>
        <div class="flex items-center justify-center gap-2">
          <button type="button" data-timer-adj="${id}" data-delta="-60" class="min-h-[44px] px-4 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-extrabold text-slate-200 cursor-pointer">-1 min</button>
          <button type="button" data-timer-adj="${id}" data-delta="60" class="min-h-[44px] px-4 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-extrabold text-slate-200 cursor-pointer">+1 min</button>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" data-timer-toggle="${id}" class="flex-1 min-h-[46px] rounded-xl ${startCls} font-extrabold text-xs cursor-pointer">▶ Démarrer</button>
          <button type="button" data-timer-reset="${id}" aria-label="Remettre à zéro" class="min-h-[46px] px-3.5 rounded-xl bg-white/10 text-white font-extrabold text-xs cursor-pointer">↺</button>
        </div>
      </div>`;
    }
    function timerAddCardHtml() {
      const customCount = timerIds().filter(id => id.startsWith('c-')).length;
      if (customCount >= 6) return `<div class="panel-card p-5 text-sm font-bold text-slate-300 border border-dashed border-white/15">Maximum atteint : 6 chronos ajoutés. Supprime-en un (🗑) pour en créer un nouveau.</div>`;
      return `<div class="panel-card p-5 space-y-3 border border-dashed border-white/15" id="timer-add-card">
        <div class="font-display text-lg font-extrabold text-white">➕ Nouveau chrono</div>
        <input id="new-timer-label" type="text" maxlength="32" placeholder="Nom (ex. 🍝 Pâtes)" aria-label="Nom du nouveau chrono" class="w-full min-h-[46px] px-3 rounded-xl bg-white/5 border border-white/10 text-sm font-bold text-white" />
        <div class="flex items-center gap-2"><input id="new-timer-min" type="number" min="1" max="99" value="5" aria-label="Durée en minutes" class="w-24 min-h-[46px] px-3 rounded-xl bg-white/5 border border-white/10 text-sm font-bold text-white tabular-nums" /><span class="text-sm font-bold text-slate-300">minutes</span></div>
        <div class="flex flex-wrap gap-1.5">${[1, 3, 5, 10, 15, 20, 30, 45, 60].map(m => `<button type="button" data-timer-preset="${m}" class="min-h-[44px] min-w-[44px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-extrabold text-slate-200 cursor-pointer">${m}</button>`).join('')}</div>
        <label class="flex items-center gap-2 min-h-[44px] text-sm font-bold text-slate-200 cursor-pointer"><input id="new-timer-start" type="checkbox" checked class="w-5 h-5 accent-teal-500" /> Démarrer tout de suite</label>
        <button type="button" id="btn-add-timer" class="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer">Ajouter le chrono</button>
      </div>`;
    }
    function renderTimers() {
      const ids = timerIds();
      const sig = ids.join('|');
      const grid = document.getElementById('tab-timers');
      if (grid && sig !== timersSig) {
        grid.innerHTML = ids.map(timerCardHtml).join('') + timerAddCardHtml();
        timersSig = sig;
      }
      ids.forEach((id) => {
        const t = state.timers[id];
        const baseSec = Math.max(1, Number(t.baseSec) || 300);
        const curSec = timerRemaining(t);
        const baseMin = Math.max(1, Math.round(baseSec / 60));
        const pct = Math.max(0, Math.min(100, Math.round((curSec / baseSec) * 100)));
        const card = document.querySelector(`[data-timer-id="${id}"]`);
        const isDone = !t.running && curSec === 0;
        if (card) card.classList.toggle('timer-finished', isDone);
        const badge = document.getElementById(`timer-badge-${id}`);
        if (badge) badge.textContent = `${baseMin} min`;
        const lblInp = document.querySelector(`[data-timer-label="${id}"]`);
        if (lblInp && document.activeElement !== lblInp && t.label && lblInp.value !== t.label) lblInp.value = t.label;
        const disp = document.getElementById(`timer-display-${id}`);
        if (disp) disp.textContent = isDone ? '00:00 • Fini !' : formatClock(curSec);
        const bar = document.getElementById(`timer-bar-${id}`);
        if (bar) {
          bar.style.width = `${pct}%`;
          bar.classList.remove('bg-teal-400', 'bg-amber-400', 'bg-rose-400');
          bar.classList.add(pct <= 20 ? 'bg-rose-400' : (id === 't2' ? 'bg-amber-400' : 'bg-teal-400'));
        }
        const pctEl = document.getElementById(`timer-pct-${id}`);
        if (pctEl) pctEl.textContent = `${pct}%`;
        const btn = document.querySelector(`[data-timer-toggle="${id}"]`);
        if (btn) btn.textContent = t.running ? '⏸ Pause' : '▶ Démarrer';
      });
      renderTimerPill();
    }
    function renderTimerPill() {
      const el = document.getElementById('timer-pill'); if (!el) return;
      const now = Date.now();
      Object.keys(timerAlerts).forEach((id) => { if (timerAlerts[id] < now || !state.timers[id]) delete timerAlerts[id]; });
      const chips = [];
      timerIds().forEach((id) => {
        const t = state.timers[id];
        const name = escapeHtml((t.label || 'Chrono').slice(0, 22));
        if (t.running) chips.push({ id, kind: 'run', html: `⏱ ${name} <span class="tabular-nums">${formatClock(timerRemaining(t))}</span>` });
        else if (timerAlerts[id]) chips.push({ id, kind: 'done', html: `⏰ ${name} : terminé !` });
      });
      const show = chips.length > 0 && state.activeTab !== 'timers';
      el.classList.toggle('hidden', !show); el.classList.toggle('flex', show);
      if (!show) { el.innerHTML = ''; return; }
      el.innerHTML = chips.slice(0, 3).map(c => `<button type="button" data-pill-id="${c.id}" data-pill-kind="${c.kind}" class="min-h-[40px] px-3.5 rounded-full text-sm font-bold cursor-pointer border backdrop-blur ${c.kind === 'done' ? 'bg-amber-400 text-slate-950 border-amber-200 animate-pulse' : 'bg-black/65 text-amber-100 border-white/20'}">${c.html}</button>`).join('')
        + (chips.length > 3 ? `<span class="px-2 text-xs font-bold text-slate-300">+${chips.length - 3}</span>` : '');
    }
    document.getElementById('timer-pill').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pill-id]'); if (!b) return;
      if (b.dataset.pillKind === 'done') { delete timerAlerts[b.dataset.pillId]; renderTimerPill(); return; }
      document.querySelector('#bottom-nav [data-tab="timers"]')?.click();
    });

    // =====================================================================
    //  DINO D'HUGO : boutique, habillage, séries, progression
    // =====================================================================
    const DINO_COLORS = {
      green:  { body: '#34b76a', belly: '#c6f2cf', spike: '#f59e0b', dark: '#238a4f' },
      blue:   { body: '#3b82f6', belly: '#cfe1ff', spike: '#f472b6', dark: '#2563c9' },
      orange: { body: '#fb923c', belly: '#ffe3c7', spike: '#7c3aed', dark: '#d9701a' },
      purple: { body: '#a855f7', belly: '#efdcff', spike: '#fbbf24', dark: '#7e2fcb' },
      pink:   { body: '#f472b6', belly: '#ffdcee', spike: '#38bdf8', dark: '#d1478f' },
      gold:   { body: '#f5c542', belly: '#fff4c2', spike: '#ef4444', dark: '#c99a1f' },
    };
    const DINO_SLOTS = [
      { id: 'hat', label: '🎩 Chapeaux' }, { id: 'eyes', label: '😎 Lunettes' }, { id: 'neck', label: '🧣 Cou' },
      { id: 'color', label: '🎨 Couleurs' }, { id: 'bg', label: '🏞️ Décors' }, { id: 'food', label: '🍖 Friandises' },
    ];
    const DINO_ITEMS = [
      { id: 'hat_cap', slot: 'hat', name: 'Casquette', icon: '🧢', price: 6 },
      { id: 'hat_xmas', slot: 'hat', name: 'Bonnet de Noël', icon: '🎅', price: 6, season: 'xmas' },
      { id: 'hat_antlers', slot: 'hat', name: 'Bois de renne', icon: '🦌', price: 8, season: 'xmas' },
      { id: 'neck_garland', slot: 'neck', name: 'Guirlande lumineuse', icon: '💡', price: 7, season: 'xmas' },
      { id: 'bg_xmas', slot: 'bg', name: 'Nuit de Noël', icon: '🎄', price: 12, season: 'xmas' },
      { id: 'hat_pumpkin', slot: 'hat', name: 'Citrouille', icon: '🎃', price: 8, season: 'halloween' },
      { id: 'neck_batbow', slot: 'neck', name: 'Nœud chauve-souris', icon: '🦇', price: 6, season: 'halloween' },
      { id: 'bg_halloween', slot: 'bg', name: 'Nuit d’Halloween', icon: '🏚️', price: 12, season: 'halloween' },
      { id: 'hat_bunny', slot: 'hat', name: 'Oreilles de lapin', icon: '🐰', price: 8, season: 'easter' },
      { id: 'neck_eggs', slot: 'neck', name: 'Collier d’œufs', icon: '🥚', price: 6, season: 'easter' },
      { id: 'bg_easter', slot: 'bg', name: 'Jardin de Pâques', icon: '🌈', price: 12, season: 'easter' },
      { id: 'hat_straw', slot: 'hat', name: 'Chapeau de paille', icon: '👒', price: 6, season: 'summer' },
      { id: 'neck_shells', slot: 'neck', name: 'Coquillages', icon: '🐚', price: 6, season: 'summer' },
      { id: 'bg_pool', slot: 'bg', name: 'Piscine', icon: '🏊', price: 12, season: 'summer' },
      { id: 'neck_heart', slot: 'neck', name: 'Cœur doré', icon: '💝', price: 7, season: 'valentine' },
      { id: 'bg_valentine', slot: 'bg', name: 'Nuage de cœurs', icon: '💕', price: 10, season: 'valentine' },
      { id: 'hat_cowboy', slot: 'hat', name: 'Cowboy', icon: '🤠', price: 8 },
      { id: 'hat_pirate', slot: 'hat', name: 'Pirate', icon: '🏴‍☠️', price: 10 },
      { id: 'hat_wizard', slot: 'hat', name: 'Magicien', icon: '🧙', price: 10 },
      { id: 'hat_crown', slot: 'hat', name: 'Couronne', icon: '👑', price: 14 },
      { id: 'hat_astro', slot: 'hat', name: 'Astronaute', icon: '🧑‍🚀', price: 16 },
      { id: 'eyes_round', slot: 'eyes', name: 'Lunettes rondes', icon: '👓', price: 5 },
      { id: 'eyes_shades', slot: 'eyes', name: 'Lunettes de soleil', icon: '🕶️', price: 6 },
      { id: 'eyes_mask', slot: 'eyes', name: 'Masque de héros', icon: '🦸', price: 8 },
      { id: 'neck_bow', slot: 'neck', name: 'Nœud papillon', icon: '🎀', price: 5 },
      { id: 'neck_scarf', slot: 'neck', name: 'Écharpe', icon: '🧣', price: 6 },
      { id: 'neck_flowers', slot: 'neck', name: 'Collier de fleurs', icon: '🌺', price: 6 },
      { id: 'neck_medal', slot: 'neck', name: 'Médaille d’or', icon: '🏅', price: 8 },
      { id: 'color_green', slot: 'color', name: 'Vert forêt', icon: '', swatch: '#34b76a', price: 0 },
      { id: 'color_blue', slot: 'color', name: 'Bleu océan', icon: '', swatch: '#3b82f6', price: 6 },
      { id: 'color_orange', slot: 'color', name: 'Orange volcan', icon: '', swatch: '#fb923c', price: 6 },
      { id: 'color_purple', slot: 'color', name: 'Violet magique', icon: '', swatch: '#a855f7', price: 8 },
      { id: 'color_pink', slot: 'color', name: 'Rose bonbon', icon: '', swatch: '#f472b6', price: 8 },
      { id: 'color_gold', slot: 'color', name: 'Doré légendaire', icon: '', swatch: '#f5c542', price: 20 },
      { id: 'bg_prairie', slot: 'bg', name: 'Prairie', icon: '🌳', price: 0 },
      { id: 'bg_beach', slot: 'bg', name: 'Plage', icon: '🏖️', price: 10 },
      { id: 'bg_snow', slot: 'bg', name: 'Neige', icon: '❄️', price: 10 },
      { id: 'bg_jungle', slot: 'bg', name: 'Jungle', icon: '🌴', price: 12 },
      { id: 'bg_volcano', slot: 'bg', name: 'Volcan', icon: '🌋', price: 12 },
      { id: 'bg_space', slot: 'bg', name: 'Espace', icon: '🚀', price: 16 },
      { id: 'food_steak', slot: 'food', name: 'Gros steak', icon: '🍖', price: 1 },
      { id: 'food_apple', slot: 'food', name: 'Pomme', icon: '🍎', price: 1 },
      { id: 'food_cake', slot: 'food', name: 'Gâteau', icon: '🍰', price: 2 },
      { id: 'food_ice', slot: 'food', name: 'Glace', icon: '🍦', price: 2 },
    ];
    const SEASONS = {
      xmas: { label: 'Noël', icon: '🎄', until: '6 janvier', test: (d) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6) },
      valentine: { label: 'Saint-Valentin', icon: '💝', until: '14 février', test: (d) => d.getMonth() === 1 && d.getDate() >= 7 && d.getDate() <= 14 },
      easter: { label: 'Pâques', icon: '🐣', test: (d) => { const e = easterDate(d.getFullYear()); const a = new Date(e); a.setDate(a.getDate() - 14); const b = new Date(e); b.setDate(b.getDate() + 1); b.setHours(23, 59, 59); return d >= a && d <= b; }, untilFn: (d) => { const e = easterDate(d.getFullYear()); e.setDate(e.getDate() + 1); return e.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }); } },
      summer: { label: 'Été', icon: '☀️', until: '31 août', test: (d) => (d.getMonth() === 5 && d.getDate() >= 21) || d.getMonth() === 6 || d.getMonth() === 7 },
      halloween: { label: 'Halloween', icon: '🎃', until: '2 novembre', test: (d) => (d.getMonth() === 9 && d.getDate() >= 15) || (d.getMonth() === 10 && d.getDate() <= 2) },
    };
    function easterDate(y) {
      const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
      const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
      const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
      return new Date(y, month - 1, day);
    }
    function activeSeasonIds(d = new Date()) { return new Set(Object.keys(SEASONS).filter(k => SEASONS[k].test(d))); }
    const DINO_PHRASES = ['Rooaar !', 'Merci Hugo !', 'On joue ? 🦖', 'J’adore mon look !', 'Tu es le meilleur !', 'Encore ! Encore !', 'Hihi, ça chatouille !'];
    const STREAK_BADGES = [
      { d: 3, icon: '🔥', name: 'Petite flamme', bonus: 1 },
      { d: 5, icon: '⚡', name: 'Super série', bonus: 2 },
      { d: 7, icon: '🏅', name: 'Semaine parfaite', bonus: 3 },
      { d: 14, icon: '🏆', name: 'Champion', bonus: 5 },
      { d: 30, icon: '👑', name: 'Roi des dinos', bonus: 10 },
    ];
    let dinoCat = 'hat';
    let dinoPreview = null; // { slot, key } essayage avant achat

    function ensureDino() {
      const h = state.hugo;
      if (!h) return;
      if (typeof h.wallet !== 'number' || !Number.isFinite(h.wallet)) h.wallet = Math.min(5, Math.max(0, Number(h.totalStars) || 0)); // petit cadeau de départ
      if (!h.dino || typeof h.dino !== 'object') h.dino = {};
      const d = h.dino;
      if (typeof d.name !== 'string' || !d.name.trim()) d.name = 'Rex';
      if (!Array.isArray(d.owned)) d.owned = [];
      ['color_green', 'bg_prairie'].forEach((id) => { if (!d.owned.includes(id)) d.owned.push(id); });
      if (!d.equipped || typeof d.equipped !== 'object') d.equipped = {};
      const e = d.equipped;
      if (!e.color || !DINO_COLORS[e.color]) e.color = 'green';
      if (!e.bg) e.bg = 'prairie';
      ['hat', 'eyes', 'neck'].forEach((s) => { if (e[s] === undefined) e[s] = null; });
      if (typeof d.fed !== 'number') d.fed = 0;
      if (!h.streakBadges || typeof h.streakBadges !== 'object') h.streakBadges = {};
      if (!h.shopCfg || typeof h.shopCfg !== 'object') h.shopCfg = {};
      if (!h.shopCfg.prices || typeof h.shopCfg.prices !== 'object') h.shopCfg.prices = {};
      if (!h.shopCfg.hidden || typeof h.shopCfg.hidden !== 'object') h.shopCfg.hidden = {};
      if (typeof h.shopCfg.open !== 'boolean') h.shopCfg.open = true;
      if (typeof h.shopCfg.allSeasons !== 'boolean') h.shopCfg.allSeasons = false;
    }
    function dinoItemById(id) { return DINO_ITEMS.find(i => i.id === id); }
    function priceOf(it) {
      const o = state.hugo?.shopCfg?.prices?.[it.id];
      return Number.isFinite(Number(o)) && o !== '' && o !== null && o !== undefined ? Math.max(0, Math.min(99, Math.round(Number(o)))) : it.price;
    }
    function shopIsOpen() { return state.hugo?.shopCfg?.open !== false; }
    function dinoItemVisible(it) {
      ensureDino();
      const d = state.hugo.dino, cfg = state.hugo.shopCfg;
      if (d.owned.includes(it.id)) return true;
      if (cfg.hidden && cfg.hidden[it.id]) return false;
      if (it.season && !cfg.allSeasons && !activeSeasonIds().has(it.season)) return false;
      return true;
    }
    function dinoItemKey(item) { return item.id.slice(item.slot.length + 1); }

    // ---------- Dessin ----------
    function dinoHatSvg(k) {
      return ({
        antlers: '<g transform="translate(290 58)"><path d="M-26 4 C-32 -18 -42 -30 -48 -44 M-33 -14 C-42 -14 -52 -14 -60 -22 M-30 -2 C-24 -22 -22 -34 -16 -48" stroke="#92400e" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M26 4 C32 -18 42 -30 48 -44 M33 -14 C42 -14 52 -14 60 -22 M30 -2 C24 -22 22 -34 16 -48" stroke="#92400e" stroke-width="7" fill="none" stroke-linecap="round"/></g>',
        pumpkin: '<g transform="translate(290 54)"><ellipse cx="-17" cy="-8" rx="24" ry="27" fill="#ea580c"/><ellipse cx="17" cy="-8" rx="24" ry="27" fill="#ea580c"/><ellipse cx="-8" cy="-8" rx="20" ry="29" fill="#f97316"/><ellipse cx="8" cy="-8" rx="20" ry="29" fill="#fb923c"/><rect x="-5" y="-46" width="10" height="17" rx="4" fill="#166534"/><path d="M-20 -14 L-12 -26 L-4 -14Z M4 -14 L12 -26 L20 -14Z" fill="#7c2d12"/><path d="M-18 4 L-9 -2 L0 6 L9 -2 L18 4 L10 12 L0 6 L-10 12Z" fill="#7c2d12"/></g>',
        bunny: '<g transform="translate(290 56)"><g transform="rotate(-12)"><ellipse cx="-20" cy="-44" rx="13" ry="38" fill="#fff" stroke="#e5e7eb" stroke-width="2"/><ellipse cx="-20" cy="-42" rx="6.5" ry="28" fill="#fbcfe8"/></g><g transform="rotate(14)"><ellipse cx="22" cy="-44" rx="13" ry="38" fill="#fff" stroke="#e5e7eb" stroke-width="2"/><ellipse cx="22" cy="-42" rx="6.5" ry="28" fill="#fbcfe8"/></g></g>',
        straw: '<g transform="translate(290 60)"><ellipse cx="0" cy="6" rx="74" ry="14" fill="#fcd34d" stroke="#d97706" stroke-width="2.5"/><path d="M-38 6 C-40 -28 -22 -38 0 -36 C22 -38 40 -28 38 6 Z" fill="#fde68a" stroke="#d97706" stroke-width="2.5"/><path d="M-38 -2 L38 -2" stroke="#ef4444" stroke-width="9"/></g>',
        cap: '<g transform="translate(290 56) rotate(-6)"><path d="M-50 4 C-48 -30 -20 -42 6 -40 C34 -38 52 -20 52 4 Z" fill="#ef4444"/><path d="M30 2 C60 -2 90 2 92 12 C70 14 44 12 30 10Z" fill="#b91c1c"/><circle cx="2" cy="-41" r="5" fill="#b91c1c"/><path d="M-2 -40 L-2 4" stroke="#b91c1c" stroke-width="2"/></g>',
        crown: '<g transform="translate(290 58)"><path d="M-40 6 L-46 -36 L-22 -16 L0 -44 L22 -16 L46 -36 L40 6 Z" fill="#fbbf24" stroke="#d97706" stroke-width="3" stroke-linejoin="round"/><circle cx="-46" cy="-38" r="5" fill="#ef4444"/><circle cx="0" cy="-46" r="6" fill="#3b82f6"/><circle cx="46" cy="-38" r="5" fill="#22c55e"/><rect x="-40" y="-4" width="80" height="10" rx="3" fill="#f59e0b"/></g>',
        pirate: '<g transform="translate(290 60) rotate(-4)"><path d="M-66 8 C-56 -26 -34 -46 0 -46 C34 -46 56 -26 66 8 C40 -6 -40 -6 -66 8 Z" fill="#111827"/><path d="M-50 -2 C-20 6 20 6 50 -2" stroke="#fbbf24" stroke-width="4" fill="none"/><circle cx="0" cy="-24" r="10" fill="#f9fafb"/><circle cx="-4" cy="-26" r="2.5" fill="#111827"/><circle cx="4" cy="-26" r="2.5" fill="#111827"/><rect x="-3" y="-18" width="6" height="5" fill="#111827"/></g>',
        xmas: '<g transform="translate(288 58) rotate(-10)"><path d="M-46 8 C-40 -30 -10 -58 30 -64 C42 -40 40 -10 48 8 Z" fill="#dc2626"/><rect x="-52" y="0" width="104" height="16" rx="8" fill="#f9fafb"/><circle cx="34" cy="-66" r="10" fill="#f9fafb"/></g>',
        cowboy: '<g transform="translate(290 60)"><ellipse cx="0" cy="6" rx="72" ry="12" fill="#92400e"/><path d="M-36 6 C-38 -30 -22 -40 0 -36 C22 -40 38 -30 36 6 Z" fill="#b45309"/><path d="M-36 -2 L36 -2" stroke="#78350f" stroke-width="6"/></g>',
        astro: '<g><circle cx="304" cy="106" r="86" fill="rgba(186,230,253,.2)" stroke="#e0f2fe" stroke-width="6"/><path d="M246 62 A86 86 0 0 1 318 28" stroke="rgba(255,255,255,.75)" stroke-width="6" fill="none" stroke-linecap="round"/><rect x="244" y="172" width="120" height="16" rx="8" fill="#e5e7eb"/></g>',
        wizard: '<g transform="translate(290 58) rotate(6)"><path d="M-44 8 L4 -78 L48 8 Z" fill="#6d28d9"/><ellipse cx="2" cy="8" rx="60" ry="10" fill="#5b21b6"/><text x="-12" y="-14" font-size="24" fill="#fde047">★</text><text x="8" y="-44" font-size="15" fill="#fde047">★</text></g>',
      })[k] || '';
    }
    function dinoEyesSvg(k) {
      return ({
        shades: '<g><rect x="276" y="76" width="54" height="30" rx="13" fill="#111827"/><path d="M278 86 L246 80" stroke="#111827" stroke-width="5" stroke-linecap="round"/><path d="M286 83 L298 81" stroke="rgba(255,255,255,.5)" stroke-width="3" stroke-linecap="round"/></g>',
        round: '<g><circle cx="300" cy="92" r="23" fill="rgba(186,230,253,.25)" stroke="#92400e" stroke-width="5"/><path d="M278 90 L248 84" stroke="#92400e" stroke-width="5" stroke-linecap="round"/></g>',
        mask: '<g><path d="M270 80 C284 68 318 68 332 80 L332 106 C318 114 284 114 270 106 Z" fill="#ef4444"/><ellipse cx="302" cy="93" rx="14" ry="11" fill="#fff"/><circle cx="306" cy="94" r="6" fill="#111827"/><path d="M272 92 L248 88" stroke="#ef4444" stroke-width="6" stroke-linecap="round"/></g>',
      })[k] || '';
    }
    function dinoNeckSvg(k) {
      return ({
        garland: '<g><path d="M218 142 Q256 200 296 138" stroke="#166534" stroke-width="4" fill="none"/>' + [[226,152,'#ef4444'],[241,166,'#fde047'],[256,170,'#60a5fa'],[272,164,'#ef4444'],[288,149,'#fde047']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="7" fill="${c}" stroke="#fff7" stroke-width="1.5"/>`).join('') + '</g>',
        batbow: '<g transform="translate(258 162) rotate(15)"><path d="M0 0 C-12 -22 -38 -22 -48 -8 C-40 -10 -34 -2 -28 8 C-22 0 -10 2 0 6Z" fill="#111827"/><path d="M0 0 C12 -22 38 -22 48 -8 C40 -10 34 -2 28 8 C22 0 10 2 0 6Z" fill="#111827"/><circle cx="0" cy="1" r="7" fill="#ef4444"/></g>',
        eggs: '<g>' + [[226,150,'#f472b6'],[240,166,'#60a5fa'],[256,173,'#fde047'],[272,166,'#a78bfa'],[288,150,'#4ade80']].map(([x, y, c]) => `<g transform="translate(${x} ${y})"><ellipse rx="9" ry="12" fill="${c}"/><path d="M-8 1 Q0 5 8 1" stroke="#fff" stroke-width="2.5" fill="none"/></g>`).join('') + '</g>',
        shells: '<g>' + [[226,150],[240,166],[256,173],[272,166],[288,150]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${(i - 2) * 14})"><path d="M0 9 L-10 -6 Q0 -15 10 -6 Z" fill="${i % 2 ? '#fbcfe8' : '#fff7ed'}" stroke="#f472b6" stroke-width="1.8"/><path d="M0 8 L0 -8 M-5 7 L-6 -4 M5 7 L6 -4" stroke="#f472b6" stroke-width="1.2"/></g>`).join('') + '</g>',
        heart: '<g><path d="M228 140 L256 190 L286 138" stroke="#fbbf24" stroke-width="3.5" fill="none"/><text x="256" y="214" text-anchor="middle" font-size="32">❤️</text></g>',
        scarf: '<g transform="translate(256 154) rotate(18)"><rect x="-38" y="-12" width="76" height="24" rx="11" fill="#ef4444"/><rect x="-26" y="-12" width="9" height="24" fill="#fca5a5"/><rect x="8" y="-12" width="9" height="24" fill="#fca5a5"/><path d="M-22 8 L-34 56 L-8 56 L0 8Z" fill="#ef4444"/><path d="M-30 28 L-12 28 L-10 36 L-32 36Z" fill="#fca5a5"/></g>',
        bow: '<g transform="translate(258 160) rotate(15)"><path d="M0 0 L-28 -17 L-28 17 Z" fill="#7c3aed"/><path d="M0 0 L28 -17 L28 17 Z" fill="#7c3aed"/><circle r="8" fill="#5b21b6"/></g>',
        medal: '<g><path d="M228 140 L256 196 L286 138" stroke="#fbbf24" stroke-width="4" fill="none" stroke-linejoin="round"/><circle cx="256" cy="204" r="16" fill="#fbbf24" stroke="#b45309" stroke-width="3"/><text x="256" y="211" text-anchor="middle" font-size="19" font-weight="900" fill="#b45309">1</text></g>',
        flowers: '<g>' + [[226,146,'#f472b6'],[236,162,'#fde047'],[250,172,'#fb923c'],[266,172,'#f472b6'],[280,162,'#fde047'],[290,146,'#fb923c']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="10" fill="${c}"/><circle cx="${x}" cy="${y}" r="4" fill="#fff7ed"/>`).join('') + '</g>',
      })[k] || '';
    }
    function dinoBgSvg(k) {
      const stars = [[30,30],[80,70],[140,28],[200,60],[250,22],[310,50],[360,30],[50,120],[120,110],[330,110],[380,90],[180,100],[290,90],[20,170]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.6 : 2.4}" fill="#fff" opacity="${i % 2 ? .7 : 1}"/>`).join('');
      const hearts = [[40,50,26,.9],[120,90,18,.7],[200,40,22,.8],[310,70,28,.9],[360,130,18,.7],[60,150,20,.6],[260,120,16,.6]].map(([x, y, f, o]) => `<text x="${x}" y="${y}" font-size="${f}" opacity="${o}">❤</text>`).join('');
      return ({
        xmas: '<defs><linearGradient id="bgx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1b3d"/><stop offset="1" stop-color="#2a4a7f"/></linearGradient></defs><rect width="400" height="340" fill="url(#bgx)"/>' + stars + '<circle cx="330" cy="60" r="24" fill="#fef9c3"/><polygon points="60,120 30,170 90,170" fill="#166534"/><polygon points="60,145 25,205 95,205" fill="#15803d"/><polygon points="60,175 18,245 102,245" fill="#166534"/><rect x="54" y="245" width="12" height="24" fill="#7c2d12"/><polygon points="60,100 64,114 78,114 67,122 71,136 60,128 49,136 53,122 42,114 56,114" fill="#fde047"/><circle cx="50" cy="190" r="5" fill="#ef4444"/><circle cx="72" cy="218" r="5" fill="#fde047"/><circle cx="44" cy="232" r="5" fill="#60a5fa"/><circle cx="66" cy="160" r="4" fill="#ef4444"/><ellipse cx="200" cy="344" rx="290" ry="76" fill="#f8fafc"/>' + [[120,60],[250,90],[300,40],[180,130],[370,110],[20,80]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#fff"/>`).join(''),
        halloween: '<defs><linearGradient id="bgh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e1033"/><stop offset="1" stop-color="#4c1d95"/></linearGradient></defs><rect width="400" height="340" fill="url(#bgh)"/><circle cx="310" cy="72" r="38" fill="#fb923c"/><circle cx="298" cy="62" r="7" fill="#ea580c" opacity=".6"/><circle cx="324" cy="86" r="5" fill="#ea580c" opacity=".6"/><path d="M60 60 q10 -12 20 0 q10 -12 20 0 q-10 6 -20 14 q-10 -8 -20 -14z" fill="#0b0617"/><path d="M180 36 q8 -10 16 0 q8 -10 16 0 q-8 5 -16 11 q-8 -6 -16 -11z" fill="#0b0617"/><ellipse cx="200" cy="346" rx="300" ry="80" fill="#0f0a1e"/><polygon points="30,300 30,236 52,214 74,236 74,300" fill="#0b0617"/><rect x="40" y="250" width="8" height="12" fill="#fde047"/><rect x="56" y="250" width="8" height="12" fill="#fde047"/><rect x="330" y="270" width="16" height="30" rx="8" fill="#6b7280"/><rect x="356" y="280" width="16" height="22" rx="8" fill="#6b7280"/>',
        easter: '<defs><linearGradient id="bge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bde0fe"/><stop offset="1" stop-color="#fefce8"/></linearGradient></defs><rect width="400" height="340" fill="url(#bge)"/><path d="M230 210 A90 90 0 0 1 410 210" stroke="#f87171" stroke-width="10" fill="none"/><path d="M242 210 A78 78 0 0 1 398 210" stroke="#fbbf24" stroke-width="10" fill="none"/><path d="M254 210 A66 66 0 0 1 386 210" stroke="#60a5fa" stroke-width="10" fill="none"/><ellipse cx="140" cy="334" rx="270" ry="90" fill="#86efac"/><ellipse cx="350" cy="344" rx="200" ry="74" fill="#4ade80"/><ellipse cx="60" cy="290" rx="12" ry="16" fill="#f472b6"/><ellipse cx="340" cy="296" rx="12" ry="16" fill="#60a5fa"/><ellipse cx="370" cy="312" rx="12" ry="16" fill="#fde047"/><circle cx="90" cy="318" r="6" fill="#fff"/><circle cx="310" cy="316" r="6" fill="#fff"/><circle cx="30" cy="316" r="6" fill="#f9a8d4"/>',
        pool: '<defs><linearGradient id="bgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bae6fd"/><stop offset="1" stop-color="#e0f7ff"/></linearGradient></defs><rect width="400" height="340" fill="url(#bgl)"/><circle cx="64" cy="60" r="30" fill="#fde047"/><rect y="176" width="400" height="16" fill="#e0f2fe"/><rect y="192" width="400" height="148" fill="#22d3ee"/><path d="M0 214 Q25 206 50 214 T100 214 T150 214 T200 214 T250 214 T300 214 T350 214 T400 214" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/><path d="M0 250 Q25 242 50 250 T100 250 T150 250 T200 250 T250 250 T300 250 T350 250 T400 250" stroke="#fff" stroke-width="3" fill="none" opacity=".5"/><circle cx="84" cy="262" r="26" fill="none" stroke="#ef4444" stroke-width="12"/><path d="M84 236 A26 26 0 0 1 110 262" stroke="#fff" stroke-width="12" fill="none"/>',
        valentine: '<defs><linearGradient id="bgv2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbcfe8"/><stop offset="1" stop-color="#fff1f2"/></linearGradient></defs><rect width="400" height="340" fill="url(#bgv2)"/><g fill="#ec4899">' + hearts + '</g><ellipse cx="200" cy="346" rx="290" ry="76" fill="#f9a8d4"/>',
        prairie: '<defs><linearGradient id="bgp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9bd8ff"/><stop offset="1" stop-color="#e6f7ff"/></linearGradient></defs><rect width="400" height="340" fill="url(#bgp)"/><circle cx="62" cy="62" r="28" fill="#fde68a"/><ellipse cx="270" cy="60" rx="46" ry="16" fill="#fff" opacity=".9"/><ellipse cx="300" cy="50" rx="30" ry="14" fill="#fff" opacity=".9"/><ellipse cx="130" cy="330" rx="250" ry="92" fill="#7ddc8a"/><ellipse cx="340" cy="342" rx="230" ry="80" fill="#5ac46d"/><rect y="296" width="400" height="44" fill="#4db862"/>',
        beach: '<defs><linearGradient id="bgb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#e0f7ff"/></linearGradient></defs><rect width="400" height="340" fill="url(#bgb)"/><circle cx="330" cy="58" r="30" fill="#fde047"/><rect y="170" width="400" height="86" fill="#38bdf8"/><path d="M0 190 Q30 180 60 190 T120 190 T180 190 T240 190 T300 190 T360 190 T420 190" stroke="#fff" stroke-width="4" fill="none" opacity=".8"/><path d="M0 220 Q30 210 60 220 T120 220 T180 220 T240 220 T300 220 T360 220 T420 220" stroke="#fff" stroke-width="3" fill="none" opacity=".6"/><rect y="256" width="400" height="84" fill="#fde68a"/><ellipse cx="60" cy="310" rx="26" ry="8" fill="#fcd34d"/>',
        snow: '<defs><linearGradient id="bgs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bcd7f5"/><stop offset="1" stop-color="#f1f7ff"/></linearGradient></defs><rect width="400" height="340" fill="url(#bgs)"/><path d="M40 250 L70 170 L100 250Z" fill="#1f6b4a"/><path d="M58 200 L70 170 L82 200Z" fill="#fff"/><path d="M330 260 L362 176 L394 260Z" fill="#1f6b4a"/><path d="M350 212 L362 176 L374 212Z" fill="#fff"/><ellipse cx="200" cy="340" rx="280" ry="76" fill="#fff"/>' + [[50,40],[120,80],[200,30],[270,70],[340,36],[90,140],[300,130],[170,120],[380,100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#fff"/>`).join(''),
        jungle: '<defs><linearGradient id="bgj" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14532d"/><stop offset="1" stop-color="#4ade80"/></linearGradient></defs><rect width="400" height="340" fill="url(#bgj)"/><path d="M0 0 C40 60 30 120 70 170 C20 130 -10 60 0 0Z" fill="#166534"/><path d="M400 0 C360 70 380 130 330 190 C390 140 420 70 400 0Z" fill="#166534"/><path d="M60 0 Q90 90 60 150" stroke="#15803d" stroke-width="6" fill="none"/><path d="M340 0 Q310 80 340 140" stroke="#15803d" stroke-width="6" fill="none"/><circle cx="90" cy="120" r="9" fill="#f472b6"/><circle cx="318" cy="130" r="9" fill="#fb923c"/><ellipse cx="200" cy="340" rx="260" ry="70" fill="#15803d"/><rect y="300" width="400" height="40" fill="#166534"/>',
        volcano: '<defs><linearGradient id="bgv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#450a0a"/><stop offset="1" stop-color="#b45309"/></linearGradient></defs><rect width="400" height="340" fill="url(#bgv)"/><path d="M70 310 L190 80 L220 80 L350 310Z" fill="#292524"/><path d="M190 80 L220 80 L212 96 L198 96Z" fill="#f97316"/><path d="M204 96 C200 150 214 190 196 240" stroke="#f97316" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="196" cy="56" r="20" fill="#78716c" opacity=".7"/><circle cx="222" cy="36" r="26" fill="#a8a29e" opacity=".55"/><circle cx="170" cy="30" r="16" fill="#a8a29e" opacity=".5"/><rect y="296" width="400" height="44" fill="#1c1917"/>',
        space: '<rect width="400" height="340" fill="#050816"/>' + stars + '<circle cx="322" cy="74" r="34" fill="#f97316"/><ellipse cx="322" cy="74" rx="56" ry="12" fill="none" stroke="#fde68a" stroke-width="4" transform="rotate(-18 322 74)"/><circle cx="76" cy="94" r="16" fill="#cbd5e1"/><circle cx="70" cy="90" r="4" fill="#94a3b8"/><ellipse cx="200" cy="350" rx="280" ry="72" fill="#64748b"/><ellipse cx="90" cy="318" rx="22" ry="6" fill="#475569"/><ellipse cx="320" cy="324" rx="30" ry="7" fill="#475569"/>',
      })[k] || '';
    }
    function dinoSceneSvg(eq) {
      return `<svg viewBox="0 0 400 340" preserveAspectRatio="xMidYMax slice" class="absolute inset-0 w-full h-full" aria-hidden="true">${dinoBgSvg(eq.bg)}</svg>`;
    }
    function dinoSvg(eq) {
      const c = DINO_COLORS[eq.color] || DINO_COLORS.green;
      const spikes = [[120, 153], [155, 141], [190, 138], [225, 143], [255, 156]].map(([x, y], i) => `<polygon points="${x - 16},${y + 4} ${x},${y - 30 + Math.abs(i - 2) * 4} ${x + 16},${y + 4}" fill="${c.spike}"/>`).join('');
      const claws = (x, y) => [0, 1, 2].map(i => `<ellipse cx="${x + i * 14 - 14}" cy="${y}" rx="4.5" ry="3.5" fill="#fff8e7"/>`).join('');
      return `<svg id="dino-svg" viewBox="0 -44 400 384" preserveAspectRatio="xMidYMax meet" class="absolute inset-0 w-full h-full" role="img" aria-label="Le dinosaure d’Hugo">
        <ellipse cx="200" cy="318" rx="140" ry="13" fill="rgba(0,0,0,.25)"/>
        <g id="dino-all">
          <g class="dino-tail"><path d="M125 195 C80 212 44 196 16 148 C30 146 40 154 50 166 C76 194 102 190 132 172 Z" fill="${c.body}"/></g>
          <g class="dino-breathe">
            <rect x="150" y="246" width="46" height="70" rx="21" fill="${c.dark}"/><ellipse cx="173" cy="315" rx="32" ry="11" fill="${c.dark}"/>
            <rect x="248" y="250" width="42" height="66" rx="19" fill="${c.dark}"/><ellipse cx="270" cy="315" rx="30" ry="11" fill="${c.dark}"/>
            ${spikes}
            <ellipse cx="185" cy="210" rx="105" ry="72" fill="${c.body}"/>
            <clipPath id="dino-clip"><ellipse cx="185" cy="210" rx="105" ry="72"/></clipPath>
            <ellipse cx="205" cy="246" rx="86" ry="42" fill="${c.belly}" clip-path="url(#dino-clip)"/>
            <rect x="114" y="238" width="52" height="78" rx="24" fill="${c.body}"/><ellipse cx="140" cy="315" rx="34" ry="12" fill="${c.body}"/>${claws(140, 318)}
            <rect x="220" y="246" width="46" height="70" rx="21" fill="${c.body}"/><ellipse cx="243" cy="315" rx="32" ry="12" fill="${c.body}"/>${claws(243, 318)}
            <ellipse cx="262" cy="152" rx="40" ry="64" transform="rotate(18 262 152)" fill="${c.body}"/>
            <ellipse cx="236" cy="192" rx="17" ry="10" transform="rotate(35 236 192)" fill="${c.dark}"/>
            <g class="dino-head">
              <ellipse cx="292" cy="102" rx="64" ry="50" fill="${c.body}"/>
              <ellipse cx="338" cy="118" rx="44" ry="32" fill="${c.body}"/>
              <ellipse cx="334" cy="134" rx="36" ry="17" fill="${c.belly}"/>
              <circle cx="315" cy="112" r="8" fill="#f9a8d4" opacity=".6"/>
              <circle cx="300" cy="92" r="17" fill="#fff"/><circle cx="305" cy="93" r="9" fill="#1f2937"/><circle cx="308" cy="89" r="3.2" fill="#fff"/>
              <ellipse class="dino-lid" cx="300" cy="92" rx="18.5" ry="18.5" fill="${c.body}"/>
              <ellipse cx="366" cy="108" rx="4" ry="3" fill="${c.dark}"/>
              <path class="dino-smile" d="M312 132 Q340 150 372 128" stroke="#1f2937" stroke-width="3.5" fill="none" stroke-linecap="round"/>
              <path class="dino-open" d="M314 128 Q344 172 378 124 Q346 140 314 128Z" fill="#7f1d1d" stroke="#1f2937" stroke-width="3" stroke-linejoin="round"/>
              ${eq.eyes ? dinoEyesSvg(eq.eyes) : ''}
            </g>
            ${eq.neck ? dinoNeckSvg(eq.neck) : ''}
            ${eq.hat ? `<g class="dino-head">${dinoHatSvg(eq.hat)}</g>` : ''}
          </g>
        </g>
        <g id="dino-fx"></g>
      </svg>`;
    }

    // ---------- Sons ----------
    function playDinoRoar() {
      if (!state.hugo?.soundEnabled) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const ctx = new AC(); const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(65, t + 0.7);
        const lfo = ctx.createOscillator(); const lg = ctx.createGain(); lfo.frequency.value = 22; lg.gain.value = 14; lfo.connect(lg); lg.connect(o.frequency);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1100, t); lp.frequency.exponentialRampToValueAtTime(260, t + 0.7);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
        o.connect(lp); lp.connect(g); g.connect(ctx.destination);
        o.start(t); lfo.start(t); o.stop(t + 0.85); lfo.stop(t + 0.85);
        setTimeout(() => { try { ctx.close(); } catch {} }, 1200);
      } catch {}
    }
    function playBlip(freqs = [660, 880]) {
      if (!state.hugo?.soundEnabled) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const ctx = new AC(); const t = ctx.currentTime;
        freqs.forEach((f, i) => {
          const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'triangle';
          o.frequency.setValueAtTime(f, t + i * 0.1); g.gain.setValueAtTime(0.14, t + i * 0.1); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.1 + 0.25);
          o.connect(g); g.connect(ctx.destination); o.start(t + i * 0.1); o.stop(t + i * 0.1 + 0.26);
        });
        setTimeout(() => { try { ctx.close(); } catch {} }, 900);
      } catch {}
    }

    // ---------- Interactions ----------
    function dinoSay(text) {
      const b = document.getElementById('dino-bubble'); if (!b) return;
      b.textContent = text; b.classList.remove('opacity-0'); b.classList.add('opacity-100');
      clearTimeout(dinoSay._t); dinoSay._t = setTimeout(() => { b.classList.add('opacity-0'); b.classList.remove('opacity-100'); }, 2200);
    }
    function dinoFx(char, x, y, cls = 'dino-heart') {
      const fx = document.getElementById('dino-fx'); if (!fx) return;
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('font-size', '30'); t.setAttribute('class', cls); t.textContent = char;
      fx.appendChild(t); setTimeout(() => t.remove(), 1600);
    }
    function dinoHearts(n = 3) { for (let i = 0; i < n; i++) setTimeout(() => dinoFx(['❤️', '💛', '💚', '✨'][i % 4], 250 + Math.random() * 120, 60 + Math.random() * 40), i * 160); }
    function dinoAnimate(cls, ms) {
      const svg = document.getElementById('dino-svg'); if (!svg) return;
      svg.classList.remove(cls); void svg.getBoundingClientRect(); svg.classList.add(cls);
      setTimeout(() => svg.classList.remove(cls), ms);
    }
    function dinoTap() {
      const r = Math.random();
      if (r < 0.4) { dinoAnimate('is-jump', 900); dinoAnimate('is-roar', 900); playDinoRoar(); dinoSay('Rooaar !'); }
      else if (r < 0.75) { dinoHearts(3); playBlip([700, 940]); dinoSay(DINO_PHRASES[1 + Math.floor(Math.random() * (DINO_PHRASES.length - 1))]); }
      else { dinoAnimate('is-jump', 900); dinoSay(DINO_PHRASES[Math.floor(Math.random() * DINO_PHRASES.length)]); playBlip([520, 700, 880]); }
    }
    function feedDino(item) {
      ensureDino();
      if (!shopIsOpen()) { showToast('La boutique est fermée pour le moment'); return; }
      if (state.hugo.wallet < priceOf(item)) { showToast(`Il te manque ${priceOf(item) - state.hugo.wallet} ⭐ pour ce repas`); return; }
      pushUndoSnapshot();
      state.hugo.wallet -= priceOf(item); state.hugo.dino.fed += 1; saveState();
      dinoFx(item.icon, 352, 20, 'dino-treat');
      setTimeout(() => { dinoAnimate('is-chew', 1300); dinoHearts(4); playBlip([440, 520, 440, 520]); dinoSay('Miam miam ! 😋'); }, 650);
      renderDinoWallet(); renderDinoItems();
    }
    function buyDinoItem(item) {
      ensureDino();
      const d = state.hugo.dino;
      if (d.owned.includes(item.id)) return;
      if (!shopIsOpen()) { showToast('La boutique est fermée pour le moment'); return; }
      if (state.hugo.wallet < priceOf(item)) { showToast(`Il te manque ${priceOf(item) - state.hugo.wallet} ⭐`); return; }
      pushUndoSnapshot();
      state.hugo.wallet -= priceOf(item); d.owned.push(item.id);
      d.equipped[item.slot] = dinoItemKey(item);
      dinoPreview = null; saveState();
      renderDinoView(); dinoHearts(4); dinoAnimate('is-jump', 900); playBlip([523, 659, 784, 1046]); dinoSay('Trop beau ! 🤩');
      spawnStars(window.innerWidth / 2, window.innerHeight / 2, 8);
    }
    function onDinoItemClick(id) {
      ensureDino();
      const item = dinoItemById(id); if (!item) return;
      const d = state.hugo.dino;
      if (item.slot === 'food') { feedDino(item); return; }
      const key = dinoItemKey(item);
      if (d.owned.includes(id)) {
        dinoPreview = null;
        if (['hat', 'eyes', 'neck'].includes(item.slot)) d.equipped[item.slot] = (d.equipped[item.slot] === key) ? null : key;
        else d.equipped[item.slot] = key;
        saveState(); renderDinoView(); playBlip([600]);
      } else {
        dinoPreview = (dinoPreview && dinoPreview.id === id) ? null : { id, slot: item.slot, key };
        renderDinoView();
      }
    }
    function currentDinoLook() {
      const d = state.hugo.dino;
      const eq = { ...d.equipped };
      if (dinoPreview) eq[dinoPreview.slot] = dinoPreview.key;
      return eq;
    }

    // ---------- Rendu ----------
    function renderDinoWallet() {
      const w = document.getElementById('dino-wallet');
      if (w) { ensureDino(); w.textContent = `${state.hugo.wallet} ⭐`; }
    }
    function renderDinoStage() {
      const holder = document.getElementById('dino-stage-art'); if (!holder) return;
      const eq = currentDinoLook();
      holder.innerHTML = dinoSceneSvg(eq) + dinoSvg(eq);
    }
    function renderDinoItems() {
      const box = document.getElementById('dino-items'); if (!box) return;
      ensureDino();
      const d = state.hugo.dino;
      document.querySelectorAll('[data-dino-cat]').forEach((b) => {
        const on = b.dataset.dinoCat === dinoCat;
        b.classList.toggle('bg-amber-400', on); b.classList.toggle('text-slate-950', on); b.classList.toggle('bg-white/10', !on); b.classList.toggle('text-white', !on);
      });
      const items = DINO_ITEMS.filter(i => i.slot === dinoCat && dinoItemVisible(i));
      box.innerHTML = items.map((it) => {
        const key = dinoItemKey(it);
        const owned = d.owned.includes(it.id);
        const worn = it.slot !== 'food' && d.equipped[it.slot] === key;
        const trying = dinoPreview && dinoPreview.id === it.id;
        const can = state.hugo.wallet >= priceOf(it);
        const tag = it.slot === 'food' ? `<span class="px-2 py-0.5 rounded-full text-xs font-black ${can ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-400'}">${priceOf(it)} ⭐</span>`
          : worn ? '<span class="px-2 py-0.5 rounded-full text-xs font-black bg-emerald-500 text-slate-950">Porté ✓</span>'
          : owned ? '<span class="px-2 py-0.5 rounded-full text-xs font-black bg-teal-500/25 text-teal-200 border border-teal-400/40">À moi</span>'
          : trying ? '<span class="px-2 py-0.5 rounded-full text-xs font-black bg-sky-400 text-slate-950">Essai…</span>'
          : `<span class="px-2 py-0.5 rounded-full text-xs font-black ${can ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-400'}">${priceOf(it)} ⭐</span>`;
        const visual = it.swatch ? `<span class="inline-block w-9 h-9 rounded-full border-2 border-white/60" style="background:${it.swatch}"></span>` : `<span class="text-3xl leading-none">${it.icon}</span>`;
        const seasonBadge = it.season && !owned ? `<span class="absolute top-1 right-1 text-base" title="Édition limitée : ${SEASONS[it.season].label}">${SEASONS[it.season].icon}</span>` : '';
        return `<button type="button" data-dino-item="${it.id}" class="relative rounded-2xl border p-2 flex flex-col items-center justify-between gap-1 min-h-[96px] cursor-pointer transition ${worn || trying ? 'border-amber-300 bg-amber-400/10' : 'border-white/10 bg-white/[0.04] hover:bg-white/10'} ${!owned && !can && it.slot !== 'food' ? 'opacity-70' : ''}">
          ${seasonBadge}${visual}<span class="text-xs font-bold text-white text-center leading-tight">${escapeHtml(it.name)}</span>${tag}</button>`;
      }).join('');
      box.querySelectorAll('[data-dino-item]').forEach((b) => b.addEventListener('click', () => onDinoItemClick(b.dataset.dinoItem)));
      const act = document.getElementById('dino-action');
      if (act) {
        if (dinoPreview) {
          const it = dinoItemById(dinoPreview.id); const can = shopIsOpen() && state.hugo.wallet >= priceOf(it);
          act.innerHTML = `<div class="flex items-center gap-2 flex-wrap"><div class="flex-1 min-w-[140px] text-sm font-bold text-white">${it.icon || ''} ${escapeHtml(it.name)} — ${priceOf(it)} ⭐${can ? '' : `<div class="text-xs text-amber-300">${shopIsOpen() ? `Il te manque ${priceOf(it) - state.hugo.wallet} ⭐` : 'Boutique fermée pour le moment'}</div>`}</div>
            <button type="button" id="dino-buy" ${can ? '' : 'disabled'} class="min-h-[48px] px-5 rounded-2xl font-extrabold text-sm cursor-pointer ${can ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400' : 'bg-white/10 text-slate-500'}">Acheter ✓</button>
            <button type="button" id="dino-cancel" class="min-h-[48px] px-4 rounded-2xl bg-white/10 text-white font-extrabold text-sm cursor-pointer">Annuler</button></div>`;
          document.getElementById('dino-buy').addEventListener('click', () => buyDinoItem(it));
          document.getElementById('dino-cancel').addEventListener('click', () => { dinoPreview = null; renderDinoView(); });
        } else {
          act.innerHTML = `<div class="text-xs text-slate-400">Touche un objet pour l’essayer. ${dinoCat === 'food' ? 'Les friandises font plaisir à ton dino !' : 'Les objets que tu possèdes se portent gratuitement.'}</div>`;
        }
      }
    }
    function renderDinoView() {
      ensureDino();
      renderDinoStage(); renderDinoItems(); renderDinoWallet();
      const n = document.getElementById('dino-name'); if (n && document.activeElement !== n) n.value = state.hugo.dino.name;
      const sn = document.getElementById('dino-season');
      if (sn) {
        const now = new Date();
        const act = [...activeSeasonIds(now)].map(k => `${SEASONS[k].icon} Objets ${k === 'easter' ? 'de ' : (k === 'summer' ? 'd’' : (k === 'halloween' ? 'd’' : (k === 'valentine' ? 'de la ' : 'de ')))}${SEASONS[k].label} jusqu’au ${SEASONS[k].until || SEASONS[k].untilFn(now)} !`);
        sn.textContent = act.join('  •  ');
      }
      const f = document.getElementById('dino-fed'); if (f) f.textContent = state.hugo.dino.fed ? `🍽️ ${state.hugo.dino.fed} repas offerts` : '';
    }

    // ---------- Séries ----------
    function hugoDayStatus(iso) {
      const today = todayISO();
      const rows = iso === today ? buildDayRecord(state.tasks, iso) : (state.history?.[iso]?.tasks);
      if (!rows || (iso !== today && !state.history?.[iso])) return 'nodata';
      const mine = rows.filter(r => r.o === 'Hugo');
      if (!mine.length) return 'none';
      return mine.every(r => r.d) ? 'perfect' : 'miss';
    }
    function computeHugoStreak() {
      const today = todayISO();
      const todayState = hugoDayStatus(today);
      let streak = todayState === 'perfect' ? 1 : 0;
      const start = parseISODateLocal(today);
      for (let i = 1; i <= 120; i++) {
        const d = new Date(start); d.setDate(d.getDate() - i);
        const st = hugoDayStatus(isoFromDate(d));
        if (st === 'perfect') streak++;
        else if (st === 'none') continue;
        else break;
      }
      const last7 = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(start); d.setDate(d.getDate() - i);
        const iso = isoFromDate(d);
        last7.push({ iso, label: DAYS_SHORT[d.getDay() === 0 ? 6 : d.getDay() - 1], status: hugoDayStatus(iso), isToday: i === 0 });
      }
      return { streak, todayState, last7 };
    }
    let streakChecking = false;
    function checkStreakBadges(streak) {
      if (streakChecking) return;
      streakChecking = true;
      try {
        ensureDino();
        const earned = state.hugo.streakBadges;
        let changed = false;
        STREAK_BADGES.forEach((b) => {
          if (streak >= b.d && !earned[b.d]) {
            earned[b.d] = todayISO(); changed = true;
            addHugoStars(b.bonus, 0, 0, 0);
            showToast(`${b.icon} ${b.name} : ${b.d} jours de suite ! +${b.bonus} ⭐ bonus`);
            playBlip([523, 659, 784, 1046]);
          }
        });
        if (changed) saveState();
      } finally { streakChecking = false; }
    }
    function updateKidStreak() {
      const info = computeHugoStreak();
      checkStreakBadges(info.streak);
      const chip = document.getElementById('kid-streak-chip');
      if (chip) {
        chip.classList.toggle('hidden', info.streak < 1);
        chip.textContent = `🔥 ${info.streak} jour${info.streak > 1 ? 's' : ''} de suite !`;
      }
      return info;
    }
    function weeklyStars(n = 8) {
      const mon = mondayOf(todayISO());
      const out = [];
      for (let w = n - 1; w >= 0; w--) {
        const st = new Date(mon); st.setDate(st.getDate() - 7 * w);
        let sum = 0;
        for (let i = 0; i < 7; i++) { const d = new Date(st); d.setDate(st.getDate() + i); sum += Number(state.history?.[isoFromDate(d)]?.stars) || 0; }
        out.push({ sum, label: w === 0 ? 'Cette sem.' : (w === 1 ? 'Sem. passée' : `${String(st.getDate()).padStart(2, '0')}/${String(st.getMonth() + 1).padStart(2, '0')}`) });
      }
      return out;
    }
    function renderProgressView() {
      ensureDino();
      const info = computeHugoStreak();
      const box = document.getElementById('kid-progress-body'); if (!box) return;
      const nextB = STREAK_BADGES.find(b => info.streak < b.d);
      const stIcon = { perfect: '✅', miss: '❌', none: '➖', nodata: '·' };
      const stCls = { perfect: 'bg-emerald-500/25 border-emerald-400/50', miss: 'bg-rose-500/15 border-rose-400/40', none: 'bg-white/5 border-white/10', nodata: 'bg-white/[0.03] border-white/10' };
      const todayMsg = info.todayState === 'miss' ? 'Termine toutes tes tâches aujourd’hui pour continuer ta série !' : (info.todayState === 'perfect' ? 'Bravo, journée parfaite !' : 'Continue comme ça !');
      const weeks = weeklyStars(8);
      const max = Math.max(5, ...weeks.map(w => w.sum));
      const W = 640, H = 170, pad = 30, bw = 46, gap = (W - 2 * pad - bw * weeks.length) / (weeks.length - 1);
      const pts = weeks.map((w, i) => [pad + i * (bw + gap) + bw / 2, H - 34 - (w.sum / max) * (H - 74)]);
      const bars = weeks.map((w, i) => {
        const x = pad + i * (bw + gap); const h = (w.sum / max) * (H - 74);
        return `<rect x="${x}" y="${H - 34 - h}" width="${bw}" height="${Math.max(h, 2)}" rx="8" fill="${i === weeks.length - 1 ? '#fbbf24' : '#14b8a6'}" opacity=".85"/>
          <text x="${x + bw / 2}" y="${H - 38 - h}" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">${w.sum}</text>
          <text x="${x + bw / 2}" y="${H - 12}" text-anchor="middle" font-size="12" fill="#94a3b8">${escapeHtml(w.label)}</text>`;
      }).join('');
      const line = `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#fde68a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" opacity=".9"/>` + pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="#fde68a"/>`).join('');
      const best = weeks.reduce((a, b) => (b.sum > a.sum ? b : a), weeks[0]);
      box.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div class="rounded-2xl bg-white/[0.04] border border-white/10 p-3 space-y-2">
            <div class="flex items-center justify-between gap-2"><div class="font-display text-3xl font-black text-amber-300">🔥 ${info.streak} jour${info.streak > 1 ? 's' : ''}</div><div class="text-xs font-bold text-slate-400">Série en cours</div></div>
            <div class="text-sm font-semibold text-slate-200">${todayMsg}${nextB ? ` <span class="text-slate-400">Prochain badge : ${nextB.icon} ${nextB.name} à ${nextB.d} jours (+${nextB.bonus} ⭐)</span>` : ''}</div>
            <div class="grid grid-cols-7 gap-1.5">${info.last7.map(d => `<div class="rounded-xl border ${stCls[d.status]} ${d.isToday ? 'ring-2 ring-amber-300' : ''} py-1.5 text-center"><div class="text-xs font-bold text-slate-300">${d.label}</div><div class="text-lg leading-tight">${stIcon[d.status]}</div></div>`).join('')}</div>
            <div class="text-xs text-slate-500">Une journée compte quand toutes tes tâches sont faites. Les jours sans tâche ne cassent pas la série.</div>
          </div>
          <div class="rounded-2xl bg-white/[0.04] border border-white/10 p-3 space-y-2">
            <div class="text-sm font-extrabold text-white">🏅 Mes badges</div>
            <div class="grid grid-cols-5 gap-1.5">${STREAK_BADGES.map(b => { const got = state.hugo.streakBadges[b.d]; return `<div class="rounded-xl border p-1.5 text-center ${got ? 'bg-amber-400/15 border-amber-300/50' : 'bg-white/[0.03] border-white/10 opacity-50'}"><div class="text-3xl ${got ? '' : 'grayscale'}">${b.icon}</div><div class="text-xs font-bold text-white leading-tight">${b.name}</div><div class="text-xs text-slate-400">${b.d} j</div></div>`; }).join('')}</div>
          </div>
        </div>
        <div class="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
          <div class="flex items-center justify-between gap-2 flex-wrap"><div class="text-sm font-extrabold text-white">📈 Mes étoiles par semaine</div><div class="text-xs font-bold text-slate-400">${best.sum > 0 ? `Meilleure semaine : ${best.sum} ⭐` : 'L’historique se remplit jour après jour'}</div></div>
          <svg viewBox="0 0 ${W} ${H}" class="w-full mt-1" style="height:150px" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Étoiles gagnées par semaine">${bars}${line}</svg>
        </div>`;
    }

    function setKidView(viewName) {
      activeKidView = viewName || 'missions';
      document.querySelectorAll('.kid-view-pill').forEach((btn) => {
        const isAct = btn.dataset.kidView === activeKidView;
        btn.classList.toggle('bg-amber-400', isAct);
        btn.classList.toggle('text-slate-950', isAct);
        btn.classList.toggle('bg-white/10', !isAct);
        btn.classList.toggle('text-white', !isAct);
      });
      document.querySelectorAll('.kid-view-panel').forEach((p) => p.classList.toggle('hidden', p.id !== `kid-view-${activeKidView}`));
      if (activeKidView === 'dino') { dinoPreview = null; renderDinoView(); }
      if (activeKidView === 'progress') renderProgressView();
      if (activeKidView === 'simple') renderKidSimple();
    }

    function getSuggestedKidMoment(now = new Date()) {
      // Zones horaires : 00h01–11h30 → matin ; 11h31–17h59 → journée ; 18h–00h00 → soir
      const minutes = now.getHours() * 60 + now.getMinutes();
      if (minutes === 0 || minutes >= 18 * 60) {
        return { key: 'soir', label: 'Soir', hint: 'Soirée : rangement & routine du soir' };
      }
      if (minutes >= 11 * 60 + 31) {
        return { key: 'jour', label: 'Journée', hint: 'Après-midi : missions de la journée' };
      }
      return { key: 'matin', label: 'Matin', hint: 'Matinée : routines du matin en priorité' };
    }

    function isRoutineScheduledToday(r, dayIdx, isoToday) {
      if (r.enabled === false) return false;
      const linkedTask = state.tasks.find(t => t.hugoRoutineId === r.id);
      if (linkedTask && isTaskSuspendedOnDate(linkedTask, isoToday)) return false;
      if (linkedTask && getEffectiveTaskOwner(linkedTask, isoToday) !== 'Hugo' && !hasFamilyHugoStars(linkedTask, isoToday)) return false;
      if (linkedTask && linkedTask.owner !== 'Hugo' && isHugoInvolved(linkedTask)) {
        return isTaskScheduledToday(linkedTask, dayIdx, isoToday);
      }
      if (r.type === 'oneoff') return r.date === isoToday;
      return Array.isArray(r.days) && r.days.includes(dayIdx);
    }

    function claimMilestoneStep(stepKey, e = null) {
      const pt = { clientX: e?.clientX ?? window.innerWidth / 2, clientY: e?.clientY ?? window.innerHeight / 2 };
      const what = stepKey === 'step1' ? 'le palier 1' : 'le palier 2';
      requireParent(`Valider ${what} ?`, () => claimMilestoneStepNow(stepKey, pt), { force: true });
    }
    function claimMilestoneStepNow(stepKey, e = null) {
      const req = stepKey === 'step1'
        ? Math.max(1, parseInt(state.hugo.step1Req, 10) || 5)
        : Math.max(2, parseInt(state.hugo.step2Req, 10) || 10);
      const rewardText = stepKey === 'step1'
        ? (state.hugo.step1Reward || '10 min de jeu libre')
        : (state.hugo.step2Reward || 'Choix du dessert du soir');
      const claimedFlag = stepKey === 'step1' ? 'step1Claimed' : 'step2Claimed';
      if (state.hugo.stars < req || state.hugo[claimedFlag]) return;

      pushUndoSnapshot();
      state.hugo[claimedFlag] = true;
      state.hugo.rewardHistory.push({
        kind: 'milestone',
        label: `${stepKey === 'step1' ? 'Palier 1' : 'Palier 2'} — ${rewardText}`,
        detail: `Palier intermédiaire validé (${req} ⭐)`,
        starsLabel: `${state.hugo.stars}/${state.hugo.goal} ⭐`,
        date: new Date().toLocaleDateString('fr-FR'),
      });
      spawnStars(e?.clientX, e?.clientY, 6);
      saveState();
      renderKidSpace();
      renderDashboard();
      showToast(`🏅 ${rewardText} validé !`);
    }

    function renderKidSpace() {
      ensureDino(); updateKidStreak(); renderDinoWallet();
      if (activeKidView === 'progress') renderProgressView();
      const { stars, goal, step1Req, step2Req, step1Reward, step2Reward, reward, routines, flashIndex, surpriseIndex, wheelAngle, mascotId, totalStars, rewardHistory } = state.hugo;
      const safeGoal = Math.max(1, Number(goal) || 15);
      const pct = Math.max(0, Math.min(100, Math.round((stars / safeGoal) * 100)));
      document.getElementById('kid-progress-subtitle').textContent = `${stars} / ${safeGoal} ⭐`;
      document.getElementById('kid-lifetime-stars').textContent = `🏆 Total : ${totalStars} ⭐`;
      document.getElementById('kid-progress-pct').textContent = `${pct}%`;
      document.getElementById('kid-header-progress-bar').style.width = `${pct}%`;

      const s1Req = Math.max(1, parseInt(step1Req, 10) || 5);
      const s2Req = Math.max(s1Req + 1, parseInt(step2Req, 10) || 10);

      const goalsRow = document.getElementById('kid-header-goals-row');
      const milestones = [
        { icon: '⏱', req: s1Req, label: step1Reward || '10 min de jeu libre', claimed: Boolean(state.hugo.step1Claimed) },
        { icon: '🍨', req: s2Req, label: step2Reward || 'Choix du dessert du soir', claimed: Boolean(state.hugo.step2Claimed) },
        { icon: '🎁', req: safeGoal, label: reward || 'Choix du film & soirée pop-corn', claimed: false },
      ];
      goalsRow.innerHTML = milestones.map((ms, idx) => {
        const reached = stars >= ms.req;
        const isFinal = idx === 2;
        const waiting = reached && (isFinal || !ms.claimed);
        const statusTag = ms.claimed ? ' ✓' : '';
        const base = reached ? 'bg-amber-400 text-slate-950 border-amber-200' : 'bg-emerald-950/75 text-emerald-50 border-emerald-300/35';
        const attrs = isFinal ? 'data-hdr-chest="1"' : (waiting ? `data-hdr-claim="step${idx + 1}"` : '');
        const tag = waiting ? 'button type="button"' : (isFinal ? 'button type="button"' : 'div');
        const closeTag = tag.startsWith('button') ? 'button' : 'div';
        const cta = waiting ? (isFinal ? 'Ouvrir 🎁' : 'Valider ✓') : (isFinal ? '🎁' : '');
        return `
          <${tag} ${attrs} class="rounded-xl px-3 py-1.5 min-h-[40px] flex items-center justify-between gap-2 border text-left ${base} ${waiting ? 'ring-2 ring-white animate-pulse cursor-pointer' : (isFinal ? 'cursor-pointer' : '')}">
            <span class="truncate">${ms.icon} ${escapeHtml(ms.label)}${escapeHtml(statusTag)}</span>
            <span class="shrink-0 font-black tabular-nums">${waiting ? cta : `${ms.req} ⭐`}</span>
          </${closeTag}>
        `;
      }).join('');
      goalsRow.onclick = (ev) => {
        const claim = ev.target.closest('[data-hdr-claim]');
        if (claim) { claimMilestoneStep(claim.dataset.hdrClaim, ev); return; }
        if (ev.target.closest('[data-hdr-chest]')) openChestModal();
      };

      document.getElementById('kid-mission-title').textContent = getCurrentMission().title;
      const missionBadge = document.getElementById('kid-mission-badge');
      if (missionBadge) missionBadge.textContent = '⚡ Mission du jour · étoiles au choix';
      document.getElementById('kid-mission-clock').textContent = formatClock(missionSec);
      document.getElementById('kid-flash-title').textContent = FLASH_IDEAS[flashIndex % FLASH_IDEAS.length];
      document.getElementById('kid-flash-clock').textContent = formatClock(flashSeconds);

      const dayIdx = todayDayIndex();
      const isoToday = todayISO();
      const todayRoutines = routines.filter(r => isRoutineScheduledToday(r, dayIdx, isoToday));
      const doneR = todayRoutines.filter(r => r.done).length;
      document.getElementById('kid-tasks-counter').textContent = `${doneR} / ${todayRoutines.length} terminées`;

      const suggested = getSuggestedKidMoment();
      const suggestedPill = document.getElementById('kid-suggested-moment-pill');
      if (suggestedPill) suggestedPill.textContent = `Moment conseillé : ${suggested.label}`;

      const highlightedMoment = kidMomentFilter === 'now' ? suggested.key : kidMomentFilter;
      document.querySelectorAll('.kid-moment-btn').forEach((btn) => {
        const key = btn.dataset.kidMoment;
        const active = key === kidMomentFilter;
        btn.className = `kid-moment-btn min-h-[32px] px-3 rounded-xl text-xs font-extrabold cursor-pointer transition border ${active ? 'bg-amber-400 text-slate-950 border-amber-200' : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'}`;
      });

      const enc = document.getElementById('kid-day-encouragement');
      if (todayRoutines.length > 0 && doneR === todayRoutines.length) {
        enc.classList.remove('hidden');
      } else {
        enc.classList.add('hidden');
      }

      const periods = [
        { key: 'matin', title: '🌅 Matin', bannerClass: 'bg-amber-500/20 border-amber-400/50 text-amber-200', emptyText: 'Aucune tâche ce matin' },
        { key: 'jour', title: '☀️ Journée', bannerClass: 'bg-sky-500/20 border-sky-400/50 text-sky-200', emptyText: 'Aucune tâche en journée' },
        { key: 'soir', title: '🌙 Soir', bannerClass: 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200', emptyText: 'Aucune tâche ce soir' },
      ];

      const visiblePeriods = (kidMomentFilter === 'all' || kidMomentFilter === 'now')
        ? periods
        : periods.filter(p => p.key === kidMomentFilter);

      const list = document.getElementById('kid-missions-list');
      list.className = `grid grid-cols-1 ${visiblePeriods.length === 1 ? 'md:grid-cols-1 max-w-2xl mx-auto w-full' : 'md:grid-cols-3'} gap-3 overflow-y-auto custom-scroll pr-1 pb-14 flex-1 content-start auto-rows-max`;
      list.innerHTML = '';

      visiblePeriods.forEach((p) => {
        const items = todayRoutines.filter(r => r.moment === p.key);
        const colDone = items.filter(r => r.done).length;
        const isCurrentMoment = p.key === suggested.key;
        const shouldHighlight = isCurrentMoment && (kidMomentFilter === 'now' || kidMomentFilter === 'all');

        const col = document.createElement('div');
        col.className = `rounded-2xl border p-2.5 flex flex-col gap-2 min-h-[160px] transition ${shouldHighlight ? 'bg-amber-500/[0.06] border-amber-400/60 ring-2 ring-amber-400/35' : 'bg-white/[0.03] border-white/10'}`;

        const headerBanner = document.createElement('div');
        headerBanner.className = `w-full rounded-xl border px-3 py-2 flex items-center justify-between gap-2 font-display text-sm sm:text-base font-extrabold ${p.bannerClass}`;
        headerBanner.innerHTML = `
          <span class="flex items-center gap-1.5 truncate">
            <span>${p.title}</span>
            ${isCurrentMoment ? '<span class="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[13px] font-black uppercase">Maintenant</span>' : ''}
          </span>
          <span class="text-xs sm:text-sm font-extrabold tabular-nums shrink-0">${colDone} / ${items.length}</span>
        `;
        col.appendChild(headerBanner);

        if (!items.length) {
          const empty = document.createElement('div');
          empty.className = 'flex-1 min-h-[96px] rounded-xl bg-white/[0.02] border border-dashed border-white/10 flex items-center justify-center text-sm font-bold text-slate-400 p-3 text-center';
          empty.textContent = p.emptyText;
          col.appendChild(empty);
        } else {
          items.forEach((r) => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = `w-full rounded-2xl border p-3 sm:p-3.5 flex items-center gap-3 text-left cursor-pointer transition ${r.done ? 'bg-emerald-950/65 border-emerald-400/50' : (shouldHighlight ? 'bg-amber-400/[0.08] hover:bg-amber-400/[0.14] border-amber-300/35' : 'bg-white/[0.05] hover:bg-white/[0.08] border-white/15')}`;
            const tagBadge = r.type === 'oneoff'
              ? '<span class="ml-1.5 text-[13px] font-extrabold px-2 py-0.5 rounded-full bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-400/30">⚡ Ponctuelle</span>'
              : '';
            card.innerHTML = `
              <span class="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-2xl shrink-0">${escapeHtml(r.icon || '⭐')}</span>
              <div class="min-w-0 flex-1">
                <div class="font-display text-base sm:text-lg font-extrabold text-white leading-snug ${r.done ? 'line-through opacity-70' : ''}">${escapeHtml(r.text)}</div>
                <div class="mt-1 flex items-center gap-2 flex-wrap">
                  <span class="inline-block text-xs sm:text-sm font-black px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300">+${r.stars} ⭐</span>
                  ${tagBadge}
                </div>
              </div>
              <span class="w-7 h-7 rounded-full border-2 flex items-center justify-center text-sm font-black shrink-0 ${r.done ? 'bg-emerald-500 border-emerald-400 text-slate-950' : 'border-white/30 text-transparent'}">✓</span>
            `;
            card.addEventListener('click', (e) => {
              toggleHugoTaskDone(r, !r.done, e);
            });
            col.appendChild(card);
          });
        }

        list.appendChild(col);
      });

      const safeTotal = Math.max(0, Number(totalStars) || 0);
      const level = Math.floor(safeTotal / 5) + 1;
      const intoLevel = safeTotal % 5;
      const toNext = 5 - intoLevel;
      const levelPct = Math.round((intoLevel / 5) * 100);
      const ranks = ['Recrue', 'Aventurier', 'Explorateur', 'Capitaine', 'Super Héros', 'Légende'];
      const rankName = ranks[Math.min(ranks.length - 1, level - 1)];

      const dayRatio = todayRoutines.length > 0 ? doneR / todayRoutines.length : 0;
      let dayGearIcon = '✨';
      let dayGearName = 'Étincelle';
      let dayMoodText = 'Prêt pour l\'aventure';
      if (todayRoutines.length > 0 && doneR === todayRoutines.length) {
        dayGearIcon = '👑';
        dayGearName = 'Couronne du jour';
        dayMoodText = 'Super champion du jour !';
      } else if (dayRatio >= 0.5) {
        dayGearIcon = '🛡️';
        dayGearName = 'Bouclier doré';
        dayMoodText = 'Bien lancé aujourd’hui !';
      } else if (doneR >= 1) {
        dayGearIcon = '⚡';
        dayGearName = 'Turbo étoile';
        dayMoodText = 'En mouvement !';
      }
      if (level >= 4 && doneR === 0) {
        dayMoodText = 'Prêt à passer à l’action';
      }

      const mascot = MASCOTS.find(m => m.id === mascotId) || MASCOTS[0];
      document.getElementById('kid-header-mascot-badge').textContent = mascot.icon;
      document.getElementById('kid-mascot-rank-sub').textContent = `${mascot.label} • ${rankName} (Niv. ${level}) • ${dayGearIcon} ${dayGearName}`;
      document.getElementById('kid-fun-mascot-stage').textContent = mascot.icon;
      const accBadge = document.getElementById('kid-fun-mascot-accessory');
      if (accBadge) accBadge.textContent = dayGearIcon;
      document.getElementById('kid-fun-mascot-title').textContent = `${mascot.label} d'Hugo • Niveau ${level}`;
      document.getElementById('kid-fun-mascot-mood').textContent = `Humeur : ${dayMoodText} (${doneR}/${todayRoutines.length} tâches aujourd'hui)`;
      document.getElementById('kid-fun-level-bar').style.width = `${levelPct}%`;
      document.getElementById('kid-fun-next-rank').textContent = `Prochaine évolution dans ${toNext} ⭐ (Niv. ${level + 1})`;
      document.getElementById('kid-fun-unlocked-gear').textContent = `${dayGearIcon} ${dayGearName} ${level >= 2 ? '• 🌟 Badge Niv.' + level : ''}`;
      document.getElementById('kid-fun-mascot-speech').textContent = mascotSpeechOverride || mascot.motto;
      document.getElementById('kid-fun-total-stars-pill').textContent = `🏆 Total : ${safeTotal} ⭐`;

      const picker = document.getElementById('kid-mascot-picker');
      picker.innerHTML = '';
      MASCOTS.forEach((m) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `min-h-[44px] px-2 rounded-xl border text-xs font-extrabold cursor-pointer ${m.id === mascot.id ? 'bg-amber-400 text-slate-950 border-amber-500' : 'bg-white/5 text-white border-white/10'}`;
        b.textContent = `${m.icon} ${m.label}`;
        b.addEventListener('click', () => { state.hugo.mascotId = m.id; mascotSpeechOverride = m.motto; saveState(); renderKidSpace(); });
        picker.appendChild(b);
      });

      const challenges = state.hugo.surpriseChallenges.length ? state.hugo.surpriseChallenges : DEFAULT_SURPRISE_CHALLENGES;
      const palette = ['#FDE68A', '#A7F3D0', '#BAE6FD', '#FBCFE8', '#DDD6FE', '#FED7AA', '#99F6E4', '#C7D2FE'];
      const segCount = Math.max(1, challenges.length);
      const stepDeg = 360 / segCount;
      const gradStops = challenges.map((_, i) => {
        const col = palette[i % palette.length];
        const a0 = (i * stepDeg).toFixed(2);
        const a1 = ((i + 1) * stepDeg).toFixed(2);
        return `${col} ${a0}deg ${a1}deg`;
      }).join(', ');
      const activeIdx = ((surpriseIndex || 0) % challenges.length + challenges.length) % challenges.length;
      const titleEl = document.getElementById('kid-surprise-title');
      const subEl = document.getElementById('kid-surprise-sub');
      const bannerEl = document.getElementById('kid-surprise-banner');
      if (wheelDrawing) {
        titleEl.textContent = '✨ La roue tourne... suspense !';
        if (subEl) subEl.textContent = 'Quel défi surprise va sortir ?';
        if (bannerEl) bannerEl.className = 'rounded-2xl bg-amber-500/15 border border-amber-400/60 p-3 space-y-1 transition';
      } else {
        titleEl.textContent = challenges[activeIdx];
        if (subEl) subEl.textContent = 'Appuie sur « Tourner » pour tirer au sort le défi d\'Hugo.';
        if (bannerEl) bannerEl.className = 'rounded-2xl bg-white/[0.03] border border-white/10 p-3 space-y-1 transition';
      }
      const drawBtn = document.getElementById('kid-surprise-draw');
      if (drawBtn) drawBtn.disabled = wheelDrawing;
      document.getElementById('kid-surprise-clock').textContent = formatClock(surpriseSeconds);
      const pauseWheelBtn = document.getElementById('kid-surprise-pause');
      if (pauseWheelBtn) pauseWheelBtn.textContent = surpriseRunning ? '▶ Reprendre' : '⏸ Pause';
      document.getElementById('kid-wheel-count').textContent = `${challenges.length} défi(s)`;
      const wheel = document.getElementById('wheel-disc');
      if (wheel) {
        wheel.style.background = `conic-gradient(${gradStops})`;
        wheel.style.transform = `rotate(${wheelAngle || 0}deg)`;
      }
      const numsEl = document.getElementById('wheel-numbers');
      if (numsEl) {
        const radiusPx = 68;
        numsEl.innerHTML = challenges.map((_, i) => {
          const midDeg = i * stepDeg + stepDeg / 2 - 90;
          const rad = (midDeg * Math.PI) / 180;
          const x = 96 + radiusPx * Math.cos(rad);
          const y = 96 + radiusPx * Math.sin(rad);
          return `<span style="position:absolute;left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;transform:translate(-50%,-50%) rotate(${(i * stepDeg + stepDeg / 2).toFixed(1)}deg);" class="font-display text-xs sm:text-sm font-black text-slate-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.75)]">${i + 1}</span>`;
        }).join('');
      }
      const cand = document.getElementById('kid-surprise-candidates');
      cand.innerHTML = challenges.map((ch, idx) => {
        const isSel = !wheelDrawing && idx === activeIdx;
        const canDel = challenges.length > 1;
        return `<div class="rounded-xl border px-2.5 py-1.5 text-xs flex items-center justify-between gap-2 ${isSel ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-extrabold' : 'bg-white/[0.03] border-white/10 text-slate-300'}">
          <span class="truncate">${idx + 1}. ${escapeHtml(ch)}</span>
          ${canDel ? `<button type="button" data-del-wheel="${idx}" class="text-rose-400 hover:text-rose-300 font-bold cursor-pointer shrink-0">✕</button>` : ''}
        </div>`;
      }).join('');

      const lastEv = Array.isArray(rewardHistory) && rewardHistory.length ? rewardHistory[rewardHistory.length - 1] : null;
      document.getElementById('chest-modal-subtitle').textContent = `${stars} / ${safeGoal} ⭐`;
      document.getElementById('chest-stars-big').textContent = `${stars} ⭐`;
      document.getElementById('chest-reward-target').textContent = `🎁 ${reward}`;
      document.getElementById('chest-progress-bar').style.width = `${pct}%`;
      document.getElementById('kid-claim-reward-btn').disabled = stars < safeGoal;

      const statsEl = document.getElementById('kid-adventure-stats');
      if (statsEl) {
        statsEl.innerHTML = `
          <div class="rounded-xl bg-white/[0.03] border border-white/10 p-2.5"><div class="text-[13px] font-bold text-slate-400">Étoiles coffre</div><div class="font-display text-lg font-extrabold text-amber-300 tabular-nums">${stars} / ${safeGoal} ⭐</div></div>
          <div class="rounded-xl bg-white/[0.03] border border-white/10 p-2.5"><div class="text-[13px] font-bold text-slate-400">Total cumulé</div><div class="font-display text-lg font-extrabold text-white tabular-nums">${safeTotal} ⭐</div></div>
          <div class="rounded-xl bg-white/[0.03] border border-white/10 p-2.5"><div class="text-[13px] font-bold text-slate-400">Routines du jour</div><div class="font-display text-lg font-extrabold text-teal-300 tabular-nums">${doneR} / ${todayRoutines.length}</div></div>
          <div class="rounded-xl bg-white/[0.03] border border-white/10 p-2.5"><div class="text-[13px] font-bold text-slate-400">Récompenses</div><div class="font-display text-lg font-extrabold text-emerald-300 tabular-nums">${(rewardHistory || []).length}</div></div>
        `;
      }
      const stepDefs = [
        { key: 'step1', icon: '⏱', title: 'Palier 1', req: s1Req, rew: step1Reward || '10 min de jeu libre', claimed: Boolean(state.hugo.step1Claimed) },
        { key: 'step2', icon: '🍨', title: 'Palier 2', req: s2Req, rew: step2Reward || 'Choix du dessert du soir', claimed: Boolean(state.hugo.step2Claimed) },
        { key: 'final', icon: '🎁', title: 'Objectif final', req: safeGoal, rew: reward || 'Choix du film & soirée pop-corn', claimed: false },
      ];
      const msGrid = document.getElementById('kid-adventure-milestones');
      if (msGrid) {
        msGrid.innerHTML = stepDefs.map(sd => {
          const ok = stars >= sd.req;
          const canClaimStep = (sd.key === 'step1' || sd.key === 'step2') && ok && !sd.claimed;
          const statusBadge = sd.claimed
            ? '<span class="px-2 py-0.5 rounded-full bg-teal-500/25 text-teal-200 border border-teal-400/40 text-[13px] font-black">Validé ✓</span>'
            : (ok
                ? `<span class="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[13px] font-black">Atteint • ${sd.req} ⭐</span>`
                : `<span class="px-2 py-0.5 rounded-full bg-white/10 text-slate-300 text-[13px] font-black">${sd.req} ⭐</span>`);
          const actionBtn = canClaimStep
            ? `<button type="button" data-claim-step="${sd.key}" class="mt-2 min-h-[34px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer transition">Valider ce palier ✓</button>`
            : '';
          return `<div class="rounded-2xl border p-3 flex flex-col justify-between ${ok ? 'bg-emerald-950/50 border-emerald-400/50' : 'bg-white/[0.03] border-white/10'}">
            <div>
              <div class="flex items-center justify-between gap-2 text-xs font-extrabold"><span class="text-amber-300">${sd.icon} ${sd.title}</span>${statusBadge}</div>
              <div class="text-sm font-extrabold text-white mt-1">${escapeHtml(sd.rew)}</div>
            </div>
            ${actionBtn}
          </div>`;
        }).join('');
        msGrid.querySelectorAll('[data-claim-step]').forEach((btn) => {
          btn.addEventListener('click', (e) => claimMilestoneStep(btn.dataset.claimStep, e));
        });
      }
      const earnedEl = document.getElementById('kid-adventure-earned-badges');
      const earnedBadges = stepDefs.filter(sd => stars >= sd.req || sd.claimed);
      if (earnedEl) {
        earnedEl.innerHTML = earnedBadges.length
          ? earnedBadges.map(b => `<span class="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-200 text-xs font-extrabold">${b.icon} ${escapeHtml(b.title)}${b.claimed ? ' (Validé ✓)' : ` (${b.req} ⭐)`}</span>`).join('')
          : '<span class="text-xs text-slate-400 font-semibold">Aucun badge débloqué pour l’instant.</span>';
      }
      const shelfEl = document.getElementById('kid-badges-shelf');
      if (shelfEl) {
        shelfEl.innerHTML = stepDefs.map(sd => {
          const ok = stars >= sd.req;
          const canClaimStep = (sd.key === 'step1' || sd.key === 'step2') && ok && !sd.claimed;
          const rightControl = canClaimStep
            ? `<button type="button" data-claim-step-modal="${sd.key}" class="min-h-[30px] px-2.5 rounded-lg bg-amber-400 text-slate-950 text-[13px] font-extrabold cursor-pointer">Valider ✓</button>`
            : `<span class="font-extrabold ${sd.claimed ? 'text-teal-300' : (ok ? 'text-emerald-300' : 'text-amber-300')}">${sd.claimed ? 'Validé ✓' : (ok ? 'Atteint ✓' : 'À ' + sd.req + ' ⭐')}</span>`;
          return `<div class="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"><span class="font-bold text-white">${sd.icon} ${escapeHtml(sd.rew)}</span>${rightControl}</div>`;
        }).join('');
        shelfEl.querySelectorAll('[data-claim-step-modal]').forEach((btn) => {
          btn.addEventListener('click', (e) => claimMilestoneStep(btn.dataset.claimStepModal, e));
        });
      }
      const histEl = document.getElementById('kid-reward-history');
      if (histEl) {
        const items = Array.isArray(rewardHistory) && rewardHistory.length ? rewardHistory.slice().reverse() : [];
        histEl.innerHTML = items.length
          ? items.map(it => `<div class="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"><span class="font-bold text-white truncate">${it.kind === 'milestone' ? '🏅' : '🎁'} ${escapeHtml(it.label)}</span><span class="text-slate-400 shrink-0">${escapeHtml(it.starsLabel || '')} • ${escapeHtml(it.date || '')}</span></div>`).join('')
          : '<div class="text-xs text-slate-500">Aucune récompense réclamée pour le moment.</div>';
      }
    }

    function syncQuickTaskTypeUI() {
      const btnRec = document.getElementById('kid-type-recurring');
      const btnOne = document.getElementById('kid-type-oneoff');
      const recBlock = document.getElementById('kid-quick-recurring-block');
      const oneBlock = document.getElementById('kid-quick-oneoff-block');
      const isRec = quickTaskType === 'recurring';

      btnRec.className = `min-h-[44px] rounded-xl font-extrabold text-xs sm:text-sm cursor-pointer transition ${isRec ? 'bg-amber-400 text-slate-950' : 'bg-transparent text-slate-300'}`;
      btnOne.className = `min-h-[44px] rounded-xl font-extrabold text-xs sm:text-sm cursor-pointer transition ${!isRec ? 'bg-amber-400 text-slate-950' : 'bg-transparent text-slate-300'}`;
      recBlock.classList.toggle('hidden', !isRec);
      oneBlock.classList.toggle('hidden', isRec);

      const dg = document.getElementById('kid-quick-days-group');
      dg.innerHTML = '';
      DAYS_SHORT.forEach((d, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `min-w-[38px] min-h-[34px] px-2.5 rounded-lg text-xs font-extrabold cursor-pointer ${quickDraftDays.includes(idx) ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-400'}`;
        b.textContent = d;
        b.addEventListener('click', () => {
          if (quickDraftDays.includes(idx) && quickDraftDays.length > 1) quickDraftDays = quickDraftDays.filter(x => x !== idx);
          else if (!quickDraftDays.includes(idx)) quickDraftDays.push(idx);
          syncQuickTaskTypeUI();
        });
        dg.appendChild(b);
      });
    }

    function openAddTaskModal() {
      quickTaskType = 'recurring';
      quickDraftDays = [0,1,2,3,4,5,6];
      document.getElementById('kid-quick-icon').innerHTML = ROUTINE_ICONS.map(ic => `<option value="${ic}">${ic}</option>`).join('');
      document.getElementById('kid-quick-title').value = '';
      document.getElementById('kid-quick-date').value = todayISO();
      syncQuickTaskTypeUI();
      const m = document.getElementById('kid-add-task-modal');
      m.classList.remove('hidden'); m.classList.add('flex');
      document.getElementById('kid-quick-title').focus();
    }

    function closeAddTaskModal() {
      const m = document.getElementById('kid-add-task-modal');
      m.classList.add('hidden'); m.classList.remove('flex');
    }

    function renderShopSettings() {
      ensureDino();
      const cfg = state.hugo.shopCfg;
      const w = document.getElementById('shop-wallet'); if (w) w.textContent = `${state.hugo.wallet} ⭐`;
      const o = document.getElementById('shop-toggle-open'); if (o) { o.textContent = cfg.open ? 'Boutique ouverte ✓' : 'Boutique fermée 🔒'; o.className = `min-h-[44px] px-4 rounded-xl text-xs font-extrabold cursor-pointer ${cfg.open ? 'bg-emerald-500/20 text-emerald-200' : 'bg-rose-500/20 text-rose-200'}`; }
      const sT = document.getElementById('shop-toggle-seasons'); if (sT) sT.textContent = cfg.allSeasons ? 'Saisons : tout afficher' : 'Saisons : selon la date';
      const box = document.getElementById('shop-prices'); if (!box) return;
      box.innerHTML = DINO_ITEMS.filter(it => it.slot !== 'color' || it.price > 0 || true).map((it) => {
        const owned = state.hugo.dino.owned.includes(it.id);
        const sea = it.season ? ` <span class="text-slate-500">${SEASONS[it.season].icon} ${SEASONS[it.season].label}</span>` : '';
        return `<div class="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2 py-1">
          <span class="w-6 text-center">${it.icon || `<span class="inline-block w-4 h-4 rounded-full align-middle" style="background:${it.swatch}"></span>`}</span>
          <span class="flex-1 min-w-0 truncate text-xs font-bold text-slate-200">${escapeHtml(it.name)}${sea}${owned ? ' <span class="text-teal-300">• acheté</span>' : ''}</span>
          <input type="number" min="0" max="99" data-shop-price="${it.id}" value="${priceOf(it)}" aria-label="Prix de ${escapeHtml(it.name)}" class="w-16 min-h-[40px] px-2 rounded-lg bg-white/5 border border-white/10 text-sm font-bold text-white text-center tabular-nums" />
          <label class="flex items-center gap-1 min-h-[40px] text-xs text-slate-300 cursor-pointer"><input type="checkbox" data-shop-visible="${it.id}" ${cfg.hidden[it.id] ? '' : 'checked'} class="w-5 h-5 accent-teal-500" /> visible</label>
        </div>`;
      }).join('');
    }
    function renderParentSettingsModal() {
      renderShopSettings();
      const pinEl = document.getElementById('kid-cfg-pin'); if (pinEl) { pinEl.value = ''; pinEl.placeholder = parentPinSet() ? '•••• • toucher pour modifier' : 'Aucun'; }
      document.getElementById('kid-cfg-star-counters-info').textContent = `Compteur actuel : ${state.hugo.stars} ⭐ • Total cumulé : ${state.hugo.totalStars} ⭐`;
      document.getElementById('kid-cfg-step1-req').value = state.hugo.step1Req;
      document.getElementById('kid-cfg-step2-req').value = state.hugo.step2Req;
      document.getElementById('kid-cfg-goal').value = state.hugo.goal;
      document.getElementById('kid-cfg-step1-reward').value = state.hugo.step1Reward;
      document.getElementById('kid-cfg-step2-reward').value = state.hugo.step2Reward;
      document.getElementById('kid-cfg-reward').value = state.hugo.reward;
      const mStarsEl = document.getElementById('kid-cfg-mission-stars');
      const fStarsEl = document.getElementById('kid-cfg-flash-stars');
      if (mStarsEl) mStarsEl.value = String(state.hugo.missionStars || 1);
      if (fStarsEl) fStarsEl.value = String(state.hugo.flashStars || 2);
      const iconSel = document.getElementById('kid-cfg-task-icon');
      iconSel.innerHTML = ROUTINE_ICONS.map(ic => `<option value="${ic}">${ic}</option>`).join('');
      const dg = document.getElementById('kid-cfg-days-group');
      dg.innerHTML = '';
      DAYS_SHORT.forEach((d, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `min-w-[34px] min-h-[32px] px-2 rounded-lg text-xs font-extrabold cursor-pointer ${cfgDraftDays.includes(idx) ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-400'}`;
        b.textContent = d;
        b.addEventListener('click', () => {
          if (cfgDraftDays.includes(idx) && cfgDraftDays.length > 1) cfgDraftDays = cfgDraftDays.filter(x => x !== idx);
          else if (!cfgDraftDays.includes(idx)) cfgDraftDays.push(idx);
          renderParentSettingsModal();
        });
        dg.appendChild(b);
      });
      const list = document.getElementById('kid-cfg-tasks-list');
      list.innerHTML = '';
      document.getElementById('kid-cfg-routines-count').textContent = `${state.hugo.routines.length} routine(s)`;
      state.hugo.routines.forEach((r) => {
        const row = document.createElement('div');
        row.className = 'rounded-xl bg-white/[0.03] border border-white/10 p-2.5 flex items-center justify-between gap-2 text-xs';
        const kindLabel = r.type === 'oneoff' ? `Ponctuelle (${r.date || ''})` : 'Récurrente';
        row.innerHTML = `<span class="font-bold text-white truncate">${escapeHtml(r.icon)} ${escapeHtml(r.text)} • ${escapeHtml(kindLabel)} (+${r.stars} ⭐)</span><button type="button" data-del-routine="${r.id}" class="text-rose-400 font-bold cursor-pointer">✕</button>`;
        list.appendChild(row);
      });
    }

    let tpMode = 'once';
    let tpDraftDays = [0];
    let tpRotationEnabled = false;
    let tpRotationOwners = ['Papa', 'Maman', 'Hugo'];
    let tpSuspendEnabled = false;
    let tpMoreOpen = false;

    function syncMoreOptionsUI() {
      const panel = document.getElementById('tp-more-options-panel');
      const btn = document.getElementById('tp-more-options-toggle');
      const chev = document.getElementById('tp-more-options-chevron');
      const rotSec = document.getElementById('tp-rotation-section');
      if (panel) panel.classList.toggle('hidden', !tpMoreOpen);
      if (btn) btn.setAttribute('aria-expanded', String(tpMoreOpen));
      if (chev) chev.style.transform = tpMoreOpen ? 'rotate(180deg)' : '';
      if (rotSec) rotSec.classList.toggle('hidden', tpMode !== 'rec');
    }

    function plannerHasHugoRotation() {
      return tpMode === 'rec' && tpRotationEnabled && Array.isArray(tpRotationOwners) && tpRotationOwners.includes('Hugo');
    }
    function plannerAllowsNoStars() {
      const curOwner = document.getElementById('tp-owner')?.value || 'Famille';
      return curOwner === 'Famille' && !plannerHasHugoRotation();
    }
    function plannerHugoInvolved() {
      const curOwner = document.getElementById('tp-owner')?.value || 'Famille';
      return plannerHasHugoRotation() || curOwner === 'Hugo' || curOwner === 'Famille';
    }
    function plannerStarValue() {
      const raw = parseInt(document.getElementById('tp-hugo-stars')?.value, 10);
      return plannerAllowsNoStars() && raw === 0 ? 0 : clampStars(raw);
    }
    function syncOwnerAndMomentPills() {
      const curOwner = document.getElementById('tp-owner')?.value || 'Famille';
      const curMoment = document.getElementById('tp-moment')?.value || 'jour';
      const starsRow = document.getElementById('tp-hugo-stars-row');
      if (starsRow) starsRow.classList.toggle('hidden', !plannerHugoInvolved());
      const starsSelect = document.getElementById('tp-hugo-stars');
      const noneOption = starsSelect?.querySelector?.('option[value="0"]');
      if (noneOption) {
        noneOption.hidden = !plannerAllowsNoStars();
        noneOption.disabled = !plannerAllowsNoStars();
      }
      if (starsSelect && !plannerAllowsNoStars() && starsSelect.value === '0') starsSelect.value = '1';

      document.querySelectorAll('#tp-owner-pills [data-tp-owner-val]').forEach((b) => {
        const active = b.dataset.tpOwnerVal === curOwner;
        b.className = `min-h-[44px] px-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition border ${active ? 'bg-amber-400 text-slate-950 border-amber-200' : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'}`;
      });
      document.querySelectorAll('#tp-moment-pills [data-tp-moment-val]').forEach((b) => {
        const active = b.dataset.tpMomentVal === curMoment;
        b.className = `min-h-[44px] px-2 rounded-xl text-xs font-extrabold cursor-pointer transition border ${active ? 'bg-teal-500 text-slate-950 border-teal-200' : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'}`;
      });
    }

    function updateTaskPlannerSummary() {
      const owner = document.getElementById('tp-owner')?.value || 'Famille';
      const momentVal = document.getElementById('tp-moment')?.value || 'jour';
      const momentLabel = momentVal === 'matin' ? 'Matin' : (momentVal === 'soir' ? 'Soir' : 'Journée');
      const starValue = plannerStarValue();
      const starBonus = plannerHugoInvolved() ? (starValue ? ` • +${starValue} ⭐` : ' • sans étoiles Hugo') : '';
      let schedText = '';
      if (tpMode === 'once') {
        const dt = document.getElementById('tp-date')?.value || todayISO();
        if (dt === todayISO()) schedText = 'Aujourd’hui';
        else {
          const p = dt.split('-');
          schedText = p.length === 3 ? `Le ${p[2]}/${p[1]}/${p[0]}` : dt;
        }
      } else {
        const kind = document.getElementById('tp-rec-kind')?.value || 'weekdays_custom';
        if (kind === 'daily') schedText = 'Tous les jours';
        else if (kind === 'weekdays_custom') {
          const dNames = tpDraftDays.slice().sort().map(i => DAYS_SHORT[i]).filter(Boolean);
          schedText = dNames.length ? dNames.join(', ') : 'Jours précis';
        } else if (kind === 'weekly_interval') {
          const w = Math.max(1, parseInt(document.getElementById('tp-week-interval')?.value, 10) || 2);
          schedText = w === 1 ? 'Toutes les semaines' : `Toutes les ${w} semaines`;
        } else if (kind === 'interval') {
          const n = Math.max(1, parseInt(document.getElementById('tp-interval-days')?.value, 10) || 2);
          schedText = n === 1 ? 'Tous les jours' : `Tous les ${n} jours`;
        } else if (kind === 'monthly') {
          const md = Math.max(1, Math.min(31, parseInt(document.getElementById('tp-month-day')?.value, 10) || 1));
          schedText = document.getElementById('tp-month-last')?.checked ? 'Le dernier jour du mois' : (md >= 29 ? `Le ${md} du mois (ou le dernier jour)` : `Le ${md} du mois`);
        }
      }
      const rotText = (tpMode === 'rec' && tpRotationEnabled && tpRotationOwners.length) ? ` • 🔄 ${tpRotationOwners.map((person) => profileLabel(person)).join('→')}` : '';
      const suspText = tpSuspendEnabled ? ' • ⏸ Suspendue' : '';
      const sumEl = document.getElementById('tp-summary-text');
      if (sumEl) sumEl.textContent = `${schedText} • ${momentLabel} • ${profileLabel(owner)}${starBonus}${rotText}${suspText}`;
    }

    function renderTaskPlannerSubUI() {
      setTimeout(() => { try { syncOwnerAndMomentPills(); updateTaskPlannerSummary(); } catch {} }, 0);
      const btnOnce = document.getElementById('tp-mode-once');
      const btnRec = document.getElementById('tp-mode-rec');
      const blockOnce = document.getElementById('tp-block-once');
      const blockRec = document.getElementById('tp-block-rec');
      const isRec = tpMode === 'rec';
      btnOnce.className = `min-h-[44px] rounded-xl font-extrabold text-xs sm:text-sm cursor-pointer transition ${!isRec ? 'bg-amber-400 text-slate-950' : 'bg-transparent text-slate-300'}`;
      btnRec.className = `min-h-[44px] rounded-xl font-extrabold text-xs sm:text-sm cursor-pointer transition ${isRec ? 'bg-amber-400 text-slate-950' : 'bg-transparent text-slate-300'}`;
      blockOnce.classList.toggle('hidden', isRec);
      blockRec.classList.toggle('hidden', !isRec);

      const kind = document.getElementById('tp-rec-kind').value;
      document.getElementById('tp-sub-weekdays').classList.toggle('hidden', kind !== 'weekdays_custom');
      document.getElementById('tp-sub-weekly-interval').classList.toggle('hidden', kind !== 'weekly_interval');
      document.getElementById('tp-sub-interval').classList.toggle('hidden', kind !== 'interval');
      document.getElementById('tp-sub-monthly').classList.toggle('hidden', kind !== 'monthly');

      const dg = document.getElementById('tp-days-group');
      dg.innerHTML = '';
      DAYS_SHORT.forEach((d, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        const active = tpDraftDays.includes(idx);
        b.className = `min-w-[44px] min-h-[34px] px-2.5 rounded-lg text-xs font-extrabold cursor-pointer ${active ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-400'}`;
        b.textContent = d;
        b.addEventListener('click', () => {
          if (tpDraftDays.includes(idx)) {
            if (tpDraftDays.length > 1) tpDraftDays = tpDraftDays.filter(x => x !== idx);
          } else {
            tpDraftDays.push(idx);
          }
          renderTaskPlannerSubUI();
        });
        dg.appendChild(b);
      });

      const rotBtn = document.getElementById('tp-rotation-toggle');
      const rotCfg = document.getElementById('tp-rotation-config');
      if (rotBtn && rotCfg) {
        rotBtn.textContent = tpRotationEnabled ? 'Activée ✓' : 'Désactivée';
        rotBtn.className = `min-h-[34px] px-3 rounded-xl text-xs font-extrabold cursor-pointer ${tpRotationEnabled ? 'bg-teal-600 text-white' : 'bg-white/10 text-slate-300'}`;
        rotCfg.classList.toggle('hidden', !tpRotationEnabled);
      }

      const rotOrderEl = document.getElementById('tp-rotation-order');
      const rotStartSel = document.getElementById('tp-rotation-start-idx');
      if (rotOrderEl) {
        rotOrderEl.innerHTML = '';
        tpRotationOwners.forEach((person, idx) => {
          const pill = document.createElement('span');
          pill.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 text-xs font-extrabold text-white';
          pill.innerHTML = `${idx + 1}. ${escapeHtml(profileLabel(person))} ${tpRotationOwners.length > 1 ? `<button type="button" data-rot-rm="${idx}" class="text-rose-300 hover:text-rose-200 ml-1 cursor-pointer">✕</button>` : ''}`;
          rotOrderEl.appendChild(pill);
        });
        rotOrderEl.querySelectorAll('[data-rot-rm]').forEach((b) => {
          b.addEventListener('click', () => {
            const rmIdx = Number(b.dataset.rotRm);
            if (tpRotationOwners.length > 1) {
              tpRotationOwners.splice(rmIdx, 1);
              renderTaskPlannerSubUI();
            }
          });
        });
      }
      if (rotStartSel) {
        const prevVal = Number(rotStartSel.value) || 0;
        rotStartSel.innerHTML = tpRotationOwners.map((person, idx) => `<option value="${idx}">${idx + 1}er : ${escapeHtml(profileLabel(person))}</option>`).join('');
        rotStartSel.value = String(Math.min(prevVal, Math.max(0, tpRotationOwners.length - 1)));
      }

      const suspBtn = document.getElementById('tp-suspend-toggle');
      const suspCfg = document.getElementById('tp-suspend-config');
      if (suspBtn && suspCfg) {
        suspBtn.textContent = tpSuspendEnabled ? 'Suspendue ⏸' : 'Active';
        suspBtn.className = `min-h-[34px] px-3 rounded-xl text-xs font-extrabold cursor-pointer ${tpSuspendEnabled ? 'bg-amber-500 text-slate-950' : 'bg-white/10 text-slate-300'}`;
        suspCfg.classList.toggle('hidden', !tpSuspendEnabled);
      }

      syncOwnerAndMomentPills();
      syncMoreOptionsUI();
      updateTaskPlannerSummary();
      refreshProfileLabels();
    }

    function splitTask(taskId, title1, title2) {
      const t1 = String(title1 || '').trim().slice(0, 80);
      const t2 = String(title2 || '').trim().slice(0, 80);
      if (!t1 || !t2) return null;
      const tasks = Array.isArray(state.tasks) ? state.tasks : [];
      const task = tasks.find((x) => x.id === taskId);
      if (!task || task.hugoRoutineId) return null;
      const isoToday = todayISO();
      const copy = JSON.parse(JSON.stringify(task));
      copy.id = `t-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      copy.title = t2;
      copy.done = false;
      copy.completions = {};
      copy.createdDate = isoToday;
      if (!copy.recurrence || copy.recurrence === 'once') copy.dueDate = isoToday;
      const idx = tasks.findIndex((x) => x.id === taskId);
      task.title = t1;
      tasks.splice(idx + 1, 0, copy);
      return copy;
    }
    function openSplitTaskModal(taskId) {
      const task = (Array.isArray(state.tasks) ? state.tasks : []).find((x) => x.id === taskId);
      if (!task) return;
      if (task.hugoRoutineId) { showToast('Les tâches de l’univers Hugo ne peuvent pas être scindées'); return; }
      document.getElementById('split-task-id').value = task.id;
      document.getElementById('split-title-1').value = task.title || '';
      document.getElementById('split-title-2').value = '';
      const planner = document.getElementById('task-planner-modal');
      if (planner) { planner.classList.add('hidden'); planner.classList.remove('flex'); }
      const m = document.getElementById('split-task-modal');
      m.classList.remove('hidden'); m.classList.add('flex');
      document.getElementById('split-title-2').focus();
    }
    function closeSplitTaskModal() {
      const m = document.getElementById('split-task-modal');
      m.classList.add('hidden'); m.classList.remove('flex');
    }
    function openTaskPlannerModal(existingTask = null, prefill = {}) {
      const modal = document.getElementById('task-planner-modal');
      const isoToday = todayISO();
      document.getElementById('tp-edit-id').value = existingTask ? existingTask.id : '';
      document.getElementById('tp-modal-title').textContent = existingTask ? 'Modifier la tâche' : 'Planifier une tâche';
      const splitBtn = document.getElementById('tp-split');
      if (splitBtn) splitBtn.classList.toggle('hidden', !existingTask);
      document.getElementById('tp-submit').textContent = existingTask ? 'Enregistrer ✓' : 'Enregistrer ✓';
      document.getElementById('tp-title').value = existingTask ? (existingTask.title || '') : (prefill.title || '');
      const initialOwner = existingTask ? (existingTask.owner || 'Famille') : (prefill.owner || 'Famille');
      document.getElementById('tp-owner').value = initialOwner;
      const rawMoment = existingTask ? existingTask.moment : prefill.moment;
      document.getElementById('tp-moment').value = (rawMoment && rawMoment !== 'auto') ? normalizeMoment(rawMoment) : 'jour';
      const starsSel = document.getElementById('tp-hugo-stars');
      if (starsSel) {
        const savedStars = existingTask?.stars;
        const initialStars = savedStars === 0 || savedStars === '0' ? 0 : (savedStars !== undefined ? clampStars(savedStars) : (initialOwner === 'Famille' ? 0 : 1));
        starsSel.value = String(initialStars);
      }

      const rec = existingTask ? (existingTask.recurrence || 'once') : 'once';
      if (rec === 'once') {
        tpMode = 'once';
        document.getElementById('tp-date').value = existingTask ? (existingTask.dueDate || existingTask.createdDate || isoToday) : (prefill.date && prefill.date >= isoToday ? prefill.date : isoToday);
        document.getElementById('tp-rec-kind').value = 'weekdays_custom';
        tpDraftDays = [todayDayIndex()];
        document.getElementById('tp-week-interval').value = '2';
        document.getElementById('tp-week-start-date').value = isoToday;
        document.getElementById('tp-interval-days').value = '2';
        document.getElementById('tp-start-date').value = isoToday;
        document.getElementById('tp-month-day').value = String(new Date().getDate());
      } else {
        tpMode = 'rec';
        document.getElementById('tp-date').value = isoToday;
        if (rec === 'daily' || rec === 'weekdays_custom' || rec === 'weekly_interval' || rec === 'interval' || rec === 'monthly') {
          document.getElementById('tp-rec-kind').value = rec;
        } else if (rec === 'weekdays') {
          document.getElementById('tp-rec-kind').value = 'weekdays_custom';
          tpDraftDays = [0,1,2,3,4];
        } else if (rec === 'weekend') {
          document.getElementById('tp-rec-kind').value = 'weekdays_custom';
          tpDraftDays = [5,6];
        } else {
          document.getElementById('tp-rec-kind').value = 'weekdays_custom';
        }
        if (rec === 'weekdays_custom') {
          tpDraftDays = Array.isArray(existingTask.days) && existingTask.days.length ? existingTask.days.slice() : [todayDayIndex()];
        } else if (rec !== 'weekdays' && rec !== 'weekend') {
          tpDraftDays = [todayDayIndex()];
        }
        document.getElementById('tp-week-interval').value = String(Math.max(1, parseInt(existingTask.intervalWeeks, 10) || 2));
        document.getElementById('tp-week-start-date').value = existingTask.startDate || isoToday;
        document.getElementById('tp-interval-days').value = String(Math.max(1, parseInt(existingTask.intervalDays, 10) || 2));
        document.getElementById('tp-start-date').value = existingTask.startDate || isoToday;
        document.getElementById('tp-month-day').value = String(Math.max(1, Math.min(31, parseInt(existingTask.monthDay, 10) || new Date().getDate())));
      }

      { const mlChk = document.getElementById('tp-month-last'); mlChk.checked = Boolean(existingTask?.monthLast); document.getElementById('tp-month-day').disabled = mlChk.checked; }
      { const sc = document.getElementById('tp-school-only'); sc.checked = existingTask ? isSchoolOnly(existingTask) : looksLikeSchool(prefill.title); delete sc.dataset.touched; }
      tpRotationEnabled = Boolean(existingTask?.rotationEnabled);
      tpRotationOwners = Array.isArray(existingTask?.rotationOwners) && existingTask.rotationOwners.length
        ? existingTask.rotationOwners.slice()
        : ['Papa', 'Maman', 'Hugo'];
      document.getElementById('tp-rotation-start-date').value = existingTask?.rotationStartDate || isoToday;

      tpSuspendEnabled = Boolean(existingTask?.suspendEnabled);
      document.getElementById('tp-suspend-from').value = existingTask?.suspendFrom || isoToday;
      document.getElementById('tp-suspend-return').value = existingTask?.suspendReturnDate || '';

      tpMoreOpen = Boolean(tpRotationEnabled || tpSuspendEnabled);

      renderTaskPlannerSubUI();
      const rotStartSel = document.getElementById('tp-rotation-start-idx');
      if (rotStartSel && existingTask) {
        rotStartSel.value = String(Math.max(0, parseInt(existingTask.rotationStartIndex, 10) || 0));
      }

      modal.classList.remove('hidden');
      modal.classList.add('flex');
      document.getElementById('tp-title').focus();
    }

    function closeTaskPlannerModal() {
      const modal = document.getElementById('task-planner-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function openTaskSuspendModal(task) {
      if (!task) return;
      const isoToday = todayISO();
      const dPlus7 = new Date();
      dPlus7.setDate(dPlus7.getDate() + 7);
      const isoPlus7 = new Date(dPlus7.getTime() - dPlus7.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      document.getElementById('ts-task-id').value = task.id;
      document.getElementById('ts-task-name').textContent = `${task.title} (${profileLabel(task.owner || 'Famille')})`;
      document.getElementById('ts-from').value = task.suspendFrom || isoToday;
      document.getElementById('ts-return').value = task.suspendReturnDate || isoPlus7;
      const modal = document.getElementById('task-suspend-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function closeTaskSuspendModal() {
      const modal = document.getElementById('task-suspend-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function toggleTaskCheck(t, e) {
      const isoToday = todayISO();
      if (getEffectiveTaskOwner(t, isoToday) === 'Hugo' || hasFamilyHugoStars(t, isoToday)) toggleHugoTaskDone(t, !t.done, e);
      else if (getTaskCompletions(t)[isoToday] || getAdvanceThisWeek(t, isoToday)) showToast('✓ Déjà fait pour cette semaine');
      else { pushUndoSnapshot(); t.done = !t.done; saveState(); renderDashboard(); renderAllTasksPage(); }
    }
    function renderTasksDash() {
      const root = document.getElementById('tasks-dash');
      if (!root) return;
      const isoToday = todayISO(); const dayIdx = todayDayIndex();
      const momentOrder = { matin: 0, jour: 1, soir: 2 };
      const momentLabels = { matin: 'Matin', jour: 'Journée', soir: 'Soir' };
      const list = getHomeTasks(isoToday, dayIdx); // même liste que la page Aujourd’hui
      const isDone = (t) => isTaskDoneForHome(t, isoToday);
      const late = list.filter((t) => !isDone(t) && isTaskOverdue(t, isoToday));
      const done = list.filter(isDone).length;
      const rank = (t) => (isDone(t) ? 2 : (isTaskOverdue(t, isoToday) ? 0 : 1)) * 10 + (momentOrder[normalizeMoment(t.moment)] ?? 1);
      const owners = ['Famille', 'Papa', 'Maman', 'Hugo'];
      list.forEach((t) => { const o = getEffectiveTaskOwner(t, isoToday); if (!owners.includes(o)) owners.push(o); });
      const people = owners.map((o) => {
        const mine = list.filter((t) => getEffectiveTaskOwner(t, isoToday) === o).sort((a, b) => rank(a) - rank(b));
        const rows = mine.map((t) => `<button type="button" class="tk-task${isDone(t) ? ' tk-done' : ''}${!isDone(t) && isTaskOverdue(t, isoToday) ? ' tk-late' : ''}" data-tk-check="${escapeHtml(String(t.id))}" aria-pressed="${isDone(t)}"><i>✓</i><span>${escapeHtml(t.title)}</span>${o === 'Hugo' || hasFamilyHugoStars(t, isoToday) ? `<em class="tk-stars">+${getHugoTaskStars(t, isoToday)} ⭐</em>` : ''}<small>${!isDone(t) && isTaskOverdue(t, isoToday) ? 'En retard' : momentLabels[normalizeMoment(t.moment)] || 'Journée'}</small></button>`).join('');
        return `<div class="panel-card tk-person"><div class="pd-head"><h3><span class="tk-name ${badgeClass(o)}" style="${badgeStyle(o)}">${escapeHtml(profileLabel(o))}</span></h3><b>${mine.filter(isDone).length}/${mine.length}</b></div><div class="tk-tasks custom-scroll">${rows || '<p class="pd-empty">Rien aujourd’hui.</p>'}</div></div>`;
      }).join('');
      const donut = pdDonut([['Faites', done, '#14b8a6'], ['À faire', list.length - done - late.length, '#64748b'], ['En retard', late.length, '#fb7185']], list.length ? `${Math.round((done / list.length) * 100)}%` : '—', 'Avancement de la journée');
      const lateBody = late.length
        ? `<div class="pd-list">${late.map((t) => `<p><b>${escapeHtml(t.title)}</b> · ${escapeHtml(profileLabel(getEffectiveTaskOwner(t, isoToday)))}</p>`).join('')}</div><div class="tk-bulk"><button type="button" data-tk-bulk="today">→ Aujourd’hui</button><button type="button" data-tk-bulk="tomorrow">→ Demain</button></div>`
        : '<p class="pd-empty">Aucun retard ✓</p>';
      root.innerHTML = `<div class="tk-people">${people}</div><div class="tk-side">
        <div class="panel-card tk-progress"><div class="pd-head"><h3>Journée</h3><b>${done}/${list.length}</b></div>${donut}</div>
        <div class="panel-card tk-overdue"><div class="pd-head"><h3>En retard · ${late.length}</h3></div>${lateBody}</div></div>`;
    }
    function renderAllTasksPage() {
      const listEl = document.getElementById('all-tasks-list');
      const countEl = document.getElementById('all-tasks-count');
      const summaryEl = document.getElementById('all-tasks-summary');
      const bulkEl = document.getElementById('all-tasks-bulk-actions');
      if (!listEl || !countEl) return;
      renderTasksDash();

      const statusFilter = document.getElementById('all-tasks-filter-status')?.value || 'all';
      const ownerFilter = document.getElementById('all-tasks-filter-owner')?.value || 'all';
      const searchText = (document.getElementById('all-tasks-search')?.value || '').trim().toLowerCase();
      const sortMode = document.getElementById('all-tasks-sort')?.value || 'priority';

      const isoToday = todayISO();
      const dayIdx = todayDayIndex();
      const allTasks = Array.isArray(state.tasks) ? state.tasks : [];

      const overdueCount = allTasks.filter(t => isTaskOverdue(t, isoToday)).length;
      const todayCount = allTasks.filter(t => isTaskScheduledToday(t, dayIdx, isoToday)).length;
      const futureCount = allTasks.filter(t => isTaskFuture(t, isoToday)).length;
      const recurringCount = allTasks.filter(t => isTaskRecurring(t)).length;
      const doneCount = allTasks.filter(t => t.done).length;

      if (summaryEl) {
        summaryEl.innerHTML = `<span>Total <strong>${allTasks.length}</strong></span><span>En retard <strong class="${overdueCount ? 'text-rose-300' : ''}">${overdueCount}</strong></span><span>Aujourd’hui <strong>${todayCount}</strong></span><span>À venir <strong>${futureCount}</strong></span><span>Récurrentes <strong>${recurringCount}</strong></span><span>Terminées <strong>${doneCount}</strong></span>`;
      }
      if (bulkEl) bulkEl.classList.toggle('hidden', overdueCount === 0);

      const filtered = allTasks.filter((t) => {
        const effOwner = getEffectiveTaskOwner(t, isoToday);
        if (ownerFilter !== 'all' && effOwner !== ownerFilter) return false;
        if (searchText && !(t.title || '').toLowerCase().includes(searchText)) return false;
        if (statusFilter === 'overdue') return isTaskOverdue(t, isoToday);
        if (statusFilter === 'today') return isTaskScheduledToday(t, dayIdx, isoToday);
        if (statusFilter === 'future') return isTaskFuture(t, isoToday);
        if (statusFilter === 'recurring') return isTaskRecurring(t);
        if (statusFilter === 'done') return Boolean(t.done);
        return true;
      });

      const momentOrder = { matin: 0, jour: 1, soir: 2 };
      const sorted = filtered.slice().sort((a, b) => {
        if (sortMode === 'moment') {
          const dm = (momentOrder[normalizeMoment(a.moment)] ?? 1) - (momentOrder[normalizeMoment(b.moment)] ?? 1);
          if (dm !== 0) return dm;
        } else if (sortMode === 'owner') {
          const doCmp = getEffectiveTaskOwner(a, isoToday).localeCompare(getEffectiveTaskOwner(b, isoToday), 'fr');
          if (doCmp !== 0) return doCmp;
        }
        const rank = (x) => (isTaskOverdue(x, isoToday) ? 0 : (!x.done && isTaskScheduledToday(x, dayIdx, isoToday) ? 1 : (!x.done ? 2 : 3)));
        return rank(a) - rank(b);
      });

      countEl.textContent = `${sorted.length} tâche${sorted.length > 1 ? 's' : ''}`;
      listEl.innerHTML = '';

      if (!sorted.length) {
        listEl.innerHTML = '<div class="rounded-2xl bg-white/[0.03] border border-white/10 p-6 text-center text-xs font-bold text-slate-400">Aucune tâche ne correspond aux filtres sélectionnés.</div>';
        return;
      }

      sorted.forEach((t) => {
        const overdue = isTaskOverdue(t, isoToday);
        const scheduledToday = isTaskScheduledToday(t, dayIdx, isoToday);
        const future = isTaskFuture(t, isoToday);
        const suspended = isTaskSuspendedOnDate(t, isoToday);
        const effOwner = getEffectiveTaskOwner(t, isoToday);
        const mom = normalizeMoment(t.moment);
        const momLabel = mom === 'matin' ? '🌅 Matin' : (mom === 'soir' ? '🌙 Soir' : '☀️ Journée');

        let statePill = '<span class="px-2 py-0.5 rounded-full text-[13px] font-extrabold bg-teal-500/20 text-teal-300 border border-teal-400/30">Aujourd’hui</span>';
        const onBreak = isOffForSchool(t, isoToday);
        if (onBreak) {
          statePill = '<span class="px-2 py-0.5 rounded-full text-[13px] font-extrabold bg-sky-500/20 text-sky-200 border border-sky-400/40">🏖 Pas d’école</span>';
        } else if (suspended) {
          statePill = '<span class="px-2 py-0.5 rounded-full text-[13px] font-extrabold bg-amber-500/20 text-amber-200 border border-amber-400/40">⏸ Suspendue</span>';
        } else if (t.done) {
          statePill = '<span class="px-2 py-0.5 rounded-full text-[13px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">Terminée</span>';
        } else if (overdue) {
          statePill = '<span class="px-2 py-0.5 rounded-full text-[13px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-400/40">En retard</span>';
        } else if (future || !scheduledToday) {
          statePill = '<span class="px-2 py-0.5 rounded-full text-[13px] font-extrabold bg-amber-500/20 text-amber-200 border border-amber-400/30">À venir</span>';
        }

        const row = document.createElement('div');
        row.className = `rounded-2xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${overdue ? 'bg-rose-950/20 border-rose-400/35' : 'bg-white/[0.03] border-white/10'} ${t.done ? 'opacity-65' : ''}`;

        const left = document.createElement('div');
        left.className = 'flex items-start sm:items-center gap-2.5 min-w-0 flex-1';

        const chk = document.createElement('button');
        chk.type = 'button';
        chk.className = `w-9 h-9 mt-0.5 sm:mt-0 rounded-full border shrink-0 flex items-center justify-center text-xs font-bold cursor-pointer ${t.done ? 'bg-teal-600 border-teal-500 text-white' : 'border-white/30 text-transparent hover:border-white/60'}`;
        chk.textContent = '✓';
        chk.addEventListener('click', (e) => toggleTaskCheck(t, e));

        const body = document.createElement('div');
        body.className = 'min-w-0 flex-1 space-y-1';

        const topLine = document.createElement('div');
        topLine.className = 'flex items-center gap-1.5 flex-wrap';
        const ownerBadge = document.createElement('span');
        ownerBadge.className = `px-2 py-0.5 rounded text-[13px] font-bold ${badgeClass(effOwner)}`;
        ownerBadge.style.cssText = badgeStyle(effOwner);
        ownerBadge.textContent = profileLabel(effOwner);
        const titleSpan = document.createElement('span');
        titleSpan.className = `text-sm font-extrabold ${t.done ? 'line-through text-slate-400' : 'text-white'}`;
        titleSpan.textContent = t.title;
        topLine.append(ownerBadge, titleSpan);
        if (t.ownerOverrides && t.ownerOverrides[isoToday]) {
          const ovPill = document.createElement('span');
          ovPill.className = 'px-2 py-0.5 rounded-full text-[13px] font-extrabold bg-sky-500/20 text-sky-200 border border-sky-400/40';
          ovPill.textContent = `↔ Aujourd’hui seulement (habituel : ${profileLabel(t.owner || 'Famille')})`;
          topLine.appendChild(ovPill);
        }
        if (effOwner === 'Hugo' || hasFamilyHugoStars(t, isoToday)) {
          const sBadge = document.createElement('span');
          sBadge.className = 'px-2 py-0.5 rounded-full text-[13px] font-black bg-amber-400/20 text-amber-300 border border-amber-400/30';
          sBadge.textContent = `+${getHugoTaskStars(t, isoToday)} ⭐`;
          topLine.appendChild(sBadge);
        }

        const metaLine = document.createElement('div');
        metaLine.className = 'flex items-center gap-2 flex-wrap text-[13px] font-semibold text-slate-400';
        metaLine.innerHTML = `${statePill}<span>${escapeHtml(momLabel)}</span><span>•</span><span>${escapeHtml(describeTaskSchedule(t))}</span>`;

        body.append(topLine, metaLine);
        left.append(chk, body);

        const actions = document.createElement('div');
        actions.className = 'flex items-center gap-1.5 shrink-0 self-end sm:self-center flex-wrap';

        if (overdue) {
          const catchBtn = document.createElement('button');
          catchBtn.type = 'button';
          catchBtn.className = 'min-h-[32px] px-2.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer';
          catchBtn.textContent = 'Aujourd’hui';
          catchBtn.addEventListener('click', () => {
            pushUndoSnapshot();
            t.dueDate = todayISO();
            t.createdDate = todayISO();
            saveState();
            renderDashboard();
            renderAllTasksPage();
            showToast('Tâche reportée à aujourd’hui');
          });
          actions.appendChild(catchBtn);
        }

        if (!suspended) {
          const raBtn = document.createElement('button');
          raBtn.type = 'button';
          raBtn.className = 'min-h-[44px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer text-sky-200';
          raBtn.textContent = '↔ Réattribuer';
          raBtn.title = 'Changer le responsable pour aujourd’hui seulement';
          raBtn.addEventListener('click', () => openReassign(t.id));
          actions.appendChild(raBtn);
        }
        const suspBtn = document.createElement('button');
        suspBtn.type = 'button';
        suspBtn.className = `min-h-[32px] px-2.5 rounded-lg text-xs font-bold cursor-pointer ${suspended ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40' : 'bg-white/10 hover:bg-white/20 text-slate-200'}`;
        suspBtn.textContent = suspended ? 'Reprendre' : 'Suspendre';
        suspBtn.addEventListener('click', () => {
          if (suspended) {
            pushUndoSnapshot();
            t.suspendEnabled = false;
            saveState();
            renderDashboard();
            renderAllTasksPage();
            renderKidSpace();
            showToast('Suspension levée');
          } else {
            openTaskSuspendModal(t);
          }
        });
        if (!onBreak) actions.appendChild(suspBtn);

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-amber-300 cursor-pointer';
        editBtn.textContent = 'Modifier';
        editBtn.addEventListener('click', () => openTaskPlannerModal(t));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-rose-950 text-xs font-bold text-slate-400 hover:text-rose-300 cursor-pointer';
        delBtn.textContent = 'Supprimer';
        delBtn.addEventListener('click', () => requestDeleteTask(t));

        actions.append(editBtn, delBtn);
        row.append(left, actions);
        listEl.appendChild(row);
      });
    }

    function resolveEffectiveThemeMode() {
      const mode = state.themeMode || 'dark';
      if (mode === 'light' || mode === 'dark') return mode;
      const startH = Math.max(0, Math.min(23, Number(state.nightStartHour ?? 0)));
      const endH = Math.max(0, Math.min(23, Number(state.nightEndHour ?? 7)));
      const h = new Date().getHours();
      if (startH === endH) return 'dark';
      if (startH < endH) return (h >= startH && h < endH) ? 'dark' : 'light';
      return (h >= startH || h < endH) ? 'dark' : 'light';
    }

    function applyThemeAndPrefs() {
      const effective = resolveEffectiveThemeMode();
      document.documentElement.setAttribute('data-theme', effective);
      const mode = state.themeMode || 'dark';
      const lbl = document.getElementById('theme-btn-label');
      if (lbl) {
        if (mode === 'dark') lbl.textContent = '🌙 Nuit';
        else if (mode === 'light') lbl.textContent = '☀️ Jour';
        else lbl.textContent = `🌓 Auto (${effective === 'dark' ? 'Nuit' : 'Jour'})`;
      }
      syncSsSettingsUI();
      document.getElementById('cfg-vacation').value = state.vacationMode || 'auto';
      document.body.classList.toggle('night-dim', Boolean(state.nightDim) && isNightWindow());
      const wlStatus = document.getElementById('wakelock-status-text');
      const wlBtn = document.getElementById('btn-toggle-wakelock');
      if (wlStatus) {
        wlStatus.textContent = state.wakeLockEnabled ? 'Actif le jour ; la nuit, la tablette peut s’éteindre' : 'Désactivé (veille libre)';
        wlStatus.className = `text-xs font-bold ${state.wakeLockEnabled ? 'text-emerald-400' : 'text-slate-400'}`;
      }
      if (wlBtn) {
        wlBtn.textContent = state.wakeLockEnabled ? 'Actif ✓' : 'Désactivé';
        wlBtn.className = `min-h-[44px] px-4 rounded-xl text-xs font-extrabold cursor-pointer ${state.wakeLockEnabled ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-slate-300'}`;
      }
      const startH = Math.max(0, Math.min(23, Number(state.nightStartHour ?? 0)));
      const endH = Math.max(0, Math.min(23, Number(state.nightEndHour ?? 7)));
      const sInp = document.getElementById('cfg-night-start');
      const eInp = document.getElementById('cfg-night-end');
      const sumEl = document.getElementById('night-window-summary');
      const prevEl = document.getElementById('auto-mode-preview');
      if (sInp && document.activeElement !== sInp) sInp.value = String(startH);
      if (eInp && document.activeElement !== eInp) eInp.value = String(endH);
      if (sumEl) sumEl.textContent = `Actif de ${String(startH).padStart(2, '0')}h à ${String(endH).padStart(2, '0')}h`;
      if (prevEl) prevEl.textContent = `Mode actif : ${effective === 'dark' ? 'Nuit' : 'Jour'} (${mode === 'auto' ? 'Auto' : 'Manuel'})`;
      const sndLbl = document.getElementById('kid-sound-status-label');
      const sndBtn = document.getElementById('btn-kid-sound-toggle');
      if (sndLbl) sndLbl.textContent = state.hugo?.soundEnabled ? 'Activés' : ' coupés';
      if (sndBtn) sndBtn.textContent = state.hugo?.soundEnabled ? '🔊 Son' : '🔇 Muet';
    }

    function renderAll() {
      schoolMode = state.vacationMode || 'auto';
      syncHugoTasksBidirectional('both');
      applyThemeAndPrefs();
      applyComfortPrefs();
      renderNavigation();
      renderDashboard();
      renderAllTasksPage();
      renderMealsAndGroceries();
      renderAgenda();
      renderAgendaMonth();
      renderStock();
      renderTimers();
      renderKidSpace();
      syncFamilyChallenge();
      syncUndoButton();
      refreshProfileLabels();
      const mobiliteModal = document.getElementById('mobilite-page-modal');
      if (mobiliteModal && !mobiliteModal.classList.contains('hidden')) renderMobilitePage();
    }

    // ---------- Veille ----------
    let lastActivityAt = Date.now();
    let ssTimerInt = null, ssMoveInt = null;
    function isNightWindow() {
      const startH = Math.max(0, Math.min(23, Number(state.nightStartHour ?? 0)));
      const endH = Math.max(0, Math.min(23, Number(state.nightEndHour ?? 7)));
      const h = new Date().getHours();
      if (startH === endH) return true;
      if (startH < endH) return h >= startH && h < endH;
      return h >= startH || h < endH;
    }
    function isScreensaverOpen() {
      const ss = document.getElementById('screensaver-overlay');
      return Boolean(ss) && !ss.classList.contains('hidden');
    }
    function renderScreensaver() {
      const now = new Date();
      document.getElementById('ss-clock').textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      document.getElementById('ss-date').textContent = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
      const level = { low: 0.22, mid: 0.5, high: 0.85 }[state.ssBrightness] ?? 0.5;
      document.getElementById('ss-content').style.opacity = String(isNightWindow() ? level * 0.6 : level);
      const info = document.getElementById('ss-info');
      const lines = [];
      if (state.ssInfo !== false) {
        const iso = todayISO(), dayIdx = todayDayIndex();
        const todays = state.tasks.filter(t => isTaskScheduledToday(t, dayIdx, iso));
        const left = todays.filter(t => !t.done).length;
        lines.push(todays.length ? (left ? `✓ ${left} tâche${left > 1 ? 's' : ''} à faire aujourd’hui` : '🎉 Toutes les tâches du jour sont faites') : '');
        const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const next = state.agenda.filter(e => matchesAgendaOnDate(e, iso) && (e.time || '23:59') >= hm).sort((a, b) => (a.time || '').localeCompare(b.time || ''))[0];
        if (next) lines.push(`📅 ${next.time || ''} • ${next.title}`);
        const stars = Number(state.hugo?.stars) || 0;
        if (stars > 0) lines.push(`⭐ Hugo : ${stars} / ${state.hugo.goal}`);
      }
      info.innerHTML = lines.filter(Boolean).map(l => `<div>${escapeHtml(l)}</div>`).join('');
      const tbox = document.getElementById('ss-timers');
      const chips = [];
      timerIds().forEach((id) => {
        const t = state.timers[id];
        if (t && t.running) {
          const r = timerRemaining(t);
          chips.push(`⏱ ${t.label || id.toUpperCase()} ${String(Math.floor(r / 60)).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}`);
        }
      });
      tbox.innerHTML = chips.map(c => `<span class="px-4 py-1.5 rounded-full text-amber-200 font-bold tabular-nums" style="background:rgba(251,191,36,.12);font-size:clamp(1rem,2.4vw,1.7rem);">${escapeHtml(c)}</span>`).join('');
    }
    function moveScreensaverContent() {
      const el = document.getElementById('ss-content'); if (!el) return;
      const dx = Math.round((Math.random() - 0.5) * window.innerWidth * 0.12);
      const dy = Math.round((Math.random() - 0.5) * window.innerHeight * 0.16);
      el.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    }
    function openScreensaver() {
      const ss = document.getElementById('screensaver-overlay');
      if (!ss.classList.contains('hidden')) return;
      renderScreensaver();
      ss.classList.remove('hidden');
      clearInterval(ssTimerInt); clearInterval(ssMoveInt);
      ssTimerInt = setInterval(renderScreensaver, 1000);
      ssMoveInt = setInterval(moveScreensaverContent, 60000);
    }
    function closeScreensaver() {
      const ss = document.getElementById('screensaver-overlay');
      ss.classList.add('hidden'); ss.classList.remove('flex');
      clearInterval(ssTimerInt); clearInterval(ssMoveInt); ssTimerInt = ssMoveInt = null;
      lastActivityAt = Date.now();
    }
    ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'wheel'].forEach((ev) => {
      document.addEventListener(ev, () => { lastActivityAt = Date.now(); }, { passive: true, capture: true });
    });
    setInterval(() => {
      const min = Number(state.ssDelayMin) || 0;
      if (min > 0 && !document.hidden && !isScreensaverOpen() && Date.now() - lastActivityAt >= min * 60000) openScreensaver();
    }, 5000);
    function openKidSpace() {
      document.getElementById('app-shell').classList.add('hidden');
      const ov = document.getElementById('hugo-kid-overlay');
      ov.classList.remove('hidden'); ov.classList.add('flex');
      setKidView(activeKidView);
      renderKidSpace();
    }
    function closeKidSpace() {
      const ov = document.getElementById('hugo-kid-overlay');
      ov.classList.add('hidden'); ov.classList.remove('flex');
      document.getElementById('app-shell').classList.remove('hidden');
      renderDashboard();
    }

    document.querySelectorAll('#bottom-nav [data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const map = { today: 'home', tasks: 'tasks', meals: 'meals', agenda: 'agenda', stock: 'stock', timers: 'timers', settings: 'settings', budget: 'budget', family: 'family' };
        state.activeTab = map[btn.dataset.tab] || 'home';
        saveState(); renderNavigation();
        if (state.activeTab === 'tasks') renderAllTasksPage();
        if (state.activeTab === 'family') { familyHubTab = 'bord'; renderFamilyHub(); }
      });
    });
    document.querySelectorAll('[data-jump-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.jumpTab || 'home';
        saveState(); renderNavigation();
        if (state.activeTab === 'tasks') renderAllTasksPage();
        if (state.activeTab === 'family') { familyHubTab = 'bord'; renderFamilyHub(); }
      });
    });
    document.getElementById('btn-home-add-member')?.addEventListener('click', () => {
      setTimeout(() => document.getElementById('settings-profiles')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    });

    document.getElementById('filter-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter]');
      if (!btn) return;
      currentFilter = btn.dataset.filter;
      document.querySelectorAll('#filter-pills [data-filter]').forEach((b) => b.classList.toggle('ring-2', b === btn));
      renderDashboard();
    });

    document.querySelectorAll('#moment-filter-pills [data-moment-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentMomentFilter = btn.dataset.momentFilter || 'all';
        document.querySelectorAll('#moment-filter-pills [data-moment-filter]').forEach((b) => {
          const isAct = b === btn;
          b.className = `px-2.5 py-1 rounded-lg cursor-pointer ${isAct ? 'bg-amber-400 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'}`;
        });
        renderDashboard();
      });
    });

    document.getElementById('home-overdue-badge')?.addEventListener('click', () => {
      state.activeTab = 'tasks';
      const stSel = document.getElementById('all-tasks-filter-status');
      if (stSel) stSel.value = 'overdue';
      setTasksPageView('tasks');
      saveState();
      renderNavigation();
      renderAllTasksPage();
    });

    document.getElementById('btn-open-task-modal').addEventListener('click', () => {
      openTaskPlannerModal(null, { date: todayISO() });
    });

    document.getElementById('btn-tasks-page-new')?.addEventListener('click', () => {
      openTaskPlannerModal(null, { date: todayISO() });
    });

    ['all-tasks-filter-status', 'all-tasks-filter-owner', 'all-tasks-search', 'all-tasks-sort'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(id === 'all-tasks-search' ? 'input' : 'change', renderAllTasksPage);
    });

    document.getElementById('btn-bulk-overdue-today')?.addEventListener('click', () => {
      const isoToday = todayISO();
      let moved = 0;
      pushUndoSnapshot();
      state.tasks.forEach((t) => {
        if (isTaskOverdue(t, isoToday)) {
          t.dueDate = isoToday;
          t.createdDate = isoToday;
          moved++;
        }
      });
      if (moved > 0) {
        saveState();
        renderDashboard();
        renderAllTasksPage();
        showToast(`${moved} tâche(s) reportée(s) à aujourd’hui`);
      }
    });

    document.getElementById('btn-bulk-overdue-tomorrow')?.addEventListener('click', () => {
      const isoToday = todayISO();
      const dTom = new Date();
      dTom.setDate(dTom.getDate() + 1);
      const isoTom = new Date(dTom.getTime() - dTom.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      let moved = 0;
      pushUndoSnapshot();
      state.tasks.forEach((t) => {
        if (isTaskOverdue(t, isoToday)) {
          t.dueDate = isoTom;
          t.createdDate = isoTom;
          moved++;
        }
      });
      if (moved > 0) {
        saveState();
        renderDashboard();
        renderAllTasksPage();
        showToast(`${moved} tâche(s) reportée(s) à demain`);
      }
    });

    document.querySelectorAll('[data-tp-suggest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const titleInp = document.getElementById('tp-title');
        if (titleInp) {
          titleInp.value = btn.dataset.tpSuggest || '';
          titleInp.focus();
          updateTaskPlannerSummary();
        }
      });
    });

    document.getElementById('tp-owner-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tp-owner-val]');
      if (!btn) return;
      const ownerSel = document.getElementById('tp-owner');
      const nextOwner = btn.dataset.tpOwnerVal || 'Famille';
      if (ownerSel) ownerSel.value = nextOwner;
      const starsSel = document.getElementById('tp-hugo-stars');
      if (starsSel && nextOwner === 'Famille') {
        const editId = document.getElementById('tp-edit-id').value;
        const existing = state.tasks.find((task) => task.id === editId);
        const keepStars = existing && (existing.owner || 'Famille') === 'Famille' && Number(existing.stars) > 0;
        starsSel.value = String(keepStars ? clampStars(existing.stars) : 0);
      } else if (starsSel?.value === '0') starsSel.value = '1';
      syncOwnerAndMomentPills();
      updateTaskPlannerSummary();
    });

    document.querySelectorAll('#tp-moment-pills [data-tp-moment-val]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const momentSel = document.getElementById('tp-moment');
        if (momentSel) momentSel.value = btn.dataset.tpMomentVal || 'jour';
        syncOwnerAndMomentPills();
        updateTaskPlannerSummary();
      });
    });

    document.getElementById('tp-hugo-stars')?.addEventListener('change', updateTaskPlannerSummary);

    document.querySelectorAll('[data-tp-date-shortcut]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.tpDateShortcut;
        const d = new Date();
        if (kind === 'tomorrow') d.setDate(d.getDate() + 1);
        else if (kind === 'weekend') {
          const day = d.getDay();
          const addDays = day === 6 ? 0 : (day === 0 ? 6 : (6 - day));
          d.setDate(d.getDate() + addDays);
        }
        const iso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
        const dateInp = document.getElementById('tp-date');
        if (dateInp) dateInp.value = iso;
        updateTaskPlannerSummary();
      });
    });

    document.getElementById('tp-more-options-toggle')?.addEventListener('click', () => {
      tpMoreOpen = !tpMoreOpen;
      syncMoreOptionsUI();
    });

    ['tp-date', 'tp-week-interval', 'tp-interval-days', 'tp-month-day', 'tp-rotation-start-idx', 'tp-suspend-from', 'tp-suspend-return'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', updateTaskPlannerSummary);
      document.getElementById(id)?.addEventListener('change', updateTaskPlannerSummary);
    });

    document.getElementById('tp-school-only').addEventListener('change', (e) => { e.target.dataset.touched = '1'; });
    document.getElementById('tp-title').addEventListener('input', (e) => {
      const sc = document.getElementById('tp-school-only');
      if (!sc.dataset.touched && !document.getElementById('tp-edit-id').value) sc.checked = looksLikeSchool(e.target.value);
    });
    document.getElementById('tp-close').addEventListener('click', closeTaskPlannerModal);
    document.getElementById('tp-cancel').addEventListener('click', closeTaskPlannerModal);
    document.getElementById('tp-mode-once').addEventListener('click', () => { tpMode = 'once'; renderTaskPlannerSubUI(); });
    document.getElementById('tp-mode-rec').addEventListener('click', () => { tpMode = 'rec'; renderTaskPlannerSubUI(); });
    document.getElementById('tp-rec-kind').addEventListener('change', renderTaskPlannerSubUI);
    document.getElementById('tp-select-all-days').addEventListener('click', () => { tpDraftDays = [0,1,2,3,4,5,6]; renderTaskPlannerSubUI(); });
    document.getElementById('tp-rotation-toggle')?.addEventListener('click', () => { tpRotationEnabled = !tpRotationEnabled; renderTaskPlannerSubUI(); });
    document.getElementById('tp-rot-add-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rot-add]');
      if (!btn) return;
      tpRotationOwners.push(btn.dataset.rotAdd);
      renderTaskPlannerSubUI();
    });
    document.getElementById('tp-suspend-toggle')?.addEventListener('click', () => { tpSuspendEnabled = !tpSuspendEnabled; renderTaskPlannerSubUI(); });

    document.getElementById('ts-close').addEventListener('click', closeTaskSuspendModal);
    document.getElementById('ts-cancel').addEventListener('click', closeTaskSuspendModal);
    document.getElementById('ts-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const taskId = document.getElementById('ts-task-id').value;
      const t = state.tasks.find(x => x.id === taskId);
      if (!t) { closeTaskSuspendModal(); return; }
      pushUndoSnapshot();
      t.suspendEnabled = true;
      t.suspendFrom = document.getElementById('ts-from').value || todayISO();
      t.suspendReturnDate = document.getElementById('ts-return').value || '';
      saveState();
      closeTaskSuspendModal();
      renderDashboard();
      renderAllTasksPage();
      renderKidSpace();
      showToast('⏸ Tâche mise en suspend');
    });

    document.getElementById('tp-split')?.addEventListener('click', () => {
      const id = document.getElementById('tp-edit-id').value;
      if (id) openSplitTaskModal(id);
    });
    document.getElementById('split-cancel')?.addEventListener('click', () => {
      const id = document.getElementById('split-task-id').value;
      closeSplitTaskModal();
      const task = (Array.isArray(state.tasks) ? state.tasks : []).find((x) => x.id === id);
      if (task) openTaskPlannerModal(task);
    });
    document.getElementById('split-confirm')?.addEventListener('click', () => {
      const id = document.getElementById('split-task-id').value;
      const copy = splitTask(id, document.getElementById('split-title-1').value, document.getElementById('split-title-2').value);
      if (!copy) { showToast('Vérifie les deux noms de tâches'); return; }
      saveState(); closeSplitTaskModal(); renderDashboard(); renderAllTasksPage();
      showToast('✓ Tâche scindée en 2');
    });
    document.getElementById('tp-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('tp-title').value.trim();
      if (!title) return;
      const editId = document.getElementById('tp-edit-id').value;
      const owner = document.getElementById('tp-owner').value;
      const moment = normalizeMoment(document.getElementById('tp-moment').value);
      const hugoStars = plannerStarValue();
      const isoToday = todayISO();

      let recurrence = 'once';
      let dueDate = isoToday;
      let startDate = isoToday;
      let days = undefined;
      let intervalDays = undefined;
      let intervalWeeks = undefined;
      let monthDay = undefined;
      let monthLast = undefined;

      if (tpMode === 'once') {
        recurrence = 'once';
        dueDate = document.getElementById('tp-date').value || isoToday;
      } else {
        const kind = document.getElementById('tp-rec-kind').value;
        recurrence = kind;
        if (kind === 'weekdays_custom') {
          days = tpDraftDays.length ? tpDraftDays.slice().sort() : [todayDayIndex()];
        } else if (kind === 'weekly_interval') {
          intervalWeeks = Math.max(1, parseInt(document.getElementById('tp-week-interval').value, 10) || 2);
          startDate = document.getElementById('tp-week-start-date').value || isoToday;
        } else if (kind === 'interval') {
          intervalDays = Math.max(1, parseInt(document.getElementById('tp-interval-days').value, 10) || 2);
          startDate = document.getElementById('tp-start-date').value || isoToday;
        } else if (kind === 'monthly') {
          monthDay = Math.max(1, Math.min(31, parseInt(document.getElementById('tp-month-day').value, 10) || 1));
          monthLast = document.getElementById('tp-month-last').checked || undefined;
        }
      }

      const rotStartIdx = Math.max(0, parseInt(document.getElementById('tp-rotation-start-idx')?.value, 10) || 0);
      const rotStartDate = document.getElementById('tp-rotation-start-date')?.value || startDate || isoToday;
      const suspFrom = document.getElementById('tp-suspend-from')?.value || isoToday;
      const suspReturn = document.getElementById('tp-suspend-return')?.value || '';

      pushUndoSnapshot();
      if (editId) {
        const existing = state.tasks.find(x => x.id === editId);
        if (existing) {
          const hadHugo = isHugoInvolved(existing);
          const prevDone = Boolean(existing.done);
          const prevStars = taskAwardsHugoStars(existing) ? getHugoTaskStars(existing) : 0;

          if (document.getElementById('tp-school-only').dataset.touched) existing.schoolOnly = document.getElementById('tp-school-only').checked;
          existing.title = title;
          existing.owner = owner;
          existing.moment = moment;
          existing.recurrence = recurrence;
          existing.dueDate = dueDate;
          existing.startDate = startDate;
          existing.days = days;
          existing.intervalDays = intervalDays;
          existing.intervalWeeks = intervalWeeks;
          existing.monthDay = monthDay;
          existing.monthLast = monthLast;
          existing.rotationEnabled = tpMode === 'rec' && tpRotationEnabled;
          existing.rotationOwners = tpRotationOwners.slice();
          existing.rotationStartIndex = rotStartIdx;
          existing.rotationStartDate = rotStartDate;
          existing.suspendEnabled = tpSuspendEnabled;
          existing.suspendFrom = suspFrom;
          existing.suspendReturnDate = suspReturn;
          const canHaveStars = owner === 'Hugo' || owner === 'Famille' || plannerHasHugoRotation();
          if (canHaveStars && hugoStars > 0) existing.stars = hugoStars;
          else delete existing.stars;
          const hugoNow = isHugoInvolved(existing);

          if (prevDone) {
            const newStars = taskAwardsHugoStars(existing) ? getHugoTaskStars(existing) : 0;
            if (prevStars !== newStars) addHugoStars(newStars - prevStars, 0, 0, 0);
          }
          if (hadHugo && !hugoNow) {
            if (existing.hugoRoutineId) {
              state.hugo.routines = state.hugo.routines.filter(r => r.id !== existing.hugoRoutineId);
              delete existing.hugoRoutineId;
            }
          } else if (hugoNow) {
            syncHugoTasksBidirectional('tasks');
          }
        }
      } else {
        const newTask = {
          id: `t-${Date.now()}`,
          title,
          owner,
          moment,
          stars: plannerHugoInvolved() && hugoStars > 0 ? hugoStars : undefined,
          recurrence,
          done: false,
          createdDate: dueDate || isoToday,
          dueDate,
          startDate,
          days,
          intervalDays,
          intervalWeeks,
          monthDay,
          monthLast,
          rotationEnabled: tpMode === 'rec' && tpRotationEnabled,
          rotationOwners: tpRotationOwners.slice(),
          rotationStartIndex: rotStartIdx,
          rotationStartDate: rotStartDate,
          suspendEnabled: tpSuspendEnabled,
          suspendFrom: suspFrom,
          suspendReturnDate: suspReturn,
        };
        if (document.getElementById('tp-school-only').dataset.touched) newTask.schoolOnly = document.getElementById('tp-school-only').checked;
        state.tasks.unshift(newTask);
        if (isHugoInvolved(newTask)) syncHugoTasksBidirectional('tasks');
      }

      saveState();
      closeTaskPlannerModal();
      renderDashboard();
      renderAllTasksPage();
      renderKidSpace();
      showToast(editId ? 'Tâche modifiée ✓' : 'Tâche planifiée ✓');
    });

    function tickMissionTimer() {
      if (!missionRunning) return;
      missionSec = kidRemain(missionEndAt, Math.max(0, missionSec - 1));
      if (missionSec === 0) {
        missionRunning = false;
        clearInterval(missionInt);
        missionInt = null;
        playTimerChime();
        showToast('⏱️ Temps de la mission écoulé !');
      }
      renderDashboard(); renderKidSpace();
    }
    document.getElementById('mission-btn-start').addEventListener('click', () => {
      if (missionRunning) { missionSec = kidRemain(missionEndAt, missionSec); missionEndAt = null; }
      missionRunning = !missionRunning;
      if (missionRunning) missionEndAt = Date.now() + missionSec * 1000;
      if (missionRunning && !missionInt) missionInt = setInterval(tickMissionTimer, 1000);
      else if (!missionRunning && missionInt) { clearInterval(missionInt); missionInt = null; }
      renderDashboard(); renderKidSpace();
    });
    document.getElementById('mission-btn-reset').addEventListener('click', () => {
      missionRunning = false;
      if (missionInt) { clearInterval(missionInt); missionInt = null; }
      missionSec = (getCurrentMission().min || 7) * 60;
      renderDashboard(); renderKidSpace();
    });
    document.getElementById('mission-btn-done').addEventListener('click', () => {
      openMissionCompletionModal('dashboard');
    });
    document.getElementById('mission-check').addEventListener('click', (e) => {
      document.getElementById('mission-btn-done').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: e.clientX, clientY: e.clientY }));
    });
    document.getElementById('mission-play').addEventListener('click', () => {
      document.getElementById('mission-btn-start').click();
    });
    document.getElementById('mission-next').addEventListener('click', () => {
      missionRunning = false;
      if (missionInt) { clearInterval(missionInt); missionInt = null; }
      advanceMission();
      missionSec = (getCurrentMission().min || 7) * 60;
      saveState(); renderDashboard(); renderKidSpace();
    });

    document.getElementById('kid-mission-next').addEventListener('click', () => {
      missionRunning = false;
      if (missionInt) { clearInterval(missionInt); missionInt = null; }
      advanceMission();
      missionSec = (getCurrentMission().min || 7) * 60;
      saveState(); renderDashboard(); renderKidSpace();
    });
    document.getElementById('kid-mission-reset').addEventListener('click', () => {
      missionRunning = false;
      if (missionInt) { clearInterval(missionInt); missionInt = null; }
      state.missionIndex = 0;
      { const iso = todayISO(); getAllMissions().forEach(m => { m.doneDates = (m.doneDates || []).filter(d => d !== iso); }); }
      missionSec = (getCurrentMission().min || 7) * 60;
      saveState(); renderDashboard(); renderKidSpace(); showToast('Mission réinitialisée');
    });
    document.getElementById('kid-mission-timer').addEventListener('click', () => {
      if (!missionRunning) { missionRunning = true; missionEndAt = Date.now() + missionSec * 1000; if (!missionInt) missionInt = setInterval(tickMissionTimer, 1000); renderDashboard(); renderKidSpace(); }
    });
    document.getElementById('kid-mission-pause').addEventListener('click', () => {
      if (missionRunning) { missionSec = kidRemain(missionEndAt, missionSec); missionEndAt = null; }
      missionRunning = false; if (missionInt) { clearInterval(missionInt); missionInt = null; } renderDashboard(); renderKidSpace();
    });
    document.getElementById('kid-mission-done').addEventListener('click', () => {
      openMissionCompletionModal('kid');
    });

    document.getElementById('mission-completion-confirm')?.addEventListener('click', confirmMissionCompletion);
    document.getElementById('mission-completion-cancel')?.addEventListener('click', () => closeMissionCompletionModal(true));
    document.getElementById('mission-completion-close')?.addEventListener('click', () => closeMissionCompletionModal(true));
    document.getElementById('mission-completion-participants')?.addEventListener('change', syncMissionCompletionStars);
    document.getElementById('mission-completion-modal')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) closeMissionCompletionModal(true);
    });

    document.getElementById('meal-lunch').addEventListener('input', (e) => { state.meals[todayDayIndex()].lunch = e.target.value; saveState(); });
    document.getElementById('meal-dinner').addEventListener('input', (e) => { state.meals[todayDayIndex()].dinner = e.target.value; saveState(); renderDashboard(); });
    document.getElementById('meal-tip-input')?.addEventListener('input', (e) => { state.mealTip = e.target.value; saveState(); });

    // ---------- Courses par rayon ----------
    const AISLES = ['Fruits & légumes', 'Boulangerie', 'Viandes & poissons', 'Frais', 'Surgelés', 'Épicerie salée', 'Épicerie sucrée', 'Boissons', 'Hygiène & maison', 'Divers'];
    // L'ordre des règles compte : « jus de pomme » est une boisson, « glace vanille » un surgelé
    const AISLE_WORDS = [
      [4, 'surgele|glace|frite|sorbet'],
      [7, 'eau|jus|soda|sirop|biere|vin|cidre|limonade|boisson'],
      [8, 'savon|shampoing|dentifrice|lessive|eponge|papier|essuie|couche|liquide vaisselle|sac poubelle|mouchoir|croquette|litiere|gel douche|coton'],
      [6, 'compote|confiture|sucre|chocolat|biscuit|gateau|cereale|miel|bonbon|cafe|the|pate a tartiner|farine'],
      [5, 'pates|riz|semoule|conserve|sauce|huile|vinaigre|sel|poivre|moutarde|soupe|thon|lentille|bouillon|chips|puree'],
      [3, 'lait|yaourt|yahourt|fromage|beurre|creme|oeuf|jambon|lardon|mozzarella|emmental|gruyere|pate brisee|pate feuilletee'],
      [2, 'viande|poulet|boeuf|porc|steak|saucisse|dinde|poisson|saumon|cabillaud|crevette|hache'],
      [1, 'pain|baguette|brioche|croissant|viennoiserie'],
      [0, 'pomme|banane|poire|orange|clementine|fraise|raisin|citron|tomate|carotte|salade|courgette|oignon|ail|poireau|courge|champignon|avocat|concombre|poivron|legume|fruit|patate|endive|chou|brocoli|haricot|melon|kiwi'],
    ];
    function aisleKey(text) { return singular(String(text).replace(/\s*\([^)]*\)\s*$/, '')); }
    function aisleOf(text) {
      const key = aisleKey(text);
      const chosen = state.aisles?.[key];
      if (AISLES.includes(chosen)) return AISLES.indexOf(chosen);
      const hay = ` ${key.replace(/['’]/g, ' ')} `;
      const rule = AISLE_WORDS.find(([, words]) => words.split('|').some((w) => hay.includes(` ${singular(w)} `)));
      return rule ? rule[0] : AISLES.length - 1;
    }
    const byAisle = (a, b) => Number(Boolean(a.checked)) - Number(Boolean(b.checked)) || aisleOf(a.text) - aisleOf(b.text);

    // ---------- Bibliothèque de plats ----------
    function dishList() {
      if (!Array.isArray(state.dishes)) state.dishes = [];
      state.dishes.forEach((dish) => { if (dish && !Array.isArray(dish.ingredients)) dish.ingredients = dishIngredients(dish.ingredients); });
      return state.dishes;
    }
    const plain = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').trim();
    const singular = (t) => plain(t).split(/\s+/).map((w) => w.replace(/(?<=..)[sx]$/, '')).join(' ');
    const findDish = (name) => dishList().find((d) => plain(d.name) === plain(name));
    // « lait » reconnaît « Lait demi-écrémé · Marque », mais « pommes » ne reconnaît pas « pommes de terre »
    function stockFor(ingredient) {
      const want = singular(ingredient); const today = todayISO();
      return stockList().filter((x) => {
        const have = singular(x.name.split('·')[0]);
        const next = have.slice(want.length + 1).split(' ')[0];
        const match = have === want || (have.startsWith(`${want} `) && !['de', 'a', 'au', 'aux', 'en'].includes(next) && !next.startsWith("d'"));
        return match && (!stockLimit(x) || stockLimit(x) >= today);
      });
    }
    const dishMissing = (d) => (Array.isArray(d.ingredients) ? d.ingredients : []).filter((i) => !stockFor(i).length);
    const dishUrgent = (d) => { const soon = new Set(stockSoon()); return (Array.isArray(d.ingredients) ? d.ingredients : []).filter((i) => stockFor(i).some((x) => soon.has(x))); };
    function addMissingToGroceries(dish) {
      const toAdd = (dish.ingredients.length ? dishMissing(dish) : [dish.name])
        .filter((i) => !state.groceries.some((g) => !g.checked && singular(g.text) === singular(i)));
      if (!toAdd.length) { showToast(`Rien à ajouter pour « ${dish.name} » : en stock ou déjà sur la liste`); return; }
      pushUndoSnapshot();
      toAdd.forEach((text, n) => state.groceries.unshift({ id: `g-${Date.now()}-${n}`, text, checked: false }));
      saveState(); renderDashboard(); renderMealsAndGroceries();
      showToast(`Ajouté aux courses : ${toAdd.join(', ')}`);
    }
    let editingDish = '';
    let editingDishPhoto = '';
    function updateDishPhotoPreview() {
      const box = document.getElementById('dish-photo-preview');
      if (!box) return;
      box.innerHTML = editingDishPhoto ? `<img src="${escapeHtml(editingDishPhoto)}" alt="Aperçu de la recette" />` : '';
      box.classList.toggle('hidden', !editingDishPhoto);
    }
    function renderDishes() {
      const dishes = dishList().map((d) => ({ d, urgent: dishUrgent(d) }))
        .sort((a, b) => b.urgent.length - a.urgent.length || a.d.name.localeCompare(b.d.name, 'fr'));
      document.getElementById('dish-names').innerHTML = dishes.map(({ d }) => `<option value="${escapeHtml(d.name)}"></option>`).join('');
      const btn = 'min-h-[44px] px-2 rounded-lg bg-white/10 text-xs font-extrabold text-white cursor-pointer';
      const sel = 'min-h-[44px] px-1 rounded-lg bg-[#182428] border border-white/10 text-xs font-bold text-white';
      document.getElementById('dish-list').innerHTML = dishes.length ? dishes.map(({ d, urgent }) => {
        const photo = d.photo ? `<img class="dish-photo" src="${escapeHtml(d.photo)}" alt="" />` : '';
        const steps = d.steps ? `<details class="dish-recipe-details"><summary>Voir les étapes</summary><p>${escapeHtml(d.steps)}</p></details>` : '';
        return `
        <div data-dish="${escapeHtml(d.id)}" class="rounded-2xl border p-2 space-y-1.5 ${urgent.length ? 'border-rose-400/50 bg-rose-950/20' : 'border-white/10 bg-white/[0.03]'}">
          <div class="flex items-center gap-2">${photo}<div class="min-w-0"><strong class="text-sm text-white">${escapeHtml(d.name)}</strong><div class="text-xs font-extrabold ${urgent.length ? 'text-rose-300' : 'text-teal-300'}">${urgent.length ? '⚠️ Utilise ce qui périme' : (d.ingredients.length && !dishMissing(d).length ? '✓ Tout est en stock' : '')}</div></div></div>
          <div class="flex flex-wrap gap-1.5">${d.ingredients.map((i) => `<span class="px-2 py-0.5 rounded-full text-xs font-bold ${stockFor(i).length ? 'bg-teal-500/20 text-teal-200' : 'bg-white/10 text-slate-300'}">${stockFor(i).length ? '✓ ' : ''}${escapeHtml(i)}</span>`).join('') || '<span class="text-xs text-slate-400">Sans ingrédients</span>'}</div>
          ${steps}
          <div class="flex flex-wrap items-center gap-1.5">
            <select data-day aria-label="Jour" class="${sel}">${[state.meals, state.mealsNext].map((week, w) => `<optgroup label="${w ? 'Semaine prochaine' : 'Cette semaine'}">${week.map((m, i) => `<option value="${w}-${i}" ${!w && i === todayDayIndex() ? 'selected' : ''}>${escapeHtml(m.day)}${w ? ' +1' : ''}</option>`).join('')}</optgroup>`).join('')}</select>
            <select data-slot aria-label="Repas" class="${sel}"><option value="dinner">Soir</option><option value="lunch">Midi</option></select>
            <button type="button" data-a="plan" class="${btn}">Prévoir</button>
            <button type="button" data-a="shop" class="${btn}">🛒 Manque</button>
            <button type="button" data-a="edit" class="${btn}" aria-label="Modifier">✎</button>
            <button type="button" data-a="del" class="${btn}" aria-label="Supprimer">✕</button>
          </div>
        </div>`;
      }).join('') : '<div class="text-sm text-slate-400">Ajoute vos plats habituels : ils seront proposés dans le planning.</div>';
    }
    (function setupDishes() {
      const form = document.getElementById('dish-form');
      const name = document.getElementById('dish-name');
      const ing = document.getElementById('dish-ingredients');
      const steps = document.getElementById('dish-steps');
      const photoInput = document.getElementById('dish-photo');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = name.value.trim(); if (!title) return;
        const ingredients = dishIngredients(ing.value);
        const stepText = steps.value.trim();
        let photo = editingDishPhoto;
        const file = photoInput.files && photoInput.files[0];
        if (file) {
          try { photo = await fileToPhotoDataUrl(file); }
          catch { showToast('Photo illisible'); return; }
        }
        pushUndoSnapshot();
        const d = dishList().find((x) => x.id === editingDish) || findDish(title);
        if (d) { d.name = title; d.ingredients = ingredients; d.steps = stepText; if (photo) d.photo = photo; }
        else dishList().push({ id: `d-${Date.now()}`, name: title, ingredients, steps: stepText, photo });
        editingDish = ''; editingDishPhoto = ''; form.reset(); updateDishPhotoPreview();
        saveState(); closeDishModal(); renderMealsAndGroceries(); showToast('Recette enregistrée ✓');
      });
      const modal = document.getElementById('dish-modal');
      document.getElementById('dish-add').addEventListener('click', () => {
        editingDish = ''; editingDishPhoto = ''; form.reset(); updateDishPhotoPreview(); modal.classList.remove('hidden'); name.focus();
      });
      document.getElementById('dish-cancel').addEventListener('click', closeDishModal);
      modal.addEventListener('click', (e) => { if (e.target === modal) closeDishModal(); });
      photoInput.addEventListener('change', () => {
        const file = photoInput.files && photoInput.files[0];
        if (!file) return;
        fileToPhotoDataUrl(file).then((dataUrl) => { editingDishPhoto = dataUrl; updateDishPhotoPreview(); showToast('✓ Photo prête à enregistrer'); }).catch(() => showToast('Photo illisible'));
      });
      document.getElementById('dish-list').addEventListener('click', (e) => {
        const b = e.target.closest('[data-a]'); if (!b) return;
        const box = b.closest('[data-dish]'); const d = dishList().find((x) => x.id === box.dataset.dish); if (!d) return;
        const a = b.dataset.a;
        if (a === 'shop') addMissingToGroceries(d);
        if (a === 'edit') {
          editingDish = d.id; name.value = d.name; ing.value = d.ingredients.join(', '); steps.value = d.steps || '';
          editingDishPhoto = d.photo || ''; updateDishPhotoPreview(); document.getElementById('dish-modal').classList.remove('hidden');
        }
        if (a === 'del') {
          pushUndoSnapshot(); state.dishes = dishList().filter((x) => x !== d);
          if (editingDish === d.id) { editingDish = ''; editingDishPhoto = ''; form.reset(); updateDishPhotoPreview(); }
          saveState(); renderMealsAndGroceries(); showToast('Plat supprimé (↶ pour annuler)');
        }
        if (a === 'plan') {
          const [w, i] = box.querySelector('[data-day]').value.split('-').map(Number); const week = w ? state.mealsNext : state.meals; const slot = box.querySelector('[data-slot]').value;
          pushUndoSnapshot(); week[i][slot] = d.name; mealWeekShown = w; saveState(); renderDashboard(); renderMealsAndGroceries();
          showToast(`${d.name} : prévu ${week[i].day} ${slot === 'lunch' ? 'midi' : 'soir'}${w ? ' (semaine prochaine)' : ''}`);
        }
      });
    })();

    function addMealItemToGroceries(rawText, slotLabel) {
      const cleaned = String(rawText || '').trim();
      const dish = findDish(cleaned);
      if (dish) { addMissingToGroceries(dish); return; }
      if (!cleaned || cleaned === 'Déjeuner maison' || cleaned === 'Soupe & tartines') {
        showToast(`Aucun plat précis indiqué pour ${slotLabel}`);
        return;
      }
      pushUndoSnapshot();
      state.groceries.unshift({ id: `g-${Date.now()}`, text: `${cleaned} (${slotLabel})`, checked: false });
      saveState();
      renderDashboard();
      renderMealsAndGroceries();
      showToast(`Ajouté aux courses : ${cleaned}`);
    }
    document.getElementById('btn-home-lunch-to-grocery')?.addEventListener('click', () => addMealItemToGroceries(document.getElementById('meal-lunch')?.value, 'Midi'));
    document.getElementById('btn-home-dinner-to-grocery')?.addEventListener('click', () => addMealItemToGroceries(document.getElementById('meal-dinner')?.value, 'Soir'));
    document.getElementById('meals-week-grid').addEventListener('focusin', (e) => {
      if (e.target.dataset.mealSlot === undefined) return;
      mealTarget = { w: mealWeekShown, i: Number(e.target.dataset.mealIdx), slot: e.target.dataset.mealSlot }; showMealTarget();
    });
    document.getElementById('meals-week-grid').addEventListener('input', (e) => {
      const idx = e.target.dataset.mealIdx, slot = e.target.dataset.mealSlot;
      if (idx !== undefined && slot) { shownMeals()[Number(idx)][slot] = e.target.value; saveState(); renderDashboard(); }
    });
    document.getElementById('meals-week-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-meal-to-grocery]');
      if (!btn) return;
      const idx = Number(btn.dataset.mealToGrocery);
      const m = shownMeals()[idx];
      if (!m) return;
      // Si le midi et le soir sont des plats enregistrés, on traite les deux
      const dishes = [m.lunch, m.dinner].map(findDish).filter(Boolean);
      if (dishes.length) { addMissingToGroceries({ name: dishes.map((d) => d.name).join(' + '), ingredients: [...new Set(dishes.flatMap((d) => d.ingredients.length ? d.ingredients : [d.name]))] }); return; }
      const itemText = (m.dinner && m.dinner.trim()) || (m.lunch && m.lunch.trim()) || '';
      addMealItemToGroceries(itemText, m.day);
    });
    document.getElementById('btn-reset-generic-meals')?.addEventListener('click', () => {
      pushUndoSnapshot();
      [...state.meals, ...state.mealsNext].forEach((m) => {
        if (m.lunch === 'Déjeuner maison') m.lunch = '';
        if (m.dinner === 'Soupe & tartines') m.dinner = '';
      });
      saveState();
      renderMealsAndGroceries();
      renderDashboard();
      showToast('Repas génériques nettoyés');
    });
    [0, 1].forEach((w) => document.getElementById(`meal-week-${w}`).addEventListener('click', () => { mealTarget = null; mealWeekShown = w; renderMealsAndGroceries(); }));
    document.getElementById('btn-clear-week-meals')?.addEventListener('click', () => {
      pushUndoSnapshot();
      shownMeals().forEach((m) => { m.lunch = ''; m.dinner = ''; });
      saveState();
      renderMealsAndGroceries();
      renderDashboard();
      showToast('Planning repas vidé');
    });

    function addGroceryItem(text, aisle) {
      const clean = text.trim(); if (!clean) return;
      pushUndoSnapshot();
      if (aisle && AISLES.includes(aisle)) { if (!state.aisles) state.aisles = {}; state.aisles[aisleKey(clean)] = aisle; }
      state.groceries.unshift({ id: `g-${Date.now()}`, text: clean, checked: false });
      saveState(); renderDashboard(); renderMealsAndGroceries();
    }
    function mergeGroceryItems(remote) {
      const report = { added: 0, updated: 0, skipped: 0 };
      (Array.isArray(remote) ? remote : []).slice(0, 500).forEach((it, i) => {
        const text = String(it.text || it.name || '').trim().slice(0, 120);
        if (!text) return;
        const key = aisleKey(text);
        const existing = state.groceries.find((g) => aisleKey(g.text) === key);
        const done = Boolean(it.checked || it.done);
        if (existing) {
          if (done && !existing.checked) { existing.checked = true; report.updated++; }
          else report.skipped++;
          return;
        }
        state.groceries.unshift({ id: `g-${Date.now()}-${i}`, text, checked: done });
        if (it.aisle && AISLES.includes(it.aisle)) { if (!state.aisles) state.aisles = {}; state.aisles[aisleKey(text)] = it.aisle; }
        report.added++;
      });
      return report;
    }
    document.getElementById('grocery-add-form').addEventListener('submit', (e) => { e.preventDefault(); const i = document.getElementById('grocery-add-input'); addGroceryItem(i.value, document.getElementById('grocery-add-aisle')?.value || ''); i.value = ''; });
    document.getElementById('grocery-form').addEventListener('submit', (e) => { e.preventDefault(); const i = document.getElementById('grocery-input'); addGroceryItem(i.value); i.value = ''; });
    document.getElementById('grocery-list').addEventListener('change', (e) => {
      const g = state.groceries.find((x) => x.id === e.target.dataset.aisle); if (!g) return;
      pushUndoSnapshot(); if (!state.aisles) state.aisles = {};
      state.aisles[aisleKey(g.text)] = e.target.value; saveState(); renderDashboard(); renderMealsAndGroceries();
    });
    document.getElementById('btn-send-groceries').addEventListener('click', async () => {
      const items = state.groceries.slice().sort(byAisle).map((g) => ({ id: g.id, text: g.text, aisle: AISLES[aisleOf(g.text)], checked: !!g.checked }));
      if (!items.length) { showToast('La liste de courses est vide'); return; }
      if (!state.groceryListId) state.groceryListId = `l${Date.now()}`;
      const res = await shareTextFile('courses-liste.txt', JSON.stringify({ type: 'courses-liste', id: state.groceryListId, items }));
      if (res === 'downloaded') showToast('courses-liste.txt est dans Téléchargements');
    });
    document.getElementById('grocery-import')?.addEventListener('change', async (e) => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return;
      let data; try { data = JSON.parse(await file.text()); } catch { data = null; }
      if (!data || (!Array.isArray(data.items) && !Array.isArray(data.shop))) { showToast('Ce fichier n’est pas une liste de courses.'); return; }
      let remote;
      if (data.type === 'courses-liste') remote = data.items.map((it) => ({ text: it.text, aisle: it.aisle, checked: !!it.checked }));
      else if (data.type === 'scan-courses') {
        const src = Array.isArray(data.shop) && data.shop.length ? data.shop : data.items;
        remote = src.map((it) => ({ text: it.text || it.name || (it.code ? `Produit ${it.code}` : ''), aisle: it.aisle, checked: !!(it.checked || it.done) }));
      } else { showToast('Format de liste non reconnu.'); return; }
      pushUndoSnapshot();
      const report = mergeGroceryItems(remote);
      saveState(); renderDashboard(); renderMealsAndGroceries();
      showToast(`✓ ${report.added} ajout(s) · ${report.updated} mis à jour · ${report.skipped} déjà présents`);
    });
    document.getElementById('grocery-list').addEventListener('click', (e) => {
      const t = e.target.closest('[data-toggle-grocery]'), d = e.target.closest('[data-del-grocery]');
      if (t) { const it = state.groceries.find(x => x.id === t.dataset.toggleGrocery); if (it) { it.checked = !it.checked; saveState(); renderDashboard(); renderMealsAndGroceries(); } }
      if (d) removeGroceryItem(d.dataset.delGrocery);
    });
    document.getElementById('btn-clear-checked-groceries').addEventListener('click', () => { pushUndoSnapshot(); state.groceries = state.groceries.filter(x => !x.checked); saveState(); renderDashboard(); renderMealsAndGroceries(); });

    function openQuickAgendaModal() {
      const m = document.getElementById('quick-agenda-modal');
      if (!m) return;
      document.getElementById('qa-title').value = '';
      document.getElementById('qa-date').value = todayISO();
      document.getElementById('qa-time').value = '18:30';
      document.getElementById('qa-who').value = 'Famille';
      document.getElementById('qa-category').value = 'general';
      document.getElementById('qa-recurrence').value = 'once';
      m.classList.remove('hidden');
      m.classList.add('flex');
      document.getElementById('qa-title').focus();
    }
    function closeQuickAgendaModal() {
      const m = document.getElementById('quick-agenda-modal');
      if (!m) return;
      m.classList.add('hidden');
      m.classList.remove('flex');
    }
    document.getElementById('btn-home-open-agenda-modal')?.addEventListener('click', openQuickAgendaModal);
    document.getElementById('qa-close')?.addEventListener('click', closeQuickAgendaModal);
    document.getElementById('qa-cancel')?.addEventListener('click', closeQuickAgendaModal);
    document.getElementById('qa-more-toggle')?.addEventListener('click', () => {
      const panel = document.getElementById('qa-more-panel');
      const btn = document.getElementById('qa-more-toggle');
      const chev = document.getElementById('qa-more-chevron');
      if (!panel) return;
      const nextOpen = panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !nextOpen);
      if (btn) btn.setAttribute('aria-expanded', String(nextOpen));
      if (chev) chev.style.transform = nextOpen ? 'rotate(180deg)' : '';
    });
    document.getElementById('quick-agenda-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('qa-title').value.trim();
      if (!title) return;
      pushUndoSnapshot();
      state.agenda.push({
        id: `a-${Date.now()}`,
        title,
        date: document.getElementById('qa-date').value || todayISO(),
        time: document.getElementById('qa-time').value || '18:30',
        who: document.getElementById('qa-who').value || 'Famille',
        category: document.getElementById('qa-category')?.value || 'general',
        recurrence: document.getElementById('qa-recurrence')?.value || 'once',
      });
      saveState();
      closeQuickAgendaModal();
      renderDashboard();
      renderAgenda();
      showToast('RDV ajouté à l’agenda ✓');
    });

    document.getElementById('agenda-date').value = todayISO();
    document.getElementById('agenda-filter-who')?.addEventListener('change', renderAgenda);
    document.getElementById('agenda-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('agenda-title').value.trim(); if (!title) return;
      const editId = document.getElementById('agenda-edit-id').value;
      pushUndoSnapshot();
      const payload = {
        title,
        date: document.getElementById('agenda-date').value || todayISO(),
        time: document.getElementById('agenda-time').value || '17:30',
        who: document.getElementById('agenda-who').value || 'Famille',
        category: document.getElementById('agenda-category')?.value || 'general',
        recurrence: document.getElementById('agenda-recurrence')?.value || 'once',
      };
      if (editId) {
        const existing = state.agenda.find(x => x.id === editId);
        if (existing) Object.assign(existing, payload);
        showToast('Rendez-vous modifié ✓');
      } else {
        state.agenda.push({ id: `a-${Date.now()}`, ...payload });
        showToast('Rendez-vous ajouté ✓');
      }
      saveState(); closeAgendaEntryModal(); renderDashboard(); renderAgenda(); renderAgendaMonth();
    });
    document.getElementById('agenda-all-list').addEventListener('click', (e) => {
      const ed = e.target.closest('[data-edit-agenda]');
      if (ed) {
        const ev = state.agenda.find(x => x.id === ed.dataset.editAgenda);
        if (ev) startEditAgenda(ev);
      }
    });
    document.getElementById('agenda-new-btn')?.addEventListener('click', () => { resetAgendaForm(); openAgendaEntryModal(); });
    document.getElementById('agenda-modal-close')?.addEventListener('click', closeAgendaEntryModal);
    document.getElementById('agenda-cancel-edit-btn')?.addEventListener('click', closeAgendaEntryModal);
    document.getElementById('agenda-entry-modal')?.addEventListener('click', (e) => { if (e.target.id === 'agenda-entry-modal') closeAgendaEntryModal(); });
    document.getElementById('agenda-delete-btn')?.addEventListener('click', () => {
      const editId = document.getElementById('agenda-edit-id').value;
      const ev = state.agenda.find(x => x.id === editId);
      if (!ev) return;
      if (!window.confirm(`Supprimer l'événement « ${ev.title} » ?`)) return;
      pushUndoSnapshot();
      state.agenda = state.agenda.filter(x => x.id !== editId);
      saveState(); closeAgendaEntryModal(); renderDashboard(); renderAgenda(); renderAgendaMonth(); showToast('Événement supprimé');
    });

    document.getElementById('btn-dog-walk').addEventListener('click', () => {
      pushUndoSnapshot();
      const now = new Date().toISOString();
      const by = document.getElementById('dog-walker').value;
      if (!Array.isArray(state.dog.walks)) state.dog.walks = [];
      state.dog.walks.unshift({ at: now, by });
      state.dog.lastWalkAt = now; state.dog.lastBy = by;
      saveState(); renderDashboard(); renderPetPage(); showToast(`Sortie notée (${by}) 🐾`);
    });
    document.getElementById('btn-dog-undo')?.addEventListener('click', () => {
      if (!state.dog?.lastWalkAt) return;
      pushUndoSnapshot();
      if (Array.isArray(state.dog.walks) && state.dog.walks.length) state.dog.walks.shift();
      const last = state.dog.walks && state.dog.walks[0];
      state.dog.lastWalkAt = last ? last.at : null;
      state.dog.lastBy = last ? last.by : null;
      saveState(); renderDashboard(); renderPetPage(); showToast('Sortie annulée');
    });

    document.getElementById('btn-hugo-space').addEventListener('click', openKidSpace);
    document.getElementById('btn-close-kid').addEventListener('click', closeKidSpace);
    document.querySelectorAll('.kid-view-pill').forEach((btn) => btn.addEventListener('click', () => setKidView(btn.dataset.kidView)));
    document.getElementById('kid-open-add-task-pill').addEventListener('click', openAddTaskModal);
    document.getElementById('kid-add-task-close').addEventListener('click', closeAddTaskModal);
    document.getElementById('kid-add-task-cancel').addEventListener('click', closeAddTaskModal);
    document.getElementById('kid-type-recurring').addEventListener('click', () => { quickTaskType = 'recurring'; syncQuickTaskTypeUI(); });
    document.getElementById('kid-type-oneoff').addEventListener('click', () => { quickTaskType = 'oneoff'; syncQuickTaskTypeUI(); });

    document.querySelectorAll('.kid-moment-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        kidMomentFilter = btn.dataset.kidMoment || 'now';
        renderKidSpace();
      });
    });

    document.getElementById('kid-mascot-cheer-btn')?.addEventListener('click', (e) => {
      const cheers = [
        '« Allez Hugo, tu gères comme un chef ! »',
        '« Chaque petite mission rapproche du coffre ! »',
        '« Super énergie aujourd’hui, continue ! »',
        '« Bravo pour tes efforts, on est fiers de toi ! »',
      ];
      mascotSpeechOverride = cheers[Math.floor(Math.random() * cheers.length)];
      spawnStars(e.clientX, e.clientY, 4);
      renderKidSpace();
    });

    document.getElementById('kid-quick-task-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = document.getElementById('kid-quick-title').value.trim();
      if (!text) return;
      pushUndoSnapshot();
      const icon = document.getElementById('kid-quick-icon').value || inferRoutineIcon(text);
      const moment = document.getElementById('kid-quick-moment').value || 'soir';
      const stars = clampStars(document.getElementById('kid-quick-stars').value);
      const isOneoff = quickTaskType === 'oneoff';
      const dateVal = document.getElementById('kid-quick-date').value || todayISO();
      const newR = {
        id: `r-${Date.now()}`,
        icon,
        text,
        moment,
        stars,
        type: isOneoff ? 'oneoff' : 'recurring',
        date: isOneoff ? dateVal : '',
        days: isOneoff ? [todayDayIndex()] : quickDraftDays.slice(),
        done: false,
        enabled: true,
        skippedDates: [],
      };
      state.hugo.routines.push(newR);
      ensureTaskLinkedToRoutine(newR, todayISO());
      closeAddTaskModal();
      saveState(); renderKidSpace(); renderDashboard(); renderAllTasksPage(); showToast('Tâche ajoutée pour Hugo ✓');
    });

    document.getElementById('dino-stage').addEventListener('click', dinoTap);
    document.getElementById('dino-stage').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dinoTap(); } });
    document.getElementById('dino-name').addEventListener('change', (e) => { ensureDino(); state.hugo.dino.name = (e.target.value || '').trim().slice(0, 14) || 'Rex'; saveState(); renderDinoView(); });
    document.querySelectorAll('[data-dino-cat]').forEach((b) => b.addEventListener('click', () => { dinoCat = b.dataset.dinoCat; dinoPreview = null; renderDinoItems(); }));
    document.getElementById('kid-bonus-plus').addEventListener('click', (e) => requireParent('Ajuster les étoiles d’Hugo ?', () => { pushUndoSnapshot(); addHugoStars(1, e.clientX, e.clientY, 4); saveState(); renderDashboard(); renderKidSpace(); }));
    document.getElementById('kid-bonus-minus').addEventListener('click', (e) => requireParent('Ajuster les étoiles d’Hugo ?', () => { pushUndoSnapshot(); addHugoStars(-1, 0, 0, 0); saveState(); renderDashboard(); renderKidSpace(); }));

    function tickFlash() {
      if (!flashRunning) return;
      flashSeconds = kidRemain(flashEndAt, Math.max(0, flashSeconds - 1));
      if (flashSeconds === 0) { flashRunning = false; clearInterval(flashInterval); flashInterval = null; playTimerChime(); showToast('⚡ Chrono défi éclair terminé !'); }
      renderKidSpace();
    }
    document.getElementById('kid-flash-start').addEventListener('click', () => { if (!flashRunning) { flashRunning = true; flashEndAt = Date.now() + flashSeconds * 1000; if (!flashInterval) flashInterval = setInterval(tickFlash, 1000); } });
    document.getElementById('kid-flash-pause').addEventListener('click', () => { if (flashRunning) { flashSeconds = kidRemain(flashEndAt, flashSeconds); flashEndAt = null; } flashRunning = false; if (flashInterval) { clearInterval(flashInterval); flashInterval = null; } });
    document.getElementById('kid-flash-reset').addEventListener('click', () => { flashRunning = false; if (flashInterval) { clearInterval(flashInterval); flashInterval = null; } flashSeconds = 180; renderKidSpace(); });
    document.getElementById('kid-flash-next-idea').addEventListener('click', () => { state.hugo.flashIndex = (state.hugo.flashIndex || 0) + 1; saveState(); renderKidSpace(); });
    document.getElementById('kid-flash-win').addEventListener('click', (e) => {
      pushUndoSnapshot();
      flashRunning = false; if (flashInterval) { clearInterval(flashInterval); flashInterval = null; }
      const fStars = Math.max(1, parseInt(state.hugo.flashStars, 10) || 2);
      addHugoStars(fStars, e.clientX, e.clientY, 6);
      state.hugo.flashIndex = (state.hugo.flashIndex || 0) + 1; flashSeconds = 180;
      saveState(); renderDashboard(); renderKidSpace(); showToast(`Défi éclair réussi • +${fStars} ⭐ !`);
    });

    function tickSurprise() {
      if (!surpriseRunning) return;
      surpriseSeconds = kidRemain(surpriseEndAt, Math.max(0, surpriseSeconds - 1));
      if (surpriseSeconds === 0) { surpriseRunning = false; clearInterval(surpriseInterval); surpriseInterval = null; playTimerChime(); showToast('🎡 Chrono défi surprise terminé !'); }
      renderKidSpace();
    }
    document.getElementById('kid-surprise-draw').addEventListener('click', () => {
      if (wheelDrawing) return;
      const list = state.hugo.surpriseChallenges?.length ? state.hugo.surpriseChallenges : DEFAULT_SURPRISE_CHALLENGES;
      const nextIdx = Math.floor(Math.random() * list.length);
      const segCount = Math.max(1, list.length);
      const stepDeg = 360 / segCount;
      const targetCenterDeg = (nextIdx + 0.5) * stepDeg;
      const normalizedTarget = ((360 - targetCenterDeg) % 360 + 360) % 360;
      const curAngle = Number(state.hugo.wheelAngle) || 0;
      const curMod = ((curAngle % 360) + 360) % 360;
      const deltaToTarget = ((normalizedTarget - curMod) + 360) % 360;
      state.hugo.wheelAngle = curAngle + 1080 + deltaToTarget;
      wheelDrawing = true;
      if (wheelSpinTimeout) clearTimeout(wheelSpinTimeout);
      saveState();
      renderKidSpace();
      wheelSpinTimeout = setTimeout(() => {
        wheelDrawing = false;
        state.hugo.surpriseIndex = nextIdx;
        surpriseSeconds = 120;
        saveState();
        renderKidSpace();
        showToast('🎡 Nouveau défi tiré !');
      }, 2450);
    });
    document.getElementById('kid-surprise-start').addEventListener('click', () => { if (!surpriseRunning) { surpriseRunning = true; surpriseEndAt = Date.now() + surpriseSeconds * 1000; if (!surpriseInterval) surpriseInterval = setInterval(tickSurprise, 1000); renderKidSpace(); } });
    document.getElementById('kid-surprise-pause').addEventListener('click', () => {
      if (surpriseRunning) { surpriseSeconds = kidRemain(surpriseEndAt, surpriseSeconds); surpriseEndAt = null; }
      surpriseRunning = !surpriseRunning;
      if (surpriseRunning) surpriseEndAt = Date.now() + surpriseSeconds * 1000;
      if (!surpriseRunning && surpriseInterval) { clearInterval(surpriseInterval); surpriseInterval = null; }
      else if (surpriseRunning && !surpriseInterval) surpriseInterval = setInterval(tickSurprise, 1000);
      renderKidSpace();
    });
    document.getElementById('kid-surprise-reset').addEventListener('click', () => { surpriseRunning = false; if (surpriseInterval) { clearInterval(surpriseInterval); surpriseInterval = null; } surpriseSeconds = 120; renderKidSpace(); });
    document.getElementById('kid-surprise-win').addEventListener('click', (e) => { pushUndoSnapshot(); addHugoStars(1, e.clientX, e.clientY, 5); saveState(); renderDashboard(); renderKidSpace(); showToast('Défi gagné • +1 ⭐ !'); });
    document.getElementById('kid-wheel-add-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = document.getElementById('kid-wheel-new-input');
      const txt = inp.value.trim(); if (!txt) return;
      pushUndoSnapshot();
      state.hugo.surpriseChallenges.push(txt);
      state.hugo.surpriseIndex = state.hugo.surpriseChallenges.length - 1;
      inp.value = ''; saveState(); renderKidSpace(); showToast('Défi ajouté à la roue ✓');
    });
    document.getElementById('kid-surprise-candidates').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-wheel]'); if (!btn) return;
      const idx = Number(btn.dataset.delWheel);
      if (state.hugo.surpriseChallenges.length <= 1) return;
      pushUndoSnapshot();
      state.hugo.surpriseChallenges.splice(idx, 1);
      state.hugo.surpriseIndex = 0;
      saveState(); renderKidSpace();
    });

    function openChestModal() { const m = document.getElementById('kid-chest-modal'); m.classList.remove('hidden'); m.classList.add('flex'); renderKidSpace(); }
    document.getElementById('kid-chest-close').addEventListener('click', () => { const m = document.getElementById('kid-chest-modal'); m.classList.add('hidden'); m.classList.remove('flex'); });
    document.getElementById('chest-plus-star').addEventListener('click', (e) => requireParent('Ajuster les étoiles d’Hugo ?', () => { pushUndoSnapshot(); addHugoStars(1, e.clientX, e.clientY, 4); saveState(); renderDashboard(); renderKidSpace(); }));
    document.getElementById('chest-minus-star').addEventListener('click', (e) => requireParent('Ajuster les étoiles d’Hugo ?', () => { pushUndoSnapshot(); addHugoStars(-1, 0, 0, 0); saveState(); renderDashboard(); renderKidSpace(); }));
    document.getElementById('kid-claim-reward-btn').addEventListener('click', (ev) => {
      if (state.hugo.stars < state.hugo.goal) return;
      const e = { clientX: ev.clientX, clientY: ev.clientY };
      requireParent('Valider la récompense finale ?', () => {
      pushUndoSnapshot();
      const claimedReward = state.hugo.reward || 'Récompense';
      const prevGoal = state.hugo.goal;
      state.hugo.rewardHistory.push({ kind: 'final', label: claimedReward, detail: 'Récompense finale réclamée', starsLabel: `${state.hugo.stars}/${prevGoal} ⭐`, date: new Date().toLocaleDateString('fr-FR') });
      state.hugo.stars = Math.max(0, state.hugo.stars - prevGoal);
      state.hugo.step1Claimed = false;
      state.hugo.step2Claimed = false;
      spawnStars(e.clientX, e.clientY, 8);
      saveState(); renderDashboard(); renderKidSpace(); showToast(`🎁 Récompense réclamée : ${claimedReward} !`);
      }, { force: true });
    });

    document.getElementById('btn-kid-sound-toggle').addEventListener('click', () => { state.hugo.soundEnabled = !state.hugo.soundEnabled; saveState(); applyThemeAndPrefs(); });
    document.getElementById('kid-parent-settings-btn').addEventListener('click', () => requireParent('Ouvrir les réglages parents ?', () => { renderParentSettingsModal(); const m = document.getElementById('kid-parent-settings-modal'); m.classList.remove('hidden'); m.classList.add('flex'); }));
    document.getElementById('kid-parent-settings-close').addEventListener('click', () => { const m = document.getElementById('kid-parent-settings-modal'); m.classList.add('hidden'); m.classList.remove('flex'); });
    document.querySelectorAll('[data-routine-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = ROUTINE_PRESETS[btn.dataset.routinePreset];
        if (!preset) return;
        pushUndoSnapshot();
        preset.items.forEach((it, idx) => {
          const newR = {
            id: `r-${Date.now()}-${idx}`,
            icon: it.icon || '⭐',
            text: it.text,
            moment: it.moment || 'jour',
            stars: clampStars(it.stars),
            type: it.type || 'recurring',
            date: '',
            days: (it.days || [0,1,2,3,4,5,6]).slice(),
            done: false,
            enabled: true,
            skippedDates: [],
          };
          state.hugo.routines.push(newR);
          ensureTaskLinkedToRoutine(newR, todayISO());
        });
        saveState();
        renderParentSettingsModal();
        renderKidSpace();
        renderDashboard();
        renderAllTasksPage();
        showToast(`Modèle « ${preset.label} » ajouté ✓`);
      });
    });
    document.getElementById('kid-cfg-reset-current-stars').addEventListener('click', () => {
      pushUndoSnapshot();
      state.hugo.stars = 0;
      state.hugo.step1Claimed = false;
      state.hugo.step2Claimed = false;
      saveState(); renderDashboard(); renderKidSpace(); renderParentSettingsModal(); showToast('Compteur actuel remis à 0 ⭐');
    });
    document.getElementById('kid-cfg-reset-all-stars').addEventListener('click', () => {
      pushUndoSnapshot();
      state.hugo.stars = 0;
      state.hugo.totalStars = 0;
      state.hugo.step1Claimed = false;
      state.hugo.step2Claimed = false;
      saveState(); renderDashboard(); renderKidSpace(); renderParentSettingsModal(); showToast('Toutes les étoiles remises à 0 ⭐');
    });
    document.getElementById('kid-cfg-task-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const txt = document.getElementById('kid-cfg-task-text').value.trim(); if (!txt) return;
      pushUndoSnapshot();
      const newR = {
        id: `r-${Date.now()}`,
        icon: document.getElementById('kid-cfg-task-icon').value || inferRoutineIcon(txt),
        text: txt,
        moment: document.getElementById('kid-cfg-task-moment').value || 'soir',
        stars: clampStars(document.getElementById('kid-cfg-task-stars').value),
        type: 'recurring',
        date: '',
        days: cfgDraftDays.slice(),
        done: false,
        enabled: true,
        skippedDates: [],
      };
      state.hugo.routines.push(newR);
      ensureTaskLinkedToRoutine(newR, todayISO());
      document.getElementById('kid-cfg-task-text').value = '';
      saveState(); renderParentSettingsModal(); renderKidSpace(); renderDashboard(); renderAllTasksPage(); showToast('Routine ajoutée ✓');
    });
    document.getElementById('kid-cfg-tasks-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-del-routine]'); if (!b) return;
      pushUndoSnapshot();
      const rId = b.dataset.delRoutine;
      state.hugo.routines = state.hugo.routines.filter(x => x.id !== rId);
      syncHugoTasksBidirectional('routines');
      saveState(); renderParentSettingsModal(); renderKidSpace(); renderDashboard(); renderAllTasksPage();
    });
    document.getElementById('kid-cfg-save-btn').addEventListener('click', () => {
      pushUndoSnapshot();
      state.hugo.step1Req = Math.max(1, parseInt(document.getElementById('kid-cfg-step1-req').value, 10) || 5);
      state.hugo.step2Req = Math.max(state.hugo.step1Req + 1, parseInt(document.getElementById('kid-cfg-step2-req').value, 10) || 10);
      state.hugo.goal = Math.max(state.hugo.step2Req + 1, parseInt(document.getElementById('kid-cfg-goal').value, 10) || 15);
      state.hugo.step1Reward = document.getElementById('kid-cfg-step1-reward').value.trim() || '10 min de jeu libre';
      state.hugo.step2Reward = document.getElementById('kid-cfg-step2-reward').value.trim() || 'Choix du dessert du soir';
      state.hugo.reward = document.getElementById('kid-cfg-reward').value.trim() || 'Choix du film & soirée pop-corn';
      state.hugo.missionStars = clampStars(document.getElementById('kid-cfg-mission-stars')?.value);
      state.hugo.flashStars = clampStars(document.getElementById('kid-cfg-flash-stars')?.value, 2);
      saveState();
      document.getElementById('kid-parent-settings-modal').classList.add('hidden');
      document.getElementById('kid-parent-settings-modal').classList.remove('flex');
      renderDashboard(); renderKidSpace(); showToast('Réglages d’Hugo enregistrés ✓');
    });

    function timerRemaining(t) {
      if (t && t.running && t.endAt) return Math.max(0, Math.ceil((Number(t.endAt) - Date.now()) / 1000));
      return Math.max(0, Number(t?.sec) || 0);
    }
    function tickTimers() {
      let anyRunning = false;
      let finishedNow = false;
      timerIds().forEach((id) => {
        const t = state.timers[id];
        if (!t || !t.running) return;
        if (!t.endAt) t.endAt = Date.now() + (Number(t.sec) || 0) * 1000; // migration d'un ancien état sans heure de fin
        const rem = timerRemaining(t);
        t.sec = rem;
        if (rem <= 0) {
          try { closeScreensaver(); } catch {}
          const lateMs = Date.now() - Number(t.endAt);
          t.running = false;
          t.endAt = null;
          t.sec = 0;
          finishedNow = true;
          timerAlerts[id] = Date.now() + 90000;
          if (lateMs < 120000) playTimerChime();
          showToast(lateMs < 120000 ? `⏰ Chrono terminé : ${t.label || id.toUpperCase()}` : `⏰ Chrono terminé (il y a ${Math.round(lateMs / 60000)} min) : ${t.label || id.toUpperCase()}`);
        } else {
          anyRunning = true;
        }
      });
      if (anyRunning || finishedNow || Object.keys(timerAlerts).length) {
        if (finishedNow) saveState(); // l'heure de fin est déjà enregistrée : inutile de sauvegarder chaque seconde
        renderTimers();
      }
    }
    setInterval(tickTimers, 1000);
    (function setupTimersPage() {
      const root = document.getElementById('tab-timers');
      root.addEventListener('input', (e) => {
        const inp = e.target.closest('[data-timer-label]'); if (!inp) return;
        const t = state.timers[inp.dataset.timerLabel]; if (!t) return;
        t.label = inp.value; saveState(); renderTimerPill();
      });
      root.addEventListener('click', (e) => {
        const adj = e.target.closest('[data-timer-adj]');
        const tog = e.target.closest('[data-timer-toggle]');
        const rst = e.target.closest('[data-timer-reset]');
        const del = e.target.closest('[data-timer-del]');
        const pre = e.target.closest('[data-timer-preset]');
        if (pre) { const f = document.getElementById('new-timer-min'); if (f) f.value = pre.dataset.timerPreset; return; }
        if (e.target.closest('#btn-add-timer')) {
          const m = Math.max(1, Math.min(99, parseInt(document.getElementById('new-timer-min').value, 10) || 5));
          const startNow = document.getElementById('new-timer-start').checked;
          const typed = document.getElementById('new-timer-label').value.trim();
          const n = timerIds().filter(id => id.startsWith('c-')).length + 1;
          const id = `c-${Date.now()}`;
          pushUndoSnapshot();
          state.timers[id] = { sec: m * 60, baseSec: m * 60, running: startNow, endAt: startNow ? Date.now() + m * 60000 : null, label: (typed || `⏱ Chrono ${n}`).slice(0, 32) };
          saveState(); renderTimers();
          showToast(startNow ? `⏱ « ${state.timers[id].label} » lancé : ${m} min` : `⏱ Chrono ajouté : ${m} min`);
          return;
        }
        if (adj) {
          const t = state.timers[adj.dataset.timerAdj]; if (!t) return;
          const delta = Number(adj.dataset.delta) || 0;
          pushUndoSnapshot();
          const nextSec = Math.max(0, Math.min(5940, timerRemaining(t) + delta));
          t.sec = nextSec;
          if (t.running) t.endAt = Date.now() + nextSec * 1000;
          else t.baseSec = Math.max(60, nextSec || 60);
          saveState(); renderTimers(); return;
        }
        if (tog) {
          const id = tog.dataset.timerToggle; const t = state.timers[id]; if (!t) return;
          delete timerAlerts[id];
          if (!t.running && timerRemaining(t) <= 0) t.sec = t.baseSec || 300;
          if (t.running) { t.sec = timerRemaining(t); t.running = false; t.endAt = null; }
          else { t.running = true; t.endAt = Date.now() + (Number(t.sec) || 0) * 1000; }
          saveState(); renderTimers(); return;
        }
        if (rst) {
          const id = rst.dataset.timerReset; const t = state.timers[id]; if (!t) return;
          delete timerAlerts[id];
          t.running = false; t.endAt = null; t.sec = t.baseSec || 300; saveState(); renderTimers(); return;
        }
        if (del) {
          const id = del.dataset.timerDel; if (!state.timers[id]) return;
          pushUndoSnapshot(); delete state.timers[id]; delete timerAlerts[id];
          saveState(); renderTimers(); showToast('Chrono supprimé (↶ pour annuler)');
        }
      });
    })();

    document.getElementById('btn-undo-global').addEventListener('click', performUndo);
    document.getElementById('btn-undo-kid').addEventListener('click', performUndo);
    document.getElementById('btn-pet-undo')?.addEventListener('click', performUndo);
    document.getElementById('btn-cycle-theme').addEventListener('click', () => {
      const order = ['dark', 'light', 'auto'];
      const cur = state.themeMode || 'dark';
      state.themeMode = order[(order.indexOf(cur) + 1) % order.length];
      saveState();
      applyThemeAndPrefs();
      showToast(`Thème : ${state.themeMode === 'dark' ? 'Nuit' : (state.themeMode === 'light' ? 'Jour' : 'Auto')}`);
    });
    document.getElementById('btn-open-ss').addEventListener('click', openScreensaver);
    document.getElementById('screensaver-overlay').addEventListener('click', closeScreensaver);
    document.getElementById('btn-toggle-fullscreen').addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });
    function syncFullscreenLabel() {
      const lbl = document.getElementById('fullscreen-btn-label');
      if (lbl) lbl.textContent = document.fullscreenElement ? '⛶ Quitter' : '⛶ Plein écran';
    }
    document.addEventListener('fullscreenchange', syncFullscreenLabel);

    let wakeLockSentinel = null;
    async function requestScreenWakeLock() {
      if (!state.wakeLockEnabled || isNightWindow() || document.hidden || !('wakeLock' in navigator)) return;
      try {
        if (wakeLockSentinel) return;
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
      } catch {}
    }
    // La nuit, on lâche le blocage : Android peut alors éteindre l'écran selon son propre délai
    function syncNightWakeLock() { if (isNightWindow()) releaseScreenWakeLock(); else requestScreenWakeLock(); }
    setInterval(syncNightWakeLock, 30000);
    async function releaseScreenWakeLock() {
      if (!wakeLockSentinel) return;
      try { await wakeLockSentinel.release(); } catch {}
      wakeLockSentinel = null;
    }
    document.getElementById('btn-toggle-wakelock').addEventListener('click', async () => {
      state.wakeLockEnabled = !state.wakeLockEnabled;
      saveState();
      applyThemeAndPrefs();
      if (state.wakeLockEnabled) await requestScreenWakeLock();
      else await releaseScreenWakeLock();
      showToast(state.wakeLockEnabled ? 'Blocage veille activé' : 'Blocage veille désactivé');
    });
    document.getElementById('btn-save-night-window')?.addEventListener('click', () => {
      const s = Math.max(0, Math.min(23, parseInt(document.getElementById('cfg-night-start')?.value, 10) || 0));
      const e = Math.max(0, Math.min(23, parseInt(document.getElementById('cfg-night-end')?.value, 10) || 7));
      state.nightStartHour = s;
      state.nightEndHour = e;
      setTimeout(syncNightWakeLock, 0);
      saveState();
      applyThemeAndPrefs();
      showToast(`Plage nuit enregistrée (${String(s).padStart(2, '0')}h–${String(e).padStart(2, '0')}h)`);
    });
    document.getElementById('btn-settings-preview-ss')?.addEventListener('click', openScreensaver);
    document.getElementById('cfg-ss-delay').addEventListener('change', (e) => { state.ssDelayMin = parseInt(e.target.value, 10) || 0; saveState(); lastActivityAt = Date.now(); showToast(state.ssDelayMin ? `Veille après ${state.ssDelayMin} min d'inactivité` : 'Veille automatique désactivée'); });
    document.getElementById('cfg-ss-bright').addEventListener('change', (e) => { state.ssBrightness = e.target.value; saveState(); });
    document.getElementById('btn-toggle-ss-info').addEventListener('click', () => { state.ssInfo = state.ssInfo === false; saveState(); syncSsSettingsUI(); });
    function syncSsSettingsUI() {
      const d = document.getElementById('cfg-ss-delay'); if (d) d.value = String(state.ssDelayMin ?? 5);
      const b = document.getElementById('cfg-ss-bright'); if (b) b.value = state.ssBrightness || 'mid';
      const i = document.getElementById('btn-toggle-ss-info'); if (i) i.textContent = state.ssInfo === false ? 'Horloge seule' : 'Horloge + infos';
    }
    document.getElementById('cfg-vacation').addEventListener('change', (e) => { state.vacationMode = e.target.value; saveState(); renderAll(); showToast('Réglage vacances enregistré ✓'); });
    document.getElementById('btn-toggle-night-dim').addEventListener('click', () => { state.nightDim = !state.nightDim; saveState(); applyThemeAndPrefs(); });
    document.getElementById('btn-toggle-reminder-sound').addEventListener('click', () => { state.soundEnabled = !state.soundEnabled; saveState(); applyComfortPrefs(); if (state.soundEnabled) playReminderChime(true); });
    document.getElementById('btn-test-reminder-sound').addEventListener('click', () => playReminderChime(true));
    document.getElementById('cfg-text-size').addEventListener('change', (e) => { state.textSize = e.target.value; saveState(); applyComfortPrefs(); });
    document.getElementById('btn-toggle-contrast').addEventListener('click', () => { state.highContrast = !state.highContrast; saveState(); applyComfortPrefs(); });
    document.getElementById('btn-toggle-season')?.addEventListener('click', () => { state.seasonDecor = !state.seasonDecor; saveState(); applyComfortPrefs(); showToast(state.seasonDecor ? 'Ambiance saisonnière activée 🎨' : 'Ambiance saisonnière désactivée'); });
    document.getElementById('btn-toggle-app-mode')?.addEventListener('click', () => {
      state.appMode = state.appMode === 'essentiel' ? 'complet' : 'essentiel';
      saveState(); syncComfortSettingsUI(); renderNavigation();
      showToast(state.appMode === 'essentiel' ? '🎛 Mode Essentiel activé' : '🎛 Mode Complet activé');
    });
    document.querySelectorAll('[data-accent-choice]').forEach((btn) => btn.addEventListener('click', () => { state.accentColor = btn.getAttribute('data-accent-choice'); saveState(); applyComfortPrefs(); }));
    document.getElementById('btn-reset-day-tasks').addEventListener('click', () => { pushUndoSnapshot(); state.tasks.forEach(t => { t.done = false; }); state.hugo.routines.forEach(r => { r.done = false; }); saveState(); renderDashboard(); renderAllTasksPage(); renderKidSpace(); showToast('Tâches du jour réinitialisées ✓'); });
    function closeWeekOccurrences() {
      const m = document.getElementById('week-occurrences-modal');
      if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
    }
    document.getElementById('btn-week-occurrence')?.addEventListener('click', () => {
      renderWeekOccurrences();
      const m = document.getElementById('week-occurrences-modal');
      if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
    });
    document.getElementById('week-occurrences-close')?.addEventListener('click', closeWeekOccurrences);
    document.getElementById('week-occurrences-cancel')?.addEventListener('click', closeWeekOccurrences);
    document.getElementById('week-occurrences-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-occ-task]');
      if (!btn) return;
      openOccurrenceOwnerPicker(btn.dataset.occTask, btn.dataset.occDate);
    });
    document.getElementById('occurrence-owner-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-occ-owner]');
      if (!btn || !pendingOccurrence) return;
      const { taskId, occurrenceIso } = pendingOccurrence;
      closeOccurrenceOwnerPicker();
      completeOccurrenceInAdvance(taskId, occurrenceIso, btn.dataset.occOwner);
    });
    document.getElementById('occurrence-owner-cancel')?.addEventListener('click', closeOccurrenceOwnerPicker);
    document.getElementById('btn-export-json').addEventListener('click', () => downloadBackup());
    document.addEventListener('click', (e) => { if (e.target.closest('button[data-reminder-backup]')) downloadBackup(); });
    document.addEventListener('click', (e) => { const b = e.target.closest('button[data-settings-tab]'); if (b) { settingsTab = b.dataset.settingsTab; renderSettingsTabs(); } });
    document.getElementById('btn-share-backup').addEventListener('click', shareBackup);
    navigator.storage?.persist?.().catch(() => {}); // demande au navigateur de ne pas effacer les données
    document.getElementById('btn-backup-reminder').addEventListener('click', () => {
      shareBackup();
    });
    document.getElementById('btn-toggle-auto-backup').addEventListener('click', () => {
      state.autoBackup = !state.autoBackup; saveState(); renderBackupUI();
      showToast(state.autoBackup ? 'Sauvegarde automatique activée' : 'Sauvegarde automatique désactivée');
    });
    document.getElementById('btn-toggle-backup-encryption')?.addEventListener('click', () => {
      state.backupEncryption = !state.backupEncryption; saveState(); syncBackupEncryptionUI();
      showToast(state.backupEncryption ? 'Sauvegardes chiffrées activées 🔐' : 'Sauvegardes chiffrées désactivées');
    });
    document.getElementById('btn-restore-recovery')?.addEventListener('click', restoreRecovery);
    document.getElementById('btn-forget-session-pw')?.addEventListener('click', () => {
      try { sessionStorage.removeItem(SESSION_PW_KEY); } catch {}
      syncSessionPwUI(); showToast('Mot de passe oublié pour cette session');
    });
    document.getElementById('backup-password-close')?.addEventListener('click', closeBackupPasswordModal);
    document.getElementById('backup-password-cancel')?.addEventListener('click', closeBackupPasswordModal);
    document.getElementById('backup-password-ok')?.addEventListener('click', () => confirmBackupPassword());
    document.getElementById('backup-password-confirm')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') confirmBackupPassword(); });
    document.getElementById('backup-password-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter' && backupPasswordMode === 'import') confirmBackupPassword(); });
    document.getElementById('auto-backup-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-auto-backup-action]');
      if (!btn) return;
      const iso = btn.dataset.date;
      if (btn.dataset.autoBackupAction === 'restore') restoreAutoBackup(iso);
      else if (btn.dataset.autoBackupAction === 'delete') deleteAutoBackup(iso);
      else downloadAutoBackup(iso);
    });
    function closeJsonImportModal() {
      pendingJsonImport = null;
      const m = document.getElementById('json-import-modal');
      if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
    }
    document.getElementById('btn-import-json').addEventListener('click', () => {
      const inp = document.getElementById('import-json-input');
      if (inp) { inp.value = ''; inp.click(); }
    });
    function showImportSummary(rawObj, fileName) {
      if (!rawObj || typeof rawObj !== 'object' || (!Array.isArray(rawObj.tasks) && !rawObj.hugo && !rawObj.agenda)) {
        showToast('Fichier JSON non reconnu pour le tableau familial');
        return;
      }
      const normalized = normalizeImportedState(rawObj);
      pendingJsonImport = normalized;
      const sumEl = document.getElementById('json-import-summary');
      if (sumEl) {
        sumEl.innerHTML = `
              <div><strong>Fichier :</strong> ${escapeHtml(fileName)}</div>
              <div><strong>Tâches :</strong> ${normalized.tasks.length} • <strong>RDV :</strong> ${normalized.agenda.length} • <strong>Courses :</strong> ${normalized.groceries.length}</div>
              <div><strong>Stock :</strong> ${(normalized.stock || []).length} ligne(s) • <strong>Plats :</strong> ${(normalized.dishes || []).length}</div>
              <div><strong>Univers d’Hugo :</strong> ${normalized.hugo.stars}/${normalized.hugo.goal} ⭐ • ${normalized.hugo.routines.length} routine(s)</div>
            `;
      }
      const m = document.getElementById('json-import-modal');
      if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
    }
    document.getElementById('import-json-input').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const rawObj = JSON.parse(String(reader.result || ''));
          if (isEncryptedBackup(rawObj)) {
            pendingEncryptedImport = rawObj;
            pendingImportFileName = file.name;
            openBackupPasswordModal('import');
            return;
          }
          showImportSummary(rawObj, file.name);
        } catch {
          showToast('JSON invalide ou illisible');
        }
      };
      reader.readAsText(file);
    });
    document.getElementById('json-import-close')?.addEventListener('click', closeJsonImportModal);
    document.getElementById('json-import-cancel')?.addEventListener('click', closeJsonImportModal);
    document.getElementById('json-import-confirm')?.addEventListener('click', () => {
      if (!pendingJsonImport) return;
      pushUndoSnapshot();
      state = pendingJsonImport;
      closeJsonImportModal();
      saveState();
      renderOwnerControls();
      renderProfilesUI();
      renderAll();
      showToast('Sauvegarde JSON importée ✓');
    });
    (function setupFactoryResetConfirm() {
      const btn = document.getElementById('btn-factory-reset');
      const labelIdle = btn.textContent;
      let armed = false, timer = null;
      function disarm() {
        armed = false;
        if (timer) { clearTimeout(timer); timer = null; }
        btn.textContent = labelIdle;
        btn.className = 'min-h-[46px] px-4 rounded-xl bg-rose-950 text-rose-200 font-extrabold text-xs cursor-pointer';
      }
      btn.addEventListener('click', () => {
        if (!armed) {
          armed = true;
          btn.textContent = '⚠️ Toucher encore pour tout effacer';
          btn.className = 'min-h-[46px] px-4 rounded-xl bg-rose-600 text-white font-extrabold text-xs cursor-pointer';
          showToast('Toucher une 2ᵉ fois dans les 5 s pour confirmer');
          timer = setTimeout(disarm, 5000);
          return;
        }
        disarm();
        try { localStorage.setItem(STORAGE_KEY + '_BACKUP_AVANT_RESET', JSON.stringify(state)); } catch {}
        pushUndoSnapshot();
        state = structuredClone(DEFAULT_STATE);
        saveState();
        renderAll();
        showToast('Tableau réinitialisé (↶ pour annuler ; copie de sécurité conservée)');
      });
    })();

    document.addEventListener('visibilitychange', async () => {
      if (document.hidden) {
        await releaseScreenWakeLock();
      } else {
        const changed = applyDailyRolloverIfNeeded(state, todayISO());
        if (changed) saveState();
        lastActivityAt = Date.now();
        tickTimers();
        tickMissionTimer(); tickFlash(); tickSurprise();
        renderAll();
        await requestScreenWakeLock();
      }
    });

    // ---------- Stock des denrées ----------
    const PLACES = { frigo: 'Frigo', congel: 'Congélateur', placard: 'Placard' };
    const OPEN_DAYS = { frigo: 3, congel: 0, placard: 30 }; // valeurs de départ, modifiables produit par produit
    const STOCK_UNITS = ['pièce', 'paquet', 'sachet', 'boîte', 'bouteille', 'litre', 'kg'];
    let stockMode = 'in';
    let stockBy = 'place'; let stockEditId = ''; let stockMerging = false; const stockPicked = new Set();
    function stockList() { if (!Array.isArray(state.stock)) state.stock = []; return state.stock; }
    function productMemory() { if (!state.products || typeof state.products !== 'object') state.products = {}; return state.products; }
    function addDaysISO(iso, n) { const d = parseISODateLocal(iso); d.setDate(d.getDate() + n); return isoFromDate(d); }
    function stockLimit(x) {
      const opened = x.openedAt && x.openDays > 0 ? addDaysISO(x.openedAt, x.openDays) : '';
      return [x.expiry, opened].filter(Boolean).sort()[0] || '';
    }
    function stockLimitLabel(x) {
      const l = stockLimit(x); if (!l) return '';
      const n = diffDaysISO(l, todayISO());
      return n < 0 ? `date dépassée de ${-n} j` : n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : `dans ${n} j`;
    }
    function stockSoon() {
      return stockList().filter((x) => stockLimit(x) && diffDaysISO(stockLimit(x), todayISO()) <= 3)
        .sort((a, b) => stockLimit(a).localeCompare(stockLimit(b)));
    }
    function renderStockAlert() {
      const b = document.getElementById('btn-stock-alert'); const n = stockSoon().length;
      b.classList.toggle('hidden', !n); b.classList.toggle('flex', Boolean(n));
      b.textContent = `⚠️ ${n} à consommer`;
    }
    function newStockEntry(name, code, place, openDays) {
      return { id: `s-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, code, name, place, qty: 1, unit: 'pièce', expiry: '', openedAt: '', openDays };
    }
    function stockSay(msg) { document.getElementById('stock-last').textContent = msg; }
    // Un second achat rejoint le lot non daté et non ouvert ; sinon il forme un nouveau lot
    function normalizeBarcode(value) {
      return String(value || '').replace(/\D/g, '');
    }
    function isGenericStockName(name, code) {
      const label = String(name || '').trim();
      return !label || label === `Produit ${code}` || /^Produit\s+\d+$/i.test(label);
    }
    function preferredStockName(entries) {
      const labels = entries.map((x) => String(x.name || '').trim()).filter(Boolean);
      return labels.find((label) => !/^Produit\s+\d+$/i.test(label)) || labels[0] || '';
    }
    function stockAdd(name, code, place, unit) {
      const barcode = normalizeBarcode(code);
      const mem = barcode ? productMemory()[barcode] || {} : {};
      const supplied = String(name || '').trim();
      const rememberedKnown = mem.name && !isGenericStockName(mem.name, barcode) ? mem.name : '';
      const suppliedKnown = supplied && !isGenericStockName(supplied, barcode) ? supplied : '';
      const label = rememberedKnown || suppliedKnown || mem.name || supplied || (barcode ? `Produit ${barcode}` : '');
      const codeMatch = barcode ? stockList().find((x) => lotCodes(x).includes(barcode)) : null;
      const twins = stockList().filter((x) => x.name.trim().toLowerCase() === label.trim().toLowerCase());
      const same = codeMatch || twins.find((x) => x.place === (mem.place || place)) || twins[0];
      if (same) {
        if (codeMatch && isGenericStockName(same.name, barcode) && label && !isGenericStockName(label, barcode)) renameStock(same, label);
        same.qty += 1;
        if (!same.expiry && !productMemory()[productKey(same)]?.noDate) same.todo = true;
        same.codes = [...new Set([...lotCodes(same), barcode].filter(Boolean))];
        same.code = same.code || barcode;
        if (unit && (!same.unit || same.unit === 'pièce')) same.unit = unit;
        rememberCode(barcode, same); syncLinkedGroceryQuantities(same); syncStockGrocery(same, false); return same;
      }
      const p = mem.place || place || 'placard';
      const entry = newStockEntry(label, barcode, p, mem.openDays ?? OPEN_DAYS[p]);
      entry.unit = unit || mem.unit || 'pièce';
      const pm = productMemory()[productKey(entry)] || {};
      if (pm.photo) entry.photo = pm.photo;
      if (pm.unit && !unit) entry.unit = pm.unit;
      if (!productMemory()[productKey(entry)]?.noDate) entry.todo = true;
      stockList().unshift(entry); if (!isGenericStockName(label, barcode)) rememberCode(barcode, entry);
      syncLinkedGroceryQuantities(entry); syncStockGrocery(entry, false); return entry;
    }
    // Seuil d'alerte, mémorisé par produit : -1 = achat ponctuel, 0 = quand il n'y en a plus
    // Le nom est celui de la famille : plusieurs marques nommées « Eau » comptent ensemble
    const productKey = (x) => `n:${x.name.trim().toLowerCase()}`;
    function stockAlertLevel(x) { const m = productMemory(); const a = m[productKey(x)]?.alert ?? m[x.code]?.alert; return Number.isFinite(a) ? a : 0; }
    const lotCodes = (x) => [...new Set([x.code, ...(x.codes || [])].map(normalizeBarcode).filter(Boolean))];
    function associatedStockCodes(x) {
      const codes = new Set(lotCodes(x));
      const name = x.name.trim().toLowerCase();
      Object.entries(productMemory()).forEach(([key, value]) => {
        if (!key.startsWith('n:') && value?.name?.trim().toLowerCase() === name) codes.add(key);
      });
      return [...codes].filter(Boolean).sort();
    }
    function rememberCode(code, x) { if (code) productMemory()[code] = { ...productMemory()[code], name: x.name, place: x.place, openDays: x.openDays, unit: x.unit }; }
    // Réunit les lignes fermées, de même nom, même emplacement et même date
    function mergeStock(x, anyPlace) {
      const codes = lotCodes(x);
      const twins = stockList().filter((y) => {
        if (y === x) return false;
        const sharedCode = codes.some((code) => lotCodes(y).includes(code));
        const sameFamily = productKey(y) === productKey(x) && (anyPlace || y.place === x.place);
        const compatibleUnit = (y.unit === 'kg') === (x.unit === 'kg');
        return sharedCode || (sameFamily && compatibleUnit);
      });
      if (!twins.length) return x;
      const previousKeys = new Set([x, ...twins].map(productKey));
      const keep = twins[0];
      const gone = [x, ...twins.slice(1)];
      gone.forEach((y) => {
        keep.qty += y.qty; if (y.photo && !keep.photo) keep.photo = y.photo;
        keep.expiry = [keep.expiry, y.expiry].filter(Boolean).sort()[0] || '';
        if (y.openedAt && (!keep.openedAt || y.openedAt < keep.openedAt)) { keep.openedAt = y.openedAt; keep.openDays = y.openDays; }
        keep.codes = [...new Set([...lotCodes(keep), ...lotCodes(y)])]; keep.code = keep.code || y.code;
        if (y.todo) keep.todo = true;
      });
      keep.name = preferredStockName([keep, ...gone]) || keep.name.trim();
      if (keep.unit === 'pièce') {
        const unit = [keep, ...gone].map((y) => y.unit).find((value) => value && value !== 'pièce');
        if (unit) keep.unit = unit;
      }
      state.stock = stockList().filter((y) => !gone.includes(y));
      const newKey = productKey(keep);
      state.groceries.forEach((g) => {
        if (previousKeys.has(g.stockKey)) { g.stockKey = newKey; g.text = keep.name; }
      });
      const seen = new Set();
      state.groceries = state.groceries.filter((g) => {
        if (g.checked || !g.stockKey) return true;
        if (seen.has(g.stockKey)) return false;
        seen.add(g.stockKey); return true;
      });
      lotCodes(keep).forEach((c) => rememberCode(c, keep));
      syncLinkedGroceryQuantities(keep);
      return keep;
    }
    // Réunit les doublons déjà enregistrés
    function mergeDuplicates() {
      const initial = stockList().length;
      let before;
      do {
        before = stockList().length;
        stockList().slice().forEach((x) => { if (stockList().includes(x)) mergeStock(x); });
      } while (stockList().length !== before);
      if (stockList().length !== initial) saveState();
    }
    // Renommer : les codes-barres, les réglages et la liste de courses suivent le nouveau nom
    function renameStock(x, name) {
      const oldKey = productKey(x); const oldName = x.name.trim().toLowerCase();
      x.name = name.trim().slice(0, 60) || x.name;
      const newKey = productKey(x); const mem = productMemory();
      lotCodes(x).forEach((c) => rememberCode(c, x));
      if (newKey === oldKey) return;
      const kept = Object.fromEntries(Object.entries(mem[oldKey] || {}).filter(([, v]) => v !== undefined));
      mem[newKey] = { ...kept, ...mem[newKey] };
      if (!stockList().some((y) => productKey(y) === oldKey)) {
        Object.keys(mem).forEach((c) => { if (!c.startsWith('n:') && mem[c]?.name?.trim().toLowerCase() === oldName) mem[c] = { ...mem[c], name: x.name }; });
        state.groceries.forEach((g) => { if (g.stockKey === oldKey) { g.stockKey = newKey; g.text = x.name; } });
        const seen = new Set();
        state.groceries = state.groceries.filter((g) => { if (g.checked || !g.stockKey) return true; if (seen.has(g.stockKey)) return false; seen.add(g.stockKey); return true; });
      }
    }
    function mergeSelected(lines, name) {
      if (!lines.length) return null;
      const main = lines.slice().sort((a, b) => b.qty - a.qty)[0];
      lines.forEach((x) => renameStock(x, name));
      lines.forEach((x) => { x.place = main.place; });
      const kept = mergeStock(main, true);
      syncStockGrocery(kept, false);
      return kept;
    }
    function stockTotal(x) { return stockList().filter((y) => productKey(y) === productKey(x)).reduce((n, y) => n + y.qty, 0); }
    // Ajoute aux courses au seuil ; retire l'ajout automatique non coché quand le stock remonte
    function syncStockGrocery(x, mayAdd) {
      const key = productKey(x); const level = stockAlertLevel(x);
      if (level >= 0 && stockTotal(x) <= level) {
        const linked = state.groceries.some((g) => g.stockKey === key && (g.checked || g.barcode));
        if (linked || !mayAdd || state.groceries.some((g) => !g.checked && (g.stockKey === key || g.text === x.name))) return false;
        state.groceries.unshift({ id: `g-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, text: x.name, checked: false, stockKey: key });
        return true;
      }
      state.groceries = state.groceries.filter((g) => g.checked || g.stockKey !== key);
      return false;
    }
    function groceryTextKey(value) {
      return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    }
    function groceryNameMatches(a, b) {
      const left = groceryTextKey(a);
      const right = groceryTextKey(b);
      if (!left || !right) return false;
      if (left === right) return true;
      return Math.min(left.length, right.length) >= 4 && (left.includes(right) || right.includes(left));
    }
    function findGroceryForScanItem(item) {
      const code = normalizeBarcode(item.code);
      const given = groceryTextKey(item.name);
      const knownEntry = code ? stockList().find((x) => lotCodes(x).includes(code)) : null;
      const remembered = code ? productMemory()[code]?.name : '';
      const knownName = knownEntry && !isGenericStockName(knownEntry.name, code) ? knownEntry.name : (remembered || item.name);
      const keys = new Set();
      if (knownEntry) keys.add(productKey(knownEntry));
      if (knownName) keys.add(productKey({ name: knownName }));
      const candidates = state.groceries.filter((g) => {
        const barcodeMatch = code && normalizeBarcode(g.barcode) === code;
        const codeTextMatch = code && String(g.text || '').includes(code);
        const keyMatch = g.stockKey && keys.has(g.stockKey);
        const textMatch = given && groceryNameMatches(g.text, given);
        const knownTextMatch = knownName && groceryNameMatches(g.text, knownName);
        return barcodeMatch || codeTextMatch || keyMatch || textMatch || knownTextMatch;
      });
      return candidates.find((g) => !g.checked) || candidates[0] || null;
    }
    function linkGroceryToStock(grocery, entry) {
      if (!grocery || !entry) return;
      const codes = lotCodes(entry);
      grocery.checked = true;
      grocery.text = entry.name;
      grocery.stockKey = productKey(entry);
      grocery.qty = Math.max(1, Number(entry.qty) || 1);
      grocery.unit = entry.unit || 'pièce';
      if (codes[0]) grocery.barcode = codes[0];
    }
    function syncLinkedGroceryQuantities(entry) {
      if (!entry) return;
      const key = productKey(entry);
      const codes = lotCodes(entry);
      state.groceries.forEach((g) => {
        if (!g.checked) return;
        const linked = g.stockKey === key || (g.barcode && codes.includes(normalizeBarcode(g.barcode)));
        if (!linked) return;
        g.text = entry.name;
        g.stockKey = key;
        const qty = Math.max(0, Number(entry.qty) || 0);
        if (qty <= 0) {
          g.checked = false;
          g.qty = 1;
        } else {
          g.qty = qty;
        }
        g.unit = entry.unit || 'pièce';
        if (codes[0]) g.barcode = codes[0];
      });
    }
    function stockRemoveOne(entry) {
      entry.qty -= 1;
      entry.openedAt = ''; // l'unité entamée part en premier
      if (entry.qty <= 0) state.stock = stockList().filter((x) => x !== entry);
      syncLinkedGroceryQuantities(entry);
      return syncStockGrocery(entry, true);
    }
    function setStockQuantity(x, value, unit) {
      const qty = Math.max(1, Math.min(999, parseInt(value, 10) || 1));
      x.qty = qty;
      if (unit && STOCK_UNITS.includes(unit)) x.unit = unit;
      lotCodes(x).forEach((code) => rememberCode(code, x));
      syncLinkedGroceryQuantities(x);
      return x;
    }
    function removeGroceryItem(id) {
      const item = state.groceries.find((g) => g.id === id);
      if (!item) return false;
      pushUndoSnapshot();
      state.groceries = state.groceries.filter((g) => g.id !== id);
      saveState(); renderDashboard(); renderMealsAndGroceries(); renderStockDash();
      showToast(`✓ ${item.text} retiré de la liste`);
      return true;
    }
    function refreshStock() { saveState(); renderStock(); renderDashboard(); renderMealsAndGroceries(); }
    async function lookupProduct(code) {
      try {
        const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 6000);
        const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name_fr,product_name,brands`, { signal: ctl.signal });
        clearTimeout(timer);
        const p = (await r.json()).product || {};
        lookupFailedAt = 0; checkNetwork();
        const name = String(p.product_name_fr || p.product_name || '').trim();
        return name ? [name, String(p.brands || '').split(',')[0].trim()].filter(Boolean).join(' · ').slice(0, 60) : '';
      } catch { lookupFailedAt = Date.now(); checkNetwork(); return ''; }
    }
    function applyProductName(code, name) {
      const barcode = normalizeBarcode(code);
      const label = String(name || '').trim().slice(0, 60);
      if (!barcode || !label) return null;
      productMemory()[barcode] = { ...productMemory()[barcode], name: label };
      stockList().filter((x) => lotCodes(x).includes(barcode)).forEach((x) => {
        if (isGenericStockName(x.name, barcode)) renameStock(x, label);
        else rememberCode(barcode, x);
      });
      mergeDuplicates();
      const kept = stockList().find((x) => lotCodes(x).includes(barcode));
      if (kept) {
        rememberCode(barcode, kept);
        state.groceries.forEach((g) => {
          if (!g.checked && g.text === `Produit ${barcode}`) { g.text = kept.name; g.stockKey = productKey(kept); }
        });
      }
      syncLinkedGroceryQuantities(kept);
      return kept;
    }
    let stockCameraStream = null;
    let stockCameraTimer = null;
    let stockCameraMulti = false;
    let stockCameraBatch = [];
    let stockCameraLastCode = '';
    let stockCameraLastAt = 0;
    function isValidScanCode(raw) {
      const code = String(raw).replace(/\D/g, '');
      return code.length >= 8 && code.length <= 14 ? code : null;
    }
    function addScannedCode(raw) {
      const code = isValidScanCode(raw);
      if (!code || !stockCameraMulti) return false;
      stockCameraBatch.push(code);
      updateStockCameraBatch();
      return true;
    }
    function updateStockCameraBatch() {
      const box = document.getElementById('stock-camera-batch');
      const finishBtn = document.getElementById('stock-camera-finish');
      if (box) box.innerHTML = stockCameraBatch.length ? stockCameraBatch.map((code, i) => {
        const name = productMemory()[code]?.name || `Produit ${code}`;
        return `<div class="py-0.5">${i + 1}. ${escapeHtml(name)} <span class="text-slate-400">${escapeHtml(code)}</span></div>`;
      }).join('') : '<p class="text-slate-400">Aucun produit scanné pour le moment.</p>';
      if (finishBtn) {
        finishBtn.textContent = `✓ Terminer (${stockCameraBatch.length})`;
        finishBtn.disabled = stockCameraBatch.length === 0;
      }
    }
    function finishStockCamera() {
      const batch = stockCameraBatch.slice();
      closeStockCamera();
      if (!batch.length) { showToast('Aucun produit scanné'); return; }
      batch.forEach((code) => handleScan(code));
      showToast(`✓ ${batch.length} produit(s) scanné(s)`);
    }

    async function openStockCamera(multi = false) {
      const modal = document.getElementById('stock-camera-modal');
      const video = document.getElementById('stock-camera-video');
      if (!modal || !video) return;
      stockCameraMulti = multi;
      stockCameraBatch = [];
      stockCameraLastCode = '';
      const batchBox = document.getElementById('stock-camera-batch');
      const finishBtn = document.getElementById('stock-camera-finish');
      if (batchBox) batchBox.classList.toggle('hidden', !multi);
      if (finishBtn) finishBtn.classList.toggle('hidden', !multi);
      const status = document.getElementById('stock-camera-status');
      if (status) status.textContent = multi ? 'Mode multiple : scanne plusieurs produits, puis « Terminer ».' : 'Place le code-barres devant la caméra…';
      updateStockCameraBatch();
      if (!('BarcodeDetector' in window) || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast('Scan caméra non disponible sur ce navigateur');
        return;
      }
      try {
        stockCameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        video.srcObject = stockCameraStream;
        await video.play();
        modal.classList.remove('hidden'); modal.classList.add('flex');
        const detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
        const scanOnce = async () => {
          if (!stockCameraStream) return;
          try {
            const codes = await detector.detect(video);
            if (codes && codes.length) {
              const code = codes[0].rawValue;
              const now = Date.now();
              if (code !== stockCameraLastCode || now - stockCameraLastAt > 2000) {
                stockCameraLastCode = code;
                stockCameraLastAt = now;
                if (stockCameraMulti) addScannedCode(code);
                else { closeStockCamera(); handleScan(code); return; }
              }
            }
          } catch (e) { /* image non pret, on reessaie */ }
          stockCameraTimer = setTimeout(scanOnce, 400);
        };
        scanOnce();
      } catch (e) {
        showToast('Impossible d’accéder à la caméra');
        closeStockCamera();
      }
    }
    function closeStockCamera() {
      if (stockCameraTimer) { clearTimeout(stockCameraTimer); stockCameraTimer = null; }
      if (stockCameraStream) {
        stockCameraStream.getTracks().forEach((t) => t.stop());
        stockCameraStream = null;
      }
      const modal = document.getElementById('stock-camera-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
      const video = document.getElementById('stock-camera-video');
      if (video) video.srcObject = null;
      stockCameraBatch = [];
      stockCameraMulti = false;
      stockCameraLastCode = '';
    }
    function handleScan(raw) {
      const code = normalizeBarcode(raw);
      if (code.length < 8 || code.length > 14) { stockSay('Code non reconnu, scanne à nouveau.'); return; }
      if (stockMode === 'out') {
        const family = (productMemory()[code]?.name || '').toLowerCase();
        const lots = stockList().filter((x) => lotCodes(x).includes(code) || (family && x.name.toLowerCase() === family))
          .sort((a, b) => Number(!a.openedAt) - Number(!b.openedAt) || (stockLimit(a) || '9').localeCompare(stockLimit(b) || '9'));
        if (!lots.length) { stockSay('Ce produit n’est pas dans le stock.'); playBlip([220]); return; }
        pushUndoSnapshot();
        const name = lots[0].name; const toList = stockRemoveOne(lots[0]);
        stockSay(toList ? `${name} : 1 de moins, ajouté aux courses 🛒` : `${name} : 1 de moins`);
        playBlip([520]); refreshStock(); return;
      }
      pushUndoSnapshot();
      const knownEntry = stockList().find((x) => lotCodes(x).includes(code));
      const remembered = productMemory()[code]?.name;
      const known = knownEntry && !isGenericStockName(knownEntry.name, code) ? knownEntry.name : remembered;
      const entry = stockAdd(known || knownEntry?.name || `Produit ${code}`, code, 'placard');
      stockSay(`✓ ${entry.name} (${entry.qty})`); playBlip([880]); refreshStock();
      if (!known || isGenericStockName(known, code)) lookupProduct(code).then((name) => {
        if (!name) { stockSay('Nom introuvable : écris-le dans la liste, il sera mémorisé.'); return; }
        applyProductName(code, name);
        stockSay(`✓ ${name}`); refreshStock();
      });
    }
    function fileToDocumentDataUrl(file) {
      return new Promise((resolve, reject) => {
        if (file.size > 400000) { reject(new Error('taille')); return; }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('lecture'));
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
    }
    function fileToPhotoDataUrl(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('lecture'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('image'));
          img.onload = () => {
            const max = 160;
            const scale = Math.min(1, max / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.6));
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }
    function renderStock() {
      mergeDuplicates();
      renderStockAlert();
      renderStockDash();
      const todoCount = stockList().filter((x) => x.todo).length;
      const todoBtn = document.getElementById('btn-stock-todo');
      todoBtn.classList.toggle('hidden', !todoCount); todoBtn.textContent = `🧺 À ranger (${todoCount})`;
      [['stock-mode-in', 'in', '📥 Ranger'], ['stock-mode-out', 'out', '📤 Terminé']].forEach(([id, m, label]) => {
        const b = document.getElementById(id); b.textContent = label;
        b.className = `min-h-[52px] rounded-xl text-sm font-extrabold cursor-pointer ${stockMode === m ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'}`;
      });
      const q = document.getElementById('stock-search').value.trim().toLowerCase();
      const f = document.getElementById('stock-filter').value;
      const soon = new Set(stockSoon());
      const list = stockList().filter((x) => (!q || x.name.toLowerCase().includes(q)) && (f === 'all' || (f === 'soon' ? soon.has(x) : f.startsWith('a:') ? aisleOf(x.name) === Number(f.slice(2)) : x.place === f)))
        .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
      document.getElementById('stock-names').innerHTML = [...new Set(stockList().map((x) => x.name))].map((n) => `<option value="${escapeHtml(n)}"></option>`).join('');
      document.getElementById('stock-count').textContent = `${list.length} produit${list.length > 1 ? 's' : ''}`;
      renderStockChips(f, soon.size);
      const btn = 'min-h-[44px] px-3 rounded-lg bg-white/10 text-xs font-extrabold text-white cursor-pointer';
      const inp = 'min-h-[44px] px-2 rounded-lg bg-[#182428] border border-white/10 text-xs font-bold text-white';
      const card = (x) => `
        <div data-stock="${escapeHtml(x.id)}" class="rounded-2xl border p-2.5 space-y-2 ${soon.has(x) ? 'border-rose-400/50 bg-rose-950/20' : 'border-white/10 bg-white/[0.03]'}">
          <div class="flex items-center gap-2">
            ${x.photo ? `<img src="${x.photo}" alt="" class="w-10 h-10 rounded-lg shrink-0" style="object-fit:cover" />` : ''}
            <input data-f="name" value="${escapeHtml(x.name)}" maxlength="60" list="stock-names" aria-label="Nom" class="flex-1 min-w-0 ${inp} text-sm" />
            <button type="button" data-a="less" class="${btn}" aria-label="Un de moins">−</button>
            <strong class="text-center text-white tabular-nums" style="min-width:3.5rem">${Number(x.qty) || 1} ${escapeHtml(x.unit || 'pièce')}</strong>
            <button type="button" data-a="more" class="${btn}" aria-label="Un de plus">+</button>
            <label class="${btn}">📷<input type="file" accept="image/*" capture="environment" data-f="photo" class="hidden" /></label>
          </div>
          <div class="sk-product-codes"><strong>Codes-barres</strong><span>${associatedStockCodes(x).length ? associatedStockCodes(x).map((code) => `<code>${escapeHtml(code)}</code>`).join('') : 'Aucun code associé'}</span></div>
          <div class="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <select data-f="place" aria-label="Emplacement" class="${inp}">${Object.entries(PLACES).map(([k, v]) => `<option value="${k}" ${k === x.place ? 'selected' : ''}>${v}</option>`).join('')}</select>
            <select data-f="unit" aria-label="Unité" class="${inp}">${STOCK_UNITS.map((u) => `<option value="${u}" ${u === (x.unit || 'pièce') ? 'selected' : ''}>${u}</option>`).join('')}</select>
            <label>Date limite <input data-f="expiry" type="date" value="${escapeHtml(x.expiry)}" class="${inp}" /></label>
            <button type="button" data-a="week" class="${btn}">+1 sem.</button>
            <button type="button" data-a="month" class="${btn}">+1 mois</button>
            ${x.openedAt
              ? `<span>Ouvert le ${escapeHtml(x.openedAt.split('-').reverse().join('/'))}, à finir en <input data-f="openDays" type="number" min="0" max="365" value="${Number(x.openDays) || 0}" class="w-16 ${inp}" /> j</span>`
              : `<button type="button" data-a="open" class="${btn}">Ouvrir</button>`}
            <label>Racheter <select data-f="alert" class="${inp}">${[[-1, 'jamais'], [0, 'quand fini'], [1, 'à 1 restant'], [2, 'à 2 restants'], [3, 'à 3 restants'], [5, 'à 5 restants']].map(([v, l]) => `<option value="${v}" ${v === stockAlertLevel(x) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
            ${stockLimit(x) ? `<strong class="${soon.has(x) ? 'text-rose-300' : 'text-teal-300'}">${stockLimitLabel(x)}</strong>` : ''}
          </div>
        </div>`;
      document.getElementById('stock-list').innerHTML = list.length ? list.map((x) => `
        <div data-stock="${escapeHtml(x.id)}" class="sk-row sk-p-${escapeHtml(x.place)}${soon.has(x) ? ' sk-soon' : ''}${stockPicked.has(x.id) ? ' sk-picked' : ''}">
          <button type="button" class="sk-name" data-sk-open="${escapeHtml(x.id)}">${stockMerging ? `<i>${stockPicked.has(x.id) ? '✓' : ''}</i>` : ''}<span>${escapeHtml(x.name)}<small>${PLACES[x.place] || ''}${x.openedAt ? ' · 1 entamé' : ''}${stockLimit(x) ? ` · <em>${stockLimitLabel(x)}</em>` : ''}</small></span></button>
          <button type="button" class="sk-code-button" data-sk-open="${escapeHtml(x.id)}" aria-label="Voir les codes-barres" title="Codes-barres">⌨</button>
          ${stockMerging ? '' : '<button type="button" data-a="less" aria-label="Un de moins">−</button>'}
          <strong>${stockQtyLabel(x)}</strong>
          ${stockMerging ? '' : '<button type="button" data-a="more" aria-label="Un de plus">+</button>'}
        </div>`).join('') : '<div class="text-sm text-slate-400 py-4">Rien ici.</div>';
      const edited = stockList().find((x) => x.id === stockEditId);
      document.getElementById('stock-edit').classList.toggle('hidden', !edited);
      document.getElementById('stock-edit-body').innerHTML = edited ? card(edited) : '';
      document.getElementById('stock-merge-bar').classList.toggle('hidden', !stockMerging);
      document.getElementById('stock-merge-count').textContent = `${stockPicked.size} sélectionné${stockPicked.size > 1 ? 's' : ''}`;
      const mb = document.getElementById('btn-stock-merge');
      mb.textContent = stockMerging ? '✕ Annuler' : '🔗 Fusionner';
    }
    const stockQtyLabel = (x) => `${Number(x.qty) || 1} ${escapeHtml(x.unit || 'pièce')}${Number(x.qty) > 1 && x.unit !== 'kg' ? 's' : ''}`;
    function renderStockChips(active, soonCount) {
      const all = stockList();
      const groups = stockBy === 'aisle'
        ? AISLES.map((label, i) => [`a:${i}`, label, all.filter((x) => aisleOf(x.name) === i).length]).filter((g) => g[2])
        : Object.entries(PLACES).map(([k, label]) => [k, label, all.filter((x) => x.place === k).length]);
      document.getElementById('stock-chips').innerHTML = [['all', 'Tout', all.length], ...groups, ['soon', '⚠️ À consommer vite', soonCount]]
        .map(([k, label, n]) => `<button type="button" data-sk-chip="${k}" aria-pressed="${k === active}">${escapeHtml(label)} <b>${n}</b></button>`).join('');
      document.querySelectorAll('[data-sk-by]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.skBy === stockBy)));
    }
    function renderStockDash() {
      const root = document.getElementById('stock-dash');
      if (!root) return;
      const all = stockList();
      const soon = stockSoon(); const soonSet = new Set(soon);
      const past = soon.filter((x) => diffDaysISO(stockLimit(x), todayISO()) < 0).length;
      const places = Object.entries(PLACES).map(([key, label]) => {
        const items = all.filter((x) => x.place === key).sort((a, b) => (stockLimit(a) || '9').localeCompare(stockLimit(b) || '9') || a.name.localeCompare(b.name, 'fr'));
        const rows = items.map((x) => `<button type="button" class="sk-item${soonSet.has(x) ? ' sk-soon' : ''}" data-sk-find="${escapeHtml(x.name)}"><span>${escapeHtml(x.name)}${x.openedAt ? ' <small>entamé</small>' : ''}</span><b>${Number(x.qty) || 1} ${escapeHtml(x.unit || 'pièce')}${Number(x.qty) > 1 && x.unit !== 'kg' ? 's' : ''}</b></button>`).join('');
        return `<div class="panel-card sk-place sk-p-${key}"><div class="pd-head"><h3>${label}</h3><b>${items.length}</b></div><div class="sk-items custom-scroll">${rows || '<p class="pd-empty">Vide.</p>'}</div></div>`;
      }).join('');
      const donut = pdDonut([['Bon', all.length - soon.length, '#14b8a6'], ['À consommer vite', soon.length - past, '#fbbf24'], ['Date dépassée', past, '#fb7185']], String(all.length), 'État des produits en stock');
      const urgent = soon.length
        ? `<div class="sk-items custom-scroll">${soon.map((x) => `<button type="button" class="sk-item sk-soon" data-sk-find="${escapeHtml(x.name)}"><span>${escapeHtml(x.name)}</span><b>${stockLimitLabel(x)}</b></button>`).join('')}</div>`
        : '<p class="pd-empty">Rien d’urgent ✓</p>';
      const buy = (state.groceries || []).filter((g) => !g.checked);
      const buyBody = buy.length ? `<div class="sk-items custom-scroll">${buy.map((g) => `<div class="sk-item"><span>${escapeHtml(g.text)}</span><button type="button" class="sk-buy-delete" data-sk-buy-delete="${escapeHtml(g.id)}" aria-label="Retirer des courses à racheter" title="Retirer de la liste">✕</button></div>`).join('')}</div>` : '<p class="pd-empty">Rien à racheter.</p>';
      root.innerHTML = `<div class="sk-places">${places}</div><div class="tk-side">
        <div class="panel-card tk-progress"><div class="pd-head"><h3>État du stock</h3></div>${donut}</div>
        <div class="panel-card sk-place sk-urgent"><div class="pd-head"><h3>À consommer vite · ${soon.length}</h3></div>${urgent}</div>
        <div class="panel-card sk-place sk-buy"><div class="pd-head"><h3>À racheter · ${buy.length}</h3></div>${buyBody}</div></div>`;
    }

    // ---------- Écran plein format : rangement et routine ----------
    function openSheet(id) {
      let el = document.getElementById(id);
      if (!el) {
        el = document.createElement('div'); el.id = id; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
        el.style.cssText = 'position:fixed;inset:0;z-index:55;background:#0b1316;overflow:auto;display:flex;flex-direction:column;padding:16px;color:#fff';
        document.body.appendChild(el);
      }
      return el;
    }
    const closeSheet = (id) => document.getElementById(id)?.remove();
    const bigBtn = (on) => `min-height:64px;padding:0 20px;border-radius:16px;font-size:18px;font-weight:800;cursor:pointer;border:2px solid ${on ? '#fbbf24' : '#ffffff22'};background:${on ? '#fbbf24' : '#1f2d31'};color:${on ? '#0f172a' : '#fff'}`;
    const rowStyle = 'display:flex;flex-wrap:wrap;gap:10px;justify-content:center';

    // ---------- À ranger : un produit à la fois ----------
    const SHELF = [[3, '+3 j'], [7, '+1 sem.'], [14, '+2 sem.'], [30, '+1 mois']];
    let todoSkipped = new Set();
    function renderTodo() {
      const queue = stockList().filter((x) => x.todo && !todoSkipped.has(x.id));
      if (!queue.length) { closeSheet('todo-sheet'); refreshStock(); showToast(todoSkipped.size ? 'Les produits passés restent « À ranger »' : 'Tout est rangé ✓'); return; }
      const x = queue[0]; const usual = productMemory()[productKey(x)]?.shelfDays;
      const el = openSheet('todo-sheet');
      const codes = associatedStockCodes(x);
      const fieldStyle = 'min-height:56px;padding:0 14px;border-radius:14px;background:#182428;border:1px solid #ffffff22;color:#fff;font-size:18px;font-weight:800';
      el.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px">
          <strong>🧺 À ranger : ${queue.length}</strong>
          <button type="button" data-t="close" style="${bigBtn(false)};min-height:48px">Finir plus tard</button>
        </div>
        <div style="margin:auto;width:100%;max-width:760px;display:flex;flex-direction:column;gap:20px;text-align:center">
          <div>
            <input data-t="name" value="${escapeHtml(x.name)}" maxlength="60" aria-label="Nom" style="width:100%;text-align:center;font-size:24px;font-weight:800;min-height:56px;border-radius:14px;background:#182428;border:1px solid #ffffff22;color:#fff" />
            <div style="margin-top:12px;margin-bottom:8px;font-weight:800;color:#fcd34d">Quantité et unité</div>
            <div style="${rowStyle};align-items:center">
              <button type="button" data-t="qty-less" aria-label="Une unité de moins" style="${bigBtn(false)};min-width:64px">−</button>
              <input data-t="qty" type="number" min="1" max="999" value="${Number(x.qty) || 1}" aria-label="Quantité" style="${fieldStyle};width:110px;text-align:center;font-size:24px" />
              <button type="button" data-t="qty-more" aria-label="Une unité de plus" style="${bigBtn(false)};min-width:64px">+</button>
              <select data-t="unit" aria-label="Unité" style="${fieldStyle};width:auto;min-width:170px">${STOCK_UNITS.map((unit) => `<option value="${unit}" ${unit === (x.unit || 'pièce') ? 'selected' : ''}>${unit}</option>`).join('')}</select>
            </div>
            <div style="margin-top:8px;color:#94a3b8;font-weight:700;overflow-wrap:anywhere">Codes-barres : ${codes.length ? codes.map((code) => `<code>${escapeHtml(code)}</code>`).join(' · ') : 'aucun'}</div>
          </div>
          <div><div style="margin-bottom:8px;font-weight:800;color:#fcd34d">Où ?</div><div style="${rowStyle}">${Object.entries(PLACES).map(([k, v]) => `<button type="button" data-place="${k}" aria-pressed="${k === x.place}" style="${bigBtn(k === x.place)}">${v}</button>`).join('')}</div></div>
          <div><div style="margin-bottom:8px;font-weight:800;color:#fcd34d">À consommer avant ?</div><div style="${rowStyle}">${SHELF.map(([n, l]) => `<button type="button" data-days="${n}" style="${bigBtn(usual === n)}">${l}</button>`).join('')}
            <input type="date" data-t="date" min="${todayISO()}" aria-label="Choisir une date" style="${bigBtn(false)};color-scheme:dark" /></div></div>
          <div style="${rowStyle}"><button type="button" data-t="none" style="${bigBtn(false)}">Pas de date</button><button type="button" data-t="skip" style="${bigBtn(false)}">Passer →</button></div>
        </div>`;
      const done = (expiry, shelfDays) => {
        delete x.todo; x.expiry = expiry;
        const key = productKey(x);
        productMemory()[key] = { ...productMemory()[key], noDate: !expiry, ...(shelfDays ? { shelfDays } : {}) };
        lotCodes(x).forEach((c) => rememberCode(c, x));
        mergeStock(x); saveState(); renderTodo();
      };
      el.onclick = (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.t === 'close') { closeSheet('todo-sheet'); refreshStock(); return; }
        if (b.dataset.t === 'skip') { todoSkipped.add(x.id); renderTodo(); return; }
        if (b.dataset.t === 'qty-less' || b.dataset.t === 'qty-more') {
          const next = Math.max(1, Math.min(999, (Number(x.qty) || 1) + (b.dataset.t === 'qty-more' ? 1 : -1)));
          if (next !== x.qty) { pushUndoSnapshot(); setStockQuantity(x, next, x.unit); saveState(); renderTodo(); }
          return;
        }
        pushUndoSnapshot();
        if (b.dataset.place) { x.place = b.dataset.place; x.openDays = OPEN_DAYS[x.place]; lotCodes(x).forEach((c) => rememberCode(c, x)); saveState(); renderTodo(); return; }
        if (b.dataset.days) done(addDaysISO(todayISO(), Number(b.dataset.days)), Number(b.dataset.days));
        if (b.dataset.t === 'none') done('');
      };
      el.onchange = (e) => {
        if (e.target.dataset.t === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && e.target.value >= todayISO()) { pushUndoSnapshot(); done(e.target.value); return; }
        if (e.target.dataset.t === 'qty') {
          const value = Math.max(1, Math.min(999, parseInt(e.target.value, 10) || 1));
          if (value !== x.qty) { pushUndoSnapshot(); setStockQuantity(x, value, x.unit); saveState(); renderTodo(); }
          return;
        }
        if (e.target.dataset.t === 'unit') { pushUndoSnapshot(); setStockQuantity(x, x.qty, e.target.value); saveState(); renderTodo(); return; }
        if (e.target.dataset.t === 'name' && e.target.value.trim()) {
          pushUndoSnapshot(); renameStock(x, e.target.value.trim()); mergeStock(x); saveState(); renderTodo();
        }
      };
    }

    // ---------- Routine illustrée d'Hugo ----------
    let routineMoment = 'matin';
    let routineLater = new Set();
    function renderRoutine() {
      const iso = todayISO();
      const all = state.hugo.routines.filter((r) => r.moment === routineMoment && isRoutineScheduledToday(r, todayDayIndex(), iso));
      const left = all.filter((r) => !r.done);
      const r = left.find((x) => !routineLater.has(x.id)) || left[0];
      const el = openSheet('routine-sheet');
      const moments = [['matin', '🌅 Matin'], ['jour', '☀️ Journée'], ['soir', '🌙 Soir']];
      el.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px">
          <div style="display:flex;gap:8px">${moments.map(([k, l]) => `<button type="button" data-m="${k}" style="${bigBtn(k === routineMoment)};min-height:48px">${l}</button>`).join('')}</div>
          <button type="button" data-t="close" style="${bigBtn(false)};min-height:48px">✕ Fermer</button>
        </div>
        <div style="margin:auto;text-align:center;display:flex;flex-direction:column;align-items:center;gap:18px;max-width:700px">
          <div aria-hidden="true" style="display:flex;gap:10px;font-size:30px;flex-wrap:wrap;justify-content:center">${all.map((x) => `<span>${x.done ? '⭐' : '⚪'}</span>`).join('')}</div>
          ${r ? `
            <div aria-hidden="true" style="font-size:min(32vh,190px);line-height:1.1">${escapeHtml(r.icon || '⭐')}</div>
            <div style="font-size:32px;font-weight:900;line-height:1.2">${escapeHtml(r.text)}</div>
            <div style="${rowStyle}">
              <button type="button" data-t="done" style="${bigBtn(true)};min-height:84px;font-size:26px;background:#10b981;border-color:#10b981">✓ J’ai fini !</button>
              <button type="button" data-t="say" aria-label="Écouter" style="${bigBtn(false)};min-height:84px;font-size:30px">🔊</button>
              ${left.length > 1 ? `<button type="button" data-t="later" style="${bigBtn(false)};min-height:84px">Plus tard →</button>` : ''}
            </div>` : `
            <div aria-hidden="true" style="font-size:150px">${all.length ? '🎉' : '😴'}</div>
            <div style="font-size:32px;font-weight:900">${all.length ? 'Bravo Hugo, tout est fait !' : 'Rien à faire pour ce moment'}</div>`}
        </div>`;
      el.onclick = (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.m) { routineMoment = b.dataset.m; routineLater = new Set(); renderRoutine(); return; }
        if (b.dataset.t === 'close') { window.speechSynthesis?.cancel(); closeSheet('routine-sheet'); return; }
        if (b.dataset.t === 'say' && window.speechSynthesis) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(r.text); u.lang = 'fr-FR'; u.rate = 0.9; window.speechSynthesis.speak(u);
        }
        if (b.dataset.t === 'later') { routineLater.add(r.id); if (left.every((x) => routineLater.has(x.id))) routineLater = new Set([r.id]); renderRoutine(); }
        if (b.dataset.t === 'done') { toggleHugoTaskDone(r, true, e); renderRoutine(); }
      };
    }
    function openRoutine() {
      const now = getSuggestedKidMoment().key; const order = ['matin', 'jour', 'soir'];
      const hasWork = (m) => state.hugo.routines.some((r) => r.moment === m && !r.done && isRoutineScheduledToday(r, todayDayIndex(), todayISO()));
      // Le moment actuel, sinon le suivant puis les précédents
      const i = order.indexOf(now);
      routineMoment = [...order.slice(i), ...order.slice(0, i).reverse()].find(hasWork) || now;
      routineLater = new Set(); renderRoutine();
    }
    document.getElementById('btn-routine').addEventListener('click', openRoutine);
    document.getElementById('btn-stock-todo').addEventListener('click', () => { todoSkipped = new Set(); document.activeElement?.blur(); renderTodo(); });

    function importScanItems(items) {
      let total = 0;
      items.slice(0, 500).forEach((it) => {
        const code = normalizeBarcode(it.code).slice(0, 14);
        const given = String(it.name || '').trim().slice(0, 60);
        const qty = Math.max(1, Math.min(99, parseInt(it.qty, 10) || 1));
        if (!code && !given) return;
        const knownEntry = code ? stockList().find((x) => lotCodes(x).includes(code)) : null;
        const remembered = code ? productMemory()[code]?.name : '';
        const known = knownEntry && !isGenericStockName(knownEntry.name, code) ? knownEntry.name : remembered;
        const label = given && !isGenericStockName(given, code) ? given : (known || given || `Produit ${code}`);
        const grocery = findGroceryForScanItem(it);
        if (grocery) grocery.checked = true;
        let entry;
        for (let i = 0; i < qty; i++) entry = stockAdd(label, code, 'placard');
        if (grocery) linkGroceryToStock(grocery, entry);
        total += qty;
        if (code && isGenericStockName(label, code)) lookupProduct(code).then((name) => {
          if (!name) return;
          applyProductName(code, name); refreshStock();
        });
      });
      return total;
    }

    (function setupStock() {
      const list = document.getElementById('stock-list');
      const editBox = document.getElementById('stock-edit-body');
      const find = (el) => stockList().find((x) => x.id === el.closest('[data-stock]')?.dataset.stock);
      const onStockClick = (e) => {
        const b = e.target.closest('[data-a]'); if (!b) return;
        const x = find(b); if (!x) return;
        pushUndoSnapshot();
        const a = b.dataset.a;
        if (a === 'more') { x.qty += 1; syncLinkedGroceryQuantities(x); syncStockGrocery(x, false); }
        if (a === 'less') stockRemoveOne(x);
        if (a === 'week' || a === 'month') delete x.todo;
        if (a === 'week' || a === 'month') x.expiry = addDaysISO(todayISO(), a === 'week' ? 7 : 30);
        if (a === 'open') {
          // Une unité est entamée : la ligne reste unique
          x.openedAt = todayISO();
        }
        refreshStock();
      };
      const onStockChange = (e) => {
        const el = e.target.closest('[data-f]'); if (!el) return;
        const x = find(el); if (!x) return;
        pushUndoSnapshot();
        const f = el.dataset.f;
        if (f === 'photo') {
          const file = el.files && el.files[0];
          if (file) fileToPhotoDataUrl(file).then((dataUrl) => {
            x.photo = dataUrl;
            productMemory()[productKey(x)] = { ...productMemory()[productKey(x)], photo: dataUrl };
            saveState(); renderStock(); showToast('✓ Photo ajoutée');
          }).catch(() => showToast('Photo illisible'));
          return;
        }
        if (f === 'alert') {
          productMemory()[productKey(x)] = { ...productMemory()[productKey(x)], alert: Number(el.value) };
          syncStockGrocery(x, true); setTimeout(refreshStock, 0); return;
        }
        if (f === 'expiry') delete x.todo;
        if (f === 'openDays') x.openDays = Math.max(0, Math.min(365, parseInt(el.value, 10) || 0));
        else if (f === 'name') renameStock(x, el.value);
        else x[f] = el.value;
        if (f === 'place') x.openDays = OPEN_DAYS[x.place];
        const kept = mergeStock(x);
        if (stockEditId === x.id) stockEditId = kept.id;
        if (f === 'name' && kept !== x) showToast(`✓ Regroupé : ${kept.name} (${kept.qty})`);
        setTimeout(refreshStock, 0);
      };
      [list, editBox].forEach((box) => { box.addEventListener('click', onStockClick); box.addEventListener('change', onStockChange); });
      document.getElementById('stock-merge-bar').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('stock-merge-name').value.trim();
        const lines = stockList().filter((x) => stockPicked.has(x.id));
        if (!name || lines.length < 2) { showToast('Choisis au moins deux produits'); return; }
        pushUndoSnapshot();
        const kept = mergeSelected(lines, name);
        stockMerging = false; stockPicked.clear();
        showToast(`✓ Regroupé : ${kept.name} (${kept.qty})`); refreshStock();
      });
      document.getElementById('stock-import').addEventListener('change', async (e) => {
        const file = e.target.files[0]; e.target.value = ''; if (!file) return;
        let data; try { data = JSON.parse(await file.text()); } catch { data = null; }
        if (data?.type !== 'scan-courses' || !Array.isArray(data.items)) { showToast('Ce fichier n’est pas une liste de scan.'); return; }
        if (!Array.isArray(state.imports)) state.imports = [];
        if (state.imports.includes(data.id) && !window.confirm('Cette liste a déjà été importée. L’ajouter encore une fois ?')) return;
        pushUndoSnapshot();
        const total = importScanItems(data.items);
        const done = new Set(Array.isArray(data.checked) ? data.checked : []);
        state.groceries.forEach((g) => { if (done.has(g.id)) g.checked = true; });
        state.imports = [data.id, ...state.imports.filter((i) => i !== data.id)].slice(0, 30);
        stockSay(`✓ ${total} article(s) importé(s)`); refreshStock();
      });
      ['in', 'out'].forEach((m) => document.getElementById(`stock-mode-${m}`).addEventListener('click', () => { stockMode = m; renderStock(); document.activeElement?.blur(); }));
      document.getElementById('stock-search').addEventListener('input', renderStock);
      document.getElementById('stock-filter').addEventListener('change', renderStock);
      document.getElementById('btn-stock-alert').addEventListener('click', () => {
        document.getElementById('stock-filter').value = 'soon';
        document.querySelector('#bottom-nav [data-tab="stock"]').click(); setStockView('liste'); renderStock();
      });
      document.getElementById('stock-manual-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = document.getElementById('stock-manual-name'); const name = inp.value.trim(); if (!name) return;
        pushUndoSnapshot(); stockAdd(name, '', document.getElementById('stock-manual-place').value, document.getElementById('stock-manual-unit')?.value);
        inp.value = ''; stockSay(`✓ ${name}`); refreshStock();
      });
      document.getElementById('stock-scan-form').addEventListener('submit', (e) => {
        e.preventDefault(); const i = document.getElementById('stock-scan'); if (i.value) handleScan(i.value); i.value = '';
      });
      document.getElementById('btn-stock-camera')?.addEventListener('click', () => openStockCamera(false));
      document.getElementById('btn-stock-camera-multi')?.addEventListener('click', () => openStockCamera(true));
      document.getElementById('stock-camera-close')?.addEventListener('click', closeStockCamera);
      document.getElementById('stock-camera-finish')?.addEventListener('click', finishStockCamera);
      // Douchette sans « Entrée » alors que le champ de scan est sélectionné
      let fieldIdle = null;
      document.getElementById('stock-scan').addEventListener('input', (e) => {
        clearTimeout(fieldIdle);
        if (e.target.value.replace(/\D/g, '').length >= 8) fieldIdle = setTimeout(() => document.getElementById('stock-scan-form').requestSubmit(), 600);
      });
      // La douchette tape comme un clavier : on capte ses chiffres sur l'onglet Stock, avec ou sans « Entrée » finale
      let buf = '', idle = null;
      const flush = () => { clearTimeout(idle); const code = buf; buf = ''; if (code.length >= 8) handleScan(code); };
      document.addEventListener('keydown', (e) => {
        if (state.activeTab !== 'stock' || document.getElementById('todo-sheet') || document.getElementById('app-shell').classList.contains('hidden')) return;
        if (e.target.matches('input, textarea, select') || e.ctrlKey || e.metaKey) return;
        const digit = /^(Digit|Numpad)(\d)$/.exec(e.code)?.[2] ?? (/^\d$/.test(e.key) ? e.key : null); // e.code : clavier français
        if (digit !== null) { e.preventDefault(); buf += digit; clearTimeout(idle); idle = setTimeout(flush, 300); }
        else if (e.key === 'Enter' && buf) { e.preventDefault(); flush(); }
      });
    })();

    // ---------- Connexion internet ----------
    // « navigator.onLine » signale seulement un réseau : on vérifie qu'un site répond vraiment
    let lookupFailedAt = 0;
    function checkNetwork() {
      const online = navigator.onLine;
      const el = document.getElementById('net-status'); if (!el) return;
      const baseDown = online && lookupFailedAt && (Date.now() - lookupFailedAt) < 600000;
      el.textContent = !online ? '● Hors ligne' : (baseDown ? '● En ligne • base produits injoignable' : '● Connecté internet');
      el.className = `text-xs font-extrabold ${!online ? 'text-rose-400' : (baseDown ? 'text-amber-300' : 'text-emerald-400')}`;
      renderHomeScene();
    }
    window.addEventListener('online', checkNetwork); window.addEventListener('offline', checkNetwork);
    window.addEventListener('online', checkNetwork);
    window.addEventListener('offline', checkNetwork);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNetwork(); });
    setInterval(checkNetwork, 60000);
    checkNetwork();

    // ---------- PWA : installation et hors-ligne (début) ----------
    let deferredInstallPrompt = null;
    function renderPWAUI() {
      const b = document.getElementById('btn-install-pwa');
      if (b) b.classList.toggle('hidden', !deferredInstallPrompt);
      const st = document.getElementById('pwa-status');
      if (st) {
        if (!('serviceWorker' in navigator)) st.textContent = 'Installation non disponible sur ce navigateur.';
        else st.textContent = navigator.serviceWorker.controller ? 'Application disponible hors ligne ✓' : 'La mise en cache hors ligne sera active après le premier chargement.';
      }
    }
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstallPrompt = e; renderPWAUI(); });
    window.addEventListener('appinstalled', () => { deferredInstallPrompt = null; renderPWAUI(); showToast('Application installée ✓'); });
    document.getElementById('btn-install-pwa')?.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      renderPWAUI();
    });
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').then(renderPWAUI).catch(() => {}); });
    }
    renderPWAUI();
    // ---------- PWA : installation et hors-ligne (fin) ----------

    // ---------- Contrôles des responsables et gestion des profils ----------
    function refreshProfileLabels() {
      if (typeof document.querySelectorAll !== 'function') return;
      document.querySelectorAll('select option').forEach((option) => {
        if (FIXED_OWNERS.includes(option.value)) option.textContent = profileLabel(option.value);
      });
      document.querySelectorAll('[data-filter], [data-tp-owner-val], [data-rot-add], [data-occ-owner], [data-ra-owner]').forEach((element) => {
        const key = element.dataset.filter || element.dataset.tpOwnerVal || element.dataset.rotAdd || element.dataset.occOwner || element.dataset.raOwner;
        if (!FIXED_OWNERS.includes(key)) return;
        const label = profileLabel(key);
        if (element.hasAttribute('data-rot-add')) element.textContent = `+ ${label}`;
        else if (element.hasAttribute('data-ra-owner') && element.textContent.startsWith('↩')) element.textContent = `↩ Revenir à ${label}`;
        else if (element.hasAttribute('data-ra-owner')) element.textContent = `${label}${element.textContent.includes('✓') ? ' ✓' : ''}`;
        else element.textContent = label;
      });
    }
    function fillSelectOptions(id, names, allLabel) {
      const sel = document.getElementById(id);
      if (!sel) return;
      const prev = sel.value;
      const items = (allLabel ? [{ v: 'all', t: allLabel }] : []).concat(names.map((n) => ({ v: n, t: n })));
      sel.innerHTML = items.map((it) => `<option value="${escapeHtml(it.v)}">${escapeHtml(it.v === 'all' ? it.t : profileLabel(it.v))}</option>`).join('');
      sel.value = items.some((it) => it.v === prev) ? prev : items[0].v;
    }
    function renderOwnerControls() {
      const names = selectOwnerNames();
      fillSelectOptions('qa-who', names);
      fillSelectOptions('tp-owner', names);
      fillSelectOptions('dog-walker', ['Papa', 'Maman', 'Hugo', ...customNames()]);
      ['pet-meal-who', 'pet-treat-who', 'pet-water-who'].forEach((id) => fillSelectOptions(id, ['Papa', 'Maman', 'Hugo', ...customNames()]));
      fillSelectOptions('all-tasks-filter-owner', names, 'Tout le monde');
      fillSelectOptions('agenda-filter-who', names, 'Tous');
      fillSelectOptions('agenda-who', names);
      fillSelectOptions('note-author', names);
      const pills = document.getElementById('tp-owner-pills');
      if (pills) {
        pills.innerHTML = names.map((n) => `<button type="button" data-tp-owner-val="${escapeHtml(n)}" class="min-h-[44px] px-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition border">${escapeHtml(profileLabel(n))}</button>`).join('');
        syncOwnerAndMomentPills();
      }
      const fp = document.getElementById('filter-pills');
      if (fp) {
        fp.innerHTML = ['all', ...names].map((n) => {
          const label = n === 'all' ? 'Tous' : profileLabel(n);
          const cls = FILTER_STYLES[n] || 'text-white';
          const ring = currentFilter === n ? 'ring-2 ring-white/60' : '';
          return `<button type="button" data-filter="${escapeHtml(n)}" class="px-2.5 py-1 rounded-lg ${cls} ${ring} cursor-pointer" style="${n === 'all' ? '' : pillStyle(n)}">${escapeHtml(label)}</button>`;
        }).join('');
      }
      const ra = document.getElementById('tp-rot-add-list');
      if (ra) {
        ra.innerHTML = ownerNames().map((n) => `<button type="button" data-rot-add="${escapeHtml(n)}" class="px-2.5 py-1 rounded-lg ${PILL_STYLES[n] || 'text-white'} text-xs font-bold cursor-pointer" style="${pillStyle(n)}">+ ${escapeHtml(profileLabel(n))}</button>`).join('');
      }
      refreshProfileLabels();
    }
    function renderProfilesUI() {
      const uploaded = (state.profilePhotos && typeof state.profilePhotos === 'object') ? state.profilePhotos : {};
      const photoPrev = (name) => uploaded[name] ? `<img src="${uploaded[name]}" alt="" class="w-9 h-9 rounded-full object-cover border border-white/20 shrink-0" />` : '';
      const photoBtn = (name) => `<label class="min-h-[40px] px-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer inline-flex items-center gap-1 shrink-0">📷 Photo<input type="file" accept="image/*" data-profile-photo="${escapeHtml(name)}" class="hidden" /></label>`;
      const fixed = document.getElementById('profiles-fixed');
      if (fixed) {
        fixed.innerHTML = FIXED_OWNERS.map((name) => {
          const label = profileLabel(name);
          const editable = ['Papa', 'Maman', 'Hugo'].includes(name);
          return `<div class="flex items-center gap-2 rounded-xl bg-white/[0.03] border border-white/10 p-2 flex-wrap">
            ${photoPrev(name)}
            <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ${badgeClass(name)}" style="${badgeStyle(name)}">${escapeHtml(label)}</span>
            ${editable ? `<input data-profile-name-input="${name}" value="${escapeHtml(label)}" maxlength="20" aria-label="Nouveau prénom pour ${escapeHtml(label)}" class="min-h-[40px] px-2 rounded-lg bg-white/5 border border-white/10 text-xs font-bold text-white" /><button type="button" data-rename-profile="${name}" class="min-h-[40px] px-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer">Renommer</button>` : ''}
            ${photoBtn(name)}
          </div>`;
        }).join('') + `<div class="flex items-center gap-2 rounded-xl bg-white/[0.03] border border-white/10 p-2 flex-wrap">
          ${photoPrev('Pom-Pom')}
          <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-950/80 text-amber-300">🐶 ${escapeHtml(petLabel())}</span>
          <input data-pet-name-input value="${escapeHtml(petLabel())}" maxlength="20" aria-label="Nom de l'animal" class="min-h-[40px] px-2 rounded-lg bg-white/5 border border-white/10 text-xs font-bold text-white" />
          <button type="button" data-rename-pet class="min-h-[40px] px-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer">Renommer</button>
          ${photoBtn('Pom-Pom')}
        </div>`;
      }
      const orderList = document.getElementById('profile-order-list');
      if (orderList) {
        const keys = profileOrderKeys();
        orderList.innerHTML = keys.map((k, i) => {
          const label = k === 'Pom-Pom' ? petLabel() : profileLabel(k);
          return `<div class="flex items-center gap-2 rounded-xl bg-white/[0.03] border border-white/10 p-2">
            <span class="text-xs font-bold text-slate-300 flex-1">${i + 1}. ${escapeHtml(label)}</span>
            <button type="button" data-order-up="${escapeHtml(k)}" ${i === 0 ? 'disabled' : ''} class="min-h-[36px] px-2.5 rounded-lg bg-white/10 text-white text-xs font-bold cursor-pointer disabled:opacity-30" aria-label="Monter">↑</button>
            <button type="button" data-order-down="${escapeHtml(k)}" ${i === keys.length - 1 ? 'disabled' : ''} class="min-h-[36px] px-2.5 rounded-lg bg-white/10 text-white text-xs font-bold cursor-pointer disabled:opacity-30" aria-label="Descendre">↓</button>
          </div>`;
        }).join('');
      }
      const list = document.getElementById('profiles-custom');
      if (list) {
        list.innerHTML = customMembers().length ? customMembers().map((m) => `
          <div class="flex items-center gap-2 rounded-xl bg-white/[0.03] border border-white/10 p-2">
            <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ${badgeClass(m.name)}" style="${badgeStyle(m.name)}">${escapeHtml(m.name)}</span>
            <input type="color" value="${escapeHtml(m.color)}" data-profile-color="${escapeHtml(m.name)}" aria-label="Couleur de ${escapeHtml(m.name)}" class="w-10 h-10 bg-transparent border border-white/10 rounded-lg cursor-pointer" />
            <button type="button" data-profile-delete="${escapeHtml(m.name)}" class="ml-auto min-h-[40px] px-3 rounded-xl bg-rose-950 text-rose-200 text-xs font-bold cursor-pointer">Supprimer</button>
          </div>`).join('') : '<p class="text-xs text-slate-500">Aucun membre supplémentaire pour le moment.</p>';
      }
    }
    function addCustomMember() {
      const nameEl = document.getElementById('profile-new-name');
      const colorEl = document.getElementById('profile-new-color');
      const photoEl = document.getElementById('profile-new-photo');
      if (!nameEl || !colorEl) return;
      const name = nameEl.value.trim().replace(/\s+/g, ' ').slice(0, 20);
      if (!name) { showToast('Donne un nom au membre'); return; }
      const key = name.toLowerCase();
      const labels = FIXED_OWNERS.concat(FIXED_OWNERS.map((n) => profileLabel(n)), customNames());
      if (labels.some((label) => String(label).toLowerCase() === key)) { showToast('Ce nom existe déjà'); return; }
      const finalize = (photoDataUrl) => {
        if (!Array.isArray(state.customMembers)) state.customMembers = [];
        state.customMembers.push({ name, color: colorEl.value });
        if (photoDataUrl) {
          if (!state.profilePhotos || typeof state.profilePhotos !== 'object') state.profilePhotos = {};
          state.profilePhotos[name] = photoDataUrl;
        }
        nameEl.value = ''; if (photoEl) photoEl.value = '';
        saveState(); renderOwnerControls(); renderProfilesUI(); renderAll(); renderHomeFamily();
        showToast(`${name} ajouté ✓`);
      };
      const file = photoEl && photoEl.files && photoEl.files[0];
      if (!file) { finalize(null); return; }
      const reader = new FileReader();
      reader.onload = () => openCropModal(String(reader.result), finalize);
      reader.readAsDataURL(file);
    }
    function recolorCustomMember(name, color) {
      const m = customMembers().find((x) => x.name === name);
      if (!m || !/^#[0-9a-fA-F]{6}$/.test(String(color || ''))) return;
      m.color = String(color);
      saveState(); renderOwnerControls(); renderProfilesUI(); renderAll();
    }
    function deleteCustomMember(name) {
      if (!isCustomMember(name)) return;
      if (!window.confirm(`Supprimer ${name} ? Ses tâches, rotations et rendez-vous seront réattribués à « Famille ».`)) return;
      state.tasks.forEach((t) => {
        if (t.owner === name) t.owner = 'Famille';
        if (t.ownerOverrides) Object.keys(t.ownerOverrides).forEach((d) => { if (t.ownerOverrides[d] === name) t.ownerOverrides[d] = 'Famille'; });
        if (Array.isArray(t.rotationOwners)) {
          t.rotationOwners = t.rotationOwners.filter((n) => n !== name);
          if (!t.rotationOwners.length) t.rotationEnabled = false;
        }
      });
      (Array.isArray(state.agenda) ? state.agenda : []).forEach((ev) => { if (ev.who === name) ev.who = 'Famille'; });
      if (state.dog && state.dog.lastBy === name) state.dog.lastBy = null;
      state.customMembers = customMembers().filter((m) => m.name !== name);
      saveState(); renderOwnerControls(); renderProfilesUI(); renderAll();
      showToast(`${name} supprimé`);
    }
    document.getElementById('btn-add-profile')?.addEventListener('click', addCustomMember);
    document.getElementById('profiles-fixed')?.addEventListener('click', (e) => {
      const button = e.target.closest('[data-rename-profile]');
      if (!button) return;
      const key = button.dataset.renameProfile;
      const input = document.querySelector(`[data-profile-name-input="${key}"]`);
      renameFixedOwner(key, input?.value);
    });
    document.getElementById('profiles-fixed')?.addEventListener('click', (e) => {
      if (!e.target.closest('[data-rename-pet]')) return;
      const input = document.querySelector('[data-pet-name-input]');
      const name = String(input?.value || '').trim().replace(/\s+/g, ' ').slice(0, 20);
      if (!name) { showToast('Donne un nom à l’animal'); return; }
      state.petName = name;
      saveState(); renderHomeFamily(); renderProfilesUI(); renderAll();
      showToast(`✓ Animal renommé en ${name}`);
    });
    function moveProfileOrder(key, dir) {
      const keys = profileOrderKeys();
      const i = keys.indexOf(key);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= keys.length) return;
      [keys[i], keys[j]] = [keys[j], keys[i]];
      state.profileOrder = keys;
      saveState(); renderHomeFamily(); renderProfilesUI();
    }
    document.getElementById('profile-order-list')?.addEventListener('click', (e) => {
      const up = e.target.closest('[data-order-up]');
      const down = e.target.closest('[data-order-down]');
      if (up) moveProfileOrder(up.dataset.orderUp, -1);
      else if (down) moveProfileOrder(down.dataset.orderDown, 1);
    });
    document.getElementById('profile-new-name')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') addCustomMember(); });
    document.getElementById('profiles-custom')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-profile-delete]');
      if (btn) deleteCustomMember(btn.dataset.profileDelete);
    });
    document.getElementById('profiles-custom')?.addEventListener('change', (e) => {
      const input = e.target.closest('[data-profile-color]');
      if (input) recolorCustomMember(input.dataset.profileColor, input.value);
    });
    document.addEventListener('change', (e) => {
      const input = e.target.closest('input[data-profile-photo]');
      if (!input) return;
      const file = input.files && input.files[0];
      if (!file) return;
      const key = input.dataset.profilePhoto;
      const reader = new FileReader();
      reader.onload = () => {
        openCropModal(String(reader.result), (dataUrl) => {
          if (!state.profilePhotos || typeof state.profilePhotos !== 'object') state.profilePhotos = {};
          state.profilePhotos[key] = dataUrl;
          saveState(); renderHomeFamily(); renderProfilesUI();
          showToast('Photo mise à jour ✓');
        });
      };
      reader.readAsDataURL(file);
      input.value = '';
    });

    // ---------- Recadrage de photo de profil ----------
    let cropOnConfirm = null;
    function openCropModal(src, onConfirm) {
      const modal = document.getElementById('crop-modal');
      const img = document.getElementById('crop-image');
      if (!modal || !img) { onConfirm(src); return; }
      cropOnConfirm = onConfirm;
      const z = document.getElementById('crop-zoom'); if (z) z.value = '1';
      const x = document.getElementById('crop-x'); if (x) x.value = '0';
      const y = document.getElementById('crop-y'); if (y) y.value = '0';
      modal.classList.remove('hidden'); modal.classList.add('flex');
      img.onload = () => updateCrop();
      img.src = src;
    }
    function cropGeometry() {
      const frame = document.getElementById('crop-frame');
      const img = document.getElementById('crop-image');
      const S = (frame && frame.clientWidth) || 260;
      const iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
      const zoom = parseFloat(document.getElementById('crop-zoom')?.value || '1') || 1;
      const scale = (S / Math.min(iw, ih)) * zoom;
      const dw = iw * scale, dh = ih * scale;
      const px = parseFloat(document.getElementById('crop-x')?.value || '0') || 0;
      const py = parseFloat(document.getElementById('crop-y')?.value || '0') || 0;
      const minX = Math.min(0, S - dw), minY = Math.min(0, S - dh);
      const offX = minX + ((px + 100) / 200) * (0 - minX);
      const offY = minY + ((py + 100) / 200) * (0 - minY);
      return { S, scale, dw, dh, offX, offY, minX, minY };
    }
    function updateCrop() {
      const img = document.getElementById('crop-image');
      if (!img || !img.naturalWidth) return;
      const g = cropGeometry();
      img.style.width = g.dw + 'px';
      img.style.height = g.dh + 'px';
      img.style.left = g.offX + 'px';
      img.style.top = g.offY + 'px';
    }
    function closeCropModal() {
      const modal = document.getElementById('crop-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
      cropOnConfirm = null;
    }
    function confirmCrop() {
      const img = document.getElementById('crop-image');
      const cb = cropOnConfirm;
      if (!img || !img.naturalWidth || !cb) { closeCropModal(); return; }
      const g = cropGeometry();
      const canvas = document.createElement('canvas');
      canvas.width = 200; canvas.height = 200;
      canvas.getContext('2d').drawImage(img, -g.offX / g.scale, -g.offY / g.scale, g.S / g.scale, g.S / g.scale, 0, 0, 200, 200);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      closeCropModal();
      cb(dataUrl);
    }
    ['crop-zoom', 'crop-x', 'crop-y'].forEach((id) => document.getElementById(id)?.addEventListener('input', updateCrop));
    let cropDrag = null;
    const cropFrameEl = document.getElementById('crop-frame');
    if (cropFrameEl) {
      cropFrameEl.addEventListener('pointerdown', (e) => {
        cropDrag = { x: e.clientX, y: e.clientY };
        try { cropFrameEl.setPointerCapture(e.pointerId); } catch {}
      });
      cropFrameEl.addEventListener('pointermove', (e) => {
        if (!cropDrag) return;
        const dx = e.clientX - cropDrag.x, dy = e.clientY - cropDrag.y;
        cropDrag.x = e.clientX; cropDrag.y = e.clientY;
        const g = cropGeometry();
        const xSlider = document.getElementById('crop-x');
        const ySlider = document.getElementById('crop-y');
        if (xSlider && g.minX < 0 && dx) xSlider.value = String(Math.max(-100, Math.min(100, 100 - 200 * (g.offX + dx) / g.minX)));
        if (ySlider && g.minY < 0 && dy) ySlider.value = String(Math.max(-100, Math.min(100, 100 - 200 * (g.offY + dy) / g.minY)));
        updateCrop();
      });
      const endCropDrag = () => { cropDrag = null; };
      cropFrameEl.addEventListener('pointerup', endCropDrag);
      cropFrameEl.addEventListener('pointercancel', endCropDrag);
    }
    document.getElementById('crop-confirm')?.addEventListener('click', confirmCrop);
    document.getElementById('crop-cancel')?.addEventListener('click', closeCropModal);
    document.getElementById('crop-modal')?.addEventListener('click', (e) => { if (e.target.id === 'crop-modal') closeCropModal(); });
    // ---------- Défi en famille (début) ----------
    function familyChallenge() {
      const c = state.familyChallenge;
      if (!c || typeof c !== 'object') return { active: false, title: '', target: 5, progress: 0, reward: '', completedAt: '' };
      return {
        active: Boolean(c.active),
        title: String(c.title || '').slice(0, 60),
        target: Math.max(1, Math.min(99, parseInt(c.target, 10) || 5)),
        progress: Math.max(0, parseInt(c.progress, 10) || 0),
        reward: String(c.reward || '').slice(0, 60),
        completedAt: typeof c.completedAt === 'string' ? c.completedAt : '',
      };
    }
    let lastFamilyDoneSignature = null;
    function syncFamilyChallenge() {
      const ch = familyChallenge();
      const doneIds = (Array.isArray(state.tasks) ? state.tasks : []).filter((t) => t.done).map((t) => t.id).sort().join(',');
      if (lastFamilyDoneSignature !== null && ch.active) {
        const prev = new Set(lastFamilyDoneSignature.split(',').filter(Boolean));
        const added = doneIds.split(',').filter((id) => id && !prev.has(id));
        if (added.length) {
          const progress = Math.min(ch.target, ch.progress + added.length);
          const justCompleted = progress >= ch.target && !ch.completedAt;
          state.familyChallenge = { ...ch, progress, completedAt: justCompleted ? new Date().toISOString() : ch.completedAt };
          saveState();
          if (justCompleted) showToast(`🎉 Défi « ${ch.title} » réussi en famille ! ${ch.reward || ''}`);
        }
      }
      lastFamilyDoneSignature = doneIds;
      renderFamilyChallengeChip();
    }
    function renderFamilyChallengeChip() {
      const chip = document.getElementById('family-challenge-chip');
      if (!chip) return;
      const ch = familyChallenge();
      if (!ch.active || !ch.title) { chip.classList.add('hidden'); chip.classList.remove('flex'); return; }
      const done = Boolean(ch.completedAt) || ch.progress >= ch.target;
      const label = document.getElementById('family-challenge-label');
      if (label) label.textContent = done ? `${ch.title} ✅` : `${ch.title} ${ch.progress}/${ch.target}`;
      chip.title = done ? `Défi réussi en famille ! ${ch.reward || ''}` : `Défi en famille : ${ch.progress}/${ch.target} tâches • Récompense : ${ch.reward || 'à définir'}`;
      chip.classList.remove('hidden');
      chip.classList.add('flex');
    }
    function renderFamilyChallengeSettings() {
      const ch = familyChallenge();
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      set('fc-title', ch.title);
      set('fc-target', String(ch.target));
      set('fc-reward', ch.reward);
      const toggle = document.getElementById('btn-fc-toggle');
      if (toggle) toggle.textContent = ch.active ? 'Désactiver le défi' : 'Activer le défi';
      const status = document.getElementById('fc-status');
      if (status) status.textContent = ch.active ? `Progression : ${ch.progress}/${ch.target}${ch.completedAt ? ' • ✅ Défi réussi !' : ''}` : 'Défi désactivé';
    }
    document.getElementById('btn-fc-save')?.addEventListener('click', () => {
      const title = (document.getElementById('fc-title')?.value || '').trim().slice(0, 60);
      const target = Math.max(1, Math.min(99, parseInt(document.getElementById('fc-target')?.value, 10) || 5));
      const reward = (document.getElementById('fc-reward')?.value || '').trim().slice(0, 60);
      if (!title) { showToast('Donne un titre au défi'); return; }
      const prev = familyChallenge();
      const sameTitle = prev.title === title;
      state.familyChallenge = { active: true, title, target, reward, progress: sameTitle ? prev.progress : 0, completedAt: sameTitle ? prev.completedAt : '' };
      lastFamilyDoneSignature = null;
      saveState(); renderFamilyChallengeSettings(); renderFamilyChallengeChip();
      showToast('🎯 Défi en famille enregistré ✓');
    });
    document.getElementById('btn-fc-toggle')?.addEventListener('click', () => {
      const ch = familyChallenge();
      state.familyChallenge = { ...ch, active: !ch.active };
      lastFamilyDoneSignature = null;
      saveState(); renderFamilyChallengeSettings(); renderFamilyChallengeChip();
      showToast(ch.active ? 'Défi désactivé' : 'Défi activé ✓');
    });
    document.getElementById('btn-fc-reset')?.addEventListener('click', () => {
      const ch = familyChallenge();
      state.familyChallenge = { ...ch, progress: 0, completedAt: '' };
      lastFamilyDoneSignature = null;
      saveState(); renderFamilyChallengeSettings(); renderFamilyChallengeChip();
      showToast('Jauge remise à zéro');
    });
    // ---------- Défi en famille (fin) ----------

    // ---------- Planning visuel simplifié enfant (début) ----------
    const KID_MOMENT_ICONS = { matin: '🌅', jour: '☀️', soir: '🌙' };
    function renderKidSimple() {
      const box = document.getElementById('kid-simple-list');
      if (!box) return;
      const iso = todayISO();
      const tasks = (Array.isArray(state.tasks) ? state.tasks : []).filter((t) => isHugoInvolved(t) && isTaskScheduledToday(t, todayDayIndex(), iso));
      tasks.sort((a, b) => (Number(a.done) - Number(b.done)) || normalizeMoment(a.moment).localeCompare(normalizeMoment(b.moment)));
      box.innerHTML = tasks.length ? tasks.map((t) => {
        const icon = KID_MOMENT_ICONS[normalizeMoment(t.moment)] || '📋';
        return `<button type="button" data-simple-task="${escapeHtml(t.id)}" class="w-full min-h-[88px] rounded-2xl p-4 flex items-center gap-4 text-left cursor-pointer transition ${t.done ? 'bg-teal-600/25 border border-teal-400/50' : 'bg-white/[0.04] border border-white/10'}"><span class="text-4xl shrink-0">${icon}</span><span class="flex-1 min-w-0"><span class="block text-lg font-extrabold ${t.done ? 'line-through text-slate-400' : 'text-white'}">${escapeHtml(t.title)}</span><span class="block text-xs font-bold text-slate-400 mt-1">${t.done ? '✅ Fait !' : 'Toucher pour cocher'}</span></span><span class="w-12 h-12 rounded-full border-2 shrink-0 flex items-center justify-center text-2xl ${t.done ? 'bg-teal-500 border-teal-400 text-white' : 'border-white/30 text-transparent'}">✓</span></button>`;
      }).join('') : '<p class="text-center text-slate-400 py-6">🎉 Aucune tâche pour aujourd’hui !</p>';
    }
    document.getElementById('kid-simple-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-simple-task]');
      if (!btn) return;
      const t = (Array.isArray(state.tasks) ? state.tasks : []).find((x) => x.id === btn.dataset.simpleTask);
      if (!t) return;
      const effOwner = getEffectiveTaskOwner(t, todayISO());
      if (effOwner === 'Hugo' || hasFamilyHugoStars(t, todayISO())) toggleHugoTaskDone(t, !t.done, e);
      else { pushUndoSnapshot(); t.done = !t.done; saveState(); }
      renderKidSimple();
      renderKidSpace();
    });
    // ---------- Planning visuel simplifié enfant (fin) ----------

    // ---------- Suggestions de repas (début) ----------
    const RECIPE_IDEAS = [
      { id: 'r-pates-tomate', title: '🍝 Pâtes sauce tomate', needs: ['pates', 'tomate'] },
      { id: 'r-crepes', title: '🥞 Crêpes', needs: ['farine', 'oeuf', 'lait'] },
      { id: 'r-omelette', title: '🍳 Omelette', needs: ['oeuf'] },
      { id: 'r-riz-poulet', title: '🍚 Riz au poulet', needs: ['riz', 'poulet'] },
      { id: 'r-croque', title: '🥪 Croque-monsieur', needs: ['pain', 'jambon', 'fromage'] },
      { id: 'r-gateau-choco', title: '🍫 Gâteau au chocolat', needs: ['farine', 'oeuf', 'chocolat', 'sucre'] },
      { id: 'r-porridge', title: '🥣 Porridge', needs: ['flocon', 'lait'] },
      { id: 'r-soupe-lentilles', title: '🍲 Soupe de lentilles', needs: ['lentille'] },
      { id: 'r-puree', title: '🥔 Purée maison', needs: ['pomme de terre'] },
      { id: 'r-riz-oeuf', title: '🍚 Riz aux oeufs', needs: ['riz', 'oeuf'] },
    ];
    function normalizeText(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae'); }
    function stockHasKeyword(keyword) {
      const k = normalizeText(keyword);
      if (!k) return false;
      return stockList().some((x) => (Number(x.qty) || 0) > 0 && normalizeText(x.name).includes(k));
    }
    function suggestionFromNeeds(id, title, needs) {
      const missing = needs.filter((n) => !stockHasKeyword(n));
      return { id, title, needs, missing, ready: missing.length === 0 };
    }
    function mealSuggestions() {
      const builtin = RECIPE_IDEAS.map((r) => suggestionFromNeeds(r.id, r.title, r.needs));
      const dishes = (Array.isArray(state.dishes) ? state.dishes : []).map((d) => {
        const needs = String(d.ingredients || '').split(',').map((s) => s.trim()).filter(Boolean);
        return needs.length ? suggestionFromNeeds(`dish-${d.id}`, d.name, needs) : null;
      }).filter(Boolean);
      return builtin.concat(dishes)
        .sort((a, b) => (Number(b.ready) - Number(a.ready)) || (a.missing.length - b.missing.length) || a.title.localeCompare(b.title, 'fr'))
        .slice(0, 10);
    }
    // Case du planning qui recevra l'idée choisie : celle touchée, sinon la première libre
    var mealTarget = null;
    function nextFreeMeal() {
      for (let w = mealWeekShown; w < 2; w++) {
        const week = w ? state.mealsNext : state.meals;
        for (let i = w ? 0 : todayDayIndex(); i < 7; i++) {
          const slot = ['dinner', 'lunch'].find((k) => week?.[i] && !isRealMeal(week[i][k]));
          if (slot) return { w, i, slot };
        }
      }
      return { w: mealWeekShown, i: todayDayIndex(), slot: 'dinner' };
    }
    function showMealTarget() {
      const t = mealTarget || nextFreeMeal(); const day = (t.w ? state.mealsNext : state.meals)?.[t.i];
      const el = document.getElementById('meal-target');
      if (el && day) el.textContent = `Pour : ${day.day} ${t.slot === 'lunch' ? 'midi' : 'soir'}${t.w ? ' (semaine prochaine)' : ''}`;
    }
    function chooseSuggestion(id) {
      const s = mealSuggestions().find((x) => x.id === id); if (!s) return;
      const t = mealTarget || nextFreeMeal(); const week = t.w ? state.mealsNext : state.meals;
      pushUndoSnapshot(); week[t.i][t.slot] = s.title; mealTarget = null; mealWeekShown = t.w;
      saveState(); renderDashboard(); renderMealsAndGroceries();
      showToast(`${s.title} : ${week[t.i].day} ${t.slot === 'lunch' ? 'midi' : 'soir'}`);
    }
    function closeDishModal() { document.getElementById('dish-modal')?.classList.add('hidden'); }
    function renderMealSuggestions() {
      const box = document.getElementById('meal-suggestions');
      if (!box) return;
      const suggestions = mealSuggestions();
      showMealTarget();
      box.innerHTML = suggestions.length ? suggestions.map((s) => `
        <div class="rounded-xl bg-white/[0.03] border border-white/10 p-2.5 space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm font-extrabold text-white">${escapeHtml(s.title)}</span>
            ${s.ready ? '<span class="text-[11px] font-bold text-emerald-300 shrink-0">✅ Tout est là</span>' : `<span class="text-[11px] font-bold text-amber-300 shrink-0">Manque : ${escapeHtml(s.missing.join(', '))}</span>`}
          </div>
          <button type="button" data-suggest-pick="${escapeHtml(s.id)}" class="min-h-[36px] px-3 rounded-lg bg-amber-500 text-slate-950 text-xs font-extrabold cursor-pointer">Choisir</button>
          ${!s.ready && s.missing.length <= 4 ? `<button type="button" data-suggest-add="${escapeHtml(s.id)}" class="min-h-[36px] px-3 rounded-lg bg-teal-600/25 hover:bg-teal-600/40 border border-teal-400/40 text-teal-200 text-xs font-extrabold cursor-pointer">🛒 Ajouter les manquants</button>` : ''}
        </div>`).join('') : '<p class="text-xs text-slate-500">Ajoutez des produits au stock pour voir des idées de repas.</p>';
    }
    function addSuggestionMissing(id) {
      const s = mealSuggestions().find((x) => x.id === id);
      if (!s || !s.missing.length) return;
      s.missing.forEach((m) => addGroceryItem(m));
      renderMealSuggestions();
      showToast(`🛒 ${s.missing.length} ingrédient(s) ajouté(s) aux courses`);
    }
    document.getElementById('meal-suggestions')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-suggest-add]');
      if (btn) addSuggestionMissing(btn.dataset.suggestAdd);
      const pick = e.target.closest('[data-suggest-pick]');
      if (pick) chooseSuggestion(pick.dataset.suggestPick);
    });
    // ---------- Suggestions de repas (fin) ----------

    // ---------- Notes partagées ----------
    function normalizeNoteList(list) {
      if (!Array.isArray(list)) return [];
      const seen = new Set();
      const out = [];
      list.forEach((n) => {
        if (!n || typeof n.text !== 'string') return;
        const text = n.text.trim().slice(0, 140);
        if (!text) return;
        const id = typeof n.id === 'string' && n.id ? n.id : `n-${out.length}-${text.slice(0, 8)}`;
        if (seen.has(id)) return;
        seen.add(id);
        out.push({ id, text, author: typeof n.author === 'string' && n.author ? n.author.slice(0, 20) : 'Famille', createdAt: typeof n.createdAt === 'string' ? n.createdAt : '' });
      });
      return out;
    }
    function noteList() { return Array.isArray(state.noteList) ? state.noteList : []; }
    function renderNotes() {
      const list = document.getElementById('notes-list');
      if (!list) return;
      const notes = noteList();
      list.innerHTML = notes.length ? notes.map((n) => {
        const date = n.createdAt ? new Date(n.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'numeric' }) : '';
        return `<div class="flex items-start gap-2 rounded-xl bg-white/[0.03] border border-white/[0.06] p-2"><div class="flex-1 min-w-0"><div class="text-xs sm:text-sm text-slate-100 break-words">${escapeHtml(n.text)}</div><div class="flex items-center gap-1.5 mt-1"><span class="inline-flex px-1.5 py-0.5 rounded text-[11px] font-bold ${badgeClass(n.author)}" style="${badgeStyle(n.author)}">${escapeHtml(n.author)}</span>${date ? `<span class="text-[11px] text-slate-500">${date}</span>` : ''}</div></div><button type="button" data-note-delete="${escapeHtml(n.id)}" aria-label="Supprimer la note" class="min-h-[32px] px-2 rounded-lg text-slate-500 hover:text-rose-300 cursor-pointer shrink-0">✕</button></div>`;
      }).join('') : '<p class="text-xs text-slate-500 py-1">Aucune note pour le moment. Écrivez un mot pour la famille !</p>';
    }
    function addNote() {
      const textEl = document.getElementById('note-text');
      const authorEl = document.getElementById('note-author');
      if (!textEl) return;
      const text = textEl.value.trim().slice(0, 140);
      if (!text) { showToast('Écrivez d’abord une note'); return; }
      if (!Array.isArray(state.noteList)) state.noteList = [];
      state.noteList.unshift({ id: `n-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, text, author: authorEl?.value || 'Famille', createdAt: new Date().toISOString() });
      textEl.value = '';
      saveState(); renderNotes(); showToast('📝 Note ajoutée');
    }
    function deleteNote(id) {
      pushUndoSnapshot();
      state.noteList = noteList().filter((n) => n.id !== id);
      saveState(); renderNotes();
    }
    document.getElementById('note-form')?.addEventListener('submit', (e) => { e.preventDefault(); addNote(); });
    document.getElementById('notes-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-note-delete]');
      if (btn) deleteNote(btn.dataset.noteDelete);
    });

    function homePeriodForDate(date = new Date()) {
      const minutes = date.getHours() * 60 + date.getMinutes();
      if (minutes >= 20 * 60 || minutes <= 7 * 60) return 'nuit';
      if (minutes <= 9 * 60) return 'leve';
      if (minutes <= 18 * 60) return 'jour';
      return 'coucher';
    }
    function homeBackgroundForPeriod(period) {
      return `assets/home-bg-${period}.jpg`;
    }
    function homeWeatherKind(code) {
      if (code === null || code === undefined || code === '') return null;
      const value = Number(code);
      if (!Number.isFinite(value)) return null;
      if (value === 0 || value === 1) return 'clearsky';
      if (value === 45 || value === 48) return 'fog';
      if (value === 2 || value === 3) return 'cloudy';
      if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(value)) return 'rain';
      if ([71, 73, 75, 77, 85, 86].includes(value)) return 'snow';
      if ([95, 96, 99].includes(value)) return 'storm';
      return null;
    }
    function homeSceneMood(date = new Date(), weatherCode = null, online = true) {
      const period = homePeriodForDate(date);
      return { period, weather: online ? homeWeatherKind(weatherCode) : null, lights: period !== 'jour' };
    }
    function homeBubbleMessages(date = new Date(), weatherCode = null, online = true) {
      const period = homePeriodForDate(date);
      const hour = date.getHours();
      const greeting = hour >= 21 || hour < 5 ? 'Bonne nuit !' : hour >= 18 ? 'Bonsoir !' : hour < 12 ? 'Bonjour !' : 'Bel après-midi !';
      const weather = online ? homeWeatherKind(weatherCode) : null;
      const weatherText = {
        clearsky: 'Belle journée ensoleillée !',
        cloudy: 'Un ciel un peu nuageux aujourd’hui.',
        fog: 'Brouillard : roulez prudemment !',
        rain: 'Pensez aux parapluies !',
        snow: 'Couvrez-vous bien pour sortir !',
        storm: 'Restez au chaud pendant l’orage !',
      }[weather] || '';
      const messages = {
        leve: ['Le soleil se lève en famille !', 'Pensez à préparer les sacs !'],
        jour: ['Tout se passe bien à la maison !', 'Une petite mission en famille ?'],
        coucher: ['La maison se prépare à se reposer !', 'Bonne soirée en famille !'],
        nuit: ['Douce nuit en famille !', 'La maison veille sur vous !'],
      }[period];
      return [
        { title: greeting, text: messages[0] },
        { title: greeting, text: weatherText || messages[1] },
        { title: 'La famille', text: 'Une maison bien organisée, une vie plus sereine !' },
      ];
    }
    function renderHomeScene(now = new Date()) {
      const scene = document.getElementById('home-scene');
      if (!scene) return;
      const online = navigator.onLine !== false;
      const mood = homeSceneMood(now, currentHomeWeather?.code, online);
      if (document.body?.style) {
        document.body.style.setProperty('--home-background', `url("${homeBackgroundForPeriod(mood.period)}")`);
        document.body.dataset.homePeriod = mood.period;
      }
      scene.setAttribute('data-period', mood.period);
      scene.setAttribute('data-weather', mood.weather || 'auto');
      scene.setAttribute('data-lights', mood.lights ? 'on' : 'off');
    }
    function petLabel() {
      return (state.petName && String(state.petName).trim()) || 'Pom-Pom';
    }
    function profileOrderKeys() {
      const all = ['Maman', 'Papa', 'Pom-Pom', 'Hugo'].concat(customNames());
      const saved = Array.isArray(state.profileOrder) ? state.profileOrder : [];
      const ordered = saved.filter((k) => all.includes(k));
      return ordered.concat(all.filter((k) => !ordered.includes(k)));
    }
    function homeFamilyProfiles() {
      const profiles = [
        { key: 'Maman', label: profileLabel('Maman'), photo: '1030 50 110 110', icon: '👩' },
        { key: 'Papa', label: profileLabel('Papa'), photo: '', icon: '👨' },
        { key: 'Pom-Pom', label: petLabel(), photo: '1290 50 110 110', icon: '🐶' },
        { key: 'Hugo', label: profileLabel('Hugo'), photo: '1160 50 110 110', icon: '🧒' },
      ].concat(customMembers().map((m) => ({ key: m.name, label: m.name, photo: '', icon: '👤', color: m.color, custom: true })));
      const order = profileOrderKeys();
      profiles.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
      return profiles;
    }
    function homeProfileVisual(profile, uploaded) {
      const photoUrl = uploaded[profile.key];
      return photoUrl
        ? `<img class="home-avatar-photo" src="${photoUrl}" alt="" />`
        : profile.photo
          ? `<svg class="home-avatar-photo" viewBox="${profile.photo}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="assets/home-reference.png" x="0" y="0" width="1536" height="1024" /></svg>`
          : `<span class="home-profile-emoji"${profile.color ? ` style="color:${escapeHtml(profile.color)}"` : ''}>${profile.icon}</span>`;
    }
    function renderHomeFamily() {
      const container = document.getElementById('home-family-avatars');
      if (!container) return;
      const uploaded = (state.profilePhotos && typeof state.profilePhotos === 'object') ? state.profilePhotos : {};
      const profiles = homeFamilyProfiles();
      container.innerHTML = profiles.map((profile) => {
        const visual = homeProfileVisual(profile, uploaded);
        return `<button type="button" class="home-profile-button" data-home-profile="${escapeHtml(profile.key)}" aria-label="Ouvrir l’espace de ${escapeHtml(profile.label)}"><span class="home-profile-photo">${visual}</span><span class="home-profile-label">${escapeHtml(profile.label)}</span></button>`;
      }).join('');
    }
    // ---------- Page animal de compagnie ----------
    function openPetPage() {
      const modal = document.getElementById('pet-page-modal');
      if (!modal) return;
      ['pet-meal-who', 'pet-treat-who', 'pet-water-who'].forEach((id) => fillSelectOptions(id, ['Papa', 'Maman', 'Hugo', ...customNames()]));
      showPetView('accueil');
      modal.classList.remove('hidden'); modal.classList.add('flex');
    }
    function closePetPage() {
      const modal = document.getElementById('pet-page-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    }
    // ---------- Univers animal : navigation entre les pages ----------
    const PET_VIEWS = { accueil: 'pet-view-accueil', sorties: 'pet-view-sorties', repas: 'pet-view-repas', sante: 'pet-view-sante', documents: 'pet-view-documents', reglages: 'pet-view-reglages' };
    function showPetView(name) {
      const target = PET_VIEWS[name];
      if (!target) { showToast('Page à venir dans une prochaine version'); return; }
      Object.entries(PET_VIEWS).forEach(([key, id]) => document.getElementById(id)?.classList.toggle('hidden', key !== name));
      document.querySelectorAll('[data-pet-nav]').forEach((b) => b.classList.toggle('active', b.dataset.petNav === name));
      renderPetPage();
    }
    function petLocalDayKey(date) {
      const p = (n) => String(n).padStart(2, '0');
      return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
    }
    function petLast7Days() {
      const days = [];
      for (let i = 6; i >= 0; i--) {
        const dt = new Date();
        dt.setDate(dt.getDate() - i);
        days.push({ key: petLocalDayKey(dt), label: dt.toLocaleDateString('fr-FR', { weekday: 'narrow' }) });
      }
      return days;
    }
    function petWalkMinutes(w) { return Number(w.duration) || 0; }
    function petChartHTML(days, values, unit) {
      const max = Math.max(1, ...values);
      return days.map((day, i) => {
        const v = values[i];
        const h = v > 0 ? Math.max(6, Math.round((v / max) * 70)) : 0;
        return `<div class="pet-chart-col"><span class="pet-chart-value">${v > 0 ? v + unit : ''}</span><div class="pet-chart-bar-track"><div class="pet-chart-bar${v > 0 ? '' : ' pet-chart-bar-empty'}" style="height:${h}%"></div></div><span class="pet-chart-label">${day.label}</span></div>`;
      }).join('');
    }
    function petInfoRow(label, value) {
      return `<div class="pet-info-row"><span>${label}</span><span class="pet-walk-by">${value}</span></div>`;
    }
    function petFormatDate(iso, withTime) {
      if (!iso) return '—';
      const dt = new Date(iso);
      if (Number.isNaN(dt.getTime())) return escapeHtml(String(iso));
      const dateStr = dt.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: withTime ? undefined : 'numeric' });
      return withTime ? `${dateStr} • ${dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : dateStr;
    }
    function petAllRdvs() {
      const d = state.dog || {};
      if (!Array.isArray(d.rdvs)) d.rdvs = [];
      if (d.rdv && (d.rdv.at || d.rdv.title) && !d.rdvs.some((r) => r.at === d.rdv.at && r.title === d.rdv.title)) {
        d.rdvs.push({ id: 'legacy', ...d.rdv });
      }
      if (d.rdv) d.rdv = {};
      return d.rdvs;
    }
    function petNextRdv() {
      const today = todayISO();
      const sorted = [...petAllRdvs()].sort((a, b) => String(a.at || '9999').localeCompare(String(b.at || '9999')));
      const upcoming = sorted.filter((r) => r.at && r.at >= today);
      return upcoming[0] || [...sorted].reverse()[0] || null;
    }
    function petDaysUntil(iso) {
      if (!iso) return null;
      const target = new Date(iso);
      if (Number.isNaN(target.getTime())) return null;
      const now = new Date();
      const targetDay = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
      const todayDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
      return Math.round((targetDay - todayDay) / 86400000);
    }
    function petDaysLabel(iso) {
      const days = petDaysUntil(iso);
      if (days === null) return '';
      if (days > 1) return `Dans ${days} jours`;
      if (days === 1) return 'Demain';
      if (days === 0) return 'Aujourd’hui';
      return `En retard de ${Math.abs(days)} j`;
    }
    function petProgressPct(last, next) {
      if (!last || !next) return null;
      const total = new Date(next).getTime() - new Date(last).getTime();
      if (total <= 0) return null;
      return Math.max(0, Math.min(100, Math.round(((Date.now() - new Date(last).getTime()) / total) * 100)));
    }
    function petRecLabel(rec) {
      return { once: 'Une fois', daily: 'Quotidien', weekly: 'Hebdomadaire', monthly: 'Mensuel' }[rec] || '';
    }
    function petRebuildSync() {
      if (!Array.isArray(state.agenda)) state.agenda = [];
      if (!Array.isArray(state.tasks)) state.tasks = [];
      state.agenda = state.agenda.filter((e) => !String(e.id || '').startsWith('pet-'));
      state.tasks = state.tasks.filter((t) => !String(t.id || '').startsWith('pet-task-'));
      const d = state.dog || {};
      const pet = petLabel();
      const pushAgenda = (id, title, date, time) => {
        if (!date) return;
        state.agenda.push({ id: `pet-${id}`, title, date, time: time || '', who: pet, category: 'pet' });
      };
      const pushTask = (id, title, date, owner) => {
        if (!date) return;
        state.tasks.push({ id: `pet-task-${id}`, title, owner: owner || 'Famille', moment: 'jour', recurrence: 'once', done: false, createdDate: date, dueDate: date });
      };
      petAllRdvs().forEach((r, i) => pushAgenda(`rdv-${r.id || i}`, `📅 ${r.title || 'RDV vétérinaire'} (${pet})`, r.at, r.time));
      (Array.isArray(d.treatments) ? d.treatments : []).forEach((t, i) => {
        const key = t.id || `t${i}`;
        if (!t.done && t.nextAt) {
          pushAgenda(`treat-${key}`, `💊 ${t.name} (${pet})`, t.nextAt, t.nextTime);
          pushTask(`treat-${key}`, `💊 ${t.name} (${pet})`, t.nextAt, t.by);
        }
      });
      (Array.isArray(d.vaccins) ? d.vaccins : []).forEach((v, i) => pushAgenda(`vaccin-${v.id || i}`, `💉 ${v.name} (${pet})`, v.date));
      pushAgenda('prev-antipuce', `🐾 Anti-puces / Tiques (${pet})`, d.antipuceNext, '10:00');
      pushAgenda('prev-vermi', `💊 Vermifuge (${pet})`, d.vermifugeNext, '10:00');
      pushAgenda('prev-grooming', `✂ Toilettage (${pet})`, d.groomingNext, '14:00');
      pushTask('prev-antipuce', `🐾 Anti-puces / Tiques (${pet})`, d.antipuceNext);
      pushTask('prev-vermi', `💊 Vermifuge (${pet})`, d.vermifugeNext);
      pushTask('prev-grooming', `✂ Toilettage (${pet})`, d.groomingNext);
    }
    function petTypesBarsHTML(counts) {
      const entries = Object.entries(counts);
      const total = entries.reduce((s, [, v]) => s + v, 0);
      if (!total) return '<p class="pet-empty">Note des sorties avec un type pour voir la répartition.</p>';
      const colors = ['#2dd4bf', '#fbbf24', '#34d399', '#38bdf8', '#a78bfa', '#f472b6'];
      return `<div class="pet-bars">${entries.map(([label, value], i) => {
        const pct = Math.round((value / total) * 100);
        const color = colors[i % colors.length];
        return `<div class="pet-bar-row"><div class="pet-row-main"><span><span style="color:${color}">●</span> ${escapeHtml(label)}</span><span class="pet-walk-by">${pct}%</span></div><div class="pet-bar-track"><div class="pet-bar-fill" style="width:${pct}%;background:${color}"></div></div></div>`;
      }).join('')}</div>`;
    }
    function petWalkMoment(iso) {
      const h = new Date(iso).getHours();
      if (h < 12) return 'Matin';
      if (h < 18) return 'Midi';
      return 'Soir';
    }
    function petWalkFullRow(w, i, withDate) {
      const dt = new Date(w.at);
      const timeStr = dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const mins = petWalkMinutes(w);
      const when = withDate ? petFormatDate(w.at, true) : `${petWalkMoment(w.at)} (${timeStr})`;
      const line1 = `${when}${mins ? ` • ${mins} min` : ''} ✓ ${escapeHtml(w.by || '')}`;
      const sub = [w.place, w.type, w.notes].filter(Boolean).map(escapeHtml).join(' • ');
      return `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><span>${line1}</span><span class="pet-row-actions"><button type="button" class="pet-mini-btn" data-pet-action="sortie" data-pet-index="${i}" aria-label="Modifier">✎</button><button type="button" data-pet-del="walks:${i}" class="text-rose-300 text-xs font-bold cursor-pointer" aria-label="Supprimer">✕</button></span></div>${sub ? `<div class="pet-row-sub">${sub}</div>` : ''}</div>`;
    }
    function petRdvCardHTML() {
      const next = petNextRdv();
      if (!next) return '<p class="pet-empty">Aucun rendez-vous planifié.</p>';
      const timeStr = next.time ? ` à ${escapeHtml(next.time)}` : '';
      const who = next.practitioner ? ` • ${escapeHtml(next.practitioner)}` : '';
      return [
        `<div class="pet-info-row"><span>📅 ${next.at ? petFormatDate(next.at) : 'Date à définir'}${timeStr}${who}</span></div>`,
        next.clinic ? `<div class="pet-info-row"><span>🏥 ${escapeHtml(next.clinic)}${next.at ? ` • ${petDaysLabel(next.at)}` : ''}</span></div>` : '',
        next.title ? `<div class="pet-info-row"><span>📝 Motif : ${escapeHtml(next.title)}</span></div>` : '',
        next.address ? `<div class="pet-info-row"><span>📍 ${escapeHtml(next.address)}</span></div>` : '',
      ].filter(Boolean).join('');
    }
    function petRdvCompactHTML() {
      const next = petNextRdv();
      if (!next) return '<p class="pet-empty">Aucun rendez-vous planifié.</p>';
      const dateStr = next.at ? petFormatDate(next.at) : 'Date à définir';
      const timeStr = next.time ? ` à ${escapeHtml(next.time)}` : '';
      const clinic = [next.clinic, next.practitioner].filter(Boolean).map(escapeHtml).join(' • ');
      return `<div class="pet-rdv-compact"><div class="pet-rdv-compact-title">💉 ${escapeHtml(next.title || 'Rendez-vous vétérinaire')}</div><div class="pet-rdv-compact-sub">${dateStr}${timeStr}${clinic ? ` • ${clinic}` : ''}</div></div>`;
    }
    function petPreventionBadge(next) {
      if (!next) return '<span class="pet-badge pet-badge-grey">Non renseigné</span>';
      const days = petDaysUntil(next);
      if (days < 0) return `<span class="pet-badge pet-badge-amber">En retard de ${Math.abs(days)} j</span>`;
      if (days <= 7) return `<span class="pet-badge pet-badge-amber">${days === 0 ? 'À donner aujourd’hui' : `À donner • ${petFormatDate(next)}`}</span>`;
      return `<span class="pet-badge pet-badge-green">À jour • Prochain le ${petFormatDate(next)}</span>`;
    }
    function petPreventionRowsHTML(d, withProgress) {
      const row = (icon, label, last, next, action, badgeKind) => {
        const pct = withProgress ? petProgressPct(last, next) : null;
        let badge = petPreventionBadge(next);
        if (badgeKind === 'grooming' && next) {
          const days = petDaysUntil(next);
          badge = days !== null && days < 0
            ? `<span class="pet-badge pet-badge-amber">En retard de ${Math.abs(days)} j</span>`
            : `<span class="pet-badge pet-badge-teal">Prévu le ${petFormatDate(next)}</span>`;
        }
        return `<div class="pet-info-row pet-row-col pet-row-click" data-pet-action="${action}"><div class="pet-row-main"><span>${icon} ${label}</span><span class="pet-row-actions">${badge}</span></div>${pct !== null ? `<div class="pet-progress"><div class="pet-progress-fill" style="width:${pct}%"></div></div>` : ''}</div>`;
      };
      return [
        row('🐾', 'Anti-puces / Tiques', d.antipuceLast, d.antipuceNext, 'antipuce'),
        row('💊', 'Vermifuge', d.vermifugeLast, d.vermifugeNext, 'vermifuge'),
        row('✂', 'Toilettage', d.groomingLast, d.groomingNext, 'vermifuge', 'grooming'),
      ].join('');
    }
    function petTreatmentsHTML(treatments) {
      return treatments.length ? treatments.map((t, i) => {
        const status = t.done
          ? `Donné ✓${t.lastDoneAt ? ` le ${petFormatDate(t.lastDoneAt, true)}${t.lastBy ? ` par ${escapeHtml(t.lastBy)}` : ''}` : ''}`
          : t.nextAt ? `Prochain : ${petFormatDate(t.nextAt)}${t.nextTime ? ` à ${escapeHtml(t.nextTime)}` : ''} • ${petDaysLabel(t.nextAt)}` : 'Non programmé';
        const sub = [t.detail, petRecLabel(t.recurrence)].filter(Boolean).map(escapeHtml).join(' • ');
        return `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><span>💊 ${escapeHtml(t.name)}</span><span class="pet-row-actions"><button type="button" data-pet-treat-done="${i}" class="pet-mini-btn" aria-label="Marquer comme donné">✓</button><button type="button" class="pet-mini-btn" data-pet-action="traitement" data-pet-index="${i}" aria-label="Modifier">✎</button><button type="button" data-pet-del="treatments:${i}" class="text-rose-300 text-xs font-bold cursor-pointer" aria-label="Supprimer">✕</button></span></div>${sub ? `<div class="pet-row-sub">${sub}</div>` : ''}<div class="pet-row-sub">${status}</div></div>`;
      }).join('') : '<p class="pet-empty">Aucun traitement en cours.</p>';
    }
    function petDocsHTML(docs) {
      const entries = petObjectEntries(docs);
      return entries.length
        ? entries.map(({ value: doc, index: i }) => `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><button type="button" class="pet-doc-open" data-pet-doc-open="${i}">📄 ${escapeHtml(doc.name)}</button><span class="pet-row-actions"><button type="button" class="pet-mini-btn" data-pet-action="document" data-pet-index="${i}" aria-label="Modifier">✎</button><button type="button" data-pet-del="docs:${i}" class="text-rose-300 text-xs font-bold cursor-pointer" aria-label="Supprimer">✕</button></span></div>${doc.data ? '<div class="pet-row-sub">📎 Fichier joint — cliquer pour ouvrir</div>' : doc.url ? `<div class="pet-row-sub">${escapeHtml(doc.url)}</div>` : ''}</div>`).join('')
        : '<p class="pet-empty">Aucun document enregistré.</p>';
    }
    function petIdentificationHTML(d) {
      return `<div class="pet-info-row"><span>🆔 N° identification</span><span class="pet-row-actions"><span class="pet-walk-by">${d.idNumber ? escapeHtml(d.idNumber) : 'Non renseigné'}</span><button type="button" class="pet-mini-btn" data-pet-action="identification" aria-label="Modifier">✎</button></span></div>`;
    }
    function petWeightChartHTML(weights, d) {
      const sorted = petObjectEntries(weights).map(({ value }) => value).sort((a, b) => new Date(a.at) - new Date(b.at)).slice(-12);
      const minKg = Number(d.weightIdealMin) || null;
      const maxKg = Number(d.weightIdealMax) || null;
      const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Dec'];
      const W = 300; const H = 140; const padL = 8; const padR = 8; const padT = 26; const padB = 24;
      const inZone = (kg) => (minKg === null || kg >= minKg) && (maxKg === null || kg <= maxKg);
      const zoneColor = '#34d399'; const outColor = '#fbbf24';
      let min = Math.min(...sorted.map((w) => Number(w.kg) || 0), minKg ?? Infinity);
      let max = Math.max(...sorted.map((w) => Number(w.kg) || 0), maxKg ?? -Infinity);
      if (!sorted.length) { min = minKg ?? 30; max = maxKg ?? 35; }
      if (minKg !== null) min = Math.min(min, minKg);
      if (maxKg !== null) max = Math.max(max, maxKg);
      const range = max - min || 1;
      const x = (i) => sorted.length <= 1 ? W / 2 : padL + (i * (W - padL - padR)) / (sorted.length - 1);
      const y = (kg) => padT + (1 - (kg - min) / range) * (H - padT - padB);
      const gridLines = [0.25, 0.5, 0.75].map((f) => `<line x1="${padL}" y1="${(padT + f * (H - padT - padB)).toFixed(1)}" x2="${W - padR}" y2="${(padT + f * (H - padT - padB)).toFixed(1)}" stroke="rgba(255,255,255,.06)" stroke-width="1" />`).join('');
      const zoneRect = (minKg !== null || maxKg !== null) ? (() => {
        const top = maxKg !== null ? y(maxKg) : padT;
        const bottom = minKg !== null ? y(minKg) : H - padB;
        return `<rect x="${padL}" y="${top.toFixed(1)}" width="${W - padL - padR}" height="${Math.max(0, bottom - top).toFixed(1)}" fill="rgba(52, 211, 153, .07)" />`;
      })() : '';
      const zoneLabel = minKg !== null && maxKg !== null ? `<text x="${W - padR}" y="14" text-anchor="end" font-size="12" font-weight="700" fill="#6ee7b7">Zone idéale ${minKg} – ${maxKg} kg</text>` : '';
      if (!sorted.length) {
        return `<svg class="pet-weight-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe de poids">${gridLines}${zoneRect}${zoneLabel}<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="12" fill="#64748b">En attente de pesées</text></svg>`;
      }
      const points = sorted.map((w, i) => ({ x: x(i), y: y(Number(w.kg)), kg: Number(w.kg), month: months[new Date(w.at).getMonth()] }));
      const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${H - padB} L ${points[0].x.toFixed(1)} ${H - padB} Z`;
      const stops = points.map((p, i) => `<stop offset="${(points.length === 1 ? 0.5 : i / (points.length - 1)).toFixed(3)}" stop-color="${inZone(p.kg) ? zoneColor : outColor}" />`).join('');
      const defs = `<defs><linearGradient id="petWeightLineGradient" x1="0" y1="0" x2="1" y2="0">${stops}</linearGradient><linearGradient id="petWeightAreaGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34d399" stop-opacity="0.28" /><stop offset="1" stop-color="#34d399" stop-opacity="0" /></linearGradient></defs>`;
      const area = points.length > 1 ? `<path d="${areaPath}" fill="url(#petWeightAreaGradient)" />` : '';
      const line = points.length > 1 ? `<path d="${linePath}" fill="none" stroke="url(#petWeightLineGradient)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />` : '';
      const dots = points.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="${inZone(p.kg) ? zoneColor : outColor}" stroke="#0b1220" stroke-width="1.5" />`).join('');
      const labels = points.map((p) => `<text x="${p.x.toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="11" font-weight="600" fill="#94a3b8">${p.month}</text>`).join('');
      return `<svg class="pet-weight-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe de poids">${defs}${gridLines}${zoneRect}${zoneLabel}${area}${line}${dots}${labels}</svg>`;
    }
    const PET_DOC_CATEGORIES = ['Identité', 'Vaccins', 'Assurance', 'Factures', 'Ordonnances', 'Analyses', 'Autres'];
    function petDocCategory(doc) {
      return PET_DOC_CATEGORIES.includes(doc?.category) ? doc.category : 'Autres';
    }
    function petMoney(value) {
      const number = Number(value);
      return Number.isFinite(number) ? number.toFixed(2) : '0.00';
    }
    function petArchiveDocsHTML(docs, category, emptyText = 'Aucun document enregistré.') {
      const rows = petObjectEntries(docs).filter(({ value: doc }) => petDocCategory(doc) === category);
      if (!rows.length) return emptyText ? `<p class="pet-empty">${escapeHtml(emptyText)}</p>` : '';
      return rows.map(({ value: doc, index }) => {
        const meta = [
          doc.date ? petFormatDate(doc.date) : '',
          doc.amount !== undefined && doc.amount !== '' ? `${petMoney(doc.amount)} €` : '',
          doc.data || doc.url ? 'Fichier joint' : '',
        ].filter(Boolean).map((value) => escapeHtml(value)).join(' • ');
        const paid = Number(doc.paid) > 0 ? ` · Remboursé : ${petMoney(doc.paid)} €` : '';
        return `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><button type="button" class="pet-doc-open" data-pet-doc-open="${index}">📄 ${escapeHtml(doc.name || 'Document')}</button><span class="pet-row-actions"><button type="button" class="pet-mini-btn" data-pet-action="document" data-pet-index="${index}" aria-label="Modifier">✎</button><button type="button" data-pet-del="docs:${index}" class="text-rose-300 text-xs font-bold cursor-pointer" aria-label="Supprimer">✕</button></span></div>${meta || paid ? `<div class="pet-row-sub">${meta}${escapeHtml(paid)}</div>` : ''}</div>`;
      }).join('');
    }
    function petArchiveVaccinsHTML(d, docs) {
      const vaccins = Array.isArray(d.vaccins) ? d.vaccins : [];
      const vaccineRows = petObjectEntries(vaccins).map(({ value: v, index: i }) => `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><span>💉 ${escapeHtml(v.name || 'Vaccin')}</span><span class="pet-row-actions"><button type="button" class="pet-mini-btn" data-pet-action="vaccin" data-pet-index="${i}" aria-label="Modifier">✎</button><button type="button" data-pet-del="vaccins:${i}" class="text-rose-300 text-xs font-bold cursor-pointer" aria-label="Supprimer">✕</button></span></div><div class="pet-row-sub">${v.date ? `Valable jusqu’au ${petFormatDate(v.date)}` : 'Date non renseignée'}</div></div>`).join('');
      const content = vaccineRows + petArchiveDocsHTML(docs, 'Vaccins', '');
      return content || '<p class="pet-empty">Aucun certificat de vaccination enregistré.</p>';
    }
    function petArchiveInsuranceHTML(d) {
      const insurance = { ...DEFAULT_STATE.dog.insurance, ...(d.insurance || {}) };
      if (!insurance.provider && !insurance.contract) return '<p class="pet-empty">Aucune assurance renseignée.</p>';
      const active = insurance.active !== false;
      return `<div class="pet-rdv-compact"><div class="pet-rdv-compact-title">🛡 ${escapeHtml(insurance.provider || 'Assurance santé animale')}</div><div class="pet-rdv-compact-sub">${escapeHtml(insurance.contract || 'Contrat non renseigné')}</div>${insurance.coverage ? `<div class="pet-row-sub">${escapeHtml(insurance.coverage)}</div>` : ''}<span class="pet-badge ${active ? 'pet-badge-green' : 'pet-badge-grey'}">${active ? 'Actif ✓ · Tiers payant inclus' : 'Inactif'}</span></div>`;
    }
    function petArchiveInvoiceTotalHTML(docs) {
      const invoices = petObjectEntries(docs).map(({ value }) => value).filter((doc) => petDocCategory(doc) === 'Factures');
      if (!invoices.length) return 'Aucune facture enregistrée';
      const total = invoices.reduce((sum, doc) => sum + (Number(doc.amount) || 0), 0);
      const paid = invoices.reduce((sum, doc) => sum + (Number(doc.paid) || 0), 0);
      return `Total : ${petMoney(total)} €${paid ? ` · Remboursé : ${petMoney(paid)} €` : ''}`;
    }
    function petSettingsProfileHTML(d) {
      const rows = [
        ['Race', d.profileBreed || 'Non renseigné'],
        ['Sexe', d.profileSex || 'Non renseigné'],
        ['Date de naissance', d.profileBirthDate ? petFormatDate(d.profileBirthDate) : 'Non renseignée'],
        ['Poids cible', d.profileWeightTarget ? `${d.profileWeightTarget} kg` : `${d.weightIdealMin || '—'}–${d.weightIdealMax || '—'} kg`],
        ['Identification', d.idNumber || 'Non renseignée'],
        ['Signes distinctifs', d.profileSigns || 'Non renseignés'],
      ];
      return `<div class="pet-profile-head"><img src="assets/pet-mascot.png" alt="" class="pet-profile-photo" /><div><div class="pet-profile-name">${escapeHtml(petLabel())}</div><div class="pet-row-sub">Statut : ${d.idNumber ? 'Enregistré I-CAD ✓' : 'À compléter'}</div></div></div><div class="pet-info-list">${rows.map(([label, value]) => `<div class="pet-info-row"><span>${label}</span><span class="pet-walk-by">${escapeHtml(value)}</span></div>`).join('')}</div>`;
    }
    function petSettingsDietHTML(d) {
      const kibble = Number(d.kibbleGrams) || 0;
      return [
        petInfoRow('🥣 Croquettes', escapeHtml(`${(kibble / 1000).toFixed(2)} kg en stock`)),
        petInfoRow('⚖ Ration', escapeHtml(`${d.rationGrams || 500} g / jour`)),
        petInfoRow('🐾 Anti-puces', escapeHtml(d.antipuceNext ? `Prochain : ${petFormatDate(d.antipuceNext)}` : 'Non renseigné')),
        petInfoRow('💊 Vermifuge', escapeHtml(d.vermifugeNext ? `Prochain : ${petFormatDate(d.vermifugeNext)}` : 'Non renseigné')),
      ].join('');
    }
    function petSettingsClinicHTML(d) {
      return [
        ['🏥 Clinique habituelle', d.clinicName || 'Non renseignée'],
        ['👩‍⚕ Praticien', d.clinicPractitioner || 'Non renseigné'],
        ['📞 Téléphone', d.clinicPhone || 'Non renseigné'],
        ['📍 Adresse', d.clinicAddress || 'Non renseignée'],
        ['🚑 Urgence 24h/24', d.clinicEmergency || 'Non renseigné'],
        ['🌙 Véto de garde', d.emergencyClinicName || 'Non renseignée'],
        ['📞 Tél. véto de garde', d.emergencyPhone || 'Non renseigné'],
      ].map(([label, value]) => `<div class="pet-info-row"><span>${label}</span><span class="pet-walk-by">${escapeHtml(value)}</span></div>`).join('');
    }
    function petSettingsClinicActionsHTML(d) {
      const phone = d.emergencyPhone || d.clinicPhone || d.clinicEmergency || '';
      const call = phone
        ? `<a class="pet-action-btn" href="tel:${escapeHtml(phone.replace(/[^0-9+]/g, ''))}">Appeler ${d.emergencyPhone ? 'le véto de garde' : 'la clinique'}</a>`
        : '<button type="button" class="pet-action-btn" data-pet-action="clinique">Appeler la clinique</button>';
      const route = d.clinicAddress
        ? `<a class="pet-action-btn" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(d.clinicAddress)}" target="_blank" rel="noopener">Itinéraire</a>`
        : '<button type="button" class="pet-action-btn" data-pet-action="clinique">Ajouter une adresse</button>';
      return call + route;
    }
    function petSettingsNotificationsHTML(d) {
      const prefs = { ...DEFAULT_STATE.dog.notifications, ...(d.notifications || {}) };
      const labels = {
        meals: 'Alertes repas oubliés (19:30)',
        walks: 'Alerte sortie non effectuée',
        care: 'Rappels soins & vaccins',
        stock: 'Rappels stock de croquettes',
      };
      return Object.entries(labels).map(([key, label]) => {
        const on = Boolean(prefs[key]);
        return `<div class="pet-info-row"><span>${label}</span><button type="button" class="pet-switch${on ? ' pet-switch-on' : ''}" role="switch" aria-checked="${on}" data-pet-notification="${key}" aria-label="${label}"><span></span></button></div>`;
      }).join('');
    }
    function renderPetPage() {
      const d = state.dog || {};
      const walks = Array.isArray(d.walks) ? d.walks : [];
      const meals = Array.isArray(d.meals) ? d.meals : [];
      const weights = Array.isArray(d.weights) ? d.weights : [];
      const treatments = Array.isArray(d.treatments) ? d.treatments : [];
      const consultations = Array.isArray(d.consultations) ? d.consultations : [];
      const docs = Array.isArray(d.docs) ? d.docs : [];
      const vaccins = Array.isArray(d.vaccins) ? d.vaccins : [];
      const title = document.getElementById('pet-page-title');
      if (title) title.textContent = petLabel();
      const urgencesBadge = document.getElementById('pet-urgences-badge');
      if (urgencesBadge) {
        const clinicName = d.emergencyClinicName || d.clinicName || 'Clinique Vétérinaire';
        const phone = d.emergencyPhone || d.clinicEmergency || d.clinicPhone || '01 42 58 76 90';
        urgencesBadge.textContent = `🚑 Urgences : ${clinicName} - ${phone} ✎`;
      }
      document.querySelectorAll('#pet-page-modal .pet-name').forEach((el) => { el.textContent = petLabel(); });
      const setValue = (id, value) => {
        const el = document.getElementById(id);
        if (el && document.activeElement !== el) el.value = value || '';
      };
      setValue('pet-walk-notes', d.walkNotes);
      setValue('pet-diet-notes', d.dietNotes);
      setValue('pet-ration-grams', d.rationGrams || 500);
      setValue('pet-kibble-grams', d.kibbleGrams ?? 4200);
      setValue('pet-ideal-min', d.weightIdealMin ?? 31);
      setValue('pet-ideal-max', d.weightIdealMax ?? 34);

      const walksHistoryEl = document.getElementById('pet-walks-history');
      if (walksHistoryEl) {
        const sortedWalks = [...walks].sort((a, b) => new Date(b.at) - new Date(a.at));
        const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
        const yKey = petLocalDayKey(yesterday);
        const groups = [];
        sortedWalks.forEach((w) => {
          const key = petLocalDayKey(new Date(w.at));
          let g = groups.find((x) => x.key === key);
          if (!g) { g = { key, items: [] }; groups.push(g); }
          g.items.push(w);
        });
        walksHistoryEl.innerHTML = groups.length ? groups.map((g) => {
          const label = g.key === petLocalDayKey(new Date()) ? 'Aujourd’hui' : g.key === yKey ? 'Hier' : petFormatDate(g.key);
          return `<div class="pet-day-header">${label}</div>` + g.items.map((w) => petWalkFullRow(w, walks.indexOf(w), false)).join('');
        }).join('') : '<p class="pet-empty">Aucune sortie notée pour le moment.</p>';
      }

      const todayKey = petLocalDayKey(new Date());
      const days7 = petLast7Days();
      const minutesByDay = days7.map((day) => walks.filter((w) => petLocalDayKey(new Date(w.at)) === day.key).reduce((s, w) => s + petWalkMinutes(w), 0));
      const todayWalks = walks.filter((w) => petLocalDayKey(new Date(w.at)) === todayKey);
      const todayMin = todayWalks.reduce((s, w) => s + petWalkMinutes(w), 0);
      const weekMin = minutesByDay.reduce((s, v) => s + v, 0);
      const weekWalks = walks.filter((w) => days7.some((day) => day.key === petLocalDayKey(new Date(w.at))));

      const renderToday = (prefix) => {
        const sum = document.getElementById(`${prefix}-today-summary`);
        if (sum) sum.textContent = `${todayWalks.length}/3 sortie(s) • ${todayMin} min / 60 min`;
        const bar = document.getElementById(`${prefix}-today-bar`);
        if (bar) bar.style.width = `${Math.min(100, Math.round((todayMin / 60) * 100))}%`;
        const list = document.getElementById(`${prefix}-today-list`);
        if (list) {
          list.innerHTML = todayWalks.length
            ? todayWalks.map((w) => petWalkFullRow(w, walks.indexOf(w), false)).join('')
            : '<p class="pet-empty">Aucune sortie aujourd\'hui. À toi de jouer ! 🐾</p>';
        }
      };
      renderToday('pet-sorties');
      renderToday('pet-accueil');
      const accueilTodayListEl = document.getElementById('pet-accueil-today-list');
      if (accueilTodayListEl) {
        const latestWalks = [...walks].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 3);
        accueilTodayListEl.innerHTML = latestWalks.length
          ? latestWalks.map((w) => petWalkFullRow(w, walks.indexOf(w), false)).join('')
          : '<p class="pet-empty">Aucune sortie notée. À toi de jouer ! 🐾</p>';
      }
      const weekStatsEl = document.getElementById('pet-sorties-week-stats');
      if (weekStatsEl) {
        const avg = weekWalks.length ? Math.round(weekMin / weekWalks.length) : 0;
        const weekDist = weekWalks.reduce((s, w) => s + (Number(w.distance) || 0), 0);
        const pct = Math.min(100, Math.round((weekMin / 420) * 100));
        const prevKeys = [];
        for (let i = 13; i >= 7; i--) { const dt = new Date(); dt.setDate(dt.getDate() - i); prevKeys.push(petLocalDayKey(dt)); }
        const prevWalks = walks.filter((w) => prevKeys.includes(petLocalDayKey(new Date(w.at))));
        const prevMin = prevWalks.reduce((s, w) => s + petWalkMinutes(w), 0);
        const prevDist = prevWalks.reduce((s, w) => s + (Number(w.distance) || 0), 0);
        const prevAvg = prevWalks.length ? Math.round(prevMin / prevWalks.length) : 0;
        const prevPace = prevDist > 0 && prevMin > 0 ? prevDist / (prevMin / 60) : null;
        const pace = weekDist > 0 && weekMin > 0 ? weekDist / (weekMin / 60) : null;
        const stepsTotal = weekWalks.reduce((s, w) => s + (Number(w.distance) > 0 ? Number(w.distance) * 1300 : petWalkMinutes(w) * 100), 0);
        const stepsDay = weekWalks.length ? Math.round(stepsTotal / 7) : 0;
        const delta = (cur, prev) => {
          if (!prev) return '';
          const p = Math.round(((cur - prev) / prev) * 100);
          return `<span class="pet-delta ${p >= 0 ? 'pet-delta-up' : 'pet-delta-down'}">${p >= 0 ? '+' : ''}${p}%</span>`;
        };
        weekStatsEl.innerHTML = [
          `<div class="pet-row-main"><span>🎯 Objectif : 420 min / semaine</span><span class="pet-walk-by">${pct}%</span></div>`,
          `<div class="pet-progress"><div class="pet-progress-fill" style="width:${pct}%"></div></div>`,
          `<div class="pet-row-sub">${weekMin} min cumulés ${delta(weekMin, prevMin)} • ${weekWalks.length} sortie(s)</div>`,
          petInfoRow('🛣 Distance totale', `${weekDist > 0 ? `${weekDist.toFixed(1)} km` : '—'} ${delta(weekDist, prevDist)}`),
          petInfoRow('⏱ Temps moyen / sortie', `${avg} min ${delta(avg, prevAvg)}`),
          petInfoRow('🏃 Rythme', `${pace ? `${pace.toFixed(1)} km/h` : '—'}${stepsDay ? ` • ~${stepsDay.toLocaleString('fr-FR')} pas / jour` : ''} ${pace && prevPace ? delta(pace, prevPace) : ''}`),
          petInfoRow('🏆 Meilleure journée', (() => {
            let best = null;
            days7.forEach((day, i) => { if (!best || minutesByDay[i] > best.min) best = { label: day.label, min: minutesByDay[i] }; });
            return best && best.min > 0 ? `${best.label} • ${best.min} min` : '—';
          })()),
          petInfoRow('📅 Jours actifs', `${minutesByDay.filter((m) => m > 0).length}/7 jours avec sortie`),
        ].filter(Boolean).join('');
      }
      const sortiesChartEl = document.getElementById('pet-sorties-chart');
      if (sortiesChartEl) sortiesChartEl.innerHTML = petChartHTML(days7, minutesByDay, ' min');
      const accueilChartEl = document.getElementById('pet-accueil-activity-chart');
      if (accueilChartEl) accueilChartEl.innerHTML = petChartHTML(days7, minutesByDay, ' min');
      const accueilActsEl = document.getElementById('pet-accueil-activities');
      if (accueilActsEl) {
        const activities = [
          ...walks.map((w) => ({ at: w.at, icon: '🐾', text: `Sortie${petWalkMinutes(w) ? ` ${petWalkMinutes(w)} min` : ''} par ${w.by || '?'}` })),
          ...meals.map((m) => ({ at: m.at, icon: m.kind === 'eau' ? '💧' : m.kind === 'friandise' ? '🦴' : '🍽', text: `${m.kind === 'eau' ? `Eau ${m.liters || ''} L` : m.kind === 'friandise' ? 'Friandise' : `Repas ${m.moment || ''}`} par ${m.by || '?'}` })),
          ...weights.map((w) => ({ at: w.at, icon: '⚖', text: `Pesée ${w.kg} kg par ${w.by || '?'}` })),
          ...treatments.filter((t) => t.lastDoneAt).map((t) => ({ at: t.lastDoneAt, icon: '💊', text: `${t.name} donné par ${t.lastBy || '?'}` })),
        ].filter((a) => a.at).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 6);
        accueilActsEl.innerHTML = activities.length
          ? activities.map((a) => {
            const time = new Date(a.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
            return `<div class="pet-walk-row"><span>${time} • ${a.icon} ${escapeHtml(a.text)}</span><span class="pet-walk-by">${formatElapsedAgo(a.at)} ✓</span></div>`;
          }).join('')
          : '<p class="pet-empty">Aucune activité récente.</p>';
      }
      const typeCounts = { 'Quartier & Laisse': 0, 'Parc & Nature': 0, 'Forêt & Randonnée': 0, 'Jardin': 0 };
      walks.forEach((w) => { if (w.type) typeCounts[w.type] = (typeCounts[w.type] || 0) + 1; });
      const typesHTML = Object.keys(typeCounts).length
        ? Object.entries(typeCounts).map(([type, count]) => petInfoRow(escapeHtml(type), `${count} (${Math.round((count / walks.length) * 100)}%)`)).join('')
        : '<p class="pet-empty">Ajoute une durée et un type lors d\'une sortie pour voir les statistiques.</p>';
      const sortiesTypesEl = document.getElementById('pet-sorties-types');
      if (sortiesTypesEl) {
        const weekPlaces = {};
        weekWalks.forEach((w) => { if (w.place) weekPlaces[w.place] = (weekPlaces[w.place] || 0) + 1; });
        const topPlace = Object.entries(weekPlaces).sort((a, b) => b[1] - a[1])[0];
        sortiesTypesEl.innerHTML = petTypesBarsHTML(typeCounts) + (topPlace ? `<div class="pet-info-row pet-lieu-row"><span>⭐ Lieu préféré</span><span class="pet-walk-by">${escapeHtml(topPlace[0])} • ${topPlace[1]} visite(s) cette semaine</span></div>` : '');
      }

      const mealRow = (m) => {
        const label = m.kind === 'eau' ? `💧 Eau ${m.liters || ''} L` : m.kind === 'friandise' ? '🦴 Friandise' : `🍽 Repas ${m.moment || ''}`;
        return `<div class="pet-walk-row"><span>${label} • ${petFormatDate(m.at, true)}</span><span class="pet-walk-by">${escapeHtml(m.by || '')}</span></div>`;
      };
      const todayMeals = meals.filter((m) => m.kind === 'repas' && petLocalDayKey(new Date(m.at)) === todayKey);
      const mealsTodayEl = document.getElementById('pet-meals-today');
      if (mealsTodayEl) {
        mealsTodayEl.innerHTML = ['Matin', 'Soir'].map((moment) => {
          const found = todayMeals.find((m) => m.moment === moment);
          return found
            ? `<div class="pet-walk-row"><span>✅ ${moment} donné</span><span class="pet-walk-by">${escapeHtml(found.by || '')} • ${new Date(found.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span></div>`
            : `<div class="pet-walk-row"><span>⬜ ${moment} — à donner</span><span class="pet-walk-by">—</span></div>`;
        }).join('');
      }
      const todayTreats = meals.filter((m) => m.kind === 'friandise' && petLocalDayKey(new Date(m.at)) === todayKey);
      const treatsEl = document.getElementById('pet-treats-today');
      if (treatsEl) {
        treatsEl.innerHTML = todayTreats.length
          ? todayTreats.map(mealRow).join('')
          : '<p class="pet-empty">Aucune friandise aujourd\'hui.</p>';
      }
      const waterLiters = meals.filter((m) => m.kind === 'eau' && petLocalDayKey(new Date(m.at)) === todayKey).reduce((s, m) => s + (Number(m.liters) || 0), 0);
      const waterEl = document.getElementById('pet-water-today');
      if (waterEl) waterEl.textContent = `${waterLiters.toFixed(2)} L / 2.0 L consommés aujourd'hui`;
      const waterBarEl = document.getElementById('pet-water-bar');
      if (waterBarEl) waterBarEl.style.width = `${Math.min(100, Math.round((waterLiters / 2) * 100))}%`;
      const dayAgo = Date.now() - 24 * 3600 * 1000;
      const historyMeals = meals.filter((m) => new Date(m.at).getTime() >= dayAgo).slice(0, 8);
      const mealsHistoryEl = document.getElementById('pet-meals-history');
      if (mealsHistoryEl) mealsHistoryEl.innerHTML = historyMeals.length ? historyMeals.map(mealRow).join('') : '<p class="pet-empty">Aucun repas enregistré récemment.</p>';
      const rationEl = document.getElementById('pet-ration');
      if (rationEl) rationEl.textContent = `${d.rationGrams || 500} g / jour`;
      const kibbleGrams = Number(d.kibbleGrams) || 0;
      const kibbleEl = document.getElementById('pet-kibble-stock');
      if (kibbleEl) {
        kibbleEl.textContent = `${(kibbleGrams / 1000).toFixed(2)} kg restants${kibbleGrams > 0 && kibbleGrams < 2000 ? ' • ⚠ Stock faible : prévois un achat' : ''}`;
      }
      const kibbleBarEl = document.getElementById('pet-kibble-bar');
      if (kibbleBarEl) kibbleBarEl.style.width = `${Math.min(100, Math.round((kibbleGrams / 12000) * 100))}%`;

      const rdvHtml = petRdvCardHTML();
      const rdvEl = document.getElementById('pet-rdv');
      if (rdvEl) rdvEl.innerHTML = rdvHtml;
      const accueilRdvEl = document.getElementById('pet-accueil-rdv');
      if (accueilRdvEl) accueilRdvEl.innerHTML = petRdvCompactHTML();
      const treatHtml = petTreatmentsHTML(treatments);
      const treatmentsEl = document.getElementById('pet-treatments');
      if (treatmentsEl) treatmentsEl.innerHTML = treatHtml;
      const accueilTreatmentsEl = document.getElementById('pet-accueil-treatments');
      if (accueilTreatmentsEl) accueilTreatmentsEl.innerHTML = treatHtml;
      const preventionEl = document.getElementById('pet-prevention');
      if (preventionEl) preventionEl.innerHTML = petPreventionRowsHTML(d, true);
      const accueilPreventionEl = document.getElementById('pet-accueil-prevention');
      if (accueilPreventionEl) accueilPreventionEl.innerHTML = petPreventionRowsHTML(d, false);
      const vaccinesEl = document.getElementById('pet-vaccins-list');
      if (vaccinesEl) {
        vaccinesEl.innerHTML = vaccins.length ? vaccins.map((v, i) => {
          const days = petDaysUntil(v.date);
          const badge = days === null ? '' : days < 0
            ? '<span class="pet-badge pet-badge-amber">Expiré</span>'
            : days < 45 ? '<span class="pet-badge pet-badge-amber">Rappel requis bientôt</span>' : '<span class="pet-badge pet-badge-green">Valide ✓</span>';
          return `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><span>💉 ${escapeHtml(v.name)}</span><span class="pet-row-actions">${badge}<button type="button" data-vaccin-del="${i}" class="text-rose-300 text-xs font-bold cursor-pointer" aria-label="Supprimer">✕</button></span></div><div class="pet-row-sub">${v.date ? `Valable jusqu’au ${petFormatDate(v.date)}` : 'Date non renseignée'}</div></div>`;
        }).join('') : '<p class="pet-empty">Aucun vaccin enregistré.</p>';
      }
      const consultationsEl = document.getElementById('pet-consultations');
      if (consultationsEl) {
        const sorted = [...consultations].sort((a, b) => new Date(b.at) - new Date(a.at));
        const visible = petConsultationsExpanded ? sorted : sorted.slice(0, 3);
        consultationsEl.innerHTML = sorted.length
          ? visible.map((c) => {
            const i = consultations.indexOf(c);
            const line1 = `🩺 ${petFormatDate(c.at)}${c.motif ? ` • ${escapeHtml(c.motif)}` : ''}${c.practitioner ? ` • ${escapeHtml(c.practitioner)}` : ''}`;
            return `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><span>${line1}</span><span class="pet-row-actions"><button type="button" class="pet-mini-btn" data-pet-action="consultation" data-pet-index="${i}" aria-label="Modifier">✎</button><button type="button" data-pet-del="consultations:${i}" class="text-rose-300 text-xs font-bold cursor-pointer" aria-label="Supprimer">✕</button></span></div>${c.note ? `<div class="pet-row-sub">${escapeHtml(c.note)}</div>` : ''}</div>`;
          }).join('')
          : '<p class="pet-empty">Aucune consultation enregistrée.</p>';
      }
      const consultToggleEl = document.getElementById('pet-consultations-toggle');
      if (consultToggleEl) {
        consultToggleEl.classList.toggle('hidden', consultations.length <= 3);
        consultToggleEl.textContent = petConsultationsExpanded ? 'Réduire l’historique' : `Voir l’historique complet (${consultations.length} visites)`;
      }
      const idHtml = petIdentificationHTML(d);
      const identificationEl = document.getElementById('pet-identification');
      if (identificationEl) identificationEl.innerHTML = idHtml;
      const docsHtml = petDocsHTML(docs);
      const docsEl = document.getElementById('pet-docs');
      if (docsEl) docsEl.innerHTML = docsHtml;

      const setPetHTML = (id, html) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = html;
      };
      setPetHTML('pet-archive-identity', petIdentificationHTML(d) + petArchiveDocsHTML(docs, 'Identité', 'Aucun papier d’identité enregistré.'));
      setPetHTML('pet-archive-vaccins', petArchiveVaccinsHTML(d, docs));
      setPetHTML('pet-archive-insurance', petArchiveInsuranceHTML(d));
      setPetHTML('pet-archive-insurance-docs', petArchiveDocsHTML(docs, 'Assurance', ''));
      setPetHTML('pet-archive-invoices', petArchiveDocsHTML(docs, 'Factures', 'Aucune facture enregistrée.'));
      setPetHTML('pet-archive-invoice-total', petArchiveInvoiceTotalHTML(docs));
      setPetHTML('pet-archive-prescriptions', petArchiveDocsHTML(docs, 'Ordonnances', 'Aucune ordonnance enregistrée.'));
      setPetHTML('pet-archive-analyses', petArchiveDocsHTML(docs, 'Analyses', 'Aucune analyse ou imagerie enregistrée.'));
      const otherDocs = petObjectEntries(docs).filter(({ value }) => petDocCategory(value) === 'Autres');
      setPetHTML('pet-archive-others', petArchiveDocsHTML(docs, 'Autres', ''));
      document.getElementById('pet-archive-others-card')?.classList.toggle('hidden', !otherDocs.length);
      setPetHTML('pet-settings-profile', petSettingsProfileHTML(d));
      setPetHTML('pet-settings-diet', petSettingsDietHTML(d));
      setPetHTML('pet-settings-clinic', petSettingsClinicHTML(d));
      setPetHTML('pet-settings-clinic-actions', petSettingsClinicActionsHTML(d));
      setPetHTML('pet-settings-notifications', petSettingsNotificationsHTML(d));

      const weightCurrentEl = document.getElementById('pet-weight-current');
      if (weightCurrentEl) {
        const latest = [...weights].sort((a, b) => new Date(b.at) - new Date(a.at))[0];
        if (!latest) {
          weightCurrentEl.textContent = 'Aucune pesée enregistrée';
        } else {
          const minKg = Number(d.weightIdealMin) || null;
          const maxKg = Number(d.weightIdealMax) || null;
          const inZone = (minKg === null || latest.kg >= minKg) && (maxKg === null || latest.kg <= maxKg);
          const badge = minKg !== null && maxKg !== null ? ` <span class="pet-badge ${inZone ? 'pet-badge-green' : 'pet-badge-amber'}">${inZone ? 'Dans la zone ✓' : 'Hors zone'}</span>` : '';
          weightCurrentEl.innerHTML = `Poids actuel : <strong>${latest.kg} kg</strong>${badge}`;
        }
      }
      const weightChartEl = document.getElementById('pet-weight-chart');
      if (weightChartEl) weightChartEl.innerHTML = petWeightChartHTML(weights, d);
      const weightsEl = document.getElementById('pet-weights');
      if (weightsEl) {
        weightsEl.innerHTML = weights.length
          ? weights.map((w, i) => `<div class="pet-walk-row"><span>⚖ ${petFormatDate(w.at)} : <strong>${w.kg} kg</strong></span><span class="pet-walk-by">${escapeHtml(w.by || '')}</span><button type="button" class="pet-action-btn pet-delete-weight" data-pet-delete-weight="${i}" aria-label="Supprimer la pesée">Supprimer</button></div>`).join('')
          : '<p class="pet-empty">Aucune pesée enregistrée.</p>';
      }
    }
    function deletePetWeight(index) {
      if (!state.dog || !Array.isArray(state.dog.weights)) return;
      const i = Number(index);
      if (!Number.isInteger(i) || i < 0 || i >= state.dog.weights.length) return;
      pushUndoSnapshot();
      state.dog.weights.splice(i, 1);
      saveState(); renderPetPage(); showToast('Pesée supprimée ✓');
    }
    document.getElementById('pet-weights')?.addEventListener('click', (e) => {
      const button = e.target.closest('[data-pet-delete-weight]');
      if (button) deletePetWeight(button.dataset.petDeleteWeight);
    });
    document.getElementById('pet-page-close')?.addEventListener('click', closePetPage);
    document.getElementById('pet-page-modal')?.addEventListener('click', (e) => { if (e.target.id === 'pet-page-modal') closePetPage(); });
    document.getElementById('pet-vaccins-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vaccin-del]');
      if (!btn) return;
      const i = parseInt(btn.dataset.vaccinDel, 10);
      if (!state.dog || !Array.isArray(state.dog.vaccins)) return;
      pushUndoSnapshot();
      state.dog.vaccins.splice(i, 1);
      saveState(); renderPetPage(); showToast('Vaccin supprimé');
    });
    function petLogWalk() {
      pushUndoSnapshot();
      const now = new Date().toISOString();
      const by = state.dog?.lastBy || 'Papa';
      if (!Array.isArray(state.dog.walks)) state.dog.walks = [];
      state.dog.walks.unshift({ at: now, by });
      state.dog.lastWalkAt = now; state.dog.lastBy = by;
      saveState(); renderDashboard(); renderPetPage(); showToast(`Sortie notée (${by}) 🐾`);
    }
    document.getElementById('pet-btn-walk')?.addEventListener('click', () => openPetAction('sortie'));
    document.getElementById('pet-meal-add')?.addEventListener('click', () => {
      const moment = document.getElementById('pet-meal-moment')?.value || 'Matin';
      const by = document.getElementById('pet-meal-who')?.value || 'Papa';
      pushUndoSnapshot();
      if (!Array.isArray(state.dog.meals)) state.dog.meals = [];
      state.dog.meals.unshift({ at: new Date().toISOString(), kind: 'repas', moment, by });
      saveState(); renderPetPage(); showToast(`Repas du ${moment.toLowerCase()} servi (${by}) 🍽`);
    });
    document.getElementById('pet-treat-add')?.addEventListener('click', () => {
      const by = document.getElementById('pet-treat-who')?.value || 'Papa';
      pushUndoSnapshot();
      if (!Array.isArray(state.dog.meals)) state.dog.meals = [];
      state.dog.meals.unshift({ at: new Date().toISOString(), kind: 'friandise', by });
      saveState(); renderPetPage(); showToast(`Friandise donnée (${by}) 🦴`);
    });
    document.getElementById('pet-water-add')?.addEventListener('click', () => {
      const liters = Math.max(0.05, Math.min(3, parseFloat(document.getElementById('pet-water-liters')?.value) || 0.5));
      const by = document.getElementById('pet-water-who')?.value || 'Papa';
      pushUndoSnapshot();
      if (!Array.isArray(state.dog.meals)) state.dog.meals = [];
      state.dog.meals.unshift({ at: new Date().toISOString(), kind: 'eau', liters, by });
      saveState(); renderPetPage(); showToast(`Eau remplie : ${liters} L (${by}) 💧`);
    });
    document.getElementById('pet-ration-save')?.addEventListener('click', () => {
      const grams = Math.max(50, Math.min(2000, parseInt(document.getElementById('pet-ration-grams')?.value, 10) || 500));
      pushUndoSnapshot();
      if (!state.dog) state.dog = {};
      state.dog.rationGrams = grams;
      saveState(); renderPetPage(); showToast('Ration quotidienne enregistrée ✓');
    });
    document.getElementById('pet-kibble-save')?.addEventListener('click', () => {
      const grams = Math.max(0, Math.min(20000, parseInt(document.getElementById('pet-kibble-grams')?.value, 10) || 0));
      pushUndoSnapshot();
      if (!state.dog) state.dog = {};
      state.dog.kibbleGrams = grams;
      saveState(); renderPetPage(); showToast('Stock de croquettes mis à jour ✓');
    });
    [['pet-walk-notes', 'walkNotes'], ['pet-diet-notes', 'dietNotes']].forEach(([id, key]) => {
      document.getElementById(id)?.addEventListener('change', (e) => {
        pushUndoSnapshot();
        if (!state.dog) state.dog = {};
        state.dog[key] = e.target.value;
        saveState(); showToast('Note enregistrée ✓');
      });
    });
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pet-del]');
      if (!btn) return;
      const [key, idx] = btn.dataset.petDel.split(':');
      const arr = state.dog ? state.dog[key] : null;
      if (!Array.isArray(arr)) return;
      pushUndoSnapshot();
      arr.splice(parseInt(idx, 10), 1);
      if (key === 'walks' && state.dog) {
        state.dog.lastWalkAt = arr.length ? arr[0].at : null;
        state.dog.lastBy = arr.length ? arr[0].by : null;
      }
      saveState(); renderDashboard(); renderPetPage(); renderPetRdvsList(); showToast('Élément supprimé');
    });
    document.addEventListener('click', (e) => {
      const tile = e.target.closest('[data-pet-doc-tile]');
      if (tile) {
        const targets = { Passeport: 'pet-archive-identity', Assurance: 'pet-archive-insurance', Ordonnances: 'pet-archive-prescriptions', Photos: 'pet-archive-analyses' };
        showPetView('documents');
        const target = targets[tile.dataset.petDocTile];
        if (target) setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0);
        return;
      }
      const docBtn = e.target.closest('[data-pet-doc-open]');
      if (!docBtn) return;
      const doc = (state.dog && Array.isArray(state.dog.docs) ? state.dog.docs : [])[parseInt(docBtn.dataset.petDocOpen, 10)];
      if (!doc) return;
      const target = doc.data || doc.url;
      if (target) window.open(target, '_blank', 'noopener');
      else showToast('Aucun fichier ou lien joint à ce document');
    });
    document.querySelectorAll('[data-pet-nav]').forEach((btn) => btn.addEventListener('click', () => showPetView(btn.dataset.petNav)));
    document.querySelectorAll('[data-pet-goto]').forEach((btn) => btn.addEventListener('click', () => showPetView(btn.dataset.petGoto)));
    document.querySelectorAll('[data-pet-scroll]').forEach((btn) => btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.petScroll);
      if (!target) return;
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.querySelector('input, select, button')?.focus({ preventScroll: true });
    }));
    // ---------- Modales d'action univers animal ----------
    const PET_ACTIONS = {
      rdv: {
        title: '📅 Rendez-vous vétérinaire',
        fields: [
          { id: 'pa-rdv-at', label: 'Date', type: 'date' },
          { id: 'pa-rdv-time', label: 'Heure', type: 'text', placeholder: '10:30' },
          { id: 'pa-rdv-title', label: 'Motif / titre', type: 'text', placeholder: 'Rappel vaccins annuels...' },
          { id: 'pa-rdv-practitioner', label: 'Praticien', type: 'text', placeholder: 'Dr. Martin' },
          { id: 'pa-rdv-clinic', label: 'Clinique / vétérinaire', type: 'text', placeholder: 'Clinique Vétérinaire du Parc' },
          { id: 'pa-rdv-address', label: 'Adresse', type: 'text', placeholder: '12 Rue des Acacias...' },
        ],
        open: (index) => {
          const list = petAllRdvs();
          const r = index !== null && list[index] ? list[index] : {};
          return { 'pa-rdv-at': r.at || '', 'pa-rdv-time': r.time || '', 'pa-rdv-title': r.title || '', 'pa-rdv-practitioner': r.practitioner || '', 'pa-rdv-clinic': r.clinic || '', 'pa-rdv-address': r.address || '' };
        },
        save: (v, index) => {
          const list = petAllRdvs();
          const existing = index !== null && list[index] ? list[index] : null;
          const entry = {
            id: existing ? existing.id : `r-${Date.now()}`,
            at: v['pa-rdv-at'], time: (v['pa-rdv-time'] || '').trim().slice(0, 10),
            title: (v['pa-rdv-title'] || '').trim().slice(0, 80), practitioner: (v['pa-rdv-practitioner'] || '').trim().slice(0, 60),
            clinic: (v['pa-rdv-clinic'] || '').trim().slice(0, 80), address: (v['pa-rdv-address'] || '').trim().slice(0, 120),
          };
          if (existing) Object.assign(existing, entry); else list.push(entry);
        },
      },
      sortie: {
        title: '🐾 Sortie',
        fields: [
          { id: 'pa-sortie-at', label: 'Date', type: 'date' },
          { id: 'pa-sortie-time', label: 'Heure', type: 'text', placeholder: '08:15' },
          { id: 'pa-sortie-by', label: 'Qui promène ?', type: 'select', options: ['Papa', 'Maman', 'Hugo'] },
          { id: 'pa-sortie-duration', label: 'Durée (minutes)', type: 'number', step: '1', placeholder: '30' },
          { id: 'pa-sortie-type', label: 'Type de sortie', type: 'select', options: ['Quartier & Laisse', 'Parc & Nature', 'Forêt & Randonnée', 'Jardin'] },
          { id: 'pa-sortie-distance', label: 'Distance (km, optionnel)', type: 'number', step: '0.1', placeholder: '2.5' },
          { id: 'pa-sortie-place', label: 'Lieu / parcours', type: 'text', placeholder: 'Parc des Lilas...', list: 'pet-lieux-datalist' },
          { id: 'pa-sortie-note', label: 'Note', type: 'text', placeholder: 'Joué avec d’autres chiens...' },
        ],
        open: (index) => {
          const list = Array.isArray(state.dog?.walks) ? state.dog.walks : [];
          const w = index !== null && list[index] ? list[index] : {};
          const dt = w.at ? new Date(w.at) : null;
          return {
            'pa-sortie-at': dt && !Number.isNaN(dt.getTime()) ? petLocalDayKey(dt) : '',
            'pa-sortie-time': dt && !Number.isNaN(dt.getTime()) ? dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '',
            'pa-sortie-by': w.by || 'Papa', 'pa-sortie-duration': w.duration || '', 'pa-sortie-type': w.type || 'Quartier & Laisse',
            'pa-sortie-distance': w.distance || '', 'pa-sortie-place': w.place || '', 'pa-sortie-note': w.notes || '',
          };
        },
        save: (v, index) => {
          if (!Array.isArray(state.dog.walks)) state.dog.walks = [];
          const existing = index !== null && state.dog.walks[index] ? state.dog.walks[index] : null;
          const date = v['pa-sortie-at'] || todayISO();
          const time = v['pa-sortie-time'] || '12:00';
          const parsed = new Date(`${date}T${time}:00`);
          const entry = {
            id: existing ? existing.id || `w-${Date.now()}` : `w-${Date.now()}`,
            at: Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString(),
            by: v['pa-sortie-by'] || 'Papa',
            duration: Math.max(0, Math.min(600, parseInt(v['pa-sortie-duration'], 10) || 0)),
            type: v['pa-sortie-type'] || '',
            distance: Math.max(0, parseFloat(v['pa-sortie-distance']) || 0),
            place: (v['pa-sortie-place'] || '').trim().slice(0, 80),
            notes: (v['pa-sortie-note'] || '').trim().slice(0, 120),
          };
          if (existing) Object.assign(existing, entry); else state.dog.walks.unshift(entry);
          state.dog.lastWalkAt = entry.at; state.dog.lastBy = entry.by;
        },
      },
      traitement: {
        title: '💊 Traitement',
        fields: [
          { id: 'pa-treat-name', label: 'Traitement', type: 'text', placeholder: 'Vermifuge, comprimé...', required: true },
          { id: 'pa-treat-detail', label: 'Posologie', type: 'text', placeholder: '2×/jour, matin et soir...' },
          { id: 'pa-treat-recurrence', label: 'Récurrence', type: 'select', options: ['Une fois', 'Quotidien', 'Hebdomadaire', 'Mensuel'] },
          { id: 'pa-treat-by', label: 'Qui le donne ?', type: 'select', options: ['Papa', 'Maman', 'Hugo'] },
          { id: 'pa-treat-next', label: 'Prochaine date', type: 'date' },
          { id: 'pa-treat-time', label: 'Heure', type: 'text', placeholder: '20:00' },
        ],
        open: (index) => {
          const list = Array.isArray(state.dog?.treatments) ? state.dog.treatments : [];
          const t = index !== null && list[index] ? list[index] : {};
          const recLabel = Object.keys({ once: 1, daily: 1, weekly: 1, monthly: 1 }).includes(t.recurrence)
            ? { once: 'Une fois', daily: 'Quotidien', weekly: 'Hebdomadaire', monthly: 'Mensuel' }[t.recurrence] : 'Une fois';
          return { 'pa-treat-name': t.name || '', 'pa-treat-detail': t.detail || '', 'pa-treat-recurrence': recLabel, 'pa-treat-by': t.by || 'Papa', 'pa-treat-next': t.nextAt || '', 'pa-treat-time': t.nextTime || '' };
        },
        save: (v, index) => {
          if (!(v['pa-treat-name'] || '').trim()) return false;
          if (!Array.isArray(state.dog.treatments)) state.dog.treatments = [];
          const recMap = { 'Une fois': 'once', 'Quotidien': 'daily', 'Hebdomadaire': 'weekly', 'Mensuel': 'monthly' };
          const existing = index !== null && state.dog.treatments[index] ? state.dog.treatments[index] : null;
          const entry = {
            id: existing ? existing.id : `t-${Date.now()}`,
            name: (v['pa-treat-name'] || '').trim().slice(0, 60), detail: (v['pa-treat-detail'] || '').trim().slice(0, 80),
            recurrence: recMap[v['pa-treat-recurrence']] || 'once', by: v['pa-treat-by'] || 'Papa',
            nextAt: v['pa-treat-next'], nextTime: (v['pa-treat-time'] || '').trim().slice(0, 10),
            done: existing ? !!existing.done : false, lastDoneAt: existing ? existing.lastDoneAt || '' : '', lastBy: existing ? existing.lastBy || '' : '',
          };
          if (existing) Object.assign(existing, entry); else state.dog.treatments.push(entry);
        },
      },
      vermifuge: {
        title: '🛡 Suivi de prévention',
        fields: [
          { id: 'pa-vermi-last', label: 'Vermifuge : dernière prise', type: 'date' },
          { id: 'pa-vermi-next', label: 'Vermifuge : prochaine prise', type: 'date' },
          { id: 'pa-grooming-last', label: 'Toilettage : dernier rendez-vous', type: 'date' },
          { id: 'pa-grooming-next', label: 'Toilettage : prochain rendez-vous', type: 'date' },
        ],
        open: () => ({ 'pa-vermi-last': state.dog?.vermifugeLast || '', 'pa-vermi-next': state.dog?.vermifugeNext || '', 'pa-grooming-last': state.dog?.groomingLast || '', 'pa-grooming-next': state.dog?.groomingNext || '' }),
        save: (v) => {
          state.dog.vermifugeLast = v['pa-vermi-last']; state.dog.vermifugeNext = v['pa-vermi-next'];
          state.dog.groomingLast = v['pa-grooming-last']; state.dog.groomingNext = v['pa-grooming-next'];
        },
      },
      antipuce: {
        title: '🛡 Anti-puces / Tiques',
        fields: [
          { id: 'pa-antipuce-last', label: 'Dernière prise', type: 'date' },
          { id: 'pa-antipuce-next', label: 'Prochaine prise', type: 'date' },
        ],
        open: () => ({ 'pa-antipuce-last': state.dog?.antipuceLast || '', 'pa-antipuce-next': state.dog?.antipuceNext || '' }),
        save: (v) => { state.dog.antipuceLast = v['pa-antipuce-last']; state.dog.antipuceNext = v['pa-antipuce-next']; },
      },
      vaccin: {
        title: '💉 Ajouter un vaccin',
        fields: [
          { id: 'pa-vaccin-name', label: 'Vaccin', type: 'text', placeholder: 'Rage (R), CHPP...', required: true },
          { id: 'pa-vaccin-date', label: 'Date de validité', type: 'date' },
        ],
        open: (index) => {
          const list = Array.isArray(state.dog?.vaccins) ? state.dog.vaccins : [];
          const vaccin = index !== null && list[index] ? list[index] : {};
          return { 'pa-vaccin-name': vaccin.name || '', 'pa-vaccin-date': vaccin.date || '' };
        },
        save: (v, index) => {
          if (!(v['pa-vaccin-name'] || '').trim()) return false;
          if (!Array.isArray(state.dog.vaccins)) state.dog.vaccins = [];
          const existing = index !== null && state.dog.vaccins[index] ? state.dog.vaccins[index] : null;
          const entry = { id: existing ? existing.id : `v-${Date.now()}`, name: (v['pa-vaccin-name'] || '').trim().slice(0, 60), date: v['pa-vaccin-date'] || '' };
          if (existing) Object.assign(existing, entry); else state.dog.vaccins.unshift(entry);
        },
      },
      consultation: {
        title: '🩺 Consultation',
        fields: [
          { id: 'pa-consultation-at', label: 'Date', type: 'date' },
          { id: 'pa-consultation-motif', label: 'Motif', type: 'text', placeholder: 'Visite de contrôle annuelle...', required: true },
          { id: 'pa-consultation-practitioner', label: 'Praticien', type: 'text', placeholder: 'Dr. Martin' },
          { id: 'pa-consultation-note', label: 'Note', type: 'text', placeholder: '31.8 kg • Tout va bien' },
        ],
        open: (index) => {
          const list = Array.isArray(state.dog?.consultations) ? state.dog.consultations : [];
          const c = index !== null && list[index] ? list[index] : {};
          return { 'pa-consultation-at': c.at || '', 'pa-consultation-motif': c.motif || '', 'pa-consultation-practitioner': c.practitioner || '', 'pa-consultation-note': c.note || '' };
        },
        save: (v, index) => {
          if (!(v['pa-consultation-motif'] || '').trim()) return false;
          if (!Array.isArray(state.dog.consultations)) state.dog.consultations = [];
          const existing = index !== null && state.dog.consultations[index] ? state.dog.consultations[index] : null;
          const entry = {
            id: existing ? existing.id : `c-${Date.now()}`,
            at: v['pa-consultation-at'] || todayISO(), motif: (v['pa-consultation-motif'] || '').trim().slice(0, 80),
            practitioner: (v['pa-consultation-practitioner'] || '').trim().slice(0, 60), note: (v['pa-consultation-note'] || '').trim().slice(0, 120),
          };
          if (existing) Object.assign(existing, entry); else state.dog.consultations.push(entry);
        },
      },
      document: {
        title: '📄 Document',
        fields: [
          { id: 'pa-doc-name', label: 'Nom du document', type: 'text', placeholder: 'Ordonnance vaccins...', required: true },
          { id: 'pa-doc-category', label: 'Catégorie', type: 'select', options: PET_DOC_CATEGORIES, staticOptions: true },
          { id: 'pa-doc-date', label: 'Date', type: 'date' },
          { id: 'pa-doc-amount', label: 'Montant (€, factures)', type: 'number', step: '0.01' },
          { id: 'pa-doc-paid', label: 'Remboursé (€)', type: 'number', step: '0.01' },
          { id: 'pa-doc-url', label: 'Lien (URL)', type: 'text', placeholder: 'https://...' },
          { id: 'pa-doc-file', label: 'Fichier (PDF, photo...)', type: 'file', accept: '.pdf,image/*' },
        ],
        open: (index) => {
          const list = Array.isArray(state.dog?.docs) ? state.dog.docs : [];
          const doc = index !== null && list[index] ? list[index] : {};
          return { 'pa-doc-name': doc.name || '', 'pa-doc-category': petDocCategory(doc), 'pa-doc-date': doc.date || '', 'pa-doc-amount': doc.amount ?? '', 'pa-doc-paid': doc.paid ?? '', 'pa-doc-url': doc.url || '' };
        },
        save: (v, index) => {
          if (!(v['pa-doc-name'] || '').trim()) return false;
          if (!Array.isArray(state.dog.docs)) state.dog.docs = [];
          const existing = index !== null && state.dog.docs[index] ? state.dog.docs[index] : null;
          const entry = {
            id: existing ? existing.id : `d-${Date.now()}`,
            name: (v['pa-doc-name'] || '').trim().slice(0, 80),
            category: PET_DOC_CATEGORIES.includes(v['pa-doc-category']) ? v['pa-doc-category'] : 'Autres',
            date: v['pa-doc-date'] || '',
            amount: v['pa-doc-amount'] === '' || v['pa-doc-amount'] === undefined ? '' : Math.max(0, Number(v['pa-doc-amount']) || 0),
            paid: v['pa-doc-paid'] === '' || v['pa-doc-paid'] === undefined ? '' : Math.max(0, Number(v['pa-doc-paid']) || 0),
            url: (v['pa-doc-url'] || '').trim().slice(0, 500),
            data: v['pa-doc-fileData'] || (existing ? existing.data || '' : ''),
          };
          if (existing) Object.assign(existing, entry); else state.dog.docs.push(entry);
        },
      },
      profil: {
        title: '👤 Fiche de Pom Pom',
        fields: [
          { id: 'pa-profile-breed', label: 'Race', type: 'text' },
          { id: 'pa-profile-sex', label: 'Sexe', type: 'select', options: ['Mâle', 'Femelle'], staticOptions: true },
          { id: 'pa-profile-birth', label: 'Date de naissance', type: 'date' },
          { id: 'pa-profile-weight', label: 'Poids cible (kg)', type: 'number', step: '0.1' },
          { id: 'pa-profile-id', label: 'Identification / puce', type: 'text' },
          { id: 'pa-profile-signs', label: 'Signes distinctifs', type: 'text' },
        ],
        open: () => ({
          'pa-profile-breed': state.dog?.profileBreed || '', 'pa-profile-sex': state.dog?.profileSex || 'Mâle',
          'pa-profile-birth': state.dog?.profileBirthDate || '', 'pa-profile-weight': state.dog?.profileWeightTarget || '',
          'pa-profile-id': state.dog?.idNumber || '', 'pa-profile-signs': state.dog?.profileSigns || '',
        }),
        save: (v) => {
          state.dog.profileBreed = (v['pa-profile-breed'] || '').trim().slice(0, 80);
          state.dog.profileSex = v['pa-profile-sex'] || '';
          state.dog.profileBirthDate = v['pa-profile-birth'] || '';
          state.dog.profileWeightTarget = v['pa-profile-weight'] || '';
          state.dog.idNumber = (v['pa-profile-id'] || '').trim().slice(0, 60);
          state.dog.profileSigns = (v['pa-profile-signs'] || '').trim().slice(0, 160);
        },
      },
      clinique: {
        title: '🏥 Clinique & vétérinaire référent',
        fields: [
          { id: 'pa-clinic-name', label: 'Clinique habituelle', type: 'text' },
          { id: 'pa-clinic-practitioner', label: 'Praticien', type: 'text' },
          { id: 'pa-clinic-phone', label: 'Téléphone', type: 'text' },
          { id: 'pa-clinic-address', label: 'Adresse', type: 'text' },
          { id: 'pa-clinic-emergency', label: 'Urgence 24h/24 (téléphone)', type: 'text' },
          { id: 'pa-emergency-clinic-name', label: '🌙 Véto de garde / urgence (nom)', type: 'text' },
          { id: 'pa-emergency-phone', label: '🌙 Véto de garde / urgence (téléphone)', type: 'text' },
        ],
        open: () => ({
          'pa-clinic-name': state.dog?.clinicName || '', 'pa-clinic-practitioner': state.dog?.clinicPractitioner || '',
          'pa-clinic-phone': state.dog?.clinicPhone || '', 'pa-clinic-emergency': state.dog?.clinicEmergency || '',
          'pa-clinic-address': state.dog?.clinicAddress || '',
          'pa-emergency-clinic-name': state.dog?.emergencyClinicName || '', 'pa-emergency-phone': state.dog?.emergencyPhone || '',
        }),
        save: (v) => {
          state.dog.clinicName = (v['pa-clinic-name'] || '').trim().slice(0, 100);
          state.dog.clinicPractitioner = (v['pa-clinic-practitioner'] || '').trim().slice(0, 80);
          state.dog.clinicPhone = (v['pa-clinic-phone'] || '').trim().slice(0, 40);
          state.dog.clinicEmergency = (v['pa-clinic-emergency'] || '').trim().slice(0, 40);
          state.dog.clinicAddress = (v['pa-clinic-address'] || '').trim().slice(0, 160);
          state.dog.emergencyClinicName = (v['pa-emergency-clinic-name'] || '').trim().slice(0, 100);
          state.dog.emergencyPhone = (v['pa-emergency-phone'] || '').trim().slice(0, 40);
        },
      },
      assurance: {
        title: '🛡 Assurance santé animale',
        fields: [
          { id: 'pa-insurance-provider', label: 'Assurance / assureur', type: 'text' },
          { id: 'pa-insurance-contract', label: 'Numéro de contrat', type: 'text' },
          { id: 'pa-insurance-coverage', label: 'Garantie / couverture', type: 'text' },
          { id: 'pa-insurance-active', label: 'Statut', type: 'select', options: ['Actif', 'Inactif'], staticOptions: true },
        ],
        open: () => {
          const insurance = { ...DEFAULT_STATE.dog.insurance, ...(state.dog?.insurance || {}) };
          return { 'pa-insurance-provider': insurance.provider || '', 'pa-insurance-contract': insurance.contract || '', 'pa-insurance-coverage': insurance.coverage || '', 'pa-insurance-active': insurance.active === false ? 'Inactif' : 'Actif' };
        },
        save: (v) => {
          state.dog.insurance = {
            provider: (v['pa-insurance-provider'] || '').trim().slice(0, 100),
            contract: (v['pa-insurance-contract'] || '').trim().slice(0, 80),
            coverage: (v['pa-insurance-coverage'] || '').trim().slice(0, 160),
            active: v['pa-insurance-active'] !== 'Inactif',
          };
        },
      },
      identification: {
        title: '🆔 Numéro d’identification',
        fields: [
          { id: 'pa-id-number', label: 'N° de puce / identifiant', type: 'text', placeholder: 'FR1234567893' },
        ],
        open: () => ({ 'pa-id-number': state.dog?.idNumber || '' }),
        save: (v) => { state.dog.idNumber = (v['pa-id-number'] || '').trim().slice(0, 60); },
      },
      poids: {
        title: '⚖ Enregistrer une pesée',
        fields: [
          { id: 'pa-weight-date', label: 'Date', type: 'date' },
          { id: 'pa-weight-kg', label: 'Poids (kg)', type: 'number', step: '0.1', placeholder: '32.4', required: true },
          { id: 'pa-weight-who', label: 'Qui a pesé ?', type: 'select', options: ['Papa', 'Maman', 'Hugo'] },
        ],
        open: () => ({ 'pa-weight-date': todayISO() }),
        save: (v) => {
          const kg = parseFloat(v['pa-weight-kg']);
          if (!kg || kg <= 0 || kg > 100) return false;
          if (!Array.isArray(state.dog.weights)) state.dog.weights = [];
          state.dog.weights.unshift({ at: v['pa-weight-date'] ? new Date(`${v['pa-weight-date']}T12:00:00`).toISOString() : new Date().toISOString(), kg, by: v['pa-weight-who'] || 'Papa' });
        },
      },
    };
    let petActionKey = null;
    let petActionIndex = null;
    let petConsultationsExpanded = false;
    function openPetAction(key, index) {
      const action = PET_ACTIONS[key];
      if (!action) return;
      petActionKey = key;
      petActionIndex = (index === null || index === undefined || index === '') ? null : parseInt(index, 10);
      if (!state.dog) state.dog = {};
      document.getElementById('pet-action-title').textContent = action.title;
      const names = ['Papa', 'Maman', 'Hugo', ...customNames()];
      const values = action.open(petActionIndex) || {};
      document.getElementById('pet-action-body').innerHTML = actionFieldsSectionsHtml(action.fields, (f) => {
        const value = values[f.id] || '';
        const required = f.required ? ' required' : '';
        let control;
        if (f.type === 'select') {
          const options = f.options.concat(f.staticOptions ? [] : names.filter((n) => !f.options.includes(n)));
          control = `<select id="${f.id}" data-pet-field="${f.id}" class="pet-input">${options.map((o) => `<option${o === value ? ' selected' : ''}>${escapeHtml(o)}</option>`).join('')}</select>`;
        } else if (f.type === 'file') {
          control = `<input id="${f.id}" data-pet-field="${f.id}" type="file"${f.accept ? ` accept="${f.accept}"` : ''} class="pet-input" />`;
        } else {
          control = `<input id="${f.id}" data-pet-field="${f.id}" type="${f.type}"${f.step ? ` step="${f.step}"` : ''}${required} placeholder="${escapeHtml(f.placeholder || '')}"${f.list ? ` list="${f.list}"` : ''} value="${escapeHtml(value)}" class="pet-input" />`;
        }
        return `<div class="pet-field"><label class="pet-label" for="${f.id}">${f.label}</label>${control}</div>`;
      });
      if (key === 'sortie') {
        const places = [...(Array.isArray(state.dog?.lieux) ? state.dog.lieux : []), ...(Array.isArray(state.dog?.parcours) ? state.dog.parcours : [])].map((x) => x.name).filter(Boolean);
        document.getElementById('pet-action-body').insertAdjacentHTML('beforeend', `<datalist id="pet-lieux-datalist">${places.map((p) => `<option value="${escapeHtml(p)}">`).join('')}</datalist>`);
      }
      const modal = document.getElementById('pet-action-modal');
      modal.classList.remove('hidden'); modal.classList.add('flex');
    }
    function openPetDocument(category) {
      openPetAction('document', null);
      const select = document.querySelector('#pet-action-body [data-pet-field="pa-doc-category"]');
      if (select && PET_DOC_CATEGORIES.includes(category)) select.value = category;
    }
    function renderPetRdvsList() {
      const el = document.getElementById('pet-rdvs-list');
      if (!el) return;
      document.querySelectorAll('#pet-rdvs-modal .pet-name').forEach((n) => { n.textContent = petLabel(); });
      const list = petAllRdvs();
      el.innerHTML = list.length ? list.map((r, i) => `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><span>📅 ${r.at ? petFormatDate(r.at) : 'Date à définir'}${r.time ? ` à ${escapeHtml(r.time)}` : ''}</span><span class="pet-row-actions"><button type="button" class="pet-mini-btn" data-pet-action="rdv" data-pet-index="${i}" aria-label="Modifier">✎</button><button type="button" data-pet-del="rdvs:${i}" class="text-rose-300 text-xs font-bold cursor-pointer" aria-label="Supprimer">✕</button></span></div><div class="pet-row-sub">${escapeHtml([r.title, r.clinic].filter(Boolean).join(' • ') || '—')}</div></div>`).join('') : '<p class="pet-empty">Aucun rendez-vous enregistré.</p>';
    }
    function openPetRdvsList() {
      renderPetRdvsList();
      const modal = document.getElementById('pet-rdvs-modal');
      if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
    }
    function closePetRdvsList() {
      const modal = document.getElementById('pet-rdvs-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    }
    // ---------- Listes (parcours / lieux favoris) ----------
    let petListKind = 'lieux';
    function renderPetList() {
      const title = document.getElementById('pet-list-title');
      const items = document.getElementById('pet-list-items');
      if (!title || !items) return;
      const isParcours = petListKind === 'parcours';
      title.textContent = isParcours ? '🗺 Parcours' : '📍 Lieux favoris';
      const list = Array.isArray(state.dog?.[petListKind]) ? state.dog[petListKind] : [];
      items.innerHTML = list.length ? list.map((x, i) => `<div class="pet-walk-row"><span>📍 ${escapeHtml(x.name)}</span><button type="button" data-pet-list-del="${i}" class="text-rose-300 text-xs font-bold cursor-pointer" aria-label="Supprimer">✕</button></div>`).join('') : '<p class="pet-empty">Aucun élément pour le moment.</p>';
    }
    function openPetList(kind) {
      petListKind = kind === 'parcours' ? 'parcours' : 'lieux';
      if (!state.dog) state.dog = {};
      if (!Array.isArray(state.dog[petListKind])) state.dog[petListKind] = [];
      renderPetList();
      const modal = document.getElementById('pet-list-modal');
      if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
    }
    function closePetList() {
      const modal = document.getElementById('pet-list-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    }
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pet-list]');
      if (btn) openPetList(btn.dataset.petList);
      const del = e.target.closest('[data-pet-list-del]');
      if (del) {
        const list = state.dog?.[petListKind];
        if (!Array.isArray(list)) return;
        pushUndoSnapshot();
        list.splice(parseInt(del.dataset.petListDel, 10), 1);
        saveState(); renderPetList();
      }
    });
    document.getElementById('pet-list-close')?.addEventListener('click', closePetList);
    document.getElementById('pet-list-modal')?.addEventListener('click', (e) => { if (e.target.id === 'pet-list-modal') closePetList(); });
    document.getElementById('pet-list-add')?.addEventListener('click', () => {
      const input = document.getElementById('pet-list-new');
      const name = String(input?.value || '').trim().slice(0, 60);
      if (!name) { showToast('Donne un nom'); return; }
      pushUndoSnapshot();
      if (!Array.isArray(state.dog[petListKind])) state.dog[petListKind] = [];
      state.dog[petListKind].push({ name });
      if (input) input.value = '';
      saveState(); renderPetList(); showToast('Ajouté ✓');
    });

    // ---------- Chrono de balade ----------
    let petChronoTimer = null;
    function petChronoState() {
      if (!state.dog) state.dog = {};
      if (!state.dog.walkChrono || typeof state.dog.walkChrono !== 'object') state.dog.walkChrono = { running: false, startedAt: null, accumulated: 0 };
      return state.dog.walkChrono;
    }
    function petChronoElapsed() {
      const c = petChronoState();
      return (Number(c.accumulated) || 0) + (c.running && c.startedAt ? Date.now() - Number(c.startedAt) : 0);
    }
    function petChronoRender() {
      const c = petChronoState();
      const totalSec = Math.floor(petChronoElapsed() / 1000);
      const timeStr = `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`;
      const el = document.getElementById('pet-chrono-display');
      if (el) el.textContent = timeStr;
      const indicator = document.getElementById('pet-chrono-indicator');
      const indicatorTime = document.getElementById('pet-chrono-indicator-time');
      if (indicator && indicatorTime) {
        indicator.classList.toggle('hidden', !c.running);
        indicatorTime.textContent = timeStr;
      }
      const startBtn = document.getElementById('pet-chrono-start');
      const pauseBtn = document.getElementById('pet-chrono-pause');
      if (startBtn) startBtn.classList.toggle('hidden', Boolean(c.running));
      if (pauseBtn) pauseBtn.classList.toggle('hidden', !c.running);
    }
    function petChronoOpen() {
      petChronoRender();
      const modal = document.getElementById('pet-chrono-modal');
      if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
      if (!petChronoTimer) petChronoTimer = setInterval(petChronoRender, 500);
    }
    function petChronoClose() {
      const modal = document.getElementById('pet-chrono-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
      if (petChronoTimer) { clearInterval(petChronoTimer); petChronoTimer = null; }
    }
    document.getElementById('pet-btn-chrono')?.addEventListener('click', petChronoOpen);
    document.getElementById('pet-chrono-close')?.addEventListener('click', petChronoClose);
    document.getElementById('pet-chrono-modal')?.addEventListener('click', (e) => { if (e.target.id === 'pet-chrono-modal') petChronoClose(); });
    document.getElementById('pet-chrono-start')?.addEventListener('click', () => {
      const c = petChronoState();
      if (c.running) return;
      c.running = true; c.startedAt = Date.now();
      saveState(); petChronoRender();
    });
    document.getElementById('pet-chrono-pause')?.addEventListener('click', () => {
      const c = petChronoState();
      if (!c.running) return;
      c.accumulated = petChronoElapsed(); c.running = false; c.startedAt = null;
      saveState(); petChronoRender();
    });
    document.getElementById('pet-chrono-stop')?.addEventListener('click', () => {
      const mins = Math.max(1, Math.round(petChronoElapsed() / 60000));
      const c = petChronoState();
      c.running = false; c.startedAt = null; c.accumulated = 0;
      saveState();
      petChronoClose();
      openPetAction('sortie');
      const setChronoField = (id, value) => { const el = document.getElementById(id); if (el) el.value = value; };
      setChronoField('pa-sortie-duration', String(mins));
      setChronoField('pa-sortie-at', todayISO());
      setChronoField('pa-sortie-time', new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
    });
    document.getElementById('pet-chrono-indicator')?.addEventListener('click', petChronoOpen);
    setInterval(() => { if (petChronoState().running) petChronoRender(); }, 1000);

    document.getElementById('pet-rdvs-close')?.addEventListener('click', closePetRdvsList);
    document.getElementById('pet-rdvs-modal')?.addEventListener('click', (e) => { if (e.target.id === 'pet-rdvs-modal') closePetRdvsList(); });
    function closePetAction() {
      const modal = document.getElementById('pet-action-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
      petActionKey = null;
    }
    document.getElementById('pet-action-close')?.addEventListener('click', closePetAction);
    document.getElementById('pet-action-cancel')?.addEventListener('click', closePetAction);
    document.getElementById('pet-action-modal')?.addEventListener('click', (e) => { if (e.target.id === 'pet-action-modal') closePetAction(); });
    document.getElementById('pet-action-ok')?.addEventListener('click', async () => {
      const action = PET_ACTIONS[petActionKey];
      if (!action || !state.dog) return;
      const values = {};
      const fileJobs = [];
      action.fields.forEach((f) => {
        const el = document.getElementById(f.id);
        if (f.type === 'file') {
          const file = el && el.files ? el.files[0] : null;
          if (file) {
            fileJobs.push(new Promise((resolve) => {
              const reader = new FileReader();
              reader.onload = () => { values[`${f.id}Data`] = String(reader.result || ''); resolve(); };
              reader.onerror = () => resolve();
              reader.readAsDataURL(file);
            }));
          }
        } else {
          values[f.id] = el ? el.value : '';
        }
      });
      await Promise.all(fileJobs);
      const undoDepth = undoStack.length;
      pushUndoSnapshot();
      if (action.save(values, petActionIndex) === false) {
        if (undoStack.length > undoDepth) undoStack.pop();
        syncUndoButton();
        showToast('Vérifie les champs renseignés'); return;
      }
      saveState(); closePetAction(); renderDashboard(); renderPetPage(); renderPetRdvsList(); showToast('Enregistré ✓');
    });
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pet-action]');
      if (btn) openPetAction(btn.dataset.petAction, btn.dataset.petIndex);
    });
    document.addEventListener('click', (e) => {
      const docButton = e.target.closest('[data-pet-doc-new]');
      if (docButton) openPetDocument(docButton.dataset.petDocNew);
      if (e.target.closest('[data-pet-scan]')) document.getElementById('pet-doc-scan-input')?.click();
    });
    document.getElementById('pet-doc-scan-input')?.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (!state.dog) state.dog = {};
        pushUndoSnapshot();
        if (!Array.isArray(state.dog.docs)) state.dog.docs = [];
        state.dog.docs.unshift({ id: `scan-${Date.now()}`, name: `Scan ${new Date().toLocaleDateString('fr-FR')}`, category: 'Autres', date: todayISO(), data: String(reader.result || '') });
        saveState(); renderPetPage(); showToast('Document scanné et ajouté ✓');
      };
      reader.onerror = () => showToast('Impossible de lire ce fichier');
      reader.readAsDataURL(file);
      e.target.value = '';
    });
    document.addEventListener('click', (e) => {
      const button = e.target.closest('[data-pet-notification]');
      if (!button) return;
      const key = button.dataset.petNotification;
      if (!Object.keys(DEFAULT_STATE.dog.notifications).includes(key)) return;
      pushUndoSnapshot();
      if (!state.dog) state.dog = {};
      state.dog.notifications = { ...DEFAULT_STATE.dog.notifications, ...(state.dog.notifications || {}) };
      state.dog.notifications[key] = !state.dog.notifications[key];
      saveState(); renderPetPage(); showToast('Notification mise à jour ✓');
    });
    document.getElementById('pet-rdv-details')?.addEventListener('click', () => openPetRdvsList());
    document.getElementById('pet-accueil-rdv-details')?.addEventListener('click', () => openPetRdvsList());
    document.getElementById('pet-weight-history-btn')?.addEventListener('click', () => {
      const modal = document.getElementById('pet-weight-history-modal');
      if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
    });
    document.getElementById('pet-weight-history-close')?.addEventListener('click', () => {
      const modal = document.getElementById('pet-weight-history-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    });
    document.getElementById('pet-weight-history-modal')?.addEventListener('click', (e) => { if (e.target.id === 'pet-weight-history-modal') e.target.classList.add('hidden'); });
    document.getElementById('pet-demo-data')?.addEventListener('click', () => {
      pushUndoSnapshot();
      if (!state.dog) state.dog = {};
      const now = new Date();
      const mk = (daysAgo, kg, by) => { const dt = new Date(now); dt.setDate(dt.getDate() - daysAgo); return { at: dt.toISOString(), kg, by }; };
      state.dog.weights = [mk(0, 32.4, 'Papa'), mk(30, 33.1, 'Maman'), mk(60, 33.8, 'Papa'), mk(90, 34.2, 'Maman'), mk(120, 34.6, 'Papa'), mk(150, 35.1, 'Maman')];
      saveState(); renderPetPage(); showToast('Pesées de démonstration chargées ✓');
    });
    document.getElementById('pet-ideal-save')?.addEventListener('click', () => {
      const min = parseFloat(document.getElementById('pet-ideal-min')?.value);
      const max = parseFloat(document.getElementById('pet-ideal-max')?.value);
      pushUndoSnapshot();
      if (!state.dog) state.dog = {};
      state.dog.weightIdealMin = Number.isFinite(min) ? min : '';
      state.dog.weightIdealMax = Number.isFinite(max) ? max : '';
      saveState(); renderPetPage(); showToast('Zone idéale enregistrée ✓');
    });
    document.getElementById('pet-consultations-toggle')?.addEventListener('click', () => {
      petConsultationsExpanded = !petConsultationsExpanded;
      renderPetPage();
    });
    document.getElementById('pet-page-modal')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pet-treat-done]');
      if (!btn) return;
      const i = parseInt(btn.dataset.petTreatDone, 10);
      const list = state.dog?.treatments;
      if (!Array.isArray(list) || !list[i]) return;
      pushUndoSnapshot();
      const t = list[i];
      const now = new Date();
      t.lastDoneAt = now.toISOString();
      t.lastBy = t.by || 'Papa';
      const rec = t.recurrence || 'once';
      if (rec === 'once') {
        t.done = true;
      } else {
        const base = t.nextAt ? new Date(`${t.nextAt}T12:00:00`) : now;
        if (rec === 'daily') base.setDate(base.getDate() + 1);
        if (rec === 'weekly') base.setDate(base.getDate() + 7);
        if (rec === 'monthly') base.setMonth(base.getMonth() + 1);
        t.nextAt = petLocalDayKey(base);
        t.done = false;
      }
      saveState(); renderPetPage(); showToast(rec === 'once' ? 'Traitement marqué comme donné ✓' : `Dose donnée ✓ Prochain : ${petFormatDate(t.nextAt)}`);
    });

    function closeHomeProfileUniverse() {
      const modal = document.getElementById('profile-universe-modal');
      if (!modal) return;
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
    function openHomeProfileUniverse(key) {
      if (key === 'Hugo') { openKidSpace(); return; }
      if (key === 'Pom-Pom') { openPetPage(); return; }
      const modal = document.getElementById('profile-universe-modal');
      if (!modal) return;
      const dog = key === 'Pom-Pom';
      const label = dog ? petLabel() : profileLabel(key);
      const icon = dog ? '🐶' : key === 'Maman' ? '👩' : '👨';
      const iso = todayISO();
      const tasks = (Array.isArray(state.tasks) ? state.tasks : []).filter((task) => getEffectiveTaskOwner(task, iso) === key);
      const done = tasks.filter((task) => isTaskDoneForHome(task, iso)).length;
      const events = (Array.isArray(state.agenda) ? state.agenda : []).filter((event) => event.who === key && matchesAgendaOnDate(event, iso)).length;
      document.getElementById('profile-universe-icon').textContent = icon;
      document.getElementById('profile-universe-title').textContent = `Espace ${label}`;
      document.getElementById('profile-universe-subtitle').textContent = dog ? `Le coin de ${petLabel()}` : `Le coin de ${label}`;
      document.getElementById('profile-universe-description').textContent = dog
        ? `Retrouve les balades de ${petLabel()} et ses moments de calme à la maison.`
        : `Retrouve les tâches et les rendez-vous de ${label} au même endroit.`;
      const secondValue = dog ? (state.dog?.lastWalkAt ? '✓' : '—') : String(events);
      const secondLabel = dog ? 'Dernière balade notée' : 'Rendez-vous aujourd’hui';
      document.getElementById('profile-universe-stats').innerHTML = `<div class="rounded-xl bg-white/5 border border-white/10 p-3 text-center"><div class="text-2xl font-extrabold text-amber-300">${done}/${tasks.length}</div><div class="text-xs text-slate-400">tâches faites aujourd’hui</div></div><div class="rounded-xl bg-white/5 border border-white/10 p-3 text-center"><div class="text-2xl font-extrabold text-teal-300">${secondValue}</div><div class="text-xs text-slate-400">${secondLabel}</div></div>`;
      const tasksButton = document.getElementById('profile-universe-tasks');
      tasksButton.dataset.profileKey = key;
      tasksButton.textContent = dog ? '🐾 Voir la maison & famille' : '✓ Voir ses tâches';
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    const MOBILITE_TABS = ['accueil', 'vehicules', 'vehicule-detail', 'suivi', 'documents'];
    let mobiliteCurrentView = 'accueil';
    let mobiliteSuiviFilter = 'all';
    let mobiliteVehiclesFilter = 'all';
    let mobiliteSelectedVehicleId = '';
    let mobiliteDocumentsCategoryFilter = 'all';
    let mobiliteDocumentsVehicleFilter = 'all';
    function mobiliteData() {
      if (!state.mobilite || typeof state.mobilite !== 'object' || Array.isArray(state.mobilite)) state.mobilite = structuredClone(DEFAULT_STATE.mobilite);
      ['vehicles', 'fills', 'maintenance', 'deadlines', 'insurance', 'fines', 'documents', 'contacts'].forEach((key) => {
        if (!Array.isArray(state.mobilite[key])) state.mobilite[key] = [];
      });
      return state.mobilite;
    }
    function mobiliteId(prefix) {
      return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    }
    function mobiliteNumber(value) {
      const number = Number(value);
      return Number.isFinite(number) ? number : 0;
    }
    function mobiliteVehicle(id) {
      return mobiliteData().vehicles.find((vehicle) => String(vehicle?.id || '') === String(id || ''));
    }
    function mobiliteVehicleLabel(id) {
      const vehicle = mobiliteVehicle(id);
      if (!vehicle) return 'Véhicule non assigné';
      return `${vehicle.name || 'Véhicule'}${vehicle.owner ? ` (${vehicle.owner})` : ''}`;
    }
    function mobiliteDateLabel(value) {
      return value ? petFormatDate(value) : 'Non renseignée';
    }
    function mobiliteEmpty(message) {
      return `<p class="pet-empty">${escapeHtml(message)}</p>`;
    }
    function mobiliteRowActions(kind, index, action, allowDelete = true) {
      return `<span class="pet-row-actions"><button type="button" class="pet-mini-btn" data-mobilite-action="${action}" data-mobilite-index="${index}" aria-label="Modifier">✎</button>${allowDelete ? `<button type="button" class="pet-mini-btn" data-mobilite-del="${kind}:${index}" aria-label="Supprimer">✕</button>` : ''}</span>`;
    }
    function mobiliteVehicleCard(vehicle, index, full) {
      const photoSrc = normalizeFamilyPhoto(vehicle.photo);
      const visual = `<button type="button" class="mobilite-vehicle-photo-button" data-mobilite-photo="${escapeHtml(String(vehicle.id || ''))}" aria-label="Changer la photo de ${escapeHtml(vehicle.name || 'véhicule')}">${photoSrc ? `<img class="mobilite-vehicle-photo" src="${escapeHtml(photoSrc)}" alt="" />` : `<span class="mobilite-vehicle-photo-placeholder">🚗</span>`}</button>`;
      const mileage = mobiliteNumber(vehicle.mileage);
      const details = [
        vehicle.owner,
        vehicle.color,
        vehicle.fuel,
        full && vehicle.plate ? `Immat. ${vehicle.plate}` : '',
        full && vehicle.year ? `Année ${vehicle.year}` : '',
        full ? (mileage > 0 ? `${mileage} km` : 'Kilométrage non renseigné') : '',
        full && vehicle.tank ? `Réservoir ${mobiliteNumber(vehicle.tank)}` : '',
      ].filter(Boolean).map(escapeHtml).join(' • ');
      return `<div class="mobilite-vehicle-card"><div class="mobilite-vehicle-head">${visual}<div class="mobilite-vehicle-meta"><div class="pet-row-main"><span>${escapeHtml(vehicle.name || 'Véhicule')}</span>${mobiliteRowActions('vehicles', index, 'vehicle', full)}</div><div class="pet-row-sub">${details || 'Informations à compléter'}</div></div></div>${full ? `<div class="pet-row-sub">Fiche véhicule · ${escapeHtml(vehicle.fuel || 'Énergie non renseignée')}</div>` : ''}</div>`;
    }
    function mobiliteVehicleListCard(vehicle, index) {
      const photoSrc = normalizeFamilyPhoto(vehicle.photo);
      const photo = photoSrc ? `<img class="vehicule-row-photo-img" src="${escapeHtml(photoSrc)}" alt="" />` : '<span class="vehicule-row-photo-placeholder">🚗</span>';
      const mileage = mobiliteNumber(vehicle.mileage);
      const mileageLabel = mileage > 0 ? `${mileage} km` : 'Kilométrage non renseigné';
      const nextDeadline = petObjectEntries(mobiliteData().deadlines).find(({ value }) => String(value.vehicleId || '') === String(vehicle.id || ''))?.value;
      const status = nextDeadline ? `${nextDeadline.type || 'Échéance'}${nextDeadline.date ? ` · ${mobiliteDateLabel(nextDeadline.date)}` : ''}` : 'Statut OK';
      const details = [vehicle.color, vehicle.fuel, vehicle.year ? `Année ${vehicle.year}` : '', vehicle.plate ? `Immat. ${vehicle.plate}` : '', mileageLabel, status].filter(Boolean).join(' · ');
      return `<div class="vehicule-row">
        <div class="vehicule-row-photo">${photo}</div>
        <div class="vehicule-row-main">
          <div class="vehicule-row-title"><strong>${escapeHtml(vehicle.name || 'Véhicule')}</strong><span class="vehicule-owner-badge">Principal : ${escapeHtml(vehicle.owner || 'Famille')}</span></div>
          <div class="vehicule-row-details">${escapeHtml(details)}</div>
        </div>
        <div class="vehicule-row-actions">
          <button type="button" class="pet-action-btn vehicule-action-primary" data-mobilite-vehicle-detail="${escapeHtml(String(vehicle.id || ''))}">Fiche véhicule →</button>
          <button type="button" class="pet-action-btn" data-mobilite-action="vehicle" data-mobilite-index="${index}">✎ Modifier</button>
          <button type="button" class="pet-action-btn" data-mobilite-suivi-filter="${escapeHtml(String(vehicle.id || ''))}">🔧 Suivi</button>
        </div>
      </div>`;
    }
    function mobiliteDeadlineBadge(deadline) {
      const vehicle = mobiliteVehicle(deadline.vehicleId);
      if (deadline.mileage !== '' && deadline.mileage !== null && deadline.mileage !== undefined && vehicle) {
        if (mobiliteNumber(vehicle.mileage) >= mobiliteNumber(deadline.mileage)) return '<span class="pet-badge pet-badge-amber">Kilométrage atteint</span>';
      }
      if (!deadline.date) {
        if (deadline.mileage !== '' && deadline.mileage !== null && deadline.mileage !== undefined && vehicle) {
          const remaining = mobiliteNumber(deadline.mileage) - mobiliteNumber(vehicle.mileage);
          if (remaining >= 0) return `<span class="pet-badge pet-badge-green">${remaining} km restants</span>`;
        }
        return '<span class="pet-badge pet-badge-grey">À planifier</span>';
      }
      const days = petDaysUntil(deadline.date);
      if (days === null) return '<span class="pet-badge pet-badge-grey">Date à vérifier</span>';
      if (days < 0) return `<span class="pet-badge pet-badge-amber">En retard de ${Math.abs(days)} j</span>`;
      if (days <= 30) return `<span class="pet-badge pet-badge-amber">${escapeHtml(petDaysLabel(deadline.date))}</span>`;
      return `<span class="pet-badge pet-badge-green">${escapeHtml(petFormatDate(deadline.date))}</span>`;
    }
    function mobiliteDeadlineRows(limit) {
      const entries = petObjectEntries(mobiliteData().deadlines).sort((a, b) => String(a.value.date || '9999-12-31').localeCompare(String(b.value.date || '9999-12-31')));
      const visible = limit ? entries.slice(0, limit) : entries;
      if (!visible.length) return mobiliteEmpty('Aucune échéance enregistrée.');
      return visible.map(({ value: deadline, index }) => {
        const meta = [
          mobiliteVehicleLabel(deadline.vehicleId),
          deadline.date ? mobiliteDateLabel(deadline.date) : '',
          deadline.mileage !== '' && deadline.mileage !== null && deadline.mileage !== undefined ? `${mobiliteNumber(deadline.mileage)} km` : '',
          deadline.notes,
        ].filter(Boolean).map(escapeHtml).join(' • ');
        return `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><span>📅 ${escapeHtml(deadline.type || 'Échéance')}</span>${limit ? '' : mobiliteRowActions('deadlines', index, 'deadline')}</div><div class="pet-row-sub">${meta}</div><div>${mobiliteDeadlineBadge(deadline)}</div></div>`;
      }).join('');
    }
    function mobiliteInsuranceRows(limit) {
      const entries = petObjectEntries(mobiliteData().insurance);
      const visible = limit ? entries.slice(0, limit) : entries;
      if (!visible.length) return mobiliteEmpty('Aucune assurance enregistrée.');
      return visible.map(({ value: insurance, index }) => `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><span>🛡 ${escapeHtml(insurance.provider || 'Assurance')}</span>${limit ? '' : mobiliteRowActions('insurance', index, 'insurance')}</div><div class="pet-row-sub">${escapeHtml([mobiliteVehicleLabel(insurance.vehicleId), insurance.contract, insurance.expiry ? `Échéance : ${mobiliteDateLabel(insurance.expiry)}` : ''].filter(Boolean).join(' • '))}</div><div><span class="pet-badge ${insurance.active === false ? 'pet-badge-grey' : 'pet-badge-green'}">${insurance.active === false ? 'Inactif' : 'Actif ✓'}</span></div></div>`).join('');
    }
    function mobiliteFineRows(limit) {
      const entries = petObjectEntries(mobiliteData().fines).sort((a, b) => String(b.value.date || '').localeCompare(String(a.value.date || '')));
      const visible = limit ? entries.slice(0, limit) : entries;
      if (!visible.length) return mobiliteEmpty('Aucune amende enregistrée.');
      return visible.map(({ value: fine, index }) => `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><span>⚠ ${escapeHtml(fine.reason || 'Amende')}</span>${limit ? '' : mobiliteRowActions('fines', index, 'fine')}</div><div class="pet-row-sub">${escapeHtml([mobiliteVehicleLabel(fine.vehicleId), fine.date ? mobiliteDateLabel(fine.date) : '', `${petMoney(fine.amount)} €`].filter(Boolean).join(' • '))}</div><div><span class="pet-badge ${fine.status === 'Payée' ? 'pet-badge-green' : 'pet-badge-amber'}">${escapeHtml(fine.status || 'À payer')}</span></div></div>`).join('');
    }
    function mobiliteFuelRows(limit) {
      const entries = petObjectEntries(mobiliteData().fills).sort((a, b) => String(b.value.date || '').localeCompare(String(a.value.date || '')));
      const visible = limit ? entries.slice(0, limit) : entries;
      if (!visible.length) return mobiliteEmpty('Aucun plein enregistré.');
      return visible.map(({ value: fill, index }) => {
        const distance = mobiliteNumber(fill.distance);
        const volume = mobiliteNumber(fill.volume);
        const cost = mobiliteNumber(fill.cost);
        const consumption = distance > 0 && volume > 0 ? `${(volume / distance * 100).toFixed(1)} /100 km` : 'Distance requise pour le calcul';
        const costKm = distance > 0 && cost > 0 ? `${(cost / distance).toFixed(2)} €/km` : '';
        return `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><span>⛽ ${escapeHtml(mobiliteVehicleLabel(fill.vehicleId))}</span>${limit ? '' : mobiliteRowActions('fills', index, 'fill')}</div><div class="pet-row-sub">${escapeHtml([mobiliteDateLabel(fill.date), `${volume} L/kWh`, `${distance} km`, `${petMoney(cost)} €`, fill.station].filter(Boolean).join(' • '))}</div><div class="pet-row-sub">${escapeHtml([consumption, costKm].filter(Boolean).join(' • '))}</div></div>`;
      }).join('');
    }
    function mobiliteMaintenanceRows(limit) {
      const entries = petObjectEntries(mobiliteData().maintenance).sort((a, b) => String(b.value.date || '').localeCompare(String(a.value.date || '')));
      const visible = limit ? entries.slice(0, limit) : entries;
      if (!visible.length) return mobiliteEmpty('Aucun entretien enregistré.');
      return visible.map(({ value: item, index }) => `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><span>🔧 ${escapeHtml(item.type || 'Entretien')}</span>${limit ? '' : mobiliteRowActions('maintenance', index, 'maintenance')}</div><div class="pet-row-sub">${escapeHtml([mobiliteVehicleLabel(item.vehicleId), mobiliteDateLabel(item.date), item.garage, `${petMoney(item.cost)} €`].filter(Boolean).join(' • '))}</div>${item.nextDate || item.nextMileage !== '' && item.nextMileage !== null && item.nextMileage !== undefined ? `<div class="pet-row-sub">Prochain : ${escapeHtml([item.nextDate ? mobiliteDateLabel(item.nextDate) : '', item.nextMileage !== '' && item.nextMileage !== null && item.nextMileage !== undefined ? `${mobiliteNumber(item.nextMileage)} km` : ''].filter(Boolean).join(' • '))}</div>` : ''}</div>`).join('');
    }
    function mobiliteDocumentRows(limit) {
      const entries = petObjectEntries(mobiliteData().documents);
      const visible = limit ? entries.slice(0, limit) : entries;
      if (!visible.length) return mobiliteEmpty('Aucun document enregistré.');
      return visible.map(({ value: doc, index }) => `<div class="pet-walk-row pet-row-col"><div class="pet-row-main"><button type="button" class="pet-doc-open" data-mobilite-doc-open="${index}">📄 ${escapeHtml(doc.name || 'Document')}</button>${limit ? '' : mobiliteRowActions('documents', index, 'document')}</div><div class="pet-row-sub">${escapeHtml([mobiliteVehicleLabel(doc.vehicleId), doc.category, mobiliteDateLabel(doc.date), doc.data || doc.url ? 'Fichier joint' : ''].filter(Boolean).join(' • '))}</div></div>`).join('');
    }
    function mobiliteRenderDashboard() {
      const data = mobiliteData();
      const setHTML = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
      const dated = petObjectEntries(data.deadlines).filter(({ value }) => value.date || (value.mileage !== '' && value.mileage !== null && value.mileage !== undefined)).sort((a, b) => String(a.value.date || '9999-12-31').localeCompare(String(b.value.date || '9999-12-31')));
      const next = dated[0]?.value;
      const nextVehicle = next ? mobiliteVehicle(next.vehicleId) : null;
      const nextLabel = next ? `${next.type || 'Échéance'} · ${next.date ? mobiliteDateLabel(next.date) : `${mobiliteNumber(next.mileage)} km`}${nextVehicle ? ` (${nextVehicle.name || 'Véhicule'})` : ''}` : 'À planifier';
      const currentYear = new Date().getFullYear();
      const vehicleExpensesTotal = data.maintenance.filter(({ value }) => String(value.date || '').startsWith(String(currentYear))).reduce((sum, { value }) => sum + Math.max(0, mobiliteNumber(value.cost)), 0);
      setHTML('mobilite-stats', [
        { label: '🚗 VÉHICULES', value: `${data.vehicles.length} Véhicule(s) enregistré(s)` },
        { label: '📅 PROCHAINE ÉCHÉANCE', value: nextLabel },
        { label: '💶 DÉPENSES VÉHICULES', value: `Budget ${currentYear} : ${fmtEUR(vehicleExpensesTotal)}`, badge: '<span class="pet-badge pet-badge-green">Synchro Budget ✓</span>' },
      ].map(({ label, value, badge }) => `<div class="mobilite-stat"><div class="mobilite-stat-label">${escapeHtml(label)}</div><div class="mobilite-stat-value-row"><div class="mobilite-stat-value">${escapeHtml(value)}</div>${badge ? `<div class="mobilite-stat-badge">${badge}</div>` : ''}</div></div>`).join(''));
      setHTML('mobilite-vehicle-count', `(${data.vehicles.length})`);
      setHTML('mobilite-vehicles', data.vehicles.length ? data.vehicles.map((vehicle, index) => mobiliteDashboardVehicleRow(vehicle, index)).join('') : mobiliteEmpty('Ajoutez votre premier véhicule.'));
      setHTML('mobilite-deadlines', mobiliteDashboardDeadlineRows(2));
      setHTML('mobilite-insurance', mobiliteDashboardInsuranceRows(2));
      setHTML('mobilite-fines', mobiliteDashboardFineRows(1));
      setHTML('mobilite-maintenance-summary', mobiliteDashboardMaintenanceRows(4));
    }
    function mobiliteDashboardVehicleRow(vehicle, index) {
      const photoSrc = normalizeFamilyPhoto(vehicle.photo);
      const photo = photoSrc ? `<img class="mobilite-dashboard-vehicle-photo" src="${escapeHtml(photoSrc)}" alt="" />` : '<span class="mobilite-dashboard-vehicle-photo-placeholder">🚗</span>';
      const mileage = mobiliteNumber(vehicle.mileage);
      const mileageLabel = mileage > 0 ? `${mileage} km` : 'Kilométrage non renseigné';
      return `<div class="mobilite-dashboard-vehicle-row">
        <div class="mobilite-dashboard-vehicle-photo">${photo}</div>
        <div class="mobilite-dashboard-vehicle-main"><strong>${escapeHtml(vehicle.name || 'Véhicule')}</strong><small>${escapeHtml([vehicle.owner, vehicle.color, vehicle.fuel, mileageLabel].filter(Boolean).join(' · '))}</small></div>
        <div class="mobilite-dashboard-vehicle-actions"><button type="button" class="pet-mini-btn" data-mobilite-suivi-filter="${escapeHtml(String(vehicle.id || ''))}" aria-label="Suivi">🔧</button><button type="button" class="pet-mini-btn" data-mobilite-action="vehicle" data-mobilite-index="${index}" aria-label="Modifier">✎</button></div>
      </div>`;
    }
    function mobiliteDashboardDeadlineRows(limit) {
      const entries = petObjectEntries(mobiliteData().deadlines).sort((a, b) => String(a.value.date || '9999-12-31').localeCompare(String(b.value.date || '9999-12-31')));
      const visible = limit ? entries.slice(0, limit) : entries;
      if (!visible.length) return mobiliteEmpty('Aucune échéance enregistrée.');
      return visible.map(({ value: deadline }) => {
        const vehicle = mobiliteVehicle(deadline.vehicleId);
        const vehicleLabel = vehicle ? `${vehicle.name || 'Véhicule'} (${vehicle.owner || ''})` : 'Véhicule non assigné';
        return `<div class="mobilite-dashboard-row"><div class="mobilite-dashboard-row-main"><strong>${escapeHtml(deadline.type || 'Échéance')}</strong><small>${escapeHtml([vehicleLabel, deadline.date ? mobiliteDateLabel(deadline.date) : '', deadline.mileage !== '' && deadline.mileage !== null && deadline.mileage !== undefined ? `${mobiliteNumber(deadline.mileage)} km` : ''].filter(Boolean).join(' · '))}</small></div><div class="mobilite-dashboard-row-badges">${mobiliteDeadlineBadge(deadline)}</div></div>`;
      }).join('');
    }
    function mobiliteDashboardInsuranceRows(limit) {
      const entries = petObjectEntries(mobiliteData().insurance);
      const visible = limit ? entries.slice(0, limit) : entries;
      if (!visible.length) return mobiliteEmpty('Aucune assurance enregistrée.');
      return visible.map(({ value: insurance }) => {
        const vehicle = mobiliteVehicle(insurance.vehicleId);
        const vehicleLabel = vehicle ? `${vehicle.name || 'Véhicule'} (${vehicle.owner || ''})` : 'Véhicule non assigné';
        return `<div class="mobilite-dashboard-row"><div class="mobilite-dashboard-row-main"><strong>${escapeHtml(insurance.provider || 'Assurance')}</strong><small>${escapeHtml([vehicleLabel, insurance.expiry ? `Échéance : ${mobiliteDateLabel(insurance.expiry)}` : ''].filter(Boolean).join(' · '))}</small></div><div class="mobilite-dashboard-row-badges"><span class="pet-badge ${insurance.active === false ? 'pet-badge-grey' : 'pet-badge-green'}">${insurance.active === false ? 'Inactif' : 'À jour ✓'}</span></div></div>`;
      }).join('');
    }
    function mobiliteDashboardFineRows(limit) {
      const entries = petObjectEntries(mobiliteData().fines);
      const visible = limit ? entries.slice(0, limit) : entries;
      if (!visible.length) return mobiliteEmpty('Aucune amende en cours.');
      return visible.map(({ value: fine }) => {
        const vehicle = mobiliteVehicle(fine.vehicleId);
        const vehicleLabel = vehicle ? `${vehicle.name || 'Véhicule'} (${vehicle.owner || ''})` : 'Véhicule non assigné';
        return `<div class="mobilite-dashboard-row"><div class="mobilite-dashboard-row-main"><strong>${escapeHtml(fine.reason || 'Amende')}</strong><small>${escapeHtml([vehicleLabel, fine.date ? mobiliteDateLabel(fine.date) : '', `${petMoney(fine.amount)} €`].filter(Boolean).join(' · '))}</small></div><div class="mobilite-dashboard-row-badges"><span class="pet-badge ${fine.status === 'Payée' ? 'pet-badge-green' : 'pet-badge-amber'}">${escapeHtml(fine.status || 'À payer')}</span></div></div>`;
      }).join('');
    }
    function mobiliteDashboardMaintenanceRows(limit) {
      const entries = petObjectEntries(mobiliteData().maintenance).sort((a, b) => String(b.value.date || '').localeCompare(String(a.value.date || '')));
      const visible = limit ? entries.slice(0, limit) : entries;
      if (!visible.length) return mobiliteEmpty('Aucun entretien enregistré.');
      return visible.map(({ value }) => {
        const vehicle = mobiliteVehicle(value.vehicleId);
        const vehicleLabel = vehicle ? `${vehicle.name || 'Véhicule'} (${vehicle.owner || ''})` : 'Véhicule non assigné';
        return `<div class="mobilite-dashboard-row"><div class="mobilite-dashboard-row-main"><strong>${escapeHtml(mobiliteDateLabel(value.date))} · ${escapeHtml(vehicleLabel)}</strong><small>${escapeHtml([value.type, value.garage].filter(Boolean).join(' · '))}</small></div><div class="mobilite-dashboard-row-badges"><span>${fmtEUR(mobiliteNumber(value.cost))}</span><span class="pet-badge pet-badge-green">Effectué ✓</span><button type="button" class="pet-link-btn" data-mobilite-budget>💰 Budget</button></div></div>`;
      }).join('');
    }
    function mobiliteBudgetNote() {
      return `<div class="mobilite-sync-note"><button type="button" class="pet-link-btn mobilite-budget-link" data-mobilite-budget title="Carburant, entretien et amendes synchronisés avec Budget">💶 Ouvrir Budget →</button></div>`;
    }
    function mobiliteDetailSection(title, body, action, actionLabel) {
      return `<section class="panel-card pet-panel mobilite-detail-section"><div class="pet-subcard-title-row"><h4 class="pet-panel-title">${title}</h4><button type="button" class="pet-action-btn" data-mobilite-action="${action}">${actionLabel}</button></div>${body}</section>`;
    }
    function mobiliteRenderSuivi() {
      const data = mobiliteData();
      const vehicles = data.vehicles;
      const filterButtons = [['all', 'Tous véhicules'], ...vehicles.map((vehicle) => [String(vehicle.id || ''), `${vehicle.name || 'Véhicule'} (${vehicle.owner || ''})`])]
        .map(([value, label]) => `<button type="button" data-mobilite-suivi-filter="${escapeHtml(value)}" class="${mobiliteSuiviFilter === value ? 'fin-active' : ''}" aria-pressed="${mobiliteSuiviFilter === value}">${escapeHtml(label)}</button>`).join('');
      const filterVehicle = (item) => mobiliteSuiviFilter === 'all' || String(item.vehicleId || '') === mobiliteSuiviFilter;
      const upcoming = [
        ...petObjectEntries(data.deadlines).filter(({ value }) => filterVehicle(value)).map(({ value, index }) => ({ kind: 'deadline', deleteKind: 'deadlines', value, index })),
        ...petObjectEntries(data.insurance).filter(({ value }) => filterVehicle(value)).map(({ value, index }) => ({ kind: 'insurance', deleteKind: 'insurance', value, index })),
        ...petObjectEntries(data.fines).filter(({ value }) => filterVehicle(value)).map(({ value, index }) => ({ kind: 'fine', deleteKind: 'fines', value, index })),
      ].sort((a, b) => String(a.value.date || a.value.expiry || '9999-12-31').localeCompare(String(b.value.date || b.value.expiry || '9999-12-31')));
      const upcomingRows = upcoming.slice(0, 5).map(({ kind, deleteKind, value, index }) => {
        const vehicle = mobiliteVehicle(value.vehicleId);
        const vehicleLabel = vehicle ? `${vehicle.name || 'Véhicule'} (${vehicle.owner || ''})` : 'Véhicule non assigné';
        let title = '';
        let detail = '';
        let action = '';
        if (kind === 'deadline') {
          title = value.type || 'Échéance';
          detail = [vehicleLabel, value.date ? mobiliteDateLabel(value.date) : '', value.mileage !== '' && value.mileage !== null && value.mileage !== undefined ? `${mobiliteNumber(value.mileage)} km` : ''].filter(Boolean).join(' · ');
          action = `<button type="button" class="pet-action-btn" data-mobilite-action="deadline" data-mobilite-index="${index}">Prendre RDV</button>`;
        } else if (kind === 'insurance') {
          title = value.provider || 'Assurance';
          detail = [vehicleLabel, value.contract, value.expiry ? `Échéance : ${mobiliteDateLabel(value.expiry)}` : ''].filter(Boolean).join(' · ');
          action = `<button type="button" class="pet-action-btn" data-mobilite-action="insurance" data-mobilite-index="${index}">Voir contrat</button>`;
        } else {
          title = value.reason || 'Amende';
          detail = [vehicleLabel, value.date ? mobiliteDateLabel(value.date) : '', `${petMoney(value.amount)} €`].filter(Boolean).join(' · ');
          action = `<button type="button" class="pet-action-btn" data-mobilite-action="fine" data-mobilite-index="${index}">Voir amende</button>`;
        }
        return `<div class="suivi-row"><div class="suivi-row-main"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(detail)}</small></div><div class="suivi-row-actions">${action}<button type="button" class="pet-mini-btn" data-mobilite-del="${deleteKind}:${index}" aria-label="Supprimer">✕</button></div></div>`;
      }).join('');
      const maintenance = petObjectEntries(data.maintenance).filter(({ value }) => filterVehicle(value)).sort((a, b) => String(b.value.date || '').localeCompare(String(a.value.date || '')));
      const maintenanceRows = maintenance.slice(0, 5).map(({ value, index }) => {
        const vehicle = mobiliteVehicle(value.vehicleId);
        const vehicleLabel = vehicle ? `${vehicle.name || 'Véhicule'} (${vehicle.owner || ''})` : 'Véhicule non assigné';
        const budgetId = `mobilite-budget-maintenance-${value.id || `maintenance-${index}`}`;
        return `<div class="suivi-row"><div class="suivi-row-main"><strong>${escapeHtml(value.type || 'Entretien')}</strong><small>${escapeHtml([mobiliteDateLabel(value.date), vehicleLabel, value.garage, `${petMoney(value.cost)} €`].filter(Boolean).join(' · '))}</small></div><div class="suivi-row-actions"><span class="pet-badge pet-badge-green">Effectué ✓</span><button type="button" class="pet-link-btn" data-mobilite-budget data-mobilite-budget-id="${escapeHtml(budgetId)}">Budget</button><button type="button" class="pet-mini-btn" data-mobilite-action="maintenance" data-mobilite-index="${index}" aria-label="Modifier">✎</button><button type="button" class="pet-mini-btn" data-mobilite-del="maintenance:${index}" aria-label="Supprimer">✕</button></div></div>`;
      }).join('');
      const contactRows = petObjectEntries(data.contacts).slice(0, 5).map(({ value, index }) => {
        const phone = value.phone || '';
        const phoneLabel = phone || 'Téléphone à renseigner';
        const callButton = phone
          ? `<button type="button" class="pet-action-btn" data-mobilite-contact-phone="${escapeHtml(phone)}">Appeler</button>`
          : '';
        return `<div class="suivi-row"><div class="suivi-row-main"><strong>${escapeHtml(value.name || 'Contact')}</strong><small>${escapeHtml(phoneLabel)}</small></div><div class="suivi-row-actions">${callButton}<button type="button" class="pet-mini-btn" data-mobilite-action="contact" data-mobilite-index="${index}" aria-label="Modifier">✎</button><button type="button" class="pet-mini-btn" data-mobilite-del="contacts:${index}" aria-label="Supprimer">✕</button></div></div>`;
      }).join('');
      const budget = state.budget && Array.isArray(state.budget.depenses) ? state.budget : normalizeBudget(null, todayISO());
      const budgetTotal = budgetVariablesTotal(budget, budgetMonthKey()) + budgetFixesTotal(budget);
      return `<div class="suivi-page">
        <div class="suivi-filterbar panel-card">
          <div class="suivi-filters">${filterButtons}</div>
          <div class="suivi-summary">${upcoming.length} échéance(s) à venir · Budget ${new Date().getFullYear()} : ${fmtEUR(budgetTotal)}</div>
        </div>
        <div class="suivi-grid">
          <section class="panel-card suivi-card">
            <h4 class="pet-panel-title">⚠ Échéances &amp; Alertes à venir</h4>
            <div class="suivi-list">${upcomingRows || mobiliteEmpty('Aucune échéance à venir.')}</div>
            <button type="button" class="pet-action-btn pet-btn-block" data-mobilite-action="deadline">＋ Planifier un rappel / alerte</button>
          </section>
          <section class="panel-card suivi-card">
            <h4 class="pet-panel-title">🔧 Historique d’entretien</h4>
            <div class="suivi-list">${maintenanceRows || mobiliteEmpty('Aucun entretien enregistré.')}</div>
            <button type="button" class="pet-action-btn pet-btn-block" data-mobilite-action="maintenance">＋ Ajouter un entretien</button>
          </section>
          <section class="panel-card suivi-card">
            <h4 class="pet-panel-title">📇 Garages &amp; Contacts utiles</h4>
            <div class="suivi-list">${contactRows || mobiliteEmpty('Aucun garage ou contact enregistré.')}</div>
            <button type="button" class="pet-action-btn pet-btn-block" data-mobilite-action="contact">＋ Ajouter un contact pro</button>
          </section>
        </div>
      </div>`;
    }
    function mobiliteRenderVehicles() {
      const data = mobiliteData();
      const vehicles = data.vehicles;
      const totalMileage = vehicles.reduce((sum, vehicle) => sum + Math.max(0, mobiliteNumber(vehicle.mileage)), 0);
      const filterButtons = [['all', `Tous véhicules (${vehicles.length})`], ...vehicles.map((vehicle) => [String(vehicle.id || ''), `${vehicle.name || 'Véhicule'} (${vehicle.owner || ''})`])]
        .map(([value, label]) => `<button type="button" data-mobilite-vehicules-filter="${escapeHtml(value)}" class="${mobiliteVehiclesFilter === value ? 'fin-active' : ''}" aria-pressed="${mobiliteVehiclesFilter === value}">${escapeHtml(label)}</button>`).join('');
      const filtered = mobiliteVehiclesFilter === 'all' ? vehicles : vehicles.filter((vehicle) => String(vehicle.id || '') === mobiliteVehiclesFilter);
      const rows = filtered.map((vehicle) => {
        const index = vehicles.findIndex((item) => String(item.id || '') === String(vehicle.id || ''));
        return mobiliteVehicleListCard(vehicle, index);
      }).join('');
      return `<div class="vehicules-page">
        <div class="vehicules-card panel-card">
          <div class="vehicules-filterbar">
            <div class="vehicules-filters">${filterButtons}</div>
            <div class="vehicules-summary">${filtered.length} Véhicule(s) enregistré(s) · Kilométrage flotte : ${totalMileage.toLocaleString('fr-FR')} km</div>
          </div>
          <div class="vehicules-list">${rows || mobiliteEmpty('Aucun véhicule enregistré.')}</div>
          <div class="vehicules-bottom-actions">
            <button type="button" class="pet-action-btn" data-mobilite-action="vehicle">＋ Ajouter un véhicule</button>
            <button type="button" class="pet-action-btn" data-mobilite-nav="documents">📄 Consulter les manuels &amp; fiches PDF</button>
            <button type="button" class="pet-action-btn" data-mobilite-undo-page ${undoStack.length === 0 ? 'disabled' : ''}>↶ Annuler</button>
          </div>
        </div>
      </div>`;
    }
    function mobiliteRenderVehicleDetail() {
      const data = mobiliteData();
      const vehicle = mobiliteVehicle(mobiliteSelectedVehicleId);
      if (!vehicle) {
        return `<div class="vehicule-detail-page"><button type="button" class="pet-action-btn" data-mobilite-nav="vehicules">← Retour aux véhicules</button>${mobiliteEmpty('Véhicule introuvable.')}</div>`;
      }
      const index = data.vehicles.findIndex((item) => String(item.id || '') === String(vehicle.id || ''));
      const mileage = mobiliteNumber(vehicle.mileage);
      const mileageLabel = mileage > 0 ? `${mileage} km` : 'Kilométrage non renseigné';
      const photoSrc = normalizeFamilyPhoto(vehicle.photo);
      const photo = photoSrc ? `<img class="vehicule-detail-photo-img" src="${escapeHtml(photoSrc)}" alt="" />` : '<span class="vehicule-detail-photo-placeholder">🚗</span>';
      const deadlines = petObjectEntries(data.deadlines).filter(({ value }) => String(value.vehicleId || '') === String(vehicle.id || ''));
      const insurances = petObjectEntries(data.insurance).filter(({ value }) => String(value.vehicleId || '') === String(vehicle.id || ''));
      const fines = petObjectEntries(data.fines).filter(({ value }) => String(value.vehicleId || '') === String(vehicle.id || ''));
      const maintenance = petObjectEntries(data.maintenance).filter(({ value }) => String(value.vehicleId || '') === String(vehicle.id || ''));
      const documents = petObjectEntries(data.documents).filter(({ value }) => String(value.vehicleId || '') === String(vehicle.id || ''));
      const insurance = insurances[0]?.value;
      const currentYear = new Date().getFullYear();
      const totalMaintenance = maintenance.filter(({ value }) => String(value.date || '').startsWith(String(currentYear))).reduce((sum, { value }) => sum + Math.max(0, mobiliteNumber(value.cost)), 0);
      const nextDeadline = deadlines.slice().sort((a, b) => String(a.value.date || '9999-12-31').localeCompare(String(b.value.date || '9999-12-31')))[0]?.value;
      const nextDeadlineLabel = nextDeadline ? `${nextDeadline.type || 'Échéance'}${nextDeadline.date ? ` · ${mobiliteDateLabel(nextDeadline.date)}` : ''}` : 'Aucune échéance';
      const alertsCount = deadlines.length + insurances.length + fines.length;
      const titleEl = document.getElementById('mobilite-page-title');
      if (titleEl) titleEl.innerHTML = `🚘 FICHE VÉHICULE · ${escapeHtml(vehicle.name || 'Véhicule')} <span class="vehicule-owner-badge">Principal : ${escapeHtml(vehicle.owner || 'Famille')}</span>`;
      const identity = `<section class="panel-card pet-panel vehicule-detail-column">
        <h4 class="pet-panel-title">🚘 Identité &amp; Caractéristiques</h4>
        <div class="vehicule-detail-identity">${photo}<div><strong>${escapeHtml(vehicle.name || 'Véhicule')}</strong><small>${escapeHtml(vehicle.owner || 'Famille')}</small></div></div>
        <div class="vehicule-detail-list">
          <div><span>Modèle</span><strong>${escapeHtml(vehicle.name || '—')}</strong></div>
          <div><span>Énergie</span><strong>${escapeHtml(vehicle.fuel || '—')}</strong></div>
          <div><span>Couleur</span><strong>${escapeHtml(vehicle.color || '—')}</strong></div>
          <div><span>Immatriculation</span><strong>${escapeHtml(vehicle.plate || '—')}</strong></div>
          <div><span>Kilométrage actuel</span><strong>${escapeHtml(mileageLabel)}</strong></div>
          <div><span>Conducteur principal</span><strong>${escapeHtml(vehicle.owner || 'Famille')}</strong></div>
          <div><span>Assurance</span><strong>${insurance ? escapeHtml(insurance.provider || '—') : '—'}</strong></div>
        </div>
        <button type="button" class="pet-action-btn pet-btn-block" data-mobilite-action="vehicle" data-mobilite-index="${index}">✎ Modifier les informations</button>
      </section>`;
      const suiviItems = [
        ...deadlines.map(({ value }) => ({ kind: 'deadline', value })),
        ...insurances.map(({ value }) => ({ kind: 'insurance', value })),
        ...fines.map(({ value }) => ({ kind: 'fine', value })),
      ].sort((a, b) => String(a.value.date || a.value.expiry || '9999-12-31').localeCompare(String(b.value.date || b.value.expiry || '9999-12-31')));
      const suiviRows = suiviItems.slice(0, 5).map(({ kind, value }) => {
        let title = '';
        let detail = '';
        let action = '';
        if (kind === 'deadline') {
          title = value.type || 'Échéance';
          detail = [value.date ? mobiliteDateLabel(value.date) : '', value.mileage !== '' && value.mileage !== null && value.mileage !== undefined ? `${mobiliteNumber(value.mileage)} km` : ''].filter(Boolean).join(' · ');
          action = `<button type="button" class="pet-action-btn" data-mobilite-action="deadline">Prendre RDV</button>`;
        } else if (kind === 'insurance') {
          title = value.provider || 'Assurance';
          detail = value.expiry ? `Échéance : ${mobiliteDateLabel(value.expiry)}` : 'Échéance non renseignée';
          action = `<button type="button" class="pet-action-btn" data-mobilite-action="insurance">Voir contrat</button>`;
        } else {
          title = value.reason || 'Amende';
          detail = [value.date ? mobiliteDateLabel(value.date) : '', `${petMoney(value.amount)} €`].filter(Boolean).join(' · ');
          action = `<button type="button" class="pet-action-btn" data-mobilite-action="fine">Voir amende</button>`;
        }
        return `<div class="suivi-row"><div class="suivi-row-main"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(detail)}</small></div>${action}</div>`;
      }).join('');
      const suivi = `<section class="panel-card pet-panel vehicule-detail-column">
        <h4 class="pet-panel-title">📅 Prochaines échéances &amp; Suivi</h4>
        <div class="vehicule-detail-alert">Suivi : ${alertsCount} alerte(s) imminente(s)</div>
        <div class="suivi-list">${suiviRows || mobiliteEmpty('Aucune échéance pour ce véhicule.')}</div>
        <button type="button" class="pet-action-btn pet-btn-block" data-mobilite-action="deadline">＋ Programmer un rappel</button>
      </section>`;
      const historyRows = maintenance.slice(0, 5).map(({ value }) => `<div class="vehicule-history-row"><div><strong>${escapeHtml(mobiliteDateLabel(value.date))}</strong><small>${escapeHtml([value.type, value.garage].filter(Boolean).join(' · '))}</small></div><div class="vehicule-history-meta"><span>${fmtEUR(mobiliteNumber(value.cost))}</span><span class="pet-badge pet-badge-green">Effectué ✓</span><span class="pet-badge pet-badge-amber">Synchro Budget</span></div></div>`).join('');
      const history = `<section class="panel-card pet-panel vehicule-detail-column">
        <h4 class="pet-panel-title">🔧 Historique &amp; Budget lié</h4>
        <div class="vehicule-detail-total-box"><div><span>Total entretien ${currentYear}</span><strong>${fmtEUR(totalMaintenance)}</strong></div><div class="vehicule-detail-sync">Synchro Budget : Active ✓</div></div>
        <div class="suivi-list">${historyRows || mobiliteEmpty('Aucun entretien enregistré.')}</div>
        <div class="vehicule-detail-docs"><strong>📄 ${documents.length} Document(s) enregistré(s)</strong><button type="button" class="pet-link-btn" data-mobilite-nav="documents">Voir les documents →</button></div>
        <button type="button" class="pet-action-btn pet-btn-block" data-mobilite-budget>⬇ Exporter le carnet (PDF)</button>
      </section>`;
      return `<div class="vehicule-detail-page">
        <div class="vehicule-detail-subbar">
          <button type="button" class="pet-back-btn" data-mobilite-nav="vehicules">← Retour aux véhicules</button>
          <div class="vehicule-detail-summary">Kilométrage actuel : ${escapeHtml(mileageLabel)} · Prochaine échéance : ${escapeHtml(nextDeadlineLabel)} · Budget annuel : ${fmtEUR(totalMaintenance)}</div>
        </div>
        <div class="vehicule-detail-grid">${identity}${suivi}${history}</div>
      </div>`;
    }
    function mobiliteDocumentCategoryGroup(category) {
      const c = String(category || '').toLowerCase();
      if (c.includes('facture') || c.includes('entretien') || c.includes('amende')) return 'invoice';
      if (c.includes('assurance')) return 'insurance';
      if (c.includes('carte grise') || c.includes('contrôle') || c.includes('administratif')) return 'admin';
      if (c.includes('notice') || c.includes('manuel')) return 'manual';
      return 'other';
    }
    function mobiliteRenderDocuments() {
      const data = mobiliteData();
      const documents = petObjectEntries(data.documents);
      const categories = [
        ['all', 'Tous'],
        ['invoice', 'Factures'],
        ['insurance', 'Assurances'],
        ['admin', 'Administratif & CT'],
        ['manual', 'Notices & Manuels'],
      ];
      const categoryButtons = categories.map(([key, label]) => {
        const count = documents.filter(({ value }) => key === 'all' || mobiliteDocumentCategoryGroup(value.category) === key).length;
        return `<button type="button" data-mobilite-doc-category="${key}" class="documents-filter-chip ${mobiliteDocumentsCategoryFilter === key ? 'active' : ''}" aria-pressed="${mobiliteDocumentsCategoryFilter === key}">${escapeHtml(label)} (${count})</button>`;
      }).join('');
      const vehicleButtons = [['all', 'Tous'], ...data.vehicles.map((vehicle) => [String(vehicle.id || ''), vehicle.name || 'Véhicule'])].map(([value, label]) => `<button type="button" data-mobilite-doc-vehicle="${escapeHtml(value)}" class="documents-vehicle-btn ${mobiliteDocumentsVehicleFilter === value ? 'active' : ''}" aria-pressed="${mobiliteDocumentsVehicleFilter === value}">${escapeHtml(label)}</button>`).join('');
      const filtered = documents.filter(({ value }) => {
        const categoryOk = mobiliteDocumentsCategoryFilter === 'all' || mobiliteDocumentCategoryGroup(value.category) === mobiliteDocumentsCategoryFilter;
        const vehicleOk = mobiliteDocumentsVehicleFilter === 'all' || String(value.vehicleId || '') === mobiliteDocumentsVehicleFilter;
        return categoryOk && vehicleOk;
      });
      const totalSizeMo = documents.reduce((sum, { value }) => sum + (value.data ? String(value.data).length : 0), 0) / 1024 / 1024;
      const rows = filtered.map(({ value, index }) => {
        const vehicle = mobiliteVehicle(value.vehicleId);
        const vehicleLabel = vehicle ? `${vehicle.name || 'Véhicule'} (${vehicle.owner || ''})` : 'Véhicule non assigné';
        const group = mobiliteDocumentCategoryGroup(value.category);
        const icon = group === 'insurance' ? '🛡' : group === 'admin' ? '📜' : group === 'manual' ? '📘' : '📄';
        const amount = value.amount ? fmtEUR(mobiliteNumber(value.amount)) : '';
        const budgetBadge = value.source === 'mobilite' || value.mobiliteId ? '<span class="pet-badge pet-badge-amber">💰 Budget synchronisé</span>' : '';
        return `<div class="document-row">
          <div class="document-row-icon">${icon}</div>
          <div class="document-row-main">
            <strong>${escapeHtml(value.name || 'Document')}</strong>
            <small>${escapeHtml([vehicleLabel, value.date ? mobiliteDateLabel(value.date) : '', value.category, amount].filter(Boolean).join(' · '))}</small>
            ${budgetBadge}
          </div>
          <div class="document-row-actions">
            <button type="button" class="pet-action-btn" data-mobilite-doc-open="${index}">👁 Ouvrir</button>
            <button type="button" class="pet-action-btn" data-mobilite-action="document" data-mobilite-index="${index}">✎ Modifier</button>
            <button type="button" class="pet-action-btn document-delete-btn" data-mobilite-del="documents:${index}">🗑 Supprimer</button>
          </div>
        </div>`;
      }).join('');
      const empty = `<div class="documents-empty">${mobiliteEmpty('Aucun document enregistré.')}<button type="button" class="pet-action-btn" data-mobilite-action="document">＋ Ajouter un document</button></div>`;
      return `<div class="documents-page">
        <div class="documents-card panel-card">
          <div class="documents-filterbar">
            <div class="documents-category-filters">${categoryButtons}</div>
            <div class="documents-summary">${filtered.length} Document(s) enregistré(s) · Espace : ${totalSizeMo.toFixed(1)} Mo / 100 Mo</div>
          </div>
          <div class="documents-vehicle-filters">
            <div class="documents-vehicle-buttons">${vehicleButtons}</div>
          </div>
          <div class="documents-list">${rows || empty}</div>
          <div class="documents-bottom-actions">
            <button type="button" class="pet-action-btn" data-mobilite-action="document">＋ Ajouter un document</button>
            <div class="documents-dropzone">Drag & Drop ou cliquez pour importer un fichier (PDF, JPEG, PNG · Max 10 Mo)</div>
            <button type="button" class="pet-action-btn" data-mobilite-refresh-documents>↻ Actualiser la liste</button>
          </div>
        </div>
      </div>`;
    }
    function mobiliteRenderDetail() {
      const content = document.getElementById('mobilite-detail-content');
      if (!content) return;
      const data = mobiliteData();
      let html = '';
      if (mobiliteCurrentView === 'vehicules') {
        html = mobiliteRenderVehicles();
      } else if (mobiliteCurrentView === 'vehicule-detail') {
        html = mobiliteRenderVehicleDetail();
      } else if (mobiliteCurrentView === 'suivi') {
        html = mobiliteRenderSuivi();
      } else if (mobiliteCurrentView === 'documents') {
        html = mobiliteRenderDocuments();
      }
      content.innerHTML = html;
    }
    function renderMobilitePage() {
      const titles = {
        accueil: '🚗 TABLEAU DE BORD MOBILITÉ',
        vehicules: '🚘 VOS VÉHICULES',
        'vehicule-detail': '🚘 FICHE VÉHICULE',
        suivi: '🔧 SUIVI & RAPPELS',
        documents: '📄 DOCUMENTS MOBILITÉ',
      };
      const subtitles = {
        accueil: 'Maison & Famille · Véhicules, entretien et échéances',
        vehicules: 'Maison & Famille · Gestion et fiches des véhicules de la famille',
        'vehicule-detail': 'Maison & Famille · Détails, caractéristiques, suivi et échéances',
        suivi: 'Carnet d’entretien, révisions, contrôles techniques et échéances',
        documents: 'Maison & Famille · Factures, assurances, cartes grises et notices des véhicules',
      };
      const actions = {
        accueil: `<button type="button" class="pet-action-btn" data-mobilite-action="vehicle">＋ Véhicule</button><button type="button" class="pet-action-btn" data-mobilite-action="maintenance">＋ Entretien</button><button type="button" class="pet-action-btn" data-mobilite-action="deadline">＋ Échéance</button>`,
        vehicules: `<button type="button" class="pet-action-btn" data-mobilite-action="vehicle">＋ Ajouter un véhicule</button>`,
        'vehicule-detail': `<button type="button" class="pet-action-btn" data-mobilite-action="maintenance">＋ Ajouter entretien</button><button type="button" class="pet-action-btn" data-mobilite-action="deadline">＋ Planifier rappel</button><button type="button" class="pet-action-btn" data-mobilite-budget>💶 Ouvrir Budget →</button>`,
        suivi: `<button type="button" class="pet-action-btn" data-mobilite-action="maintenance">＋ Entretien</button><button type="button" class="pet-action-btn" data-mobilite-action="deadline">＋ Alerte / Échéance</button><button type="button" class="pet-action-btn" data-mobilite-budget>💶 Ouvrir Budget →</button>`,
        documents: `<button type="button" class="pet-action-btn" data-mobilite-action="document">＋ Ajouter un document</button>`,
      };
      const title = document.getElementById('mobilite-page-title');
      if (title) title.textContent = titles[mobiliteCurrentView] || titles.accueil;
      const subtitle = document.getElementById('mobilite-page-subtitle');
      if (subtitle) subtitle.textContent = subtitles[mobiliteCurrentView] || subtitles.accueil;
      const actionsBox = document.getElementById('mobilite-page-actions');
      if (actionsBox) actionsBox.innerHTML = actions[mobiliteCurrentView] || actions.accueil;
      const modal = document.getElementById('mobilite-page-modal');
      if (modal) modal.dataset.view = mobiliteCurrentView;
      mobiliteRenderDashboard();
      if (mobiliteCurrentView !== 'accueil') mobiliteRenderDetail();
    }
    function openMobilitePage(view = 'accueil') {
      const modal = document.getElementById('mobilite-page-modal');
      if (!modal) return;
      const closeButton = document.getElementById('mobilite-page-close');
      if (closeButton) closeButton.textContent = state.activeTab === 'family' ? '← Retour à Maison & Famille' : '← Retour à la page principale';
      showMobiliteView(view);
      modal.classList.remove('hidden'); modal.classList.add('flex');
    }
    function closeMobilitePage() {
      const modal = document.getElementById('mobilite-page-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    }
    function showMobiliteView(name) {
      if (!MOBILITE_TABS.includes(name)) return;
      mobiliteCurrentView = name;
      const dashboard = document.getElementById('mobilite-view-accueil');
      const detail = document.getElementById('mobilite-view-detail');
      if (dashboard) dashboard.classList.toggle('hidden', name !== 'accueil');
      if (detail) detail.classList.toggle('hidden', name === 'accueil');
      const navTarget = name === 'vehicule-detail' ? 'vehicules' : name;
      document.querySelectorAll('[data-mobilite-nav]').forEach((button) => button.classList.toggle('active', button.dataset.mobiliteNav === navTarget));
      renderMobilitePage();
      syncUndoButton();
    }
    let mobiliteUndoTimer = null;
    function showMobiliteUndoBanner() {
      const banner = document.getElementById('mobilite-undo-banner');
      if (!banner) return;
      banner.classList.remove('hidden');
      clearTimeout(mobiliteUndoTimer);
      mobiliteUndoTimer = setTimeout(() => banner.classList.add('hidden'), 6000);
    }
    function mobiliteAfterChange(message = 'Enregistré ✓ · Budget à jour') {
      saveState();
      renderMobilitePage();
      renderDashboard();
      renderAgenda();
      if (state.activeTab === 'budget') renderBudget();
      if (state.activeTab === 'family') renderFamilyHub();
      showToast(message);
      showMobiliteUndoBanner();
    }
    function mobiliteBudgetSync() {
      if (!state.budget) state.budget = normalizeBudget(null, todayISO());
      if (!Array.isArray(state.budget.depenses)) state.budget.depenses = [];
      const data = mobiliteData();
      state.budget.depenses = state.budget.depenses.filter((entry) => !entry || (entry.source !== 'mobilite' && entry.source !== 'maison' && !entry.mobiliteId));
      const categories = Array.isArray(state.budget.categories) ? state.budget.categories : [];
      const category = categories.some((cat) => cat?.id === 'autres') ? 'autres' : categories[0]?.id || 'autres';
      const entries = [];
      const add = (kind, item, index, amount, label, date) => {
        const value = Math.max(0, mobiliteNumber(amount));
        if (!item || value <= 0) return;
        const isHome = kind === 'home-maintenance';
        const vehicle = isHome ? null : mobiliteVehicle(item.vehicleId);
        const owner = isHome ? 'Famille' : vehicle?.owner || 'Famille';
        const key = String(item.id || `${kind}-${index}`);
        entries.push({
          id: `mobilite-budget-${kind}-${key}`,
          montant: value,
          categorie: category,
          date: date || todayISO(),
          qui: owner,
          type: owner === 'Famille' ? 'familiale' : 'personnelle',
          note: `[${isHome ? 'Maison' : 'Mobilité'}] ${label} — ${isHome ? item.name || 'Maison' : vehicle?.name || 'Véhicule'}`.slice(0, 120),
          source: isHome ? 'maison' : 'mobilite',
          mobiliteKind: kind,
          mobiliteId: key,
          vehicleId: String(item.vehicleId || ''),
        });
      };
      data.fills.forEach((item, index) => add('fill', item, index, item?.cost, `Carburant${item?.station ? ` · ${item.station}` : ''}`, item?.date));
      data.documents.forEach((item, index) => add('document', item, index, item?.amount, `Document${item?.category ? ` · ${item.category}` : ''}${item?.name ? ` · ${item.name}` : ''}`, item?.date));
      data.maintenance.forEach((item, index) => add('maintenance', item, index, item?.cost, `Entretien${item?.type ? ` · ${item.type}` : ''}`, item?.date));
      data.fines.forEach((item, index) => add('fine', item, index, item?.amount, `Amende${item?.reason ? ` · ${item.reason}` : ''}`, item?.date));
      familyHubList('maintenance').forEach((item, index) => add('home-maintenance', item, index, item?.cost, `Entretien maison${item?.name ? ` · ${item.name}` : ''}`, item?.lastService));
      state.budget.depenses.push(...entries);
    }
    function mobiliteRebuildSync() {
      const data = mobiliteData();
      if (!Array.isArray(state.agenda)) state.agenda = [];
      if (!Array.isArray(state.tasks)) state.tasks = [];
      state.agenda = state.agenda.filter((event) => !String(event.id || '').startsWith('mobilite-'));
      state.tasks = state.tasks.filter((task) => !String(task.id || '').startsWith('mobilite-task-'));
      data.deadlines.forEach((deadline, index) => {
        if (!deadline?.date) return;
        const key = deadline.id || `deadline-${index}`;
        const title = `🚗 ${deadline.type || 'Échéance'} (${mobiliteVehicleLabel(deadline.vehicleId)})`;
        state.agenda.push({ id: `mobilite-deadline-${key}`, title, date: deadline.date, time: '', who: 'Famille', category: 'mobilite' });
        state.tasks.push({ id: `mobilite-task-${key}`, title, owner: 'Famille', moment: 'jour', recurrence: 'once', done: false, createdDate: deadline.date, dueDate: deadline.date });
      });
    }
    function mobiliteDelete(kind, index) {
      const data = mobiliteData();
      const list = data[kind];
      const i = Number(index);
      if (!Array.isArray(list) || !Number.isInteger(i) || i < 0 || i >= list.length) return;
      pushUndoSnapshot();
      const vehicle = kind === 'vehicles' ? list[i] : null;
      list.splice(i, 1);
      if (vehicle) {
        ['fills', 'maintenance', 'deadlines', 'insurance', 'fines', 'documents'].forEach((key) => {
          data[key] = data[key].filter((item) => String(item?.vehicleId || '') !== String(vehicle.id || ''));
        });
      }
      mobiliteAfterChange('Élément supprimé ✓ · Budget à jour');
    }
    function mobiliteOpenDocument(index) {
      const doc = mobiliteData().documents[Number(index)];
      if (!doc) return;
      const target = doc.data || doc.url;
      if (target) window.open(target, '_blank', 'noopener');
      else showToast('Aucun fichier ou lien joint à ce document');
    }

    function mobiliteOwnerOptions() {
      return [...new Set(['Papa', 'Maman', 'Hugo', 'Famille', ...customNames()])];
    }
    function mobiliteVehicleField(id) {
      return { id, label: 'Véhicule', type: 'select', vehicleSelect: true, required: true };
    }
    function mobiliteActionItem(key, index, defaults = {}) {
      const list = mobiliteData()[key];
      const item = index === null || index === undefined ? defaults : list[index] || defaults;
      return { ...defaults, ...item };
    }
    function mobiliteUpsert(key, index, values) {
      const list = mobiliteData()[key];
      const existing = index !== null && index !== undefined && list[index] && typeof list[index] === 'object' ? list[index] : null;
      const record = { ...(existing || {}), ...values, id: existing?.id || mobiliteId(key) };
      if (existing) Object.assign(existing, record);
      else list.push(record);
      return record;
    }
    const MOBILITE_ACTIONS = {
      vehicle: {
        title: '🚘 Véhicule',
        fields: [
          { id: 'ma-vehicle-name', label: 'Modèle', type: 'text', required: true, placeholder: 'MG ZS Hybrid+ Luxury' },
          { id: 'ma-vehicle-owner', label: 'Utilisateur', type: 'select', options: mobiliteOwnerOptions },
          { id: 'ma-vehicle-color', label: 'Couleur', type: 'text', placeholder: 'Blanche' },
          { id: 'ma-vehicle-fuel', label: 'Énergie', type: 'select', options: ['Essence', 'Diesel', 'Hybrid+', 'Rechargeable', 'Électrique'] },
          { id: 'ma-vehicle-plate', label: 'Immatriculation', type: 'text', placeholder: 'AA-123-BB' },
          { id: 'ma-vehicle-year', label: 'Année', type: 'number', step: '1', placeholder: '2024' },
          { id: 'ma-vehicle-mileage', label: 'Kilométrage', type: 'number', step: '1', placeholder: '0' },
          { id: 'ma-vehicle-tank', label: 'Capacité réservoir', type: 'number', step: '0.1', placeholder: '50' },
          { id: 'ma-vehicle-photo', label: 'Photo', type: 'file', accept: 'image/*' },
        ],
        open: (index) => {
          const item = mobiliteActionItem('vehicles', index, { owner: 'Papa', color: '', fuel: 'Essence' });
          return { 'ma-vehicle-name': item.name || '', 'ma-vehicle-owner': item.owner || 'Papa', 'ma-vehicle-color': item.color || '', 'ma-vehicle-fuel': item.fuel || 'Essence', 'ma-vehicle-plate': item.plate || '', 'ma-vehicle-year': item.year || '', 'ma-vehicle-mileage': item.mileage ?? '', 'ma-vehicle-tank': item.tank ?? '' };
        },
        save: (values, index) => {
          const name = String(values['ma-vehicle-name'] || '').trim();
          if (!name) return false;
          const photo = values['ma-vehicle-photoData'];
          const mileage = values['ma-vehicle-mileage'] === '' || values['ma-vehicle-mileage'] === null || values['ma-vehicle-mileage'] === undefined ? '' : mobiliteNumber(values['ma-vehicle-mileage']);
          const tank = values['ma-vehicle-tank'] === '' || values['ma-vehicle-tank'] === null || values['ma-vehicle-tank'] === undefined ? '' : mobiliteNumber(values['ma-vehicle-tank']);
          mobiliteUpsert('vehicles', index, {
            name: name.slice(0, 80), owner: values['ma-vehicle-owner'] || 'Famille', color: String(values['ma-vehicle-color'] || '').trim().slice(0, 40),
            fuel: values['ma-vehicle-fuel'] || 'Essence', plate: String(values['ma-vehicle-plate'] || '').trim().slice(0, 30),
            year: values['ma-vehicle-year'] ? mobiliteNumber(values['ma-vehicle-year']) : '', mileage, tank,
            ...(photo ? { photo } : {}),
          });
        },
      },
      fill: {
        title: '⛽ Plein / consommation',
        fields: [
          mobiliteVehicleField('ma-fill-vehicle'),
          { id: 'ma-fill-date', label: 'Date', type: 'date', required: true },
          { id: 'ma-fill-distance', label: 'Distance depuis le dernier plein (km)', type: 'number', step: '0.1', placeholder: '500' },
          { id: 'ma-fill-volume', label: 'Volume / énergie (L ou kWh)', type: 'number', step: '0.01', required: true, placeholder: '40' },
          { id: 'ma-fill-cost', label: 'Coût (€)', type: 'number', step: '0.01', placeholder: '70' },
          { id: 'ma-fill-station', label: 'Station / source', type: 'text', placeholder: 'Total, borne domicile...' },
        ],
        open: (index) => {
          const item = mobiliteActionItem('fills', index, { date: todayISO() });
          return { 'ma-fill-vehicle': item.vehicleId || mobiliteData().vehicles[0]?.id || '', 'ma-fill-date': item.date || todayISO(), 'ma-fill-distance': item.distance ?? '', 'ma-fill-volume': item.volume ?? '', 'ma-fill-cost': item.cost ?? '', 'ma-fill-station': item.station || '' };
        },
        save: (values, index) => {
          if (!values['ma-fill-vehicle'] || !values['ma-fill-date'] || mobiliteNumber(values['ma-fill-volume']) <= 0) return false;
          mobiliteUpsert('fills', index, { vehicleId: values['ma-fill-vehicle'], date: values['ma-fill-date'], distance: mobiliteNumber(values['ma-fill-distance']), volume: mobiliteNumber(values['ma-fill-volume']), cost: mobiliteNumber(values['ma-fill-cost']), station: String(values['ma-fill-station'] || '').trim().slice(0, 100) });
        },
      },
      maintenance: {
        title: '🔧 Entretien',
        fields: [
          mobiliteVehicleField('ma-maint-vehicle'),
          { id: 'ma-maint-date', label: 'Date', type: 'date', required: true },
          { id: 'ma-maint-type', label: 'Type d’intervention', type: 'text', required: true, placeholder: 'Vidange, freins, pneus...' },
          { id: 'ma-maint-garage', label: 'Garage / source', type: 'text', placeholder: 'Garage Dupont' },
          { id: 'ma-maint-cost', label: 'Coût (€)', type: 'number', step: '0.01', placeholder: '248' },
          { id: 'ma-maint-next-date', label: 'Prochaine échéance (date)', type: 'date' },
          { id: 'ma-maint-next-mileage', label: 'Prochaine échéance (km)', type: 'number', step: '1' },
          { id: 'ma-maint-notes', label: 'Notes', type: 'textarea', placeholder: 'Pièces, factures, remarques...' },
        ],
        open: (index) => {
          const item = mobiliteActionItem('maintenance', index, { date: todayISO() });
          return { 'ma-maint-vehicle': item.vehicleId || mobiliteData().vehicles[0]?.id || '', 'ma-maint-date': item.date || todayISO(), 'ma-maint-type': item.type || '', 'ma-maint-garage': item.garage || '', 'ma-maint-cost': item.cost ?? '', 'ma-maint-next-date': item.nextDate || '', 'ma-maint-next-mileage': item.nextMileage ?? '', 'ma-maint-notes': item.notes || '' };
        },
        save: (values, index) => {
          const type = String(values['ma-maint-type'] || '').trim();
          if (!values['ma-maint-vehicle'] || !values['ma-maint-date'] || !type) return false;
          mobiliteUpsert('maintenance', index, { vehicleId: values['ma-maint-vehicle'], date: values['ma-maint-date'], type: type.slice(0, 80), garage: String(values['ma-maint-garage'] || '').trim().slice(0, 100), cost: mobiliteNumber(values['ma-maint-cost']), nextDate: values['ma-maint-next-date'] || '', nextMileage: values['ma-maint-next-mileage'] === '' ? '' : mobiliteNumber(values['ma-maint-next-mileage']), notes: String(values['ma-maint-notes'] || '').trim().slice(0, 300) });
        },
      },
      deadline: {
        title: '📅 Échéance',
        fields: [
          mobiliteVehicleField('ma-deadline-vehicle'),
          { id: 'ma-deadline-type', label: 'Type', type: 'select', options: ['Contrôle technique', 'Révision', 'Vidange', 'Assurance', 'Autre'] },
          { id: 'ma-deadline-date', label: 'Date', type: 'date' },
          { id: 'ma-deadline-mileage', label: 'Ou kilométrage', type: 'number', step: '1' },
          { id: 'ma-deadline-notes', label: 'Notes', type: 'textarea' },
        ],
        open: (index) => {
          const item = mobiliteActionItem('deadlines', index);
          return { 'ma-deadline-vehicle': item.vehicleId || mobiliteData().vehicles[0]?.id || '', 'ma-deadline-type': item.type || 'Contrôle technique', 'ma-deadline-date': item.date || '', 'ma-deadline-mileage': item.mileage ?? '', 'ma-deadline-notes': item.notes || '' };
        },
        save: (values, index) => {
          const hasDate = Boolean(values['ma-deadline-date']);
          const hasMileage = values['ma-deadline-mileage'] !== '' && values['ma-deadline-mileage'] !== undefined;
          if (!values['ma-deadline-vehicle'] || (!hasDate && !hasMileage)) return false;
          mobiliteUpsert('deadlines', index, { vehicleId: values['ma-deadline-vehicle'], type: values['ma-deadline-type'] || 'Autre', date: values['ma-deadline-date'] || '', mileage: hasMileage ? mobiliteNumber(values['ma-deadline-mileage']) : '', notes: String(values['ma-deadline-notes'] || '').trim().slice(0, 300) });
        },
      },
      insurance: {
        title: '🛡 Assurance',
        fields: [
          mobiliteVehicleField('ma-ins-vehicle'),
          { id: 'ma-ins-provider', label: 'Assureur', type: 'text', required: true, placeholder: 'MAIF, AXA...' },
          { id: 'ma-ins-contract', label: 'Contrat', type: 'text', placeholder: 'Tous risques' },
          { id: 'ma-ins-expiry', label: 'Date d’échéance', type: 'date' },
          { id: 'ma-ins-active', label: 'Statut', type: 'select', options: ['Actif', 'Inactif'] },
        ],
        open: (index) => {
          const item = mobiliteActionItem('insurance', index, { active: true });
          return { 'ma-ins-vehicle': item.vehicleId || mobiliteData().vehicles[0]?.id || '', 'ma-ins-provider': item.provider || '', 'ma-ins-contract': item.contract || '', 'ma-ins-expiry': item.expiry || '', 'ma-ins-active': item.active === false ? 'Inactif' : 'Actif' };
        },
        save: (values, index) => {
          if (!values['ma-ins-vehicle'] || !String(values['ma-ins-provider'] || '').trim()) return false;
          mobiliteUpsert('insurance', index, { vehicleId: values['ma-ins-vehicle'], provider: String(values['ma-ins-provider'] || '').trim().slice(0, 100), contract: String(values['ma-ins-contract'] || '').trim().slice(0, 100), expiry: values['ma-ins-expiry'] || '', active: values['ma-ins-active'] !== 'Inactif' });
        },
      },
      fine: {
        title: '⚠ Amende',
        fields: [
          mobiliteVehicleField('ma-fine-vehicle'),
          { id: 'ma-fine-date', label: 'Date', type: 'date' },
          { id: 'ma-fine-reason', label: 'Motif', type: 'text', required: true, placeholder: 'Excès de vitesse' },
          { id: 'ma-fine-amount', label: 'Montant (€)', type: 'number', step: '0.01' },
          { id: 'ma-fine-status', label: 'Statut', type: 'select', options: ['À payer', 'Payée', 'Contestée'] },
        ],
        open: (index) => {
          const item = mobiliteActionItem('fines', index, { status: 'À payer' });
          return { 'ma-fine-vehicle': item.vehicleId || mobiliteData().vehicles[0]?.id || '', 'ma-fine-date': item.date || '', 'ma-fine-reason': item.reason || '', 'ma-fine-amount': item.amount ?? '', 'ma-fine-status': item.status || 'À payer' };
        },
        save: (values, index) => {
          if (!values['ma-fine-vehicle'] || !String(values['ma-fine-reason'] || '').trim()) return false;
          mobiliteUpsert('fines', index, { vehicleId: values['ma-fine-vehicle'], date: values['ma-fine-date'] || '', reason: String(values['ma-fine-reason'] || '').trim().slice(0, 120), amount: mobiliteNumber(values['ma-fine-amount']), status: values['ma-fine-status'] || 'À payer' });
        },
      },
      document: {
        title: '📄 Document Mobilité',
        fields: [
          mobiliteVehicleField('ma-doc-vehicle'),
          { id: 'ma-doc-name', label: 'Nom du document', type: 'text', required: true, placeholder: 'Carte grise, facture...' },
          { id: 'ma-doc-category', label: 'Catégorie', type: 'select', options: ['Carte grise', 'Contrôle technique', 'Assurance', 'Facture', 'Entretien', 'Amende', 'Autre'] },
          { id: 'ma-doc-date', label: 'Date', type: 'date' },
          { id: 'ma-doc-url', label: 'Lien du document', type: 'text', placeholder: 'https://...' },
          { id: 'ma-doc-file', label: 'Ou fichier', type: 'file', accept: '.pdf,image/*' },
        ],
        open: (index) => {
          const item = mobiliteActionItem('documents', index, { date: todayISO() });
          return { 'ma-doc-vehicle': item.vehicleId || mobiliteData().vehicles[0]?.id || '', 'ma-doc-name': item.name || '', 'ma-doc-category': item.category || 'Autre', 'ma-doc-date': item.date || todayISO(), 'ma-doc-url': item.url || '' };
        },
        save: (values, index) => {
          const name = String(values['ma-doc-name'] || '').trim();
          if (!values['ma-doc-vehicle'] || !name) return false;
          const current = index !== null && index !== undefined ? mobiliteData().documents[index] : null;
          mobiliteUpsert('documents', index, { vehicleId: values['ma-doc-vehicle'], name: name.slice(0, 100), category: values['ma-doc-category'] || 'Autre', date: values['ma-doc-date'] || '', url: String(values['ma-doc-url'] || '').trim().slice(0, 500), data: values['ma-doc-fileData'] || current?.data || '' });
        },
      },
      contact: {
        title: '📇 Contact professionnel',
        fields: [
          { id: 'ma-contact-name', label: 'Nom', type: 'text', required: true, placeholder: 'Garage Dupont' },
          { id: 'ma-contact-type', label: 'Type', type: 'select', options: ['Garage', 'Assurance', 'Concessionnaire', 'Contrôle technique', 'Autre'] },
          { id: 'ma-contact-phone', label: 'Téléphone', type: 'text', placeholder: '03 27 XX XX XX' },
          { id: 'ma-contact-notes', label: 'Notes', type: 'textarea' },
        ],
        open: (index) => {
          const item = mobiliteActionItem('contacts', index, {});
          return { 'ma-contact-name': item.name || '', 'ma-contact-type': item.type || 'Garage', 'ma-contact-phone': item.phone || '', 'ma-contact-notes': item.notes || '' };
        },
        save: (values, index) => {
          const name = String(values['ma-contact-name'] || '').trim();
          if (!name) return false;
          mobiliteUpsert('contacts', index, { name: name.slice(0, 100), type: values['ma-contact-type'] || 'Autre', phone: String(values['ma-contact-phone'] || '').trim().slice(0, 40), notes: String(values['ma-contact-notes'] || '').trim().slice(0, 300) });
        },
      },
    };
    let mobiliteActionKey = null;
    let mobiliteActionIndex = null;
    function openMobiliteAction(key, index) {
      if (!MOBILITE_ACTIONS[key]) return;
      if (key !== 'vehicle' && !mobiliteData().vehicles.length) {
        showToast('Ajoute d’abord un véhicule');
        key = 'vehicle'; index = null;
      }
      mobiliteActionKey = key;
      mobiliteActionIndex = index === null || index === undefined || index === '' || Number.isNaN(parseInt(index, 10)) ? null : parseInt(index, 10);
      const action = MOBILITE_ACTIONS[mobiliteActionKey];
      const values = action.open(mobiliteActionIndex) || {};
      const title = document.getElementById('mobilite-action-title');
      if (title) title.textContent = action.title;
      const body = document.getElementById('mobilite-action-body');
      if (body) body.innerHTML = actionFieldsSectionsHtml(action.fields, (field) => {
        const value = values[field.id] ?? '';
        const required = field.required ? ' required' : '';
        let control;
        if (field.vehicleSelect) {
          control = `<select id="${field.id}" class="pet-input">${mobiliteData().vehicles.map((vehicle) => `<option value="${escapeHtml(vehicle.id)}"${String(vehicle.id) === String(value) ? ' selected' : ''}>${escapeHtml(`${vehicle.name || 'Véhicule'} — ${vehicle.owner || ''}`)}</option>`).join('')}</select>`;
        } else if (field.type === 'select') {
          const options = typeof field.options === 'function' ? field.options() : field.options || [];
          control = `<select id="${field.id}" class="pet-input">${options.map((option) => `<option value="${escapeHtml(option)}"${String(option) === String(value) ? ' selected' : ''}>${escapeHtml(option)}</option>`).join('')}</select>`;
        } else if (field.type === 'file') {
          control = `<input id="${field.id}" type="file" accept="${escapeHtml(field.accept || '')}" class="pet-input" />`;
        } else if (field.type === 'textarea') {
          control = `<textarea id="${field.id}" class="pet-textarea" placeholder="${escapeHtml(field.placeholder || '')}">${escapeHtml(value)}</textarea>`;
        } else {
          control = `<input id="${field.id}" type="${field.type || 'text'}"${field.step ? ` step="${field.step}"` : ''}${required} placeholder="${escapeHtml(field.placeholder || '')}" value="${escapeHtml(value)}" class="pet-input" />`;
        }
        return `<div class="pet-field"><label class="pet-label" for="${field.id}">${escapeHtml(field.label)}</label>${control}</div>`;
      });
      const modal = document.getElementById('mobilite-action-modal');
      if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
    }
    function closeMobiliteAction() {
      const modal = document.getElementById('mobilite-action-modal');
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
      mobiliteActionKey = null;
      mobiliteActionIndex = null;
    }
    document.getElementById('mobilite-page-close')?.addEventListener('click', closeMobilitePage);
    document.getElementById('btn-mobilite-undo')?.addEventListener('click', performUndo);
    document.getElementById('mobilite-undo-action')?.addEventListener('click', () => {
      performUndo();
      document.getElementById('mobilite-undo-banner')?.classList.add('hidden');
    });
    document.getElementById('mobilite-page-modal')?.addEventListener('click', (event) => { if (event.target.id === 'mobilite-page-modal') closeMobilitePage(); });
    document.getElementById('mobilite-action-close')?.addEventListener('click', closeMobiliteAction);
    document.getElementById('mobilite-action-cancel')?.addEventListener('click', closeMobiliteAction);
    document.getElementById('mobilite-action-modal')?.addEventListener('click', (event) => { if (event.target.id === 'mobilite-action-modal') closeMobiliteAction(); });
    document.getElementById('mobilite-action-ok')?.addEventListener('click', async () => {
      const action = MOBILITE_ACTIONS[mobiliteActionKey];
      if (!action) return;
      const values = {};
      const fileJobs = [];
      action.fields.forEach((field) => {
        const el = document.getElementById(field.id);
        if (field.type === 'file') {
          const file = el && el.files ? el.files[0] : null;
          if (file) {
            fileJobs.push(new Promise((resolve) => {
              const reader = new FileReader();
              reader.onload = () => { values[`${field.id}Data`] = String(reader.result || ''); resolve(); };
              reader.onerror = () => resolve();
              reader.readAsDataURL(file);
            }));
          }
        } else values[field.id] = el ? el.value : '';
      });
      await Promise.all(fileJobs);
      const undoDepth = undoStack.length;
      pushUndoSnapshot();
      if (action.save(values, mobiliteActionIndex) === false) {
        if (undoStack.length > undoDepth) undoStack.pop();
        syncUndoButton();
        showToast('Vérifie les champs renseignés');
        return;
      }
      closeMobiliteAction();
      mobiliteAfterChange('Enregistré ✓ · Budget à jour');
    });
    document.addEventListener('click', (event) => {
      const photoButton = event.target.closest('[data-mobilite-photo]');
      if (photoButton) {
        const vehicle = mobiliteVehicle(photoButton.dataset.mobilitePhoto);
        if (!vehicle) return;
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = () => {
          const file = input.files && input.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            const src = String(reader.result || '');
            if (!normalizeFamilyPhoto(src)) { showToast('Photo invalide'); return; }
            openCropModal(src, (dataUrl) => {
              const photo = normalizeFamilyPhoto(dataUrl);
              if (!photo) { showToast('Photo invalide'); return; }
              pushUndoSnapshot();
              vehicle.photo = photo;
              saveState();
              renderMobilitePage();
              if (state.activeTab === 'family') renderFamilyHub();
              showToast('Photo mise à jour ✓');
              showMobiliteUndoBanner();
            });
          };
          reader.readAsDataURL(file);
        };
        input.click();
        return;
      }
      const suiviFilter = event.target.closest('[data-mobilite-suivi-filter]');
      if (suiviFilter) {
        mobiliteSuiviFilter = suiviFilter.dataset.mobiliteSuiviFilter || 'all';
        renderMobilitePage();
        return;
      }
      const vehiculesFilter = event.target.closest('[data-mobilite-vehicules-filter]');
      if (vehiculesFilter) {
        mobiliteVehiclesFilter = vehiculesFilter.dataset.mobiliteVehiculesFilter || 'all';
        renderMobilitePage();
        return;
      }
      const vehicleDetail = event.target.closest('[data-mobilite-vehicle-detail]');
      if (vehicleDetail) {
        mobiliteSelectedVehicleId = vehicleDetail.dataset.mobiliteVehicleDetail || '';
        showMobiliteView('vehicule-detail');
        return;
      }
      const contactCall = event.target.closest('[data-mobilite-contact-call]');
      if (contactCall) {
        showToast(`Appeler ${contactCall.dataset.mobiliteContactCall} : téléphone à renseigner`);
        return;
      }
      const contactPhone = event.target.closest('[data-mobilite-contact-phone]');
      if (contactPhone) {
        const phone = String(contactPhone.dataset.mobiliteContactPhone || '').replace(/\D/g, '');
        if (phone) window.location.href = `tel:${phone}`;
        return;
      }
      const undoPage = event.target.closest('[data-mobilite-undo-page]');
      if (undoPage) {
        performUndo();
        renderMobilitePage();
        return;
      }
      const budgetLink = event.target.closest('[data-mobilite-budget]');
      if (budgetLink) {
        if (state.appMode === 'essentiel') { showToast('Le Budget est disponible en mode Complet'); return; }
        budgetHighlightId = budgetLink.dataset.mobiliteBudgetId || '';
        closeMobilitePage();
        state.activeTab = 'budget';
        saveState(); renderNavigation();
        if (budgetHighlightId) {
          setTimeout(() => {
            const el = document.querySelector('.budget-highlight');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            budgetHighlightId = '';
          }, 120);
        }
        return;
      }
      const nav = event.target.closest('[data-mobilite-nav]');
      if (nav) { showMobiliteView(nav.dataset.mobiliteNav); return; }
      const goto = event.target.closest('[data-mobilite-goto]');
      if (goto) { showMobiliteView(goto.dataset.mobiliteGoto); return; }
      const action = event.target.closest('[data-mobilite-action]');
      if (action) { openMobiliteAction(action.dataset.mobiliteAction, action.dataset.mobiliteIndex); return; }
      const remove = event.target.closest('[data-mobilite-del]');
      if (remove) {
        const [kind, index] = String(remove.dataset.mobiliteDel || '').split(':');
        if (['vehicles', 'fills', 'maintenance', 'deadlines', 'insurance', 'fines', 'documents', 'contacts'].includes(kind)) mobiliteDelete(kind, index);
        return;
      }
      const docCat = event.target.closest('[data-mobilite-doc-category]');
      if (docCat) { mobiliteDocumentsCategoryFilter = docCat.dataset.mobiliteDocCategory; mobiliteRenderDetail(); return; }
      const docVeh = event.target.closest('[data-mobilite-doc-vehicle]');
      if (docVeh) { mobiliteDocumentsVehicleFilter = docVeh.dataset.mobiliteDocVehicle; mobiliteRenderDetail(); return; }
      const docRefresh = event.target.closest('[data-mobilite-refresh-documents]');
      if (docRefresh) { mobiliteRenderDetail(); showToast('Liste des documents actualisée'); return; }
      const doc = event.target.closest('[data-mobilite-doc-open]');
      if (doc) mobiliteOpenDocument(doc.dataset.mobiliteDocOpen);
    });

    // ---------- Météo du jour (Open-Meteo, Lille) ----------
    const WEATHER_CACHE_KEY = 'DASHBOARD_TABLETTE_FAMILLE_WEATHER';
    const WMO_INFO = {
      0: ['☀️', 'Dégagé', 'Belle journée ensoleillée !'],
      1: ['🌤', 'Plutôt ensoleillé', ''], 2: ['⛅', 'Partiellement nuageux', ''], 3: ['☁️', 'Couvert', ''],
      45: ['🌫', 'Brouillard', ''], 48: ['🌫', 'Brouillard givrant', ''],
      51: ['🌦', 'Bruine', ''], 53: ['🌦', 'Bruine', ''], 55: ['🌦', 'Bruine dense', ''],
      61: ['🌧', 'Pluie', '☔ Pensez aux parapluies !'], 63: ['🌧', 'Pluie', '☔ Pensez aux parapluies !'], 65: ['🌧', 'Forte pluie', '☔ Parapluie indispensable !'],
      71: ['🌨', 'Neige', '❄️ Prévoyez des couleurs chaudes'], 73: ['🌨', 'Neige', '❄️'], 75: ['🌨', 'Forte neige', '❄️'], 77: ['🌨', 'Grains de neige', '❄️'],
      80: ['🌦', 'Averses', '☔ Averses possibles, parapluie conseillé'], 81: ['🌦', 'Averses', '☔'], 82: ['🌧', 'Averses violentes', '☔'],
      85: ['🌨', 'Averses de neige', '❄️'], 86: ['🌨', 'Averses de neige', '❄️'],
      95: ['⛈', 'Orage', '⛈ Restez à l’intérieur si possible'], 96: ['⛈', 'Orage', '⛈'], 99: ['⛈', 'Orage violent', '⛈'],
    };
    function weatherInfo(code) { return WMO_INFO[code] || ['🌤', 'Météo', '']; }
    function currentWeatherPlace() {
      const p = state.weatherPlace;
      if (p && typeof p.name === 'string' && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon))) return { name: p.name, lat: Number(p.lat), lon: Number(p.lon) };
      return { ...DEFAULT_STATE.weatherPlace };
    }
    function applyWeather(data) {
      currentHomeWeather = { ...data };
      renderHomeScene();
      const chip = document.getElementById('weather-chip');
      if (!chip) return;
      const [icon, label, tip] = weatherInfo(data.code);
      const iconEl = document.getElementById('weather-icon');
      const tempEl = document.getElementById('weather-temp');
      if (iconEl) iconEl.textContent = icon;
      if (tempEl) tempEl.textContent = `${Math.round(data.temp)}°`;
      const placeEl = document.getElementById('weather-place');
      if (placeEl) {
        placeEl.textContent = currentWeatherPlace().name.split(',')[0].trim();
        placeEl.classList.remove('hidden');
      }
      chip.title = `${label} à ${currentWeatherPlace().name} • ${Math.round(data.min)}° / ${Math.round(data.max)}°${tip ? ` • ${tip}` : ''}`;
      chip.classList.remove('hidden');
      chip.classList.add('flex');
    }
    async function refreshWeather(force = false) {
      const place = currentWeatherPlace();
      let cached = null;
      try { cached = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || 'null'); } catch {}
      const cacheValid = cached && cached.place === place.name;
      if (!force && cacheValid && cached.at && Date.now() - cached.at < 3600000 && cached.data) { applyWeather(cached.data); return; }
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FParis&forecast_days=1`;
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 8000);
        const r = await fetch(url, { signal: ctl.signal });
        clearTimeout(timer);
        if (!r.ok) return;
        const j = await r.json();
        const data = { temp: j.current?.temperature_2m, code: j.current?.weather_code, max: j.daily?.temperature_2m_max?.[0], min: j.daily?.temperature_2m_min?.[0] };
        if (typeof data.temp !== 'number' || typeof data.code !== 'number') return;
        try { localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ at: Date.now(), data, place: place.name })); } catch {}
        applyWeather(data);
        const tip = weatherInfo(data.code)[2];
        if (tip && force) showToast(tip);
      } catch {
        if (cacheValid && cached.data) applyWeather(cached.data);
      }
    }
    async function geocodePlace(query) {
      const url = 'https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(query) + '&count=1&language=fr&format=json&countryCode=FR';
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(url, { signal: ctl.signal });
      clearTimeout(timer);
      if (!r.ok) return null;
      const j = await r.json();
      const res = (Array.isArray(j.results) ? j.results : [])[0];
      if (!res || !Number.isFinite(Number(res.latitude)) || !Number.isFinite(Number(res.longitude))) return null;
      return { name: [res.name, res.admin2 || res.admin1].filter(Boolean).join(', '), lat: Number(res.latitude), lon: Number(res.longitude) };
    }
    function renderWeatherSettings() {
      const cur = document.getElementById('weather-place-current');
      if (cur) cur.textContent = `Localisation actuelle : ${currentWeatherPlace().name}`;
    }
    document.getElementById('weather-place-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('weather-place-input');
      const query = input ? input.value.trim() : '';
      if (!query) { showToast('Indiquez une ville'); return; }
      showToast('Recherche de la ville…');
      let place = null;
      try { place = await geocodePlace(query); } catch {}
      if (!place) { showToast('Ville introuvable, essayez un autre nom'); return; }
      state.weatherPlace = place;
      if (input) input.value = '';
      saveState();
      renderWeatherSettings();
      await refreshWeather(true);
      showToast(`🌦 Météo configurée pour ${place.name} ✓`);
    });

    // ---------- Agenda : calendrier mensuel et rappels ----------
    let agendaMonthOffset = 0;
    function renderAgendaMonth() {
      const grid = document.getElementById('agenda-month-grid');
      if (!grid) return;
      const label = document.getElementById('agenda-month-label');
      const base = parseISODateLocal(todayISO());
      const first = new Date(base.getFullYear(), base.getMonth() + agendaMonthOffset, 1);
      if (label) label.textContent = first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
      const startIdx = (first.getDay() + 6) % 7;
      const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
      const today = todayISO();
      const cells = [];
      for (let i = 0; i < startIdx; i++) cells.push('<div class="ag-day ag-day-empty"></div>');
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = isoFromDate(new Date(first.getFullYear(), first.getMonth(), d));
        const evs = (Array.isArray(state.agenda) ? state.agenda : []).filter((ev) => matchesAgendaOnDate(ev, iso));
        const isToday = iso === today;
        const dots = evs.slice(0, 3).map((ev) => `<div class="ag-day-ev${isToday ? ' ag-today-ev' : ''}" data-edit-agenda="${escapeHtml(ev.id)}" role="button" tabindex="0">${escapeHtml(ev.time || '')} ${escapeHtml(ev.title)}</div>`).join('');
        const more = evs.length > 3 ? `<div class="ag-day-more">+${evs.length - 3} autre(s)</div>` : '';
        cells.push(`<div class="ag-day${isToday ? ' ag-today' : ''}"><div class="ag-day-num">${d}</div>${dots}${more}</div>`);
      }
      grid.innerHTML = cells.join('');
    }
    document.getElementById('agenda-month-grid')?.addEventListener('click', (e) => {
      const ed = e.target.closest('[data-edit-agenda]');
      if (!ed) return;
      const ev = state.agenda.find(x => x.id === ed.dataset.editAgenda);
      if (ev) startEditAgenda(ev);
    });
    document.getElementById('agenda-month-prev')?.addEventListener('click', () => { agendaMonthOffset -= 1; renderAgendaMonth(); });
    document.getElementById('agenda-month-next')?.addEventListener('click', () => { agendaMonthOffset += 1; renderAgendaMonth(); });
    const agendaReminded = new Set();
    function checkAgendaReminders(now = new Date()) {
      const iso = todayISO();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      (Array.isArray(state.agenda) ? state.agenda : []).forEach((ev) => {
        if (!ev.time || !matchesAgendaOnDate(ev, iso)) return;
        const evMin = Number(ev.time.slice(0, 2)) * 60 + Number(ev.time.slice(3, 5));
        const mins = evMin - nowMin;
        if (mins <= 0 || mins > 60) return;
        const key = `${ev.id}|${iso}`;
        if (agendaReminded.has(key)) return;
        agendaReminded.add(key);
        showToast(`⏰ ${ev.title} dans ${mins} min${ev.who ? ` • ${profileLabel(ev.who)}` : ''}`);
        playReminderChime();
      });
    }

    renderOwnerControls();
    renderProfilesUI();
    renderWeatherSettings();
    renderFamilyChallengeSettings();
    renderNotes();
    renderAgendaMonth();
    refreshWeather();
    window.addEventListener('online', () => refreshWeather());
    document.getElementById('home-family-avatars')?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-home-profile]');
      if (button) openHomeProfileUniverse(button.dataset.homeProfile);
    });
    ['profile-universe-close', 'profile-universe-cancel'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', closeHomeProfileUniverse);
    });
    document.getElementById('profile-universe-tasks')?.addEventListener('click', (event) => {
      const key = event.currentTarget.dataset.profileKey;
      closeHomeProfileUniverse();
      if (key && key !== 'Pom-Pom') currentFilter = key;
      state.activeTab = key === 'Pom-Pom' ? 'family' : 'tasks';
      saveState();
      renderNavigation();
      if (state.activeTab === 'tasks') renderAllTasksPage();
      if (state.activeTab === 'family') { familyHubTab = 'bord'; renderFamilyHub(); }
    });
    setInterval(() => { if (navigator.onLine !== false) refreshWeather(); }, 3600000);
    checkAgendaReminders();
    const todayEventsCount = (Array.isArray(state.agenda) ? state.agenda : []).filter((ev) => matchesAgendaOnDate(ev, todayISO())).length;
    if (todayEventsCount) setTimeout(() => showToast(`📅 ${todayEventsCount} rendez-vous aujourd'hui — les rappels s'affichent quand l'appli est ouverte`), 1500);
    setInterval(checkAgendaReminders, 60000);

    ensureDino();
    missionSec = (getCurrentMission().min || 7) * 60;
    renderAll();
    tickTimers();
    saveState();
    renderBackupUI();
    maybeAutoBackup();
    requestScreenWakeLock();
    setInterval(() => {
      const changed = applyDailyRolloverIfNeeded(state, todayISO());
      if (changed) {
        saveState();
        renderAll();
      } else {
        const now = new Date();
        document.getElementById('clock-hm').textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        document.getElementById('ss-clock').textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        renderHomeScene(now);
          applyThemeAndPrefs();
        renderTomorrow();
        renderStockAlert();
        syncNightWakeLock();
        renderBackupUI(); maybeAutoBackup();
        { const cm = getCurrentMission(); const key = `${cm.title}|${cm.min}`; if (key !== lastMissionKey) { lastMissionKey = key; if (!missionRunning) { missionSec = (cm.min || 7) * 60; renderDashboard(); renderKidSpace(); } } }
        if (now.getDay() === 0 && now.getHours() >= 18 && state.lastBilanNudge !== todayISO()) {
          state.lastBilanNudge = todayISO(); saveState();
          showToast('📊 Bilan de la semaine disponible (bouton en haut)');
        }
        if (!document.getElementById('hugo-kid-overlay').classList.contains('hidden') && activeKidView === 'missions') {
          renderKidSpace();
        }
      }
    }, 30000);
