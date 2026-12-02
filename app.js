/* ===== Свежо: калькулятор уборки и заявка =====
   Цены клиента меняются только в PRICES ниже. */

const PRICES = {
  types: [
    { id: 'support', name: 'Поддерживающая', acc: 'поддерживающую уборку', loc: 'поддерживающей', price: 70,  speed: 25, desc: 'Раз в неделю или две: пыль, полы, кухня и санузел снаружи.' },
    { id: 'general', name: 'Генеральная', acc: 'генеральную уборку', loc: 'генеральной', price: 140, speed: 12, desc: 'Всё из поддерживающей плюс труднодоступные места, плинтусы, двери, налёт в санузле.' },
    { id: 'repair',  name: 'После ремонта', acc: 'уборку после ремонта', loc: 'уборке после ремонта', price: 200, speed: 9,  desc: 'Строительная пыль, следы краски и затирки, окна, мусор до контейнера.' },
  ],
  bath: 900,          // каждый санузел после первого
  extras: [
    { id: 'windows', name: 'Окна', unit: 'шт.', price: 600, max: 20, note: 'обе стороны и рама' },
    { id: 'balcony', name: 'Балкон или лоджия', unit: 'шт.', price: 1200, max: 3 },
    { id: 'fridge',  name: 'Холодильник внутри', unit: 'шт.', price: 800, max: 2 },
    { id: 'oven',    name: 'Духовка внутри', unit: 'шт.', price: 900, max: 2 },
    { id: 'cabinets',name: 'Кухонные шкафы внутри', unit: 'кухню', price: 1500, max: 1 },
    { id: 'sofa',    name: 'Химчистка дивана', unit: 'шт.', price: 2500, max: 3 },
    { id: 'ironing', name: 'Глажка белья', unit: 'час', price: 600, max: 5 },
  ],
  minOrder: 3500,
};

// Что входит в каждый тип: уровень 1 — поддерживающая, 2 — генеральная, 3 — после ремонта
const INCLUDED = {
  'Комнаты': [
    [1, 'Протираем пыль с открытых поверхностей'],
    [1, 'Пылесосим и моем полы'],
    [1, 'Протираем зеркала, выносим мусор'],
    [2, 'Моем двери, плинтусы и подоконники'],
    [2, 'Радиаторы, выключатели, светильники'],
    [2, 'Двигаем лёгкую мебель и моем под ней'],
    [3, 'Строительная пыль со стен и потолков'],
    [3, 'Следы краски, затирки и скотча'],
  ],
  'Кухня': [
    [1, 'Фасады, столешница, раковина'],
    [1, 'Плита и техника снаружи'],
    [2, 'Фартук и вытяжка с обезжириванием'],
    [2, 'Шкафы сверху, люстра'],
    [3, 'Шкафы внутри от строительной пыли'],
  ],
  'Санузел': [
    [1, 'Ванна или душ, раковина, унитаз'],
    [1, 'Зеркала и смесители до блеска'],
    [2, 'Плитка и швы от известкового налёта'],
    [2, 'Полотенцесушитель и трубы'],
    [3, 'Затирка и цемент с плитки'],
  ],
};

const state = { type: 'general', area: 54, baths: 1, extras: { windows: 3 } };

/* ---------- помощники ---------- */
const $ = (s, el = document) => el.querySelector(s);
const rub = n => Math.round(n).toLocaleString('ru-RU') + ' ₽';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const typeOf = id => PRICES.types.find(t => t.id === id);
const plural = (n, one, few, many) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};

/* ---------- отрисовка элементов калькулятора ---------- */
$('#types').innerHTML = PRICES.types.map(t => `
  <label class="cc-type">
    <input type="radio" name="type" value="${t.id}">
    <span><b>${t.name}</b><em>${t.price} ₽ за м²</em><small>${t.desc}</small></span>
  </label>`).join('');
$('#types').addEventListener('change', e => { state.type = e.target.value; update(); });

$('#extras').innerHTML = PRICES.extras.map(x => `
  <div class="cc-extra" data-id="${x.id}">
    <span class="cc-extra-name">${x.name}<small>${x.price.toLocaleString('ru-RU')} ₽ за ${x.unit}${x.note ? ', ' + x.note : ''}</small></span>
    <div class="stepper-ctl"><button type="button" data-d="-1" aria-label="Меньше: ${x.name}">−</button><output></output><button type="button" data-d="1" aria-label="Больше: ${x.name}">+</button></div>
  </div>`).join('');
