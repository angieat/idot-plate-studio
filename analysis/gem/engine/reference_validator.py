"""Validate archived arrays without fitting or interpreting predictions."""
from pathlib import Path
from .model_inspector import fingerprint

MODELS = ('iJR904', 'iAF1260', 'iJO1366', 'iML1515')
SUFFIXES = ('fitness', 'fitness_sim', 'names_genes', 'names_carbon_model', 'names_carbon_experiment')


def validate_reference(directory):
    import numpy as np
    directory = Path(directory)
    reports = {}
    for model in MODELS:
        errors = []
        arrays = {}
        files = {}
        for suffix in SUFFIXES:
            path = directory / f'{model}_{suffix}.npy'
            try:
                a = np.load(path, allow_pickle=False)
                arrays[suffix] = a
                files[suffix] = {'filename': path.name, 'sha256': fingerprint(path),
                                 'shape': list(a.shape), 'dtype': str(a.dtype)}
            except (OSError, ValueError, EOFError) as exc:
                errors.append(f'{path.name}: {exc}')
        for key in ('fitness', 'fitness_sim'):
            if key in arrays:
                a = arrays[key]
                if a.ndim != 2 or a.dtype.kind not in 'iuf' or not np.isfinite(a).all():
                    errors.append(f'{key}: expected finite numeric matrix')
        for key in SUFFIXES[2:]:
            if key in arrays:
                a = arrays[key]
                if a.ndim != 1 or a.dtype.kind not in 'US':
                    errors.append(f'{key}: expected one-dimensional string array')
                else:
                    strings = [str(x) for x in a.astype(str)]
                    if not strings or any(not s.strip() for s in strings) or len(set(strings)) != len(strings):
                        errors.append(f'{key}: empty or duplicate identifier')
        if all(k in arrays for k in SUFFIXES):
            g, c, e = (arrays[k] for k in SUFFIXES[2:])
            if g.ndim == c.ndim == e.ndim == 1:
                expected = (g.size, c.size)
                if e.size != c.size or any(arrays[k].shape != expected for k in SUFFIXES[:2]):
                    errors.append('Matrix dimensions do not match identifier arrays')
        reports[model] = {'passed': not errors, 'errors': errors, 'files': files}
    return {'passed': all(x['passed'] for x in reports.values()), 'numpy_version': np.__version__,
            'models': reports, 'scope': 'Array integrity only; provenance and scientific accuracy not established'}
