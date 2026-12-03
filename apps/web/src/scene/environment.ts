import { PointLight } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// The model's look was tuned in v0.3 on three r160. Two r187 changes brighten the same room
// and wash the model out (#152); this file undoes both.

/**
 * The room the reflections come from. r160 lit its point light at 5 when `RoomEnvironment`
 * got no renderer, as v0.3 called it; r187 always uses 900.
 */
export function roomEnvironment(): RoomEnvironment {
  const room = new RoomEnvironment();
  room.traverse((o) => {
    if (o instanceof PointLight) o.intensity = 5;
  });
  return room;
}

/**
 * r187's PMREMGenerator filters with GGX sampling instead of r160's Gaussian blur, so the
 * same room reflects about twice as bright off rough surfaces. Matched by eye and by mean
 * pixel colour against v0.3 on the lateral view; a scale cannot match every roughness, so
 * gluteus maximus stays slightly lighter than in v0.3.
 */
export const ENVIRONMENT_INTENSITY = 0.45;
