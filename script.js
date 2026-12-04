/* StudyFlow - plain JavaScript, data saved in localStorage */
const KEY = 'studyflow-data-v1';
const $ = (id) => document.getElementById(id);

let state = load();
let filter = 'all';

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.subjects) && Array.isArray(saved.tasks)) return saved;
  } catch (e) { /* ignore and use defaults */ }
  return {
    subjects: [
      { id: 's1', name: 'Mathematics', color: '#2f6fed' },
      { id: 's2', name: 'English', color: '#d6336c' }
    ],
    tasks: []
  };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ }
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const daysLeft = (iso) => Math.round((new Date(iso + 'T00:00:00') - today()) / 86400000);
const subjectOf = (id) => state.subjects.find((s) => s.id === id) || { name: 'Deleted subject', color: '#888888' };
const fmt = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function dueLabel(t) {
  const d = daysLeft(t.date);
  if (d < 0) return `${-d} day${d === -1 ? '' : 's'} overdue`;
  if (d === 0) return 'Due today';
  if (d === 1) return 'Due tomorrow';
  return `${d} days left`;
}
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (k === 'class') n.className = v;
    else if (k === 'style') n.style.cssText = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n[k] = v;
  });
  kids.flat().forEach((c) => n.append(c));
  return n;
}
const empty = (msg) => el('div', { class: 'empty' }, msg);

/* ---------- routing (hash based) ---------- */
function route() {
  const id = (location.hash || '#home').slice(1);
  const name = document.querySelector('.view#' + CSS.escape(id)) ? id : 'home';
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('show', v.id === name));
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + name));
  window.scrollTo(0, 0);
}

/* ---------- rendering ---------- */
function taskItem(t) {
  const s = subjectOf(t.subject);
  return el('li', { class: 'item' + (t.done ? ' done' : ''), style: `--c:${s.color}` },
    el('input', { type: 'checkbox', checked: t.done, ariaLabel: 'Mark done', onchange: () => { t.done = !t.done; save(); render(); } }),
    el('div', { class: 'txt' },
      el('b', {}, (t.type === 'exam' ? 'Exam: ' : '') + t.title),
      el('small', {}, `${s.name} | ${fmt(t.date)} | ${t.done ? 'Done' : dueLabel(t)}`)),
    el('button', { class: 'link-btn', onclick: () => { state.tasks = state.tasks.filter((x) => x.id !== t.id); save(); render(); } }, 'Delete'));
}

function renderDashboard() {
  const total = state.tasks.length;
  const done = state.tasks.filter((t) => t.done).length;
  const over = state.tasks.filter((t) => !t.done && daysLeft(t.date) < 0).length;
  $('statTotal').textContent = total;
  $('statDone').textContent = done;
  $('statOver').textContent = over;
  $('statPct').textContent = (total ? Math.round((done / total) * 100) : 0) + '%';
  const list = $('todayList');
  list.replaceChildren();
  const due = state.tasks.filter((t) => !t.done && daysLeft(t.date) <= 0).sort((a, b) => a.date.localeCompare(b.date));
  if (!due.length) list.append(empty('Nothing due today. Add a task in the Planner.'));
  due.forEach((t) => list.append(taskItem(t)));
}

function renderSubjects() {
  const box = $('subjectCards');
  box.replaceChildren();
  if (!state.subjects.length) box.append(empty('No subjects yet. Add one above.'));
  state.subjects.forEach((s) => {
    const mine = state.tasks.filter((t) => t.subject === s.id);
    const done = mine.filter((t) => t.done).length;
    const pct = mine.length ? Math.round((done / mine.length) * 100) : 0;
    box.append(el('div', { class: 'card', style: `--c:${s.color}` },
      el('h4', {}, s.name),
      el('small', {}, `${done} of ${mine.length} tasks done`),
      el('div', { class: 'bar' }, el('i', { style: `width:${pct}%` })),
      el('button', { class: 'link-btn', onclick: () => {
        if (!confirm(`Delete "${s.name}" and its ${mine.length} task(s)?`)) return;
        state.subjects = state.subjects.filter((x) => x.id !== s.id);
        state.tasks = state.tasks.filter((t) => t.subject !== s.id);
        save(); render();
      } }, 'Delete subject')));
  });
}

function renderPlanner() {
  const sel = $('taskSubject');
  const keep = sel.value;
  sel.replaceChildren(...state.subjects.map((s) => el('option', { value: s.id }, s.name)));
  if (keep) sel.value = keep;

  const chips = $('filters');
  chips.replaceChildren();
  const make = (id, label) => chips.append(el('button', { class: 'chip' + (filter === id ? ' on' : ''), onclick: () => { filter = id; renderPlanner(); } }, label));
  make('all', 'All');
  state.subjects.forEach((s) => make(s.id, s.name));
  make('done', 'Done');

  const list = $('taskList');
  list.replaceChildren();
  let items = [...state.tasks];
  if (filter === 'done') items = items.filter((t) => t.done);
  else if (filter !== 'all') items = items.filter((t) => t.subject === filter);
  items.sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date));
  if (!items.length) list.append(empty(state.subjects.length ? 'No tasks here yet. Add one above.' : 'Add a subject first, then add tasks.'));
  items.forEach((t) => list.append(taskItem(t)));
}

function renderComing() {
  const box = $('comingCards');
  box.replaceChildren();
  const soon = state.tasks.filter((t) => !t.done && daysLeft(t.date) <= 14).sort((a, b) => a.date.localeCompare(b.date));
  if (!soon.length) box.append(empty('Nothing in the next 14 days.'));
  soon.forEach((t) => {
    const s = subjectOf(t.subject);
    box.append(el('div', { class: 'card', style: `--c:${s.color}` },
      el('span', { class: 'badge' + (daysLeft(t.date) < 0 ? ' late' : '') }, dueLabel(t)),
      el('h4', {}, (t.type === 'exam' ? 'Exam: ' : '') + t.title),
      el('small', {}, `${s.name} | ${fmt(t.date)}`)));
  });
}

function render() { renderDashboard(); renderSubjects(); renderPlanner(); renderComing(); }

/* ---------- forms ---------- */
$('subjectForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('subjectName').value.trim();
  if (!name) return;
  state.subjects.push({ id: uid(), name, color: $('subjectColor').value });
  $('subjectName').value = '';
  save(); render();
});

$('taskForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('taskTitle').value.trim();
  if (!title || !$('taskSubject').value) return;
  state.tasks.push({ id: uid(), title, subject: $('taskSubject').value, date: $('taskDate').value, type: $('taskType').value, done: false });
  $('taskTitle').value = '';
  save(); render();
});

$('taskDate').valueAsDate = new Date();
window.addEventListener('hashchange', route);
render();
route();
