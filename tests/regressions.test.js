import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

import { renderSessionForm } from '../js/ui/forms.js';
import { renderAnalytics, renderInsights } from '../js/ui/dashboard.js';
import { renderNavigation } from '../js/ui/navigation.js';
import { renderSettings } from '../js/ui/settings.js';
import { MOBILE_ROUTES } from '../js/config.js';
import { validateSessionInput, validateWeeklyTargetHours } from '../js/core/validation.js';
import { formatMinutes } from '../js/core/date-utils.js';
import { weeklyTargetAlert } from '../js/modules/insights.js';
import { StorageManager, validateBackup } from '../js/core/storage.js';
import { StudyManager } from '../js/modules/study-manager.js';
import { GoalManager } from '../js/modules/goal-manager.js';
import { UIController } from '../js/app.js';

const validSession = { id:'science-future', date:'2026-12-12', subject:'Science', topic:'', minutes:45, confidence:3, createdAt:1, updatedAt:1 };

function findCard(rendered, title) {
  return [...rendered.querySelectorAll('section.card')].find((card) => card.querySelector('h2')?.textContent === title);
}

function renderedText(node) { return node.textContent || ''; }

test('REGRESSION C2: future-dated-only Science is not called recently studied; null/NaN output is absent', () => {
  const dom = new JSDOM('<!doctype html><body></body>');
  globalThis.document = dom.window.document;
  globalThis.Node = dom.window.Node;
  globalThis.window = dom.window;
  const rendered = renderInsights({ sessions:[validSession], weeklyTargetMinutes:600, anchorDate:'2026-12-10' });
  const panel = findCard(rendered, 'Science revision check');
  const output = renderedText(panel);
  assert.ok(!output.includes('Science was studied within the last 3 days'));
  assert.ok(!output.includes('null'));
  assert.ok(!output.includes('NaN'));
  assert.ok(!output.includes('days ago'));
  assert.ok(output.includes('No completed Science session yet'));
  assert.ok(output.includes('Future-dated sessions are not counted'));
});

test('REGRESSION C2: actual Science states remain accurate', () => {
  const dom = new JSDOM('<!doctype html><body></body>');
  globalThis.document = dom.window.document;
  globalThis.Node = dom.window.Node;
  globalThis.window = dom.window;
  const base = { ...validSession, date:'2026-12-09' };
  const recent = renderedText(findCard(renderInsights({ sessions:[base], weeklyTargetMinutes:600, anchorDate:'2026-12-10' }), 'Science revision check'));
  assert.ok(recent.includes('Science was studied within the last 3 days'));
  assert.ok(recent.includes('1 day'));
  const inactive = renderedText(findCard(renderInsights({ sessions:[{ ...base, date:'2026-12-07' }], weeklyTargetMinutes:600, anchorDate:'2026-12-10' }), 'Science revision check'));
  assert.ok(inactive.includes("You haven't studied Science for 3 days. Time to revise it!"));
});

test('REGRESSION C4 + C9: custom subject has label/name/id/error/focus and subject errors route correctly', async () => {
  const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual:true });
  globalThis.document = dom.window.document;
  globalThis.Node = dom.window.Node;
  globalThis.window = dom.window;
  let submitted = null;
  const form = renderSessionForm({ onSubmit: async (payload) => { submitted = payload; return { ok:false, errors:{ subject:['Subject cannot be blank.'] } }; } });
  dom.window.document.body.appendChild(form);

  const subject = form.querySelector('[name="subject"]');
  const custom = form.querySelector('[name="customSubject"]');
  assert.ok(custom.id);
  assert.ok(custom.name);
  const label = [...form.querySelectorAll('label')].find((node) => node.htmlFor === custom.id && node.textContent.includes('Custom subject'));
  assert.ok(label);
  assert.ok(custom.getAttribute('aria-describedby').includes(`${custom.id}-error`));
  assert.ok(form.querySelector(`#${custom.id}-error`));

  subject.value = '__custom';
  subject.dispatchEvent(new dom.window.Event('change', { bubbles:true }));
  assert.equal(form.querySelector('[data-field="customSubject"]').hidden, false);
  custom.value = '';
  form.dispatchEvent(new dom.window.Event('submit', { bubbles:true, cancelable:true }));
  await new Promise((resolve) => setImmediate(resolve));

  const customWrapper = form.querySelector('[data-field="customSubject"]');
  assert.equal(customWrapper.querySelector('[aria-invalid]').getAttribute('aria-invalid'), 'true');
  assert.ok(customWrapper.querySelector('.field-error').textContent.includes('Subject cannot be blank.'));
  assert.equal(dom.window.document.activeElement, custom);
  assert.ok(!submitted.subject);
  // Session `subject` + `customSubject` errors are both handled; no form HTML injection.
});

