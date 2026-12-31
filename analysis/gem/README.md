# GEM model inspection — Phase 2A

Read-only local model loading and structural inspection for the future OT2R GEM workspace. This package does not modify models, execute optimization, change media, design experiments or generate robot protocols. It does not alter the existing IDOT or standalone browser build.

## Setup (macOS, from repository root)

Use Python 3.11 or 3.12 if available; this is a proposed application environment, not the historical Conda environment. Install into a dedicated virtual environment:

```sh
python3 -m venv analysis/gem/.venv
source analysis/gem/.venv/bin/activate
python -m pip install -r analysis/gem/requirements.txt
python -m unittest discover -s analysis/gem/tests -v
```

The dependency selection is provisional. Record `python -m pip freeze` locally after a successful installation; a fully locked, cross-platform environment has not yet been tested.

## Local resources

Create `analysis/gem/models`, `analysis/gem/reference_data`, and `analysis/gem/reports`. Copy your trusted, local corrected XML file into `models/`. Optionally copy the 20 historical arrays (five per model) into `reference_data/`. The package does not redistribute those resources, and its nested `.gitignore` keeps them out of normal Git staging. Do not publish them until permissions and provenance are confirmed. Do not use `git add -f` for these paths.

## Inspect

```sh
python analysis/gem/inspect_model.py \
  --model analysis/gem/models/iML1515_model_adjusted_all_corrections.xml \
  --output analysis/gem/reports/model-inspection.json
```

Add `--reference-dir analysis/gem/reference_data` to check the four archived dataset groups. Use `--static-only` for explicit XML and optional array inspection without COBRApy import; it is not a substitute for COBRApy loading. NumPy is required for array inspection and tests. Use a new output filename for each report; existing reports are never overwritten. Without `--output`, JSON is printed to stdout. Exit 0 indicates the requested inspection passed; exit 1 indicates failure. A JSON report records model fingerprint, counts, objective metadata, versions, errors, and check status. Only trusted local files are supported. The static XML check targets SBML L3V1 FBC v2 with explicit parameter bounds; it is not a general SBML schema validator.

The reference checks validate 20 arrays for readable non-pickled numeric and string data, finite values, unique identifiers and matching dimensions. They do not validate `num_genes.npy`, historical CSV alignment, experimental provenance, cross-model correspondence, or biological prediction accuracy.

## Status

Static checks and unit tests were executed on the delivered code. Live COBRApy import could not be tested in the delivery environment because COBRApy and libSBML were unavailable. Do not infer solver feasibility, biological accuracy or compatibility with the historical environment from a passing structural report.
