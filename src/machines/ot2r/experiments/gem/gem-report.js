/* Version 1 inspection report contract; no model execution or network access. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PlateGemReport = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const MAX_BYTES = 2 * 1024 * 1024;
  const countKeys = ['reactions', 'metabolites', 'genes', 'compartments'];
  const models = ['iJR904', 'iAF1260', 'iJO1366', 'iML1515'];
  const suffixes = ['fitness', 'fitness_sim', 'names_genes', 'names_carbon_model', 'names_carbon_experiment'];
  const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const str = v => typeof v === 'string' && v.trim().length > 0;
  const num = v => Number.isSafeInteger(v) && v >= 0;
  const bool = v => typeof v === 'boolean';
  const strings = v => Array.isArray(v) && v.every(x => typeof x === 'string');
  const hash = v => typeof v === 'string' && /^[a-f0-9]{64}$/i.test(v);
  const counts = v => obj(v) && countKeys.every(k => num(v[k]));
  const fail = msg => { throw new Error(msg); };
  function requireThat(condition, message) { if (!condition) fail('Invalid inspection report: ' + message); }
  function validateReport(r) {
    requireThat(obj(r), 'expected a JSON object.');
    requireThat(r.schema_version === 1, 'unsupported schema version (expected 1).');
    requireThat(str(r.generated_utc) && Number.isFinite(Date.parse(r.generated_utc)) && str(r.python_version), 'missing generation metadata.');
    requireThat(r.scientific_validation === 'not_performed' && r.optimization_executed === false, 'not a Phase 2A inspection-only report.');
    requireThat(strings(r.errors) && ['inspection_passed','static_checks_passed','failed'].includes(r.status), 'invalid report status or errors.');
    const success = r.status !== 'failed';
    const s = r.sbml, c = r.cobrapy, d = r.reference_data;
    if (s !== undefined) {
      requireThat(obj(s) && str(s.filename) && hash(s.sha256) && counts(s.counts) && strings(s.errors) && strings(s.warnings) && bool(s.passed), 'invalid SBML metadata.');
      requireThat((str(s.model_id) || (!s.passed && s.model_id === null)) && (str(s.sbml_level) || (!s.passed && s.sbml_level === null)) && (str(s.sbml_version) || (!s.passed && s.sbml_version === null)), 'invalid SBML identity.');
      requireThat(strings(s.compartment_ids) && s.compartment_ids.length === s.counts.compartments && num(s.exchange_prefix_count) && s.exchange_prefix_count <= s.counts.reactions, 'invalid SBML counts.');
      const a = s.active_objective;
      requireThat(obj(a) && (str(a.id) || (!s.passed && a.id === null)) && (['maximize','minimize'].includes(a.direction) || !s.passed) && Array.isArray(a.terms) && a.terms.every(t => obj(t) && (str(t.sbml_reaction_id) || (!s.passed && t.sbml_reaction_id === null)) && Number.isFinite(t.coefficient)), 'invalid SBML objective.');
      requireThat(!s.passed || (s.errors.length === 0 && a.terms.some(t => t.coefficient !== 0)), 'contradictory SBML success.');
    }
    if (c !== undefined) {
      requireThat(obj(c) && ['loaded','skipped_by_request','skipped_due_to_structural_errors'].includes(c.status), 'invalid COBRApy status.');
      if (c.status === 'loaded') {
        requireThat(str(c.cobra_version) && str(c.model_id) && counts(c.counts) && num(c.exchange_count) && c.exchange_count <= c.counts.reactions && ['max','min'].includes(c.objective_direction) && obj(c.objective_terms) && Object.values(c.objective_terms).every(Number.isFinite) && str(c.solver_interface) && c.optimization_executed === false, 'invalid COBRApy metadata.');
      }
    }
    if (d !== undefined) {
      requireThat(obj(d) && bool(d.passed) && str(d.numpy_version) && str(d.scope) && obj(d.models), 'invalid reference data section.');
      for (const name of models) {
        const m = d.models[name];
        requireThat(obj(m) && bool(m.passed) && strings(m.errors) && obj(m.files), 'invalid dataset ' + name + '.');
        for (const key of suffixes) {
          const f = m.files[key];
          if (f === undefined && !m.passed) continue;
          requireThat(obj(f) && str(f.filename) && hash(f.sha256) && str(f.dtype) && Array.isArray(f.shape) && f.shape.every(num), 'invalid file metadata for ' + name + '/' + key + '.');
        }
        if (m.passed) {
          const f = m.files, a = f.fitness.shape, b = f.fitness_sim.shape;
          requireThat(m.errors.length === 0 && a.length === 2 && b.length === 2 && a[0] > 0 && a[1] > 0 && a.every((n,i) => n === b[i]) && ['names_genes','names_carbon_model','names_carbon_experiment'].every((k,i) => f[k].shape.length === 1 && f[k].shape[0] === a[i === 0 ? 0 : 1]), 'contradictory dataset success for ' + name + '.');
        }
      }
      requireThat(d.passed === models.every(k => d.models[k].passed), 'contradictory reference status.');
    }
    if (success) {
      requireThat(r.errors.length === 0 && s && s.passed && c && (!d || d.passed), 'contradictory overall success.');
      requireThat(r.status === 'inspection_passed' ? c.status === 'loaded' : c.status === 'skipped_by_request', 'overall status does not match COBRApy status.');
      if (c.status === 'loaded') requireThat(c.model_id === s.model_id && countKeys.every(k => c.counts[k] === s.counts[k]), 'SBML and COBRApy entity counts or model IDs differ.');
    }
    return r;
  }
  function parseReport(text) {
    requireThat(typeof text === 'string' && text.length <= MAX_BYTES, 'file too large or not text (2 MiB maximum).');
    let r;
    try { r = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { fail('Invalid JSON. Choose an inspection report generated by the Python inspector.'); }
    return validateReport(r);
  }
  return { MAX_BYTES, countKeys, models, suffixes, validateReport, parseReport };
});