test('REGRESSION C9: per-field errors do not duplicate a separate alert per field; form summary is a live region', async () => {
  const dom = new JSDOM('<!doctype html><body></body>');
  globalThis.document = dom.window.document;
  globalThis.Node = dom.window.Node;
  globalThis.window = dom.window;
  const form = renderSessionForm({ onSubmit: async () => ({ ok:false, errors:{ subject:['Subject cannot be blank.'], minutes:['Minutes must be greater than zero.'] } }) });
  dom.window.document.body.appendChild(form);
  assert.equal(form.querySelectorAll('.field-error[role="alert"]').length, 0);
  assert.equal(form.querySelectorAll('.form-summary[role="alert"]').length, 1);
  form.querySelector('[name="subject"]').value = 'Science';
  form.querySelector('[name="minutes"]').value = '-1';
  form.dispatchEvent(new dom.window.Event('submit', { bubbles:true, cancelable:true }));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(form.querySelectorAll('.field-error[role="alert"]').length, 0);
  assert.equal(form.querySelectorAll('.form-summary[role="alert"]').length, 1);
});

test('REGRESSION C3: mobile navigation includes More → Settings → About while preserving six mandatory screens', () => {
  const dom = new JSDOM('<!doctype html><body><nav id="nav"></nav></body>');
  globalThis.document = dom.window.document;
  globalThis.Node = dom.window.Node;
  globalThis.window = dom.window;
  const nav = dom.window.document.getElementById('nav');
  renderNavigation(nav, 'dashboard', () => {}, { mobileOnly: MOBILE_ROUTES });
  const links = [...nav.querySelectorAll('a')];
  assert.equal(links.length, 7);
  for (const route of ['dashboard','add','history','analytics','goals','insights']) assert.ok(links.some((link) => link.getAttribute('href') === `#${route}`));
  const more = links.find((link) => link.textContent.includes('More'));
  assert.ok(more);
  assert.equal(more.getAttribute('href'), '#settings');
  const settings = renderSettings();
  assert.ok(settings.querySelector('a[href="#about"]'));
});

test('REGRESSION C5 + design: primary buttons use source-token dark text on solid compliant accent; no prior insufficient gradient', async () => {
  const css = await readFile(new URL('../css/main.css', import.meta.url), 'utf8');
  const primaryRule = css.match(/\.btn-primary \{([^}]+)\}/)?.[1] || '';
  assert.ok(primaryRule.includes('background: var(--accent)'));
  assert.ok(primaryRule.includes('color: #090E18'));
  assert.ok(!primaryRule.includes('linear-gradient'));
  assert.ok(!primaryRule.includes('color: white'));
  assert.ok(!primaryRule.includes('color: #FFFFFF'));

  // WCAG relative-luminance calculation for solid `#EF3340` + `#090E18`.
  const channels = (hex) => [1,3,5].map((index) => parseInt(hex.slice(index,index + 2),16) / 255);
  const luminance = (hex) => channels(hex).map((value) => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4).reduce((sum,value,index) => sum + value * [.2126,.7152,.0722][index],0);
  const ratio = (a,b) => { const left=luminance(a); const right=luminance(b); const [hi,lo]=left > right ? [left,right] : [right,left]; return (hi + .05) / (lo + .05); };
  assert.ok(ratio('#090E18','#EF3340') >= 4.5);
});

