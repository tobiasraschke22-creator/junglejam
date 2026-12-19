// Gebirge airfields (Bauplan 19 E9 test runways): one strip per team, 200 x 26 m, levelled out of the hills (terrain.js levelAirfields).
// yaw = take-off heading (forward = (-sin yaw, -cos yaw)); the jet of the team waits at the start end (vehicles/jet/places.js).
// Strip A lies in the east valley and starts toward the south-south-west, strip B is its point mirror (the map is point-symmetric).
// Positions found by scanning the hills for the flattest 200 m strip with an open climb-out (about 5 degrees) and no village / flag in the way.
export const AIRFIELDS = [
  { team: 'A', id: 'basis', x: 104, z: -56, yaw: Math.PI - 0.349, len: 200, width: 26 },
  { team: 'B', id: 'basis', x: -104, z: 56, yaw: -0.349, len: 200, width: 26 },
];
