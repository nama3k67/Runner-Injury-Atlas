import type { Simulation } from '@atlas/content-schema';
import type { ComponentType } from 'react';
import { modelFor } from '../models/registry';
import { contactUi } from './ContactDriver';
import { kneeUi } from './KneeDriver';

/** The parts of the page that depend on what drives a simulation (ADR 0021). */
export interface DriverUi<S extends Simulation = Simulation> {
  /** In the side panel, under the narration. */
  Controls: ComponentType<{ sim: S; slug: string }>;
  /** One line over the scene. */
  Readout: ComponentType<{ sim: S }>;
  /** Moves the store on while something plays. Draws nothing. */
  Ticker: ComponentType<{ sim: S }>;
  /** Under the scene. */
  Chart: ComponentType<{ sim: S }>;
}

const DRIVERS = { knee: kneeUi, contact: contactUi };

/** Each entry is typed for its own simulations; looked up by the simulation's own model, it fits. */
export const driverUi = (sim: Simulation): DriverUi =>
  DRIVERS[modelFor(sim).driver] as unknown as DriverUi;
