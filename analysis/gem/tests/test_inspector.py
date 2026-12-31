import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from engine.model_inspector import inspect_sbml, fingerprint
from engine.reference_validator import validate_reference, MODELS
import numpy as np

# Minimal synthetic XML for structural unit tests, not a biological model.
FIXTURE = '''<sbml xmlns="http://www.sbml.org/sbml/level3/version1/core"
 xmlns:fbc="http://www.sbml.org/sbml/level3/version1/fbc/version2" level="3" version="1" fbc:required="false">
 <model id="fixture" fbc:strict="true">
 <listOfCompartments><compartment id="c" constant="true"/></listOfCompartments>
 <listOfSpecies><species id="M_a_c" compartment="c" boundaryCondition="false" constant="false" hasOnlySubstanceUnits="false"/></listOfSpecies>
 <listOfParameters><parameter id="lo" value="0" constant="true"/><parameter id="hi" value="1" constant="true"/></listOfParameters>
 <listOfReactions><reaction id="R_test" reversible="false" fast="false" fbc:lowerFluxBound="lo" fbc:upperFluxBound="hi"><listOfReactants><speciesReference species="M_a_c" stoichiometry="1" constant="true"/></listOfReactants></reaction></listOfReactions>
 <fbc:listOfObjectives fbc:activeObjective="obj"><fbc:objective fbc:id="obj" fbc:type="maximize"><fbc:listOfFluxObjectives><fbc:fluxObjective fbc:reaction="R_test" fbc:coefficient="1"/></fbc:listOfFluxObjectives></fbc:objective></fbc:listOfObjectives>
 </model></sbml>'''

class InspectorTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        self.path = self.directory / 'fixture.xml'
        self.path.write_text(FIXTURE)

    def test_valid_structure_and_hash(self):
        r = inspect_sbml(self.path)
        self.assertTrue(r['passed'], r['errors'])
        self.assertEqual(r['counts']['reactions'], 1)
        self.assertEqual(r['sha256'], fingerprint(self.path))
        self.assertEqual(len(r['sha256']), 64)

    def test_unknown_species(self):
        self.path.write_text(FIXTURE.replace('species="M_a_c"', 'species="missing"'))
        self.assertFalse(inspect_sbml(self.path)['passed'])

    def test_invalid_bounds(self):
        self.path.write_text(FIXTURE.replace('id="lo" value="0"', 'id="lo" value="2"'))
        self.assertFalse(inspect_sbml(self.path)['passed'])

    def test_unknown_objective(self):
        self.path.write_text(FIXTURE.replace('fbc:reaction="R_test"', 'fbc:reaction="missing"'))
        self.assertFalse(inspect_sbml(self.path)['passed'])

    def test_malformed_xml(self):
        self.path.write_text('<sbml>')
        with self.assertRaises(ET.ParseError):
            inspect_sbml(self.path)

    def test_cli_static_report_and_no_overwrite(self):
        output = self.directory / 'result.json'
        cmd = [sys.executable, str(ROOT / 'inspect_model.py'), '--model', str(self.path), '--static-only', '--output', str(output)]
        self.assertEqual(subprocess.run(cmd, capture_output=True).returncode, 0)
        r = json.loads(output.read_text())
        self.assertEqual(r['status'], 'static_checks_passed')
        self.assertFalse(r['optimization_executed'])
        self.assertEqual(subprocess.run(cmd, capture_output=True).returncode, 1)

    def test_cli_invalid_input(self):
        p = subprocess.run([sys.executable, str(ROOT / 'inspect_model.py'), '--model', str(self.directory / 'missing.xml'), '--static-only'], capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertEqual(json.loads(p.stdout)['status'], 'failed')

    def make_arrays(self):
        for model in MODELS:
            for suffix, data in {'fitness': [[1., 2.]], 'fitness_sim': [[0., 1.]], 'names_genes': ['g1'], 'names_carbon_model': ['a', 'b'], 'names_carbon_experiment': ['e1', 'e2']}.items():
                np.save(self.directory / f'{model}_{suffix}.npy', data)

    def test_reference_valid(self):
        self.make_arrays()
        self.assertTrue(validate_reference(self.directory)['passed'])

    def test_reference_bad_shape(self):
        self.make_arrays()
        np.save(self.directory / 'iML1515_fitness.npy', [[1.]])
        self.assertFalse(validate_reference(self.directory)['passed'])

    def test_reference_duplicate_ids(self):
        self.make_arrays()
        np.save(self.directory / 'iML1515_names_carbon_model.npy', ['a', 'a'])
        self.assertFalse(validate_reference(self.directory)['passed'])

    def test_reference_missing_file(self):
        self.make_arrays()
        (self.directory / 'iML1515_fitness.npy').unlink()
        self.assertFalse(validate_reference(self.directory)['passed'])

if __name__ == '__main__':
    unittest.main()
