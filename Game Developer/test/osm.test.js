import { describe, expect, it } from 'vitest';
import { projector, bboxOf, classifyRoad, classifyBuilding, classifyArea, assembleRings, processOsm, overpassQuery, distPointSeg, landmarkOf, addressOf, onewayOf } from '../tools/osm.mjs';

const cfg = { id: 'test', name: 'Testby', country: 'Sweden', center: [60, 17], radius: 500 };

describe('the projection', () => {
  it('turns degrees into metres, east and south', () => {
    const p = projector([60, 17]);
    const [x, z] = p.toLocal(60.001, 17.001);
    // At 60° north a degree of longitude is about 55.7 km, a degree of latitude about 110.6 km.
    expect(x).toBeCloseTo(55.7, 0);
    expect(z).toBeCloseTo(-110.6, 0);
    expect(p.toLocal(60, 17)).toEqual([0, 0]);
  });

  it('makes a bounding box of the right size', () => {
    const [s, w, n, e] = bboxOf([60, 17], 500);
    const p = projector([60, 17]);
    expect(p.toLocal(n, e)[0]).toBeCloseTo(500, 0);
    expect(p.toLocal(s, w)[1]).toBeCloseTo(500, 0);
    expect(overpassQuery(cfg)).toContain(`[bbox:${s},${w},${n},${e}]`);
  });
});

describe('the classification', () => {
  it('knows the roads', () => {
    expect(classifyRoad({ highway: 'residential' })).toEqual({ kind: 'street', width: 6, drivable: true });
    expect(classifyRoad({ highway: 'footway' })).toMatchObject({ kind: 'path', drivable: false });
    expect(classifyRoad({ highway: 'primary', tunnel: 'yes' })).toBeNull();
    expect(classifyRoad({ highway: 'bus_stop' })).toBeNull();
  });

  it('reads a building height from height, then levels, then its kind', () => {
    expect(classifyBuilding({ building: 'yes', height: '12.5 m' }, 1).h).toBe(12.5);
    expect(classifyBuilding({ building: 'yes', 'building:levels': '3' }, 1).h).toBeCloseTo(10.2, 5);
    const church = classifyBuilding({ building: 'church' }, 1);
    expect(church.h).toBeGreaterThan(11);
    expect(church.c).toBe(7);
    const shed = classifyBuilding({ building: 'yes' }, 1, 30);
    expect(shed.h).toBeLessThan(4);
    expect(shed.c).toBe(6);
    expect(classifyBuilding({ building: 'house' }, 7).c).toBeLessThan(4);
  });

  it('is the same every time for the same id', () => {
    expect(classifyBuilding({ building: 'house' }, 42)).toEqual(classifyBuilding({ building: 'house' }, 42));
  });

  it('knows the flat things', () => {
    expect(classifyArea({ leisure: 'park' })).toBe('park');
    expect(classifyArea({ natural: 'water' })).toBe('water');
    expect(classifyArea({ landuse: 'forest' })).toBe('wood');
    expect(classifyArea({ amenity: 'parking' })).toBe('parking');
    expect(classifyArea({ amenity: 'parking', parking: 'multi-storey' })).toBeNull();
    expect(classifyArea({ landuse: 'residential' })).toBeNull();
  });

  it('knows the landmarks and what their signs say', () => {
    expect(landmarkOf({ shop: 'supermarket', brand: 'ICA', name: 'ICA Kvantum Knivsta' })).toEqual({ t: 'supermarket', n: 'ICA', pr: 1, cut: false });
    expect(landmarkOf({ railway: 'station', name: 'Knivsta' })).toMatchObject({ t: 'station', n: 'Knivsta' });
    expect(landmarkOf({ railway: 'station' })).toMatchObject({ t: 'station', n: 'Station' });
    expect(landmarkOf({ amenity: 'fuel' })).toMatchObject({ t: 'fuel', n: 'Bensin' });
    expect(landmarkOf({ shop: 'convenience' })).toBeNull(); // no name, no sign
    expect(landmarkOf({ shop: 'hairdresser', name: 'Salong X' })).toBeNull();
    expect(landmarkOf({ building: 'church', name: 'Knivsta kyrka' })).toMatchObject({ t: 'church' });
    expect(landmarkOf({ amenity: 'school', name: 'Thunmanskolan i Knivsta kommun, högstadiet' }).n).toBe('Thunmanskolan i Knivsta');
  });
});

