// Every experiment, in definition order. The model groups are separate modules so the lab page
// can load only the group of the experiment it shows (see groups.js); tools, tests and the
// validators use this full list.
import { baseModules } from './base.js';
import { extraModules } from './extra.js';
import { referenceModules } from './reference.js';
import { commsModules } from './research/comms.js';
import { estimationModules } from './research/estimation.js';

export const GROUP_BUILDERS = {
  base: baseModules,
  extra: extraModules,
  reference: referenceModules,
  comms: commsModules,
  estimation: estimationModules
};
export const makeModules = tr => Object.values(GROUP_BUILDERS).flatMap(build => build(tr));
