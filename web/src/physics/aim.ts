export const STONES = 7, GRAVITY = 9.81;
/** Flat river stones, wide at the bottom of the tower. */
export const stoneSize = (level: number) => ({ radius: .205 - level * .017, height: .062 });
export const stoneY = (level: number) => stoneSize(0).height * (level + .5);
export const TOWER_HEIGHT = STONES * .062, BALL_RADIUS = .11;
/** Weights and grip, tuned by the unit test: a true hit scatters four or five stones about a metre and a half. */
export const FEEL = { speed: 9, stoneMass: .3, stoneFriction: .5, stoneDamping: .5, stoneSpin: 1.4, ballMass: 1, ballBounce: .35, ballFriction: .7, ballDamping: .35 };

/** Velocity that carries a ball `distance` metres forward and `rise` metres up at the given ground speed. */
export function lob(distance: number, rise: number, speed: number) { const time = distance / speed; return { time, up: rise / time + GRAVITY * time / 2 }; }
/** How far sideways a throw at `angle` passes the tower. */
export const missBy = (distance: number, angle: number) => Math.abs(Math.sin(angle)) * distance;
/** True when a throw at this angle hits the tower squarely enough to bring it down. */
export const onTarget = (distance: number, angle: number) => missBy(distance, angle) < .165;
/** A stone counts as knocked out once it slides or drops off the pile. */
export const isOut = (dx: number, dz: number) => Math.hypot(dx, dz) > .24;
