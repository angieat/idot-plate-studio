# GEM Model Inspector interface (Phase 2B)

The OT2R → Genome-scale metabolic modeling category now displays version 1 JSON reports produced by `analysis/gem/inspect_model.py`. It does not run COBRApy in the browser, calculate growth, modify the model, or export robot instructions. File selection is local and the report is held only in page memory. Refreshing or clearing the page discards it.

## Usage

1. Run the existing Python inspector in your GEM virtual environment. Use a new report output path if necessary; the inspector refuses to overwrite existing reports.
2. Open `index.html` locally, select Opentrons OT2R and GEM, and choose `model-inspection.json` or `full-inspection.json` in the GEM Model Inspector.
3. Review the reported checks, model counts, objectives, fingerprints, solver metadata, reference shapes and errors. Static-only reports and failed reports are visibly distinguished from successful COBRApy imports. Invalid JSON and incompatible or inconsistent version 1 reports are rejected; previous results are cleared.
4. Click Clear report to remove the currently displayed information. Switching machine/category preserves the imported report during the page session.

A report is not independently authenticated by the browser. It displays the Python-reported status and SHA-256 values, not a new validation of the original files. Reference integrity is not biological accuracy. Exchange-prefixed IDs and COBRApy-classified exchanges are separate counts. The file size limit is 2 MiB. No model, research data or report is included in this update.

## Local verification before commit

From the repository root:

```sh
node --test tests/*.test.js
python -m unittest discover -s analysis/gem/tests -v
node scripts/build-standalone.js
node scripts/build-standalone.js --check
open index.html
open dist/I.DOT_Plate_Studio_v3_2_3_for_Mac.html
```

On both HTML versions: switch to OT2R/GEM, import the full report, switch categories and machines, return to GEM, then clear the report. Try malformed JSON and a model-only report. Verify IDOT still behaves as before. Commit the regenerated distribution along with the source changes. Keep model files, reports, reference arrays and the Python environment ignored.