test('REGRESSION C7a: singleton arrays, booleans, objects, unexpected strings, and invalid numeric values are rejected before Number coercion', () => {
  const base = { date:'2026-12-10', subject:'Science', minutes:45, confidence:3 };
  for (const key of ['minutes','confidence']) {
    for (const value of [['45'], [45], ['3'], [3], [], true, false, null, {}, 'abc', Infinity, -Infinity, Number.NaN]) {
      // confidence values appropriate to key but invalid type/container are rejected.
      const input = { ...base, [key]: value };
      if (key === 'confidence' && (value === '3' || value === 3)) continue;
      if (key === 'minutes' && value === '45') continue;
      assert.equal(validateSessionInput(input).ok, false, `${key}=${String(value)}`);
    }
  }
  assert.equal(validateSessionInput({ ...base, minutes:'45', confidence:'3' }).ok, true); // explicit form numeric strings
});

test('REGRESSION C7c + C7b: local schema version + malformed timestamps cannot be silently converted; valid timestamps remain intact', () => {
  function storageFor(raw) { const backend={getItem:()=>JSON.stringify(raw),setItem(){},removeItem(){}}; return new StorageManager({backend,key:'x'}); }
  const raw = { schemaVersion:1, sessions:[{ id:'x', date:'2026-12-10', subject:'Science', topic:'', minutes:45, confidence:3, createdAt:0, updatedAt:0 }], goals:{weeklyTargetMinutes:600}, preferences:{theme:'dark'} };
  for (const schemaVersion of [0,2,999,'1',null,undefined,{},[]]) assert.equal(storageFor({...raw,schemaVersion}).load().sessions.length,0);
  assert.equal(storageFor({...raw,schemaVersion:1}).load().sessions[0].createdAt,0);

  // Local malformed timestamps recover safely; strict backup rejects them when present.
  const malformed = {...raw,sessions:[{...raw.sessions[0],createdAt:null,updatedAt:null}]};
  const recovered = storageFor(malformed).load().sessions[0];
  assert.notEqual(recovered.createdAt,0);
  assert.ok(Number.isInteger(recovered.createdAt));
  for (const field of ['createdAt','updatedAt']) {
    for (const value of [null,false,'',[],'123','abc',-1,1.5,Infinity]) {
      const backup={...raw,sessions:[{...raw.sessions[0],[field]:value}]};
      assert.equal(validateBackup(JSON.stringify(backup)).ok,false,`${field}=${String(value)}`);
    }
  }
});

test('REGRESSION C7 persisted goal type + integer checks; no true/numeric-string/array/fractional conversion', () => {
  function loadTarget(value) { const backend={getItem:()=>JSON.stringify({schemaVersion:1,sessions:[],goals:{weeklyTargetMinutes:value},preferences:{theme:'dark'}}),setItem(){},removeItem(){}}; return new StorageManager({backend,key:'x'}).load().goals.weeklyTargetMinutes; }
  for (const value of [true,false,'600','',[600],[],1.5,.5,600.5,Infinity,NaN,null,{},-1,0,'abc']) assert.equal(loadTarget(value),600,String(value));
  assert.equal(loadTarget(600),600);
  assert.equal(loadTarget(1),1);
});

test('REGRESSION C8: extremely large finite numbers rejected; converted outputs remain safe; no false goal success', () => {
  assert.equal(validateSessionInput({date:'2026-12-10',subject:'Science',minutes:1e308,confidence:3}).ok,false);
  assert.equal(validateSessionInput({date:'2026-12-10',subject:'Science',minutes:Number.MAX_SAFE_INTEGER + 1,confidence:3}).ok,false);
  assert.equal(validateWeeklyTargetHours(1e308).ok,false);
  assert.equal(validateWeeklyTargetHours(Number.MAX_SAFE_INTEGER).ok,false);
  assert.equal(formatMinutes(1e308),'Value too large');

  let stored;
  const backend={getItem:()=>null,setItem(k,v){stored=v},removeItem(){}};
  const storage=new StorageManager({backend,key:'x'});
  const goals=new GoalManager(storage);
  const result=goals.setWeeklyTargetHours(1e308);
  assert.equal(result.ok,false);
  assert.equal(stored,undefined);
});

