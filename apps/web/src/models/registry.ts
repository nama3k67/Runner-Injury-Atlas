import type { Simulation } from '@atlas/content-schema';
import { achillesPull } from './achillesPull';
import { itbCompression } from './itbCompression';
import { pfCompression } from './pfCompression';
import type { SimModel } from './types';

type ModelName = Simulation['model'];

/**
 * Every simulation model the web app can show (ADR 0017, decision 3). A new model is one
 * more entry; the content schema already rejects a model name that is not in its union,
 * and TypeScript rejects a union member missing here.
 */
export const MODELS: { readonly [K in ModelName]: SimModel<Extract<Simulation, { model: K }>> } = {
  'itb-compression': itbCompression,
  'pf-compression': pfCompression,
  'achilles-pull': achillesPull,
};

/** The model for a simulation. Throws on a name the app does not know (old bundle, new content). */
export function modelFor<S extends Simulation>(sim: S): SimModel<S> {
  // Each entry is typed for its own model; looked up by the simulation's own name, it fits.
  const model = (MODELS as unknown as Readonly<Record<string, SimModel<S> | undefined>>)[sim.model];
  if (!model) throw new Error(`No simulation model "${sim.model}" in apps/web/src/models.`);
  return model;
}
