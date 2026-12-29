import type { Simulation } from '@atlas/content-schema';
import type { ComponentType } from 'react';
import { modelFor } from '../models/registry';
import type { SimModel } from '../models/types';
import { kneeUi } from './KneeDriver';

/** The parts of the page that depend on what drives a simulation (ADR 0021). */
export interface DriverUi {
  /** In the side panel, under the narration. */
  Controls: ComponentType<{ sim: Simulation; slug: string }>;
  /** One line over the scene. */
  Readout: ComponentType<{ sim: Simulation }>;
  /** Moves the store on while something plays. Draws nothing. */
  Ticker: ComponentType<{ sim: Simulation }>;
  /** Under the scene. */
  Chart: ComponentType<{ sim: Simulation }>;
}

const DRIVERS: Readonly<Record<SimModel['driver'], DriverUi>> = { knee: kneeUi };

export const driverUi = (sim: Simulation): DriverUi => DRIVERS[modelFor(sim).driver];
