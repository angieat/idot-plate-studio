"""Read-only inspection of trusted local SBML Level 3 FBC v2 files."""
from collections import Counter
from hashlib import sha256
import math
from pathlib import Path
import xml.etree.ElementTree as ET

CORE = 'http://www.sbml.org/sbml/level3/version1/core'
FBC = 'http://www.sbml.org/sbml/level3/version1/fbc/version2'
NS = {'s': CORE, 'f': FBC}


def fingerprint(path):
    with Path(path).open('rb') as stream:
        return sha256(stream.read()).hexdigest()


def inspect_sbml(path):
    path = Path(path)
    root = ET.parse(path).getroot()
    if root.tag != f'{{{CORE}}}sbml':
        raise ValueError('Expected SBML Level 3 Version 1 core namespace')
    model = root.find('s:model', NS)
    if model is None:
        raise ValueError('No SBML model element')
    errors = []
    warnings = []
    groups = {
        'reactions': ('s:listOfReactions/s:reaction', 'id'),
        'metabolites': ('s:listOfSpecies/s:species', 'id'),
        'genes': ('f:listOfGeneProducts/f:geneProduct', f'{{{FBC}}}id'),
        'compartments': ('s:listOfCompartments/s:compartment', 'id'),
        'parameters': ('s:listOfParameters/s:parameter', 'id'),
    }
    nodes = {k: model.findall(expr, NS) for k, (expr, _) in groups.items()}
    ids = {}
    for k, (_, attr) in groups.items():
        values = [node.get(attr) for node in nodes[k]]
        if any(not v for v in values):
            errors.append(f'{k}: missing identifier')
        duplicates = sorted(v for v, n in Counter(values).items() if v and n > 1)
        if duplicates:
            errors.append(f'{k}: duplicate identifiers: {duplicates}')
        ids[k] = set(v for v in values if v)
    for k in ('reactions', 'metabolites', 'compartments'):
        if not nodes[k]:
            errors.append(f'{k}: empty collection')
    if not nodes['genes']:
        warnings.append('No FBC gene products present')
    params = {p.get('id'): p.get('value') for p in nodes['parameters']}
    for species in nodes['metabolites']:
        if species.get('compartment') not in ids['compartments']:
            errors.append(f"{species.get('id')}: missing compartment reference")
    for rxn in nodes['reactions']:
        rid = rxn.get('id')
        for section in ('listOfReactants', 'listOfProducts'):
            for ref in rxn.findall(f's:{section}/s:speciesReference', NS):
                if ref.get('species') not in ids['metabolites']:
                    errors.append(f'{rid}: unknown species reference')
        for ref in rxn.findall('.//f:geneProductRef', NS):
            if ref.get(f'{{{FBC}}}geneProduct') not in ids['genes']:
                errors.append(f'{rid}: unknown gene product reference')
        try:
            lo = float(params[rxn.get(f'{{{FBC}}}lowerFluxBound')])
            hi = float(params[rxn.get(f'{{{FBC}}}upperFluxBound')])
            if math.isnan(lo) or math.isnan(hi) or lo > hi or lo == math.inf or hi == -math.inf:
                errors.append(f'{rid}: invalid bounds')
        except (KeyError, TypeError, ValueError):
            errors.append(f'{rid}: unresolved/non-numeric FBC bound')
    obj_list = model.find('f:listOfObjectives', NS)
    active = obj_list.get(f'{{{FBC}}}activeObjective') if obj_list is not None else None
    objectives = [] if obj_list is None else obj_list.findall('f:objective', NS)
    matches = [o for o in objectives if active and o.get(f'{{{FBC}}}id') == active]
    if len(matches) != 1:
        errors.append('Expected one active FBC objective')
    direction = None
    terms = []
    for obj in matches:
        direction = obj.get(f'{{{FBC}}}type')
        if direction not in ('maximize', 'minimize'):
            errors.append('Invalid objective direction')
        for term in obj.findall('f:listOfFluxObjectives/f:fluxObjective', NS):
            rid = term.get(f'{{{FBC}}}reaction')
            if rid not in ids['reactions']:
                errors.append('Objective references unknown reaction')
            try:
                coeff = float(term.get(f'{{{FBC}}}coefficient'))
                if not math.isfinite(coeff):
                    raise ValueError('nonfinite')
                terms.append({'sbml_reaction_id': rid, 'coefficient': coeff})
            except (TypeError, ValueError):
                errors.append('Invalid objective coefficient')
        if not any(t['coefficient'] != 0 for t in terms):
            errors.append('Active objective has no nonzero terms')
    return {
        'filename': path.name, 'sha256': fingerprint(path),
        'model_id': model.get('id'), 'sbml_level': root.get('level'),
        'sbml_version': root.get('version'),
        'counts': {k: len(nodes[k]) for k in ('reactions', 'metabolites', 'genes', 'compartments')},
        'compartment_ids': sorted(ids['compartments']),
        'exchange_prefix_count': sum(r.startswith(('R_EX_', 'EX_')) for r in ids['reactions']),
        'active_objective': {'id': active, 'direction': direction, 'terms': terms},
        'errors': errors, 'warnings': warnings, 'passed': not errors,
    }


def inspect_cobrapy(path):
    """Import through COBRApy, inspect metadata; never optimize or change bounds."""
    import cobra
    from cobra.io import read_sbml_model
    from cobra.util.solver import linear_reaction_coefficients
    model = read_sbml_model(str(Path(path)))
    return {
        'status': 'loaded', 'cobra_version': cobra.__version__,
        'model_id': model.id,
        'counts': {'reactions': len(model.reactions), 'metabolites': len(model.metabolites),
                   'genes': len(model.genes), 'compartments': len(model.compartments)},
        'exchange_count': len(model.exchanges),
        'objective_direction': model.objective.direction,
        'objective_terms': {r.id: float(c) for r, c in linear_reaction_coefficients(model).items()},
        'solver_interface': model.solver.interface.__name__,
        'optimization_executed': False,
    }
