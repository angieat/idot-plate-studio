'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const api = require('../src/machines/ot2r/experiments/gem/gem-report.js');
const sha256 = 'a'.repeat(64);
const counts = {reactions:3, metabolites:2, genes:1, compartments:1};
function report() {
  return {schema_version:1, generated_utc:'2026-01-01T00:00:00Z', python_version:'3.x', scientific_validation:'not_performed', optimization_executed:false, errors:[], status:'inspection_passed',
    sbml:{filename:'synthetic.xml',sha256,model_id:'test_model',sbml_level:'3',sbml_version:'1',counts:{...counts},compartment_ids:['c'],exchange_prefix_count:2,active_objective:{id:'obj',direction:'maximize',terms:[{sbml_reaction_id:'R_test',coefficient:1}]},errors:[],warnings:[],passed:true},
    cobrapy:{status:'loaded',cobra_version:'test',model_id:'test_model',counts:{...counts},exchange_count:1,objective_direction:'max',objective_terms:{test:1},solver_interface:'test',optimization_executed:false}};
}
function reference() {
  return {passed:true,numpy_version:'test',scope:'Array integrity only',models:Object.fromEntries(api.models.map(m=>[m,{passed:true,errors:[],files:Object.fromEntries(api.suffixes.map((s,i)=>[s,{filename:`${m}_${s}.npy`,sha256,shape:i<2?[2,3]:i===2?[2]:[3],dtype:i<2?'float64':'<U5'}]))}]))};
}
test('accepts model-only report and distinguishes exchange counts',()=>{const r=api.parseReport(JSON.stringify(report()));assert.equal(r.sbml.exchange_prefix_count,2);assert.equal(r.cobrapy.exchange_count,1);});
test('accepts full reference report',()=>{const r=report();r.reference_data=reference();assert.equal(api.validateReport(r).reference_data.passed,true);});
test('accepts static-only report without implying model loaded',()=>{const r=report();r.status='static_checks_passed';r.cobrapy={status:'skipped_by_request'};assert.equal(api.validateReport(r).cobrapy.status,'skipped_by_request');});
test('accepts failed inspection report with missing model metadata',()=>{const r=report();delete r.sbml;delete r.cobrapy;r.status='failed';r.errors=['File not found'];assert.equal(api.validateReport(r).status,'failed');});
test('accepts failed reference report with absent array metadata',()=>{const r=report();r.reference_data=reference();const m=r.reference_data.models.iJR904;delete m.files.fitness;m.passed=false;m.errors=['Missing file'];r.reference_data.passed=false;r.status='failed';assert.equal(api.validateReport(r).status,'failed');});
test('rejects invalid JSON, non-object, wrong schema and oversized input',()=>{for(const v of ['{','null','[]',JSON.stringify({...report(),schema_version:2}),' '.repeat(api.MAX_BYTES+1)]) assert.throws(()=>api.parseReport(v));});
test('rejects missing or malformed model fields',()=>{const r=report();r.sbml.sha256='not a hash';assert.throws(()=>api.validateReport(r),/SBML metadata/);});
test('rejects contradictory successful report and mismatched counts',()=>{const a=report();a.errors=['error'];assert.throws(()=>api.validateReport(a),/contradictory overall/);const b=report();b.cobrapy.counts.reactions++;assert.throws(()=>api.validateReport(b),/counts or model IDs/);});
test('rejects invalid reference array dimensions and contradictory statuses',()=>{const a=report();a.reference_data=reference();a.reference_data.models.iJR904.files.fitness.shape=[3,3];assert.throws(()=>api.validateReport(a),/dataset success/);const b=report();b.reference_data=reference();b.reference_data.passed=false;assert.throws(()=>api.validateReport(b),/reference status/);});
test('rejects simulation reports or incorrect optimization flags',()=>{const r=report();r.optimization_executed=true;assert.throws(()=>api.validateReport(r),/inspection-only/);});
test('new script tags are ordered and IDs are unique',()=>{const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);assert.equal(new Set(ids).size,ids.length);assert.ok(html.indexOf('src/machine-selector.js')<html.indexOf('gem-report.js'));assert.ok(html.indexOf('gem-report.js')<html.indexOf('gem-ui.js'));});
test('GEM panel is scoped to GEM category and state survives machine switching',()=>{const ids=['idot-workspace','ot2r-workspace','machine-idot','machine-ot2r','load-demo','ot2r-experiment','ot2r-experiment-name','ot2r-experiment-description','gem-workspace'];const e=Object.fromEntries(ids.map(id=>[id,{hidden:false,value:'',setAttribute(){},classList:{toggle(){}},events:{},addEventListener(k,f){this.events[k]=f;}}]));e['ot2r-experiment'].value='gem';vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/machine-selector.js'),'utf8'),{document:{getElementById:id=>e[id]}});assert.equal(e['gem-workspace'].hidden,false);e['ot2r-experiment'].value='gradient';e['ot2r-experiment'].events.change();assert.equal(e['gem-workspace'].hidden,true);e['machine-idot'].events.click();e['machine-ot2r'].events.click();assert.equal(e['gem-workspace'].hidden,true);e['ot2r-experiment'].value='gem';e['ot2r-experiment'].events.change();assert.equal(e['gem-workspace'].hidden,false);});
