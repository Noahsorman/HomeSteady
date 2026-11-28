import type { Lang } from '../i18n/index.js';
import type { TaskRecurrence } from '../domain/types.js';

/**
 * Recommended upkeep for a Swedish house. Shown as suggestions on the Upkeep page; tapping one opens the
 * task form filled in, and the user picks the due date. Text is saved in the language in use at the time.
 */
export interface UpkeepSuggestion {
  id: string;
  recurrence: TaskRecurrence;
  en: { title: string; category: string };
  sv: { title: string; category: string };
}

const s = (
  id: string,
  recurrence: TaskRecurrence,
  en: [title: string, category: string],
  sv: [title: string, category: string],
): UpkeepSuggestion => ({
  id,
  recurrence,
  en: { title: en[0], category: en[1] },
  sv: { title: sv[0], category: sv[1] },
});

export const UPKEEP_SUGGESTIONS: UpkeepSuggestion[] = [
  // Safety
  s('smoke-test', 'monthly', ['Test smoke alarms', 'Safety'], ['Testa brandvarnarna', 'Säkerhet']),
  s('smoke-replace', 'every10y', ['Replace smoke alarms', 'Safety'], ['Byt brandvarnare', 'Säkerhet']),
  s('extinguisher', 'yearly', ['Check the fire extinguisher and fire blanket', 'Safety'], ['Kontrollera brandsläckare och brandfilt', 'Säkerhet']),

  // Electrical
  s('rcd', 'halfYearly', ['Test the residual current device', 'Electrical'], ['Testa jordfelsbrytaren', 'El']),
  s('old-electrical', 'every10y', ['Inspect older electrical installation', 'Electrical'], ['Besiktiga äldre elinstallation', 'El']),

  // Plumbing
  s('heater-valve', 'halfYearly', ['Exercise the water heater safety valve', 'Plumbing'], ['Motionera varmvattenberedarens säkerhetsventil', 'VVS']),
  s('floor-drains', 'halfYearly', ['Clean floor drains', 'Plumbing'], ['Rensa golvbrunnar', 'VVS']),
  s('shower-drains', 'quarterly', ['Clean shower and bathtub drains', 'Plumbing'], ['Rensa avlopp i dusch och badkar', 'VVS']),
  s('leaks', 'yearly', ['Check for leaks under sink and appliances', 'Plumbing'], ['Leta läckor under diskbänk och vitvaror', 'VVS']),
  s('wet-room-joints', 'yearly', ['Check silicone joints in wet rooms', 'Plumbing'], ['Kontrollera silikonfogar i våtrum', 'VVS']),
  s('outdoor-taps', 'yearly', ['Shut off and drain outdoor taps before winter', 'Plumbing'], ['Stäng av och töm utekranar inför vintern', 'VVS']),

  // Roof
  s('gutters', 'yearly', ['Clean gutters and downpipes', 'Roof'], ['Rensa hängrännor och stuprör', 'Tak']),
  s('roof', 'yearly', ['Inspect the roof', 'Roof'], ['Inspektera taket', 'Tak']),
  s('felt-roof', 'yearly', ['Check the felt roof', 'Roof'], ['Kontrollera papptaket', 'Tak']),
  s('attic', 'yearly', ['Check the attic for moisture and pests', 'Roof'], ['Kontrollera vinden efter fukt och skadedjur', 'Tak']),

  // Facade
  s('windows', 'yearly', ['Check and maintain windows', 'Facade'], ['Kontrollera och underhåll fönster', 'Fasad']),
  s('brick-wash', 'every5y', ['Wash the brick facade', 'Facade'], ['Tvätta tegelfasaden', 'Fasad']),
  s('brick-joints', 'every2y', ['Check brick joints', 'Facade'], ['Kontrollera fogarna i teglet', 'Fasad']),
  s('locks', 'yearly', ['Lubricate locks, hinges and window fittings', 'Facade'], ['Smörj lås, gångjärn och fönsterbeslag', 'Fasad']),

  // Foundation
  s('drainage', 'every5y', ['Check the drainage', 'Foundation'], ['Kontrollera dräneringen', 'Grund']),
  s('basement-moisture', 'yearly', ['Check moisture in the basement', 'Foundation'], ['Kontrollera fukt i källaren', 'Grund']),

  // Indoor air and ventilation
  s('radon', 'every10y', ['Measure radon', 'Indoor air'], ['Mät radon', 'Inomhusluft']),
  s('vent-ducts', 'yearly', ['Check natural ventilation ducts and air inlets', 'Ventilation'], ['Kontrollera självdragskanaler och tilluftsdon', 'Ventilation']),
  s('extract-vents', 'yearly', ['Clean extract air vents', 'Ventilation'], ['Rengör frånluftsdonen', 'Ventilation']),
  s('hood-filter', 'quarterly', ['Clean the range hood filter', 'Ventilation'], ['Rengör köksfläktens filter', 'Ventilation']),

  // Fireplace
  s('sweep', 'yearly', ['Sweep fireplace/stove', 'Fireplace'], ['Sota eldstaden', 'Eldstad']),
  s('fire-inspection', 'every6y', ['Fire safety inspection', 'Fireplace'], ['Brandskyddskontroll', 'Eldstad']),

  // Heating
  s('heat-pump-check', 'yearly', ['Check pressure and filter on the ground source heat pump', 'Heating'], ['Kontrollera tryck och filter på bergvärmepumpen', 'Värme']),
  s('heat-pump-service', 'every3y', ['Heat pump service', 'Heating'], ['Service av värmepumpen', 'Värme']),
  s('radiators', 'yearly', ['Bleed the radiators', 'Heating'], ['Lufta elementen', 'Värme']),

  // Appliances
  s('dishwasher', 'monthly', ['Clean the dishwasher filter', 'Appliances'], ['Rengör diskmaskinens filter', 'Vitvaror']),
  s('washer', 'quarterly', ['Clean the washing machine filter and run a hot wash', 'Appliances'], ['Rengör tvättmaskinens filter och kör ett varmt program', 'Vitvaror']),
  s('dryer', 'quarterly', ['Clean the tumble dryer condenser', 'Appliances'], ['Rengör torktumlarens kondensor', 'Vitvaror']),
  s('freezer', 'yearly', ['Defrost the freezer and vacuum behind the fridge', 'Appliances'], ['Frosta av frysen och dammsug bakom kylen', 'Vitvaror']),

  // Garden
  s('mower', 'yearly', ['Service the lawnmower', 'Garden'], ['Serva gräsklipparen', 'Trädgård']),
  s('decking', 'every2y', ['Oil the wooden decking', 'Garden'], ['Olja trädäcket', 'Trädgård']),
];

/** Suggestions not already on the task list, matched on title in either language. */
export function openSuggestions(existingTitles: string[]): UpkeepSuggestion[] {
  const taken = new Set(existingTitles.map((title) => title.trim().toLowerCase()));
  return UPKEEP_SUGGESTIONS.filter(
    (item) => !taken.has(item.en.title.toLowerCase()) && !taken.has(item.sv.title.toLowerCase()),
  );
}

export function suggestionText(item: UpkeepSuggestion, lang: Lang): { title: string; category: string } {
  return item[lang];
}
