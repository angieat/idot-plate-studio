/* Local report display only. Imported strings are always rendered as text. */
(function() {
  'use strict';
  const $ = id => document.getElementById(id);
  const api = window.PlateGemReport;
  const file = $('gem-file'), clear = $('gem-clear'), results = $('gem-results');
  if (!api || !file || !clear || !results) return;
  let revision = 0;
  const fmt = n => typeof n === 'number' ? n.toLocaleString('en-US') : 'Not reported';
  const label = v => v === undefined || v === null || v === '' ? 'Not reported' : String(v);
  const status = v => v === true ? 'Passed' : v === false ? 'Failed' : 'Not reported';
  function el(tag, text) { const n = document.createElement(tag); if (text !== undefined) n.textContent = label(text); return n; }
  function add(parent, tag, text) { const n = el(tag,text); parent.appendChild(n); return n; }
  function pair(dl, key, value) { add(dl,'dt',key); add(dl,'dd',value); }
  function fill(id, rows) { const n = $(id); n.replaceChildren(); rows.forEach(([k,v]) => pair(n,k,v)); }
  function announce(message, state, badge) {
    $('gem-status').textContent = message; $('gem-badge').textContent = badge;
    $('gem-badge').dataset.state = state;
  }
  const outputIds = ['gem-model-id','gem-filename','gem-counts','gem-structure','gem-environment','gem-objectives','gem-provenance','gem-messages','gem-reference-summary','gem-reference','gem-raw'];
  function resetOutput() { results.hidden = true; outputIds.forEach(id => $(id).replaceChildren()); }
  function render(r, name) {
    resetOutput();
    const s = r.sbml || {}, c = r.cobrapy || {}, d = r.reference_data;
    $('gem-model-id').textContent = label(s.model_id || c.model_id);
    $('gem-filename').textContent = label(s.filename);
    for (const key of api.countKeys) {
      const tile = add($('gem-counts'),'div'); add(tile,'strong',fmt(s.counts?.[key] ?? c.counts?.[key])); add(tile,'span',key[0].toUpperCase()+key.slice(1));
    }
    fill('gem-structure', [['SBML checks',status(s.passed)],['SBML level / version',s.sbml_level ? s.sbml_level + ' / ' + s.sbml_version : undefined],['Compartments',s.compartment_ids?.join(', ')],['Exchange-prefixed IDs',fmt(s.exchange_prefix_count)],['COBRApy-classified exchanges',fmt(c.exchange_count)]]);
    fill('gem-environment', [['Python',r.python_version],['COBRApy',c.cobra_version],['Model import',({'loaded':'Loaded','skipped_by_request':'Skipped by request','skipped_due_to_structural_errors':'Skipped: structural errors'})[c.status]],['Solver interface',c.solver_interface],['NumPy',d?.numpy_version],['Optimization','Not executed'],['Scientific validation','Not performed']]);
    const a = s.active_objective;
    const rows = [['SBML objective ID',a?.id],['SBML direction',a?.direction],['COBRApy direction',c.objective_direction]];
    if (a) a.terms.forEach(t => rows.push(['SBML term',label(t.sbml_reaction_id) + ' × ' + t.coefficient]));
    if (c.objective_terms) Object.entries(c.objective_terms).forEach(([id,coeff]) => rows.push(['COBRApy term',id + ' × ' + coeff]));
    fill('gem-objectives',rows);
    fill('gem-provenance',[['Report file',name],['Generated UTC',r.generated_utc],['Schema version',r.schema_version],['Model SHA-256 (reported)',s.sha256]]);
    const messages = $('gem-messages');
    const all = [...r.errors.map(x=>'Report error: '+x), ...(s.errors || []).map(x=>'SBML error: '+x), ...(s.warnings || []).map(x=>'SBML warning: '+x)];
    if (d) for (const key of api.models) all.push(...d.models[key].errors.map(x=>key+': '+x));
    if (!all.length) all.push('No errors or warnings reported.');
    if (Number.isInteger(s.exchange_prefix_count) && Number.isInteger(c.exchange_count) && s.exchange_prefix_count !== c.exchange_count) all.push('Exchange prefix and COBRApy counts differ. They are different counting definitions; exact cause not verified.');
    all.forEach(x=>add(messages,'li',x));
    const ref = $('gem-reference');
    $('gem-reference-summary').textContent = d ? status(d.passed) + ' — ' + d.scope : 'Reference datasets were not included in this report.';
    if (d) {
      const wrap = add(ref,'div'); wrap.className='gem-ref-table';
      const table = add(wrap,'table'); table.className='compact-table';
      const head = add(add(table,'thead'),'tr'); ['Model','Fitness shape','Simulated shape','Integrity'].forEach(x=>{const th=add(head,'th',x); th.scope='col';});
      const body = add(table,'tbody');
      for (const key of api.models) {
        const m=d.models[key], row=add(body,'tr');
        [key,m.files.fitness?.shape.join(' × '),m.files.fitness_sim?.shape.join(' × '),status(m.passed)].forEach(x=>add(row,'td',x));
      }
      for (const key of api.models) {
        const details=add(ref,'details'); details.className='gem-ref-details'; add(details,'summary',key+' file fingerprints');
        const dl=add(details,'dl');
        for (const k of api.suffixes) { const f=d.models[key].files[k]; if(f) pair(dl,f.filename,f.dtype+' · '+f.shape.join(' × ')+' · '+f.sha256); }
      }
    }
    $('gem-raw').textContent = JSON.stringify(r,null,2);
    results.hidden = false;
    if (r.status === 'inspection_passed') announce('Report imported. Python reports structural checks and COBRApy import passed.','ok','Inspection passed');
    else if(r.status === 'static_checks_passed') announce('Report imported. Static checks passed; COBRApy loading was skipped.','neutral','Static checks only');
    else announce('Report imported. Python reports an inspection failure; review the details below.','error','Inspection failed');
  }
  file.addEventListener('change', async () => {
    const token = ++revision, selected = file.files[0];
    resetOutput(); clear.disabled = !selected;
    if (!selected) { announce('No report imported.','neutral','No report'); return; }
    announce('Reading inspection report…','neutral','Reading');
    try {
      if(selected.size > api.MAX_BYTES) throw new Error('Report exceeds the 2 MiB limit.');
      const report = api.parseReport(await selected.text());
      if(token !== revision) return;
      render(report,selected.name);
    } catch(err) {
      if(token !== revision) return;
      resetOutput(); announce('Import rejected: '+err.message,'error','Import rejected'); file.value='';
    }
  });
  clear.addEventListener('click',()=>{ ++revision; file.value=''; resetOutput(); clear.disabled=true; announce('No report imported.','neutral','No report'); });
})();
