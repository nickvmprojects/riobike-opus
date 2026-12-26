// Every value that shapes the feel. The panel shows the ones with a range.
// key: [default, min, max, step, label, group]
export const TUNING_DEF = {
  steer:        [1.0, 0.4, 2.5, 0.05, 'Steering strength', 'Ride'],
  leanSpeed:    [8, 3, 16, 0.5, 'Lean quickness', 'Ride'],
  grip:         [1.0, 0.4, 1.6, 0.05, 'Grip', 'Ride'],
  topSpeed:     [225, 100, 320, 5, 'Top speed (km/h)', 'Ride'],
  accel:        [9, 4, 20, 0.5, 'Acceleration', 'Ride'],
  brake:        [17, 6, 30, 1, 'Brake strength', 'Ride'],
  slide:        [1.0, 0, 2, 0.05, 'Rear wheel slides', 'Ride'],
  wheelieRise:  [1.0, 0.3, 2.5, 0.05, 'Wheelie lift time (s)', 'Wheelie'],
  wheelieHold:  [2.4, 0.8, 6, 0.1, 'Extra time before tipping (s)', 'Wheelie'],
  climb:        [1.0, 0.4, 1.8, 0.05, 'Wheelie climb height (m)', 'Wheelie'],
  jump:         [1.0, 0.3, 2, 0.05, 'Ramp jump strength', 'Wheelie'],
  recovery:     [4, 0.5, 10, 0.1, 'Balance recovery (s)', 'Balance'],
  toughness:    [1.0, 0.4, 2.5, 0.05, 'Resistance to knocks', 'Balance'],
  crashSpeed:   [6, 2, 15, 0.5, 'Impact speed that crashes (m/s)', 'Crash'],
  flips:        [1.0, 0, 2.5, 0.05, 'Clips that flip you, bike and all', 'Crash'],
  knockout:     [2.8, 0.5, 8, 0.1, 'Knockout throw height (m)', 'Crash'],
  bikeFly:      [1.0, 0, 3, 0.05, 'Loose bike launch', 'Crash'],
  roadDrag:     [1.25, 0.3, 2.5, 0.05, 'How fast sliding riders stop', 'Crash'],
  crashTime:    [5, 2, 8, 0.5, 'Time until you ride again (s)', 'Crash'],
  launch:       [1.0, 0, 3, 0.05, 'Crash launch force', 'Crash'],
  gravity:      [11, 6, 16, 0.5, 'Gravity', 'Crash'],
  trafficEvery: [7, 1.5, 30, 0.5, 'Seconds between vehicles', 'Traffic'],
  oncoming:     [0.5, 0, 1, 0.05, 'Share coming at you', 'Traffic'],
  camDist:      [3.7, 2, 10, 0.1, 'Camera distance', 'Camera'],
  camHeight:    [1.9, 0.8, 5, 0.1, 'Camera height', 'Camera'],
  camFov:       [62, 45, 90, 1, 'Field of view', 'Camera'],
  // Waiting for the stage that uses them, so not shown yet: pitStrength, hitStrength,
  // aggression, catchUp.
};
export const defaultTuning = () => Object.fromEntries(Object.entries(TUNING_DEF).map(([k, v]) => [k, v[0]]));