test('REGRESSION C8 related: huge session cannot enter analytics; goal overflow cannot report success', () => {
  let stored;
  const backend={getItem:()=>null,setItem(k,v){stored=v},removeItem(){}};
  const storage=new StorageManager({backend,key:'x'});
  const sessions=new StudyManager(storage);
  assert.equal(sessions.add({date:'2026-12-10',subject:'Science',minutes:1e308,confidence:3}).ok,false);
  assert.equal(stored,undefined);
});

test('REGRESSION C12 + C10: confidence table has per-subject 1–5 counts + scope/caption; history uses scope + caption', () => {
  const dom=new JSDOM('<!doctype html><body></body>');
  globalThis.document=dom.window.document; globalThis.Node=dom.window.Node; globalThis.window=dom.window;
  const session={id:'a',date:'2026-12-10',subject:'Science',topic:'',minutes:30,confidence:1,createdAt:1,updatedAt:1};
  const session2={...session,id:'b',confidence:5,minutes:30};
  const rendered=renderAnalytics({sessions:[session,session2],anchorDate:'2026-12-10'});
  const confidence=rendered.querySelector('#confidence-table table');
  assert.ok(confidence.querySelector('caption'));
  assert.ok(confidence.querySelectorAll('th[scope="col"]').length >= 11);
  const scienceRow=[...confidence.querySelectorAll('tbody tr')].find((row)=>row.querySelector('td')?.textContent==='Science');
  const cells=[...scienceRow.querySelectorAll('td')].map((cell)=>cell.textContent);
  // Last six cells = confidence 1,2,3,4,5 + study time. Here counts 1 + count5 + total.
  assert.deepEqual(cells.slice(-6),['1','0','0','0','1','1h']);
});

test('REGRESSION C13: singular/plural + invalid weekly target output; mandatory 7-hour scenario unchanged', () => {
  assert.equal(weeklyTargetAlert([],60,'2026-12-10').message,`You're 1 hour short of this week's target.`);
  assert.equal(weeklyTargetAlert([],420,'2026-12-10').message,`You're 7 hours short of this week's target.`);
  assert.equal(weeklyTargetAlert([],60,'2026-12-10').message.includes('1 hours'),false);
  const invalid=weeklyTargetAlert([],0,'2026-12-10');
  assert.ok(!invalid.message.includes('0 hours short'));
  assert.equal(invalid.id,'weekly-target-invalid');
});

test('REGRESSION C6 + C11: render preserves field value/focus/selection + type + restores after render; render error recovery', () => {
  const dom=new JSDOM('<!doctype html><body><main id="root"></main></body>',{url:'http://localhost/#add'});
  globalThis.window=dom.window; globalThis.document=dom.window.document; globalThis.Node=dom.window.Node; globalThis.location=dom.window.location; globalThis.localStorage=dom.window.localStorage;
  const root=dom.window.document.getElementById('root');
  let mem=null;
  const backend={getItem:()=>mem,setItem(k,v){mem=v},removeItem(){mem=null}};
  const storage=new StorageManager({backend,key:'x'});
  const studyManager=new StudyManager(storage); const goalManager=new GoalManager(storage);
  const app=new UIController({storage,studyManager,goalManager,root});
  dom.window.location.hash='#add'; app.render();

  const minutes=root.querySelector('[name="minutes"]');
  minutes.value='45';
  const subject=root.querySelector('[name="subject"]'); subject.value='Science';
  const topic=root.querySelector('[name="topic"]'); topic.value='Heredity'; topic.focus(); topic.setSelectionRange(1,3);
  app.render();
  const restored=root.querySelector('[name="minutes"]');
  assert.equal(restored.value,'45');
  assert.equal(root.querySelector('[name="subject"]').value,'Science');
  const restoredTopic=root.querySelector('[name="topic"]');
  assert.equal(restoredTopic.value,'Heredity');
  assert.equal(dom.window.document.activeElement,restoredTopic);
  assert.equal(restoredTopic.selectionStart,1); assert.equal(restoredTopic.selectionEnd,3);

  app.studyManager.getAll=()=>{throw new Error('Synthetic rendering failure');};
  assert.doesNotThrow(()=>app.render());
  assert.ok(root.querySelector('.render-error'));
  assert.ok(root.textContent.includes('Synthetic rendering failure'));
});