$('#extras').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const id = b.closest('.cc-extra').dataset.id, x = PRICES.extras.find(q => q.id === id);
  state.extras[id] = clamp((state.extras[id] || 0) + +b.dataset.d, 0, x.max);
  update();
});

const area = $('#area'), areaNum = $('#areaNum');
area.addEventListener('input', () => { state.area = +area.value; update(); });
areaNum.addEventListener('change', () => { const v = parseInt(areaNum.value, 10); if (!isNaN(v)) state.area = clamp(v, 15, 300); update(); });
document.querySelectorAll('[data-area]').forEach(b => b.addEventListener('click', () => { state.area = +b.dataset.area; update(); }));
document.querySelectorAll('#baths button').forEach(b => b.addEventListener('click', () => { state.baths = clamp(state.baths + +b.dataset.d, 1, 4); update(); }));

/* ---------- расчёт ---------- */
function totals() {
  const t = typeOf(state.type);
  const lines = [[`${t.name}, ${state.area} м²`, state.area * t.price]];
  if (state.baths > 1) lines.push([`Ещё ${state.baths - 1} ${plural(state.baths - 1, 'санузел', 'санузла', 'санузлов')}`, (state.baths - 1) * PRICES.bath]);
  let extraHours = (state.baths - 1) * 0.7;
  PRICES.extras.forEach(x => {
    const n = state.extras[x.id] || 0;
    if (!n) return;
    lines.push([x.unit === 'шт.' && x.max > 1 ? `${x.name}, ${n} шт.` : x.unit === 'час' ? `${x.name}, ${n} ч` : x.name, n * x.price]);
    extraHours += n * ({ windows: .5, balcony: 1, fridge: .7, oven: .8, cabinets: 1.5, sofa: 1.5, ironing: 1 }[x.id] || .5);
  });
  const raw = lines.reduce((s, l) => s + l[1], 0);
  // сколько человек приедет и сколько займёт: по скорости уборки м² в час на одного
  const work = state.area / t.speed + extraHours;
  const people = clamp(Math.ceil(work / 5), 1, 4);
  const hours = Math.max(2, Math.round(work / people * 2) / 2);
  return { lines, raw, sum: Math.max(raw, PRICES.minOrder), people, hours };
}

function summary() {
  const t = typeOf(state.type), s = totals();
  const parts = [`${t.name} уборка, ${state.area} м²`];
  if (state.baths > 1) parts.push(`санузлов: ${state.baths}`);
  PRICES.extras.forEach(x => { const n = state.extras[x.id]; if (n) parts.push(x.max > 1 ? `${x.name.toLowerCase()}: ${n}` : x.name.toLowerCase()); });
  return { text: parts.join(', '), sum: s.sum, crew: `${s.people} ${plural(s.people, 'клинер', 'клинера', 'клинеров')}, около ${s.hours.toLocaleString('ru-RU')} ч` };
}

function renderChecklist() {
  const lvl = PRICES.types.findIndex(t => t.id === state.type) + 1;
  const next = PRICES.types[lvl]; // следующий тип для подсказки
  $('#incTitle').textContent = `Что входит в ${typeOf(state.type).acc}`;
  $('#incCols').innerHTML = Object.entries(INCLUDED).map(([zone, items]) => `
    <div class="inc-col"><h4>${zone}</h4><ul>${items.map(([l, txt]) => {
      const on = l <= lvl;
      const tag = on ? '' : `<em>есть в ${PRICES.types[l - 1].loc}</em>`;
      return `<li class="${on ? 'on' : 'off'}">${txt}${tag}</li>`;
    }).join('')}</ul></div>`).join('');
  $('#incHint').textContent = next ? `Серым отмечено то, что добавится, если выбрать ${next.acc}.` : 'Это самый полный тип уборки.';
}

