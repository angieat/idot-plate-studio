"""Command-line GEM inspection; no simulations, no network requests."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import platform
import sys
from engine.model_inspector import inspect_sbml, inspect_cobrapy
from engine.reference_validator import validate_reference


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model', type=Path, required=True, help='Trusted local SBML file')
    parser.add_argument('--reference-dir', type=Path, help='Optional directory containing the four historical array sets')
    parser.add_argument('--output', type=Path, help='Write JSON report to a new file')
    parser.add_argument('--static-only', action='store_true', help='Skip COBRApy import explicitly')
    args = parser.parse_args(argv)
    report = {'schema_version': 1, 'generated_utc': datetime.now(timezone.utc).isoformat(),
              'python_version': platform.python_version(), 'scientific_validation': 'not_performed',
              'optimization_executed': False, 'errors': []}
    try:
        report['sbml'] = inspect_sbml(args.model)
        if args.static_only:
            report['cobrapy'] = {'status': 'skipped_by_request'}
        elif not report['sbml']['passed']:
            report['cobrapy'] = {'status': 'skipped_due_to_structural_errors'}
        else:
            report['cobrapy'] = inspect_cobrapy(args.model)
            if report['cobrapy']['counts'] != report['sbml']['counts']:
                report['errors'].append('COBRApy and SBML entity counts differ; investigate import semantics')
            if report['cobrapy']['model_id'] != report['sbml']['model_id']:
                report['errors'].append('COBRApy and SBML model IDs differ')
    except Exception as exc:
        report['errors'].append(f'{type(exc).__name__}: {exc}')
    if args.reference_dir is not None:
        try:
            report['reference_data'] = validate_reference(args.reference_dir)
        except Exception as exc:
            report['errors'].append(f'Reference data: {type(exc).__name__}: {exc}')
    ok = (not report['errors'] and report.get('sbml', {}).get('passed', False)
          and report.get('reference_data', {}).get('passed', True)
          and report.get('cobrapy', {}).get('status') in ('loaded', 'skipped_by_request'))
    report['status'] = ('static_checks_passed' if args.static_only else 'inspection_passed') if ok else 'failed'
    content = json.dumps(report, indent=2, allow_nan=False) + '\n'
    if args.output:
        try:
            args.output.parent.mkdir(parents=True, exist_ok=True)
            with args.output.open('x', encoding='utf-8') as out:
                out.write(content)
            print(f"{report['status']}: {args.output}")
        except OSError as exc:
            print(f'Unable to write report: {exc}', file=sys.stderr)
            return 1
    else:
        print(content, end='')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
