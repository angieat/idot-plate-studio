'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const script = fs.readFileSync(path.join(root, 'src/machine-selector.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function setup() {
  const ids = ['idot-workspace', 'ot2r-workspace', 'machine-idot', 'machine-ot2r',
    'load-demo', 'ot2r-experiment', 'ot2r-experiment-name', 'ot2r-experiment-description', 'protocol-name'];
  const elements = Object.fromEntries(ids.map(id => {
    const attributes = {}, events = {}, classes = new Set();
    return [id, { hidden: false, value: '', textContent: '', attributes, classes,
      setAttribute(key, value) { attributes[key] = value; },
      classList: { toggle(key, force) { if (force) classes.add(key); else classes.delete(key); } },
      addEventListener(name, callback) { events[name] = callback; },
      fire(name) { events[name](); }
    }];
  }));
  elements['ot2r-experiment'].value = 'gem';
  vm.runInNewContext(script, {document: {getElementById: id => elements[id]}});
  return elements;
}

test('navigation elements exist exactly once and selector loads after IDOT app', () => {
  for (const id of ['idot-workspace','ot2r-workspace','machine-idot','machine-ot2r','load-demo','ot2r-experiment','ot2r-experiment-name','ot2r-experiment-description']) {
    assert.equal((html.match(new RegExp('id="' + id + '"', 'g')) || []).length, 1, id);
  }
  assert.ok(html.includes('<main class="shell" id="ot2r-workspace" hidden>'));
  assert.ok(html.indexOf('src/machine-selector.js') > html.indexOf('src/app.js'));
});

test('IDOT is default and machine switching preserves existing DOM fields', () => {
  const e = setup();
  assert.equal(e['idot-workspace'].hidden, false);
  assert.equal(e['ot2r-workspace'].hidden, true);
  assert.equal(e['machine-idot'].attributes['aria-pressed'], 'true');
  e['protocol-name'].value = 'Existing design';
  e['machine-ot2r'].fire('click');
  assert.equal(e['idot-workspace'].hidden, true);
  assert.equal(e['ot2r-workspace'].hidden, false);
  assert.equal(e['load-demo'].hidden, true);
  assert.equal(e['machine-ot2r'].attributes['aria-pressed'], 'true');
  assert.equal(e['machine-idot'].attributes['aria-pressed'], 'false');
  e['machine-idot'].fire('click');
  assert.equal(e['idot-workspace'].hidden, false);
  assert.equal(e['ot2r-workspace'].hidden, true);
  assert.equal(e['load-demo'].hidden, false);
  assert.equal(e['machine-idot'].attributes['aria-pressed'], 'true');
  assert.equal(e['protocol-name'].value, 'Existing design');
});

test('OT2R experimental category stays selected when changing machines', () => {
  const e = setup();
  e['machine-ot2r'].fire('click');
  assert.equal(e['ot2r-experiment-name'].textContent, 'GEM modeling');
  for (const [value, name] of [['factorial','Factorial experimental design'],['gradient','Concentration gradients'],['custom','Custom experimental design'],['gem','GEM modeling']]) {
    e['ot2r-experiment'].value = value;
    e['ot2r-experiment'].fire('change');
    assert.equal(e['ot2r-experiment-name'].textContent, name);
    assert.match(e['ot2r-experiment-description'].textContent, /not implemented yet/);
  }
  e['ot2r-experiment'].value = 'gradient';
  e['ot2r-experiment'].fire('change');
  e['machine-idot'].fire('click');
  e['machine-ot2r'].fire('click');
  assert.equal(e['ot2r-experiment'].value, 'gradient');
  assert.equal(e['ot2r-experiment-name'].textContent, 'Concentration gradients');
});
