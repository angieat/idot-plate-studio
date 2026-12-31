/* Independent workspace navigation. Does not modify IDOT experiment state. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const idot = $('idot-workspace');
  const ot2r = $('ot2r-workspace');
  const idotButton = $('machine-idot');
  const ot2rButton = $('machine-ot2r');
  const demo = $('load-demo');
  const experiment = $('ot2r-experiment');
  const experimentName = $('ot2r-experiment-name');
  const experimentDescription = $('ot2r-experiment-description');

  const experiments = {
    gem: ['GEM modeling', 'Model inspection reports are supported; simulation and robot export are not implemented yet.'],
    factorial: ['Factorial experimental design', 'Planned factor and level configuration; not implemented yet.'],
    gradient: ['Concentration gradients', 'Planned concentration-series workspace; not implemented yet.'],
    custom: ['Custom experimental design', 'Planned custom configuration workspace; not implemented yet.']
  };

  function setMachine(machine) {
    const isIDot = machine === 'idot';
    idot.hidden = !isIDot;
    ot2r.hidden = isIDot;
    demo.hidden = !isIDot;
    idotButton.setAttribute('aria-pressed', String(isIDot));
    ot2rButton.setAttribute('aria-pressed', String(!isIDot));
    idotButton.classList.toggle('primary', isIDot);
    idotButton.classList.toggle('ghost', !isIDot);
    ot2rButton.classList.toggle('primary', !isIDot);
    ot2rButton.classList.toggle('ghost', isIDot);
  }

  function updateExperiment() {
    const selected = experiments[experiment.value];
    if (!selected) return;
    experimentName.textContent = selected[0];
    experimentDescription.textContent = ' — ' + selected[1];
    const gemWorkspace = $('gem-workspace');
    if (gemWorkspace) gemWorkspace.hidden = experiment.value !== 'gem';
  }

  idotButton.addEventListener('click', () => setMachine('idot'));
  ot2rButton.addEventListener('click', () => setMachine('ot2r'));
  experiment.addEventListener('change', updateExperiment);
  setMachine('idot');
  updateExperiment();
})();
