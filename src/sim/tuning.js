// Every value that shapes the feel. The panel shows the ones with a range.
// key: [default, min, max, step, label, group]
export const TUNING_DEF = {
  steer:        [1.0, 0.4, 2, 0.05, 'Steering strength', 'Ride'],
  leanSpeed:    [8, 3, 16, 0.5, 'Lean quickness', 'Ride'],
  grip:         [1.0, 0.4, 1.6, 0.05, 'Grip', 'Ride'],
  topSpeed:     [140, 80, 220, 5, 'Top speed (km/h)', 'Ride'],
  accel:        [10, 4, 20, 0.5, 'Acceleration', 'Ride'],
  brake:        [13, 5, 25, 1, 'Brake strength', 'Ride'],
  wheelieRise:  [1.0, 0.3, 2.5, 0.05, 'Wheelie lift time (s)', 'Wheelie'],
  wheelieHold:  [2.4, 0.8, 6, 0.1, 'Extra time before tipping (s)', 'Wheelie'],
  climb:        [1.0, 0.4, 1.8, 0.05, 'Wheelie climb height (m)', 'Wheelie'],
  jump:         [1.0, 0.3, 2, 0.05, 'Ramp jump strength', 'Wheelie'],
  recovery:     [1.5, 0.5, 4, 0.1, 'Balance recovery (s)', 'Balance'],
  toughness:    [1.0, 0.4, 2.5, 0.05, 'Resistance to knocks', 'Balance'],
  crashSpeed:   [5, 2, 12, 0.5, 'Impact speed that crashes (m/s)', 'Crash'],
  launch:       [1.0, 0, 3, 0.05, 'Crash launch force', 'Crash'],
  gravity:      [11, 6, 16, 0.5, 'Gravity', 'Crash'],
  camDist:      [5.4, 3, 10, 0.1, 'Camera distance', 'Camera'],
  camHeight:    [2.3, 1, 5, 0.1, 'Camera height', 'Camera'],
  camFov:       [66, 50, 90, 1, 'Field of view', 'Camera'],
  // Waiting for the stage that uses them, so not shown yet: pitStrength, hitStrength,
  // trafficDensity, aggression, catchUp.
};
export const defaultTuning = () => Object.fromEntries(Object.entries(TUNING_DEF).map(([k, v]) => [k, v[0]]));