describe('rings', () => {
  it('chains two half-rings into one, reversing one of them', () => {
    const a = [
      { lat: 0, lon: 0 },
      { lat: 0, lon: 1 },
      { lat: 1, lon: 1 },
    ];
    const b = [
      { lat: 0, lon: 0 },
      { lat: 1, lon: 0 },
      { lat: 1, lon: 1 },
    ];
    const { outers, inners } = assembleRings([
      { type: 'way', role: 'outer', geometry: a },
      { type: 'way', role: 'outer', geometry: b },
    ]);
    expect(outers).toHaveLength(1);
    expect(outers[0]).toHaveLength(4);
    expect(inners).toHaveLength(0);
  });
});

describe('a town from elements', () => {
  const g = (pairs) => pairs.map(([lat, lon]) => ({ lat, lon }));
  const elements = [
    { type: 'way', id: 1, tags: { highway: 'residential', name: 'Storgatan' }, geometry: g([[59.999, 17], [60.001, 17]]) },
    { type: 'way', id: 2, tags: { highway: 'footway' }, geometry: g([[60, 16.999], [60, 17.001]]) },
    { type: 'way', id: 3, tags: { building: 'house', 'building:levels': '2' }, geometry: g([[60.0001, 17.0001], [60.0001, 17.0003], [60.0003, 17.0003], [60.0003, 17.0001], [60.0001, 17.0001]]) },
    { type: 'way', id: 4, tags: { leisure: 'park' }, geometry: g([[60.002, 17.002], [60.002, 17.004], [60.004, 17.004], [60.004, 17.002], [60.002, 17.002]]) },
    { type: 'way', id: 5, tags: { highway: 'service' }, geometry: g([[60, 17]]) },
    { type: 'node', id: 10, lat: 60.0002, lon: 17.0002, tags: { shop: 'supermarket', brand: 'ICA', name: 'ICA Nära' } },
    { type: 'node', id: 11, lat: 59.9995, lon: 17.0005, tags: { railway: 'station', name: 'Testby' } },
    { type: 'node', id: 12, lat: 59.9995, lon: 17.0006, tags: { public_transport: 'station', name: 'Testby' } },
    { type: 'node', id: 13, lat: 60.003, lon: 17.003, tags: { shop: 'convenience' } },
    { type: 'way', id: 14, tags: { barrier: 'hedge' }, geometry: g([[60.005, 17.005], [60.005, 17.006]]) },
    { type: 'node', id: 15, lat: 60.0005, lon: 17, tags: { highway: 'crossing', crossing: 'marked' } },
    { type: 'node', id: 16, lat: 60.0008, lon: 17, tags: { highway: 'bus_stop', name: 'Torget' } },
    {
      type: 'relation',
      id: 6,
      tags: { building: 'yes', type: 'multipolygon', height: '20' },
      members: [
        { type: 'way', role: 'outer', geometry: g([[60.001, 17.001], [60.001, 17.002], [60.002, 17.002]]) },
        { type: 'way', role: 'outer', geometry: g([[60.002, 17.002], [60.002, 17.001], [60.001, 17.001]]) },
        { type: 'way', role: 'inner', geometry: g([[60.0014, 17.0014], [60.0014, 17.0016], [60.0016, 17.0016], [60.0016, 17.0014], [60.0014, 17.0014]]) },
      ],
    },
  ];
  const town = processOsm(elements, cfg, { fetched: '2026-11-04' });

  it('has the version, the bounds and the attribution', () => {
    expect(town.v).toBe(1);
    expect(town.bounds).toEqual({ minX: -500, maxX: 500, minZ: -500, maxZ: 500 });
    expect(town.attribution).toContain('OpenStreetMap');
    expect(town.fetched).toBe('2026-11-04');
  });

  it('keeps the roads with their names and drops the one-point way', () => {
    expect(town.roads).toHaveLength(2);
    expect(town.roads[0]).toMatchObject({ k: 'street', n: 'Storgatan', d: 1 });
    expect(town.roads[1]).toMatchObject({ k: 'path', d: 0 });
    expect(town.stats).toMatchObject({ roads: 2, drivable: 1, buildings: 2, areas: 1 });
  });

  it('makes buildings from a closed way and from a relation with a hole', () => {
    const [house, big] = town.buildings;
    expect(house.h).toBeCloseTo(7, 5);
    expect(house.p).toHaveLength(8);
    expect(big.h).toBe(20);
    expect(big.p).toHaveLength(8);
    expect(big.i).toHaveLength(1);
  });

  it('keeps the crossings and bus stops as spots', () => {
    expect(town.spots).toHaveLength(2);
    expect(town.spots[0]).toMatchObject({ k: 'crossing' });
    expect(town.spots[1]).toMatchObject({ k: 'bus' });
    expect(town.stats.spots).toBe(2);
  });

  it('keeps the fences and hedges as barriers', () => {
    expect(town.barriers).toHaveLength(1);
    expect(town.barriers[0]).toMatchObject({ k: 'hedge' });
    expect(town.barriers[0].p).toHaveLength(4);
    expect(town.stats.barriers).toBe(1);
  });

  it('finds the landmarks: a shop in its building, a station on its own, the same station once, no nameless shop', () => {
    expect(town.stats.landmarks).toBe(2);
    const [station, ica] = town.landmarks;
    expect(station).toMatchObject({ n: 'Testby', t: 'station', b: -1 });
    expect(ica).toMatchObject({ n: 'ICA', t: 'supermarket', b: 0 });
    expect(town.buildings[0]).toMatchObject({ n: 'ICA', t: 'supermarket' });
    expect(town.buildings[1].n).toBeUndefined();
  });

  it('spawns on the street, heading along it', () => {
    const { x, z, heading, road } = town.spawn;
    expect(road).toBe('Storgatan');
    const p = town.roads[0].p;
    expect(distPointSeg(x, z, p[0], p[1], p[2], p[3]).d).toBeLessThan(0.2);
    expect(Math.abs(Math.cos(heading))).toBeCloseTo(1, 3); // north or south
  });
});

