/* Private, version-checked sync. Guest storage is never uploaded implicitly. */
window.initWorkoutCloud = function ({loadGuest, getState, setState, defaults}) {
  const box = document.getElementById('workoutCloud');
  const message = box.querySelector('[role=status]');
  const form = box.querySelector('form');
  const buttons = Object.fromEntries([...box.querySelectorAll('button[data-cloud]')]
    .map(b => [b.dataset.cloud, b]));
  const cfg = window.WORKOUT_CLOUD || {};
  const configured = /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(cfg.url || '') &&
    /^sb_publishable_[a-zA-Z0-9_-]+$/.test(cfg.publishableKey || '');
  const valid = s => s && Array.isArray(s.workouts) && Array.isArray(s.templates) &&
    Array.isArray(s.customEx) && Array.isArray(s.soreness) &&
    (s.active === null || (s.active && Array.isArray(s.active.exercises)));
  let client, clientPromise, selected = null, timer;
  const say = s => { message.textContent = s; };
  const key = id => 'trenlog.cloud.v1.' + id;
  const refresh = () => {
    form.hidden = !configured || !!selected;
    buttons.sync.hidden = buttons.logout.hidden = !selected;
    buttons.adopt.hidden = !selected || selected.rev !== 0 || selected.dirty ||
      !(selected.ready && selected.guest);
    buttons.restore.hidden = !selected?.conflict;
  };
  if (!configured) {
    refresh();
    say('Данные сохраняются только в этом браузере.');
    return {save: () => false};
  }
  async function connect() {
    if (!clientPromise) clientPromise = import(
      'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm'
    ).then(({createClient}) => {
      client = createClient(cfg.url, cfg.publishableKey);
      client.auth.onAuthStateChange((_event, session) => {
        setTimeout(() => select(session?.user || null), 0);
      });
      return client;
    }).catch(e => { clientPromise = null; throw e; });
    return clientPromise;
  }
  function cache(a) {
    try {
      localStorage.setItem(key(a.id), JSON.stringify({
        state: getState(), revision: a.rev, dirty: a.dirty
      }));
      return true;
    } catch { return false; }
  }
  function select(user) {
    if ((user?.id || null) === (selected?.id || null)) return;
    clearTimeout(timer);
    selected = null;
    if (!user) {
      setState(loadGuest());
      say('Данные сохраняются только в этом браузере.');
      refresh();
      return;
    }
    let previous;
    try { previous = JSON.parse(localStorage.getItem(key(user.id))); } catch {}
    const known = valid(previous?.state) && Number.isInteger(previous.revision) && previous.revision >= 0;
    const guest = loadGuest();
    selected = {id:user.id, rev:known ? previous.revision : 0, dirty:known && previous.dirty === true,
      ready:false, busy:false, conflict:false, changes:0,
      guest: !!(guest.active || guest.workouts.length || guest.customEx.length ||
        guest.soreness.length || JSON.stringify(guest.templates) !== JSON.stringify(defaults().templates))};
    setState(known ? previous.state : defaults());
    refresh();
    say('Загружаю тренировки…');
    void sync();
  }
  function fetchRow(a) {
    return client.from('workout_snapshots').select('revision,payload').eq('owner_id', a.id).maybeSingle();
  }
  function conflict(a) {
    a.conflict = true;
    say('На другом устройстве есть изменения. Твоя копия не затёрта. Скачай её через «История → Экспорт» перед загрузкой облачной версии.');
    refresh();
  }
  async function sync() {
    const a = selected;
    if (!a || a.busy || a.conflict) return;
    a.busy = true;
    try {
      const read = await fetchRow(a);
      if (selected !== a) return;
      if (read.error) throw read.error;
      const row = read.data;
      if (row && (!Number.isInteger(row.revision) || !valid(row.payload))) throw Error('Invalid snapshot');
      a.ready = true;
      if (a.dirty) {
        if ((row?.revision ?? 0) !== a.rev) return conflict(a);
        const snapshot = JSON.parse(JSON.stringify(getState()));
        if (!valid(snapshot)) throw Error('Invalid local diary');
        const changes = a.changes;
        const values = {payload:snapshot, revision:a.rev + 1};
        const table = client.from('workout_snapshots');
        const write = a.rev === 0
          ? await table.insert({...values, owner_id:a.id}).select('revision').maybeSingle()
          : await table.update(values).eq('owner_id', a.id).eq('revision', a.rev).select('revision').maybeSingle();
        if (selected !== a) return;
        if (write.error?.code === '23505' || (!write.error && !write.data)) return conflict(a);
        if (write.error) throw write.error;
        a.rev = write.data.revision;
        a.dirty = a.changes !== changes;
        if (!cache(a)) throw Error('Local cache unavailable');
        if (a.dirty) {
          timer = setTimeout(sync, 450);
          return;
        }
      } else if (row && row.revision !== a.rev) {
        a.rev = row.revision;
        setState(row.payload);
        if (!cache(a)) throw Error('Local cache unavailable');
      } else if (!row && a.rev !== 0) {
        return conflict(a);
      }
      say(a.rev ? 'Синхронизировано.' :
        a.guest ? 'Облако пока пустое. Можно перенести записи из этого браузера.' : 'Облако готово к первой записи.');
    } catch {
      if (selected === a) say('Не удалось синхронизировать. Проверь интернет и нажми «Обновить».');
    } finally { a.busy = false; if (selected === a) refresh(); }
  }
  function changed() {
    if (!selected) return false;
    selected.dirty = true;
    selected.changes++;
    const kept = cache(selected);
    if (!selected.conflict) {
      say(kept ? 'Сохранено на этом устройстве. Синхронизирую…' :
        'Браузер не сохранил копию. Не закрывай страницу до синхронизации.');
      clearTimeout(timer);
      timer = setTimeout(sync, 450);
    }
    return true;
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    form.elements.password.value = '';
    form.querySelector('button').disabled = true;
    try {
      const c = await connect();
      const {data,error} = await c.auth.signInWithPassword({email,password});
      if (error || !data.session) throw error || Error('No session');
      select(data.session.user);
    } catch { say('Не удалось войти. Проверь почту, пароль и подключение.'); }
    finally { form.querySelector('button').disabled = false; }
  });
  buttons.sync.onclick = sync;
  buttons.logout.onclick = async () => {
    if (selected?.busy && selected.dirty) return say('Дождись сохранения перед выходом.');
    if (selected?.dirty && !confirm('Есть изменения, которые ещё не попали в облако. Выйти?')) return;
    const {error} = await client.auth.signOut({scope:'local'});
    if (error) return say('Не удалось выйти. Попробуй ещё раз.');
    select(null);
  };
  buttons.adopt.onclick = () => {
    const a = selected;
    if (!a || a.busy || a.rev !== 0 || a.dirty ||
        !confirm('Скопировать записи из этого браузера в пустой облачный дневник?')) return;
    setState(loadGuest());
    changed();
  };
  buttons.restore.onclick = async () => {
    const a = selected;
    if (!a?.conflict || a.busy ||
      !confirm('Убедись, что скачал JSON своей версии. Заменить её копией из облака?')) return;
    a.busy = true;
    try {
      const {data,error} = await fetchRow(a);
      if (selected !== a) return;
      if (error || !data || !valid(data.payload)) throw error || Error('No valid remote copy');
      localStorage.setItem(key(a.id) + '.before-restore', JSON.stringify(getState()));
      a.rev = data.revision;
      a.dirty = a.conflict = false;
      setState(data.payload);
      if (!cache(a)) throw Error('Local cache unavailable');
      say('Загружена облачная версия. Предыдущая копия сохранена локально.');
    } catch { if(selected === a) say('Не удалось загрузить облачную копию. Экспортируй свои данные и попробуй снова.'); }
    finally { a.busy = false; if(selected === a) refresh(); }
  };
  window.addEventListener('online', sync);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void sync(); });
  refresh();
  say('Войди, чтобы синхронизировать тренировки.');
  void connect().then(async c => {
    const {data} = await c.auth.getSession();
    if (data.session) select(data.session.user);
  }).catch(() => { if (!selected) say('Вход недоступен. Локальный дневник работает.'); });
  return {save: changed};
};
