import type { Simulation } from '@atlas/content-schema';
import { itbCompression } from './itbCompression';
import type { SimModel } from './types';

type ModelName = Simulation['model'];

/**
 * Every simulation model the web app can show (ADR 0017, decision 3). A new model is one
 * more entry; the content schema already rejects a model name that is not in its union,
 * and TypeScript rejects a union member missing here.
 */
export const MODELS: { readonly [K in ModelName]: SimModel<Extract<Simulation, { model: K }>> } = {
  'itb-compression': itbCompression,
};

/** The model for a simulation. Throws on a name the app does not know (old bundle, new content). */
export function modelFor(sim: Simulation): SimModel {
  const model = (MODELS as Readonly<Record<string, SimModel | undefined>>)[sim.model];
  if (!model) throw new Error(`No simulation model "${sim.model}" in apps/web/src/models.`);
  return model;
}