describe('the car places, the addresses, the one-way streets (step 5)', () => {
  it('knows the dealer, the garage, the car wash and the estate agent', () => {
    expect(landmarkOf({ shop: 'car', name: 'Edins bil' })).toMatchObject({ t: 'dealer', n: 'Edins bil' });
    expect(landmarkOf({ shop: 'car_repair' })).toMatchObject({ t: 'garage', n: 'Bilverkstad' });
    expect(landmarkOf({ shop: 'tyres', name: 'Däckia' })).toMatchObject({ t: 'garage' });
    expect(landmarkOf({ amenity: 'car_wash' })).toMatchObject({ t: 'carwash', n: 'Biltvätt' });
    expect(landmarkOf({ office: 'estate_agent', name: 'Mäklarhuset' })).toMatchObject({ t: 'estate' });
    expect(landmarkOf({ amenity: 'cafe', name: 'Café Carl Johan' })).toMatchObject({ t: 'food' });
    expect(landmarkOf({ amenity: 'restaurant' })).toBeNull(); // a nameless restaurant is no place to go
  });

  it('reads an address, and which way a street runs', () => {
    expect(addressOf({ 'addr:street': 'Östra Promenaden', 'addr:housenumber': '9;11' })).toBe('Östra Promenaden 9');
    expect(addressOf({ 'addr:street': 'Östra Promenaden' })).toBeNull();
    expect(onewayOf({ oneway: 'yes' })).toBe(1);
    expect(onewayOf({ oneway: '-1' })).toBe(-1);
    expect(onewayOf({ junction: 'roundabout' })).toBe(1);
    expect(onewayOf({ junction: 'roundabout', oneway: 'no' })).toBe(0);
    expect(onewayOf({ highway: 'residential' })).toBe(0);
  });

  it('turns a street drawn against its traffic round, names buildings by the address inside them', () => {
    const cfg = { id: 't', name: 'T', country: 'SE', center: [59, 17], radius: 300 };
    const sq = (lat, lon, d) => [[lat, lon], [lat, lon + d], [lat + d, lon + d], [lat + d, lon], [lat, lon]].map(([a, b]) => ({ lat: a, lon: b }));
    const town = processOsm([
      { type: 'way', id: 1, tags: { highway: 'residential', oneway: '-1' }, geometry: [{ lat: 59, lon: 17 }, { lat: 59.001, lon: 17 }] },
      { type: 'way', id: 2, tags: { building: 'house' }, geometry: sq(59.0005, 17.0005, 0.0002) },
      { type: 'node', id: 3, lat: 59.0006, lon: 17.0006, tags: { 'addr:street': 'Lindövägen', 'addr:housenumber': '4' } },
    ], cfg);
    const road = town.roads[0];
    expect(road.o).toBe(1);
    expect(road.p[1]).toBeLessThan(road.p[3]); // reversed: it now runs from the north end (smaller z) south
    expect(town.buildings[0].a).toBe('Lindövägen 4');
    expect(town.stats).toMatchObject({ oneway: 1, addresses: 1 });
  });
});