function update() {
  document.querySelectorAll('#types input').forEach(i => i.checked = i.value === state.type);
  area.value = state.area; if (document.activeElement !== areaNum) areaNum.value = state.area;
  area.style.setProperty('--p', ((state.area - area.min) / (area.max - area.min) * 100) + '%');
  document.querySelectorAll('[data-area]').forEach(b => b.classList.toggle('on', +b.dataset.area === state.area));
  $('#baths output').textContent = state.baths;
  $('#baths [data-d="-1"]').disabled = state.baths <= 1;
  document.querySelectorAll('.cc-extra').forEach(el => {
    const x = PRICES.extras.find(q => q.id === el.dataset.id), n = state.extras[x.id] || 0;
    el.querySelector('output').textContent = n;
    el.classList.toggle('on', n > 0);
    const [m, p] = el.querySelectorAll('button'); m.disabled = n <= 0; p.disabled = n >= x.max;
  });
  const t = totals();
  $('#totalLines').innerHTML = t.lines.map(([n, p]) => `<li><span>${n}</span><b>${rub(p)}</b></li>`).join('');
  $('#totalSum').textContent = rub(t.sum);
  $('#crew').textContent = `Приедут ${t.people} ${plural(t.people, 'клинер', 'клинера', 'клинеров')}, уборка займёт около ${t.hours.toLocaleString('ru-RU')} ${t.hours % 1 || t.hours === 1 ? 'часа' : 'часов'}`;
  $('#totalNote').textContent = t.raw < PRICES.minOrder
    ? `Минимальный заказ — ${rub(PRICES.minOrder)}.`
    : 'Цена окончательная, если площадь указана верно. При сильных загрязнениях (жир, плесень) скажем до начала работы.';
  renderChecklist();
}

// нижняя панель на телефоне появляется, когда первый экран пролистан
const bar = $('.mobile-bar');
new IntersectionObserver(([e]) => bar.classList.toggle('show', !e.isIntersecting), { threshold: .25 }).observe($('.hero'));
update();

/* ---------- заявка ---------- */
const form = $('#leadForm'), card = $('#calcCard');
let attachCalc = false;

$('#sendCalc').addEventListener('click', () => {
  const s = summary();
  attachCalc = true;
  $('#calcCardText').textContent = `${typeOf(state.type).name}, ${state.area} м², ${rub(s.sum)}`;
  card.hidden = false;
});
$('#calcCardRemove').addEventListener('click', () => { attachCalc = false; card.hidden = true; });

const phone = form.phone;
function formatPhone(v) {
  let d = v.replace(/\D/g, '');
  if (!d) return '';
  if (d[0] === '8') d = '7' + d.slice(1);
  if (d[0] !== '7') d = '7' + d;
  d = d.slice(0, 11);
  let out = '+7';
  if (d.length > 1) out += ' ' + d.slice(1, 4);
  if (d.length > 4) out += ' ' + d.slice(4, 7);
  if (d.length > 7) out += '-' + d.slice(7, 9);
  if (d.length > 9) out += '-' + d.slice(9, 11);
  return out;
}
phone.addEventListener('input', () => {
  phone.value = formatPhone(phone.value);
  if (phone.getAttribute('aria-invalid')) { phone.removeAttribute('aria-invalid'); $('#phoneErr').textContent = ''; }
});

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (phone.value.replace(/\D/g, '').length !== 11) {
    phone.setAttribute('aria-invalid', 'true');
    $('#phoneErr').textContent = 'Введите номер полностью: +7 и ещё 10 цифр.';
    phone.focus();
    return;
  }
  const lead = {
    name: form.name.value.trim(),
    phone: phone.value,
    date: form.date.value.trim(),
    address: form.address.value.trim(),
    calc: attachCalc ? summary() : null,
  };
  // Когда подключим бота: задать window.LEAD_URL — заявка уйдёт на сервер и в Telegram.
  if (window.LEAD_URL) {
    try { await fetch(window.LEAD_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(lead) }); }
    catch { /* окно показываем в любом случае */ }
  }
  showDone(lead);
});

const done = $('#done');
let lastFocus = null;
function showDone(lead) {
  let msg = 'Новая заявка на уборку\n';
  if (lead.name) msg += `Имя: ${lead.name}\n`;
  msg += `Телефон: ${lead.phone}\n`;
  if (lead.date) msg += `Когда: ${lead.date}\n`;
  if (lead.address) msg += `Адрес: ${lead.address}\n`;
  if (lead.calc) msg += `\nРасчёт с сайта:\n${lead.calc.text}\nИтого: ${rub(lead.calc.sum)}\nБригада: ${lead.calc.crew}`;
  $('#tgMsg').textContent = msg.trim();
  lastFocus = document.activeElement;
  done.hidden = false;
  $('#doneClose').focus();
}
function closeDone() {
  done.hidden = true;
  form.reset(); attachCalc = false; card.hidden = true;
  if (lastFocus) lastFocus.focus();
}
$('#doneClose').addEventListener('click', closeDone);
done.addEventListener('click', e => { if (e.target === done) closeDone(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !done.hidden) closeDone(); });
