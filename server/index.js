const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const https = require('https');
const http = require('http');

const app = express();
const PORT = process.env.PORT || 5000;


app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));


const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);


db.serialize(() => {
  
  db.run(`CREATE TABLE IF NOT EXISTS stations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  
  db.run(`CREATE TABLE IF NOT EXISTS vehicles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    capacity INTEGER NOT NULL,
    rental_cost INTEGER DEFAULT 0,
    is_rented INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  
  db.run(`CREATE TABLE IF NOT EXISTS cargos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    station_id INTEGER NOT NULL,
    user_id TEXT,
    weight REAL NOT NULL,
    item_count INTEGER NOT NULL,
    date DATE NOT NULL,
    status TEXT DEFAULT 'pending',
    vehicle_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (station_id) REFERENCES stations(id),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
  )`);

  
  db.run(`CREATE TABLE IF NOT EXISTS routes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id INTEGER NOT NULL,
    route_data TEXT NOT NULL,
    total_distance REAL,
    total_cost REAL,
    fuel_cost REAL,
    rental_cost REAL,
    date DATE NOT NULL,
    problem_type TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
  )`);

  
  db.run(`CREATE TABLE IF NOT EXISTS route_stations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    route_id INTEGER NOT NULL,
    station_id INTEGER NOT NULL,
    sequence_order INTEGER NOT NULL,
    FOREIGN KEY (route_id) REFERENCES routes(id),
    FOREIGN KEY (station_id) REFERENCES stations(id)
  )`);

  
  db.run(`INSERT OR IGNORE INTO vehicles (id, capacity, rental_cost, is_rented) VALUES 
    (1, 500, 0, 0),
    (2, 750, 0, 0),
    (3, 1000, 0, 0)
  `);

  
  const districts = [
    { id: 1, name: 'Başiskele', lat: 40.7167, lng: 29.9167 },
    { id: 2, name: 'Çayırova', lat: 40.8333, lng: 29.8333 },
    { id: 3, name: 'Darıca', lat: 40.7667, lng: 29.3833 },
    { id: 4, name: 'Derince', lat: 40.7500, lng: 29.8167 },
    { id: 5, name: 'Dilovası', lat: 40.7833, lng: 29.5333 },
    { id: 6, name: 'Gebze', lat: 40.8000, lng: 29.4333 },
    { id: 7, name: 'Gölcük', lat: 40.7167, lng: 29.8167 },
    { id: 8, name: 'Kandıra', lat: 41.0667, lng: 30.1500 },
    { id: 9, name: 'Karamürsel', lat: 40.6833, lng: 29.6167 },
    { id: 10, name: 'Kartepe', lat: 40.7500, lng: 30.2167 },
    { id: 11, name: 'Körfez', lat: 40.7667, lng: 29.7333 },
    { id: 12, name: 'İzmit', lat: 40.7667, lng: 29.9167 }
  ];

  districts.forEach(district => {
    db.run(`INSERT OR REPLACE INTO stations (id, name, latitude, longitude) VALUES (?, ?, ?, ?)`,
      [district.id, district.name, district.lat, district.lng]);
  });
  
  
  
  db.run(`DELETE FROM stations WHERE name IN ('Umuttepe', 'Kocaeli Üniversitesi') OR id IN (2, 10, 13, 25, 26)`, (err) => {
    if (err) {
      console.error('Error removing stations:', err);
    } else {
      console.log('Removed Umuttepe, Çayırova (ID 2), Kartepe, and Kocaeli Üniversitesi from database');
    }
  });
});



function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; 
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; 
}



function getOSRMRoute(lat1, lon1, lat2, lon2, timeout = 3000) {
  return new Promise((resolve, reject) => {
    
    const url = `https://router.project-osrm.org/route/v1/driving/${lon1},${lat1};${lon2},${lat2}?overview=false&geometries=geojson`;
    
    const request = https.get(url, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        clearTimeout(timeoutId);
        try {
          const result = JSON.parse(data);
          if (result.code === 'Ok' && result.routes && result.routes.length > 0) {
            const route = result.routes[0];
            resolve({
              distance: route.distance / 1000, 
              duration: route.duration,
              geometry: route.geometry 
            });
          } else {
            
            resolve({
              distance: calculateDistance(lat1, lon1, lat2, lon2),
              duration: null,
              geometry: null
            });
          }
        } catch (error) {
         
          resolve({
            distance: calculateDistance(lat1, lon1, lat2, lon2),
            duration: null,
            geometry: null
          });
        }
      });
    }).on('error', (error) => {
      clearTimeout(timeoutId);
      
      resolve({
        distance: calculateDistance(lat1, lon1, lat2, lon2),
        duration: null,
        geometry: null
      });
    });
    
   
    const timeoutId = setTimeout(() => {
      request.destroy();
      resolve({
        distance: calculateDistance(lat1, lon1, lat2, lon2),
        duration: null,
        geometry: null
      });
    }, timeout);
  });
}


async function getOSRMRouteWithWaypoints(waypoints, timeout = 5000) {
  if (waypoints.length < 2) return null;
  
  return new Promise((resolve, reject) => {
    
    const waypointStr = waypoints.map(wp => `${wp[1]},${wp[0]}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${waypointStr}?overview=full&geometries=geojson`;
    
    const request = https.get(url, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        clearTimeout(timeoutId);
        try {
          const result = JSON.parse(data);
          if (result.code === 'Ok' && result.routes && result.routes.length > 0) {
            const route = result.routes[0];
            resolve({
              distance: route.distance / 1000, 
              duration: route.duration,
              geometry: route.geometry 
            });
          } else {
            console.error('OSRM route error:', result.code, result.message);
            resolve(null);
          }
        } catch (error) {
          console.error('OSRM parse error:', error);
          resolve(null);
        }
      });
    }).on('error', (error) => {
      clearTimeout(timeoutId);
      console.error('OSRM network error:', error);
      resolve(null);
    });
    
    
    const timeoutId = setTimeout(() => {
      request.destroy();
      console.error('OSRM timeout for waypoints:', waypoints.length);
      resolve(null);
    }, timeout);
  });
}


app.get('/api/stations', (req, res) => {
  db.all('SELECT * FROM stations ORDER BY name', (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});


app.post('/api/stations', (req, res) => {
  const { name, latitude, longitude } = req.body;
  
  if (!name || latitude === undefined || longitude === undefined) {
    return res.status(400).json({ error: 'Name, latitude, and longitude are required' });
  }

  db.run('INSERT INTO stations (name, latitude, longitude) VALUES (?, ?, ?)',
    [name, latitude, longitude],
    function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ id: this.lastID, name, latitude, longitude });
    });
});


app.delete('/api/stations/:id', (req, res) => {
  const { id } = req.params;
  
  db.run('DELETE FROM stations WHERE id = ?',
    [id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Station not found' });
      }
      res.json({ message: 'Station deleted successfully', id: id });
    });
});


app.post('/api/cargos', (req, res) => {
  const { station_id, user_id, weight, item_count, date } = req.body;
  
  if (!station_id || !weight || !item_count || !date) {
    return res.status(400).json({ error: 'Station ID, weight, item count, and date are required' });
  }

  db.run('INSERT INTO cargos (station_id, user_id, weight, item_count, date, status) VALUES (?, ?, ?, ?, ?, ?)',
    [station_id, user_id || null, weight, item_count, date, 'pending'],
    function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ id: this.lastID, message: 'Cargo submitted successfully' });
    });
});


app.get('/api/cargos/:date', (req, res) => {
  const { date } = req.params;
  
  db.all(`SELECT c.*, s.name as station_name, s.latitude, s.longitude 
    FROM cargos c 
    JOIN stations s ON c.station_id = s.id 
    WHERE c.date = ? AND c.status = 'pending'
    ORDER BY s.name`,
    [date],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    });
});


app.get('/api/station-summary/:date', (req, res) => {
  const { date } = req.params;
  
  db.all(`SELECT 
    s.id,
    s.name as station_name,
    s.latitude,
    s.longitude,
    COUNT(c.id) as cargo_count,
    COALESCE(SUM(c.weight), 0) as total_weight,
    COALESCE(SUM(c.item_count), 0) as total_item_count
    FROM stations s
    LEFT JOIN cargos c ON c.station_id = s.id AND c.date = ? AND c.status = 'pending'
    GROUP BY s.id, s.name, s.latitude, s.longitude
    HAVING COUNT(c.id) > 0
    ORDER BY s.name`,
    [date],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    });
});


app.get('/api/user-route/:userId/:date', (req, res) => {
  const { userId, date } = req.params;
  
 
  db.all(`SELECT DISTINCT r.id, r.vehicle_id, v.capacity
    FROM routes r
    JOIN vehicles v ON r.vehicle_id = v.id
    JOIN cargos c ON c.vehicle_id = r.vehicle_id AND c.date = r.date
    WHERE c.user_id = ? AND r.date = ?`,
    [userId, date],
    (err, routeInfo) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      if (!routeInfo || routeInfo.length === 0) {
        return res.json([]);
      }
      
      
      const routeId = routeInfo[0].id;
      db.all(`SELECT r.*, v.capacity, rs.sequence_order, rs.station_id, s.name as station_name, s.latitude, s.longitude
        FROM routes r
        JOIN vehicles v ON r.vehicle_id = v.id
        JOIN route_stations rs ON r.id = rs.route_id
        JOIN stations s ON rs.station_id = s.id
        WHERE r.id = ?
        ORDER BY rs.sequence_order`,
        [routeId],
        (err, rows) => {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          res.json(rows);
        });
    });
});


app.get('/api/routes/:date', (req, res) => {
  const { date } = req.params;
  
  db.all(`SELECT r.*, v.capacity, v.is_rented,
    GROUP_CONCAT(s.name || ':' || rs.sequence_order, '|') as route_stations
    FROM routes r
    JOIN vehicles v ON r.vehicle_id = v.id
    LEFT JOIN route_stations rs ON r.id = rs.route_id
    LEFT JOIN stations s ON rs.station_id = s.id
    WHERE r.date = ?
    GROUP BY r.id
    ORDER BY r.id`,
    [date],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      
      const routePromises = rows.map(route => {
        return new Promise((resolve, reject) => {
          db.all(`SELECT s.*, rs.sequence_order
            FROM route_stations rs
            JOIN stations s ON rs.station_id = s.id
            WHERE rs.route_id = ?
            ORDER BY rs.sequence_order`,
            [route.id],
            (err, stations) => {
              if (err) return reject(err);
              route.stations = stations;
              
              
              db.all(`SELECT c.*, s.name as station_name
                FROM cargos c
                JOIN stations s ON c.station_id = s.id
                WHERE c.vehicle_id = ? AND c.date = ?`,
                [route.vehicle_id, date],
                (err, cargos) => {
                  if (err) return reject(err);
                  route.cargos = cargos;
                  resolve(route);
                });
            });
        });
      });
      
      Promise.all(routePromises)
        .then(routes => res.json(routes))
        .catch(err => res.status(500).json({ error: err.message }));
    });
});


app.post('/api/plan-routes', (req, res) => {
  const { date, problemType } = req.body; 
  
  
  db.all(`SELECT c.*, s.name as station_name, s.latitude, s.longitude
    FROM cargos c
    JOIN stations s ON c.station_id = s.id
    WHERE c.date = ? AND c.status = 'pending'
    ORDER BY s.name`,
    [date],
    (err, cargos) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      
      db.all('SELECT * FROM stations', (err, stations) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        
       
        db.all('SELECT * FROM vehicles WHERE is_rented = 0', (err, vehicles) => {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          
          
          const stationCargos = {};
          cargos.forEach(cargo => {
            if (!stationCargos[cargo.station_id]) {
              stationCargos[cargo.station_id] = {
                station_id: cargo.station_id,
                station_name: cargo.station_name,
                latitude: cargo.latitude,
                longitude: cargo.longitude,
                total_weight: 0,
                total_count: 0,
                cargos: []
              };
            }
            stationCargos[cargo.station_id].total_weight += cargo.weight;
            stationCargos[cargo.station_id].total_count += cargo.item_count;
            stationCargos[cargo.station_id].cargos.push(cargo);
          });
          
          const stationsWithCargo = Object.values(stationCargos);
          
        
          const universityLat = 40.8222;
          const universityLng = 29.9224;
          
          
          const distanceMatrix = {};
          const distancePromises = [];
          
          
          stationsWithCargo.forEach(s1 => {
            distanceMatrix[s1.station_id] = {};
            stationsWithCargo.forEach(s2 => {
              if (s1.station_id !== s2.station_id) {
                distancePromises.push(
                  getOSRMRoute(s1.latitude, s1.longitude, s2.latitude, s2.longitude, 2000)
                    .then(routeData => {
                      distanceMatrix[s1.station_id][s2.station_id] = routeData.distance;
                    })
                    .catch(() => {
                      
                      distanceMatrix[s1.station_id][s2.station_id] = calculateDistance(
                        s1.latitude, s1.longitude,
                        s2.latitude, s2.longitude
                      );
                    })
                );
              } else {
                distanceMatrix[s1.station_id][s2.station_id] = 0;
              }
            });
          });
          
         
          stationsWithCargo.forEach(s => {
            distancePromises.push(
              getOSRMRoute(universityLat, universityLng, s.latitude, s.longitude, 2000)
                .then(routeData => {
                  if (!distanceMatrix['university']) {
                    distanceMatrix['university'] = {};
                  }
                  distanceMatrix['university'][s.station_id] = routeData.distance;
                })
                .catch(() => {
                  
                  if (!distanceMatrix['university']) {
                    distanceMatrix['university'] = {};
                  }
                  distanceMatrix['university'][s.station_id] = calculateDistance(
                    universityLat, universityLng,
                    s.latitude, s.longitude
                  );
                })
            );
          });
          
          
          
          Promise.allSettled(distancePromises)
            .then(() => {
             
              const routes = planRoutes(
                stationsWithCargo,
                vehicles,
                distanceMatrix,
                universityLat,
                universityLng,
                problemType
              );
              
              
              saveRoutes(routes, date, problemType, (err, savedRoutes) => {
                if (err) {
                  return res.status(500).json({ error: err.message });
                }
                res.json({ routes: savedRoutes, message: 'Routes planned successfully using real road data (OSRM)' });
              });
            })
            .catch(error => {
              console.error('Distance calculation error:', error);
              
              stations.forEach(s1 => {
                distanceMatrix[s1.id] = {};
                stations.forEach(s2 => {
                  if (s1.id !== s2.id) {
                    distanceMatrix[s1.id][s2.id] = calculateDistance(
                      s1.latitude, s1.longitude,
                      s2.latitude, s2.longitude
                    );
                  } else {
                    distanceMatrix[s1.id][s2.id] = 0;
                  }
                });
              });
              
             
              const universityLat = 40.8222;
              const universityLng = 29.9224;
              
              const routes = planRoutes(
                stationsWithCargo,
                vehicles,
                distanceMatrix,
                universityLat,
                universityLng,
                problemType
              );
              
              saveRoutes(routes, date, problemType, (err, savedRoutes) => {
                if (err) {
                  return res.status(500).json({ error: err.message });
                }
                res.json({ routes: savedRoutes, message: 'Routes planned successfully (using fallback distance calculation)' });
              });
            });
        });
      });
    });
});


function planRoutes(stationsWithCargo, vehicles, distanceMatrix, destLat, destLng, problemType) {
  const routes = [];
  const usedStations = new Set();
  const RENTAL_COST = 200;
  const ROAD_COST_PER_KM = 1;
  const FUEL_CONSUMPTION_PER_KM = 0.1; 
  const FUEL_COST_PER_LITER = 30; 
  
 
  const sortedVehicles = [...vehicles].sort((a, b) => b.capacity - a.capacity);
  
  
  if (problemType === 'unlimited') {
    let vehicleIndex = 0;
    const remainingStations = [...stationsWithCargo];
    
    while (remainingStations.length > 0) {
      if (vehicleIndex >= sortedVehicles.length) {
        
        sortedVehicles.push({
          id: sortedVehicles.length + 1,
          capacity: 500,
          rental_cost: RENTAL_COST,
          is_rented: 1
        });
      }
      
      const vehicle = sortedVehicles[vehicleIndex];
      const route = createRouteForVehicle(
        remainingStations,
        vehicle,
        distanceMatrix,
        destLat,
        destLng,
        ROAD_COST_PER_KM,
        FUEL_CONSUMPTION_PER_KM,
        FUEL_COST_PER_LITER
      );
      
      if (route.stations.length > 0) {
        routes.push(route);
        route.stations.forEach(s => {
          const index = remainingStations.findIndex(rs => rs.station_id === s.station_id);
          if (index !== -1) remainingStations.splice(index, 1);
        });
      }
      vehicleIndex++;
    }
  } else {
    
    
    
    const remainingStations = [...stationsWithCargo];
    
    
    let bestRoutes = [];
    let bestTotalCargo = 0;
    let bestTotalCost = Infinity;
    
    
    const stationsByWeight = [...remainingStations].sort((a, b) => b.total_weight - a.total_weight);
    const routes1 = assignStationsToVehicles(stationsByWeight, sortedVehicles, distanceMatrix, destLat, destLng, ROAD_COST_PER_KM, FUEL_CONSUMPTION_PER_KM, FUEL_COST_PER_LITER);
    
   
    const stationsByCount = [...remainingStations].sort((a, b) => b.total_count - a.total_count);
    const routes2 = assignStationsToVehicles(stationsByCount, sortedVehicles, distanceMatrix, destLat, destLng, ROAD_COST_PER_KM, FUEL_CONSUMPTION_PER_KM, FUEL_COST_PER_LITER);
    
    
    const stationsByDistance = [...remainingStations].sort((a, b) => {
      const distA = calculateDistance(a.latitude, a.longitude, destLat, destLng);
      const distB = calculateDistance(b.latitude, b.longitude, destLat, destLng);
      return distA - distB;
    });
    const routes3 = assignStationsToVehicles(stationsByDistance, sortedVehicles, distanceMatrix, destLat, destLng, ROAD_COST_PER_KM, FUEL_CONSUMPTION_PER_KM, FUEL_COST_PER_LITER);
    
    
    [routes1, routes2, routes3].forEach(candidateRoutes => {
      const totalCargo = candidateRoutes.reduce((sum, r) => sum + r.total_weight, 0);
      const totalCost = candidateRoutes.reduce((sum, r) => sum + r.total_cost, 0);
      
      if (totalCargo > bestTotalCargo || (totalCargo === bestTotalCargo && totalCost < bestTotalCost)) {
        bestTotalCargo = totalCargo;
        bestTotalCost = totalCost;
        bestRoutes = candidateRoutes;
      }
    });
    
    routes.push(...bestRoutes);
  }
  
  return routes;
}


function assignStationsToVehicles(stations, vehicles, distanceMatrix, destLat, destLng, roadCost, fuelConsumption, fuelCost) {
  const routes = [];
  const remainingStations = [...stations];
  
  vehicles.forEach(vehicle => {
    const route = createRouteForVehicle(
      remainingStations,
      vehicle,
      distanceMatrix,
      destLat,
      destLng,
      roadCost,
      fuelConsumption,
      fuelCost
    );
    
    if (route.stations.length > 0) {
      routes.push(route);
      route.stations.forEach(s => {
        const index = remainingStations.findIndex(rs => rs.station_id === s.station_id);
        if (index !== -1) remainingStations.splice(index, 1);
      });
    }
  });
  
  return routes;
}


function createRouteForVehicle(stations, vehicle, distanceMatrix, destLat, destLng, roadCost, fuelConsumption, fuelCost) {
  const route = {
    vehicle_id: vehicle.id,
    stations: [],
    total_weight: 0,
    total_distance: 0,
    total_cost: vehicle.rental_cost || 0,
    fuel_cost: 0,
    rental_cost: vehicle.rental_cost || 0,
    cargos: []
  };
  
  let remainingCapacity = vehicle.capacity;
  const availableStations = stations.filter(s => s.total_weight <= remainingCapacity);
  
  if (availableStations.length === 0) {
    return route;
  }
  
  
  let currentStationId = 'university'; 
  
  while (availableStations.length > 0) {
    
    let nearestStation = null;
    let minDistance = Infinity;
    
    availableStations.forEach(station => {
      if (station.total_weight <= remainingCapacity) {
        let distance;
        if (currentStationId && distanceMatrix[currentStationId] && distanceMatrix[currentStationId][station.station_id] !== undefined) {
         
          distance = distanceMatrix[currentStationId][station.station_id];
        } else {
         
          const currentLat = currentStationId === 'university' ? destLat : 
            availableStations.find(s => s.station_id === currentStationId)?.latitude || destLat;
          const currentLng = currentStationId === 'university' ? destLng : 
            availableStations.find(s => s.station_id === currentStationId)?.longitude || destLng;
          distance = calculateDistance(
            currentLat, currentLng,
            station.latitude, station.longitude
          );
        }
        
        if (distance < minDistance) {
          minDistance = distance;
          nearestStation = station;
        }
      }
    });
    
    if (!nearestStation) break;
    
    
    route.stations.push(nearestStation);
    route.total_weight += nearestStation.total_weight;
    route.total_distance += minDistance;
    remainingCapacity -= nearestStation.total_weight;
    route.cargos.push(...nearestStation.cargos);
    
    currentStationId = nearestStation.station_id;
    
   
    const index = availableStations.findIndex(s => s.station_id === nearestStation.station_id);
    if (index !== -1) availableStations.splice(index, 1);
    
    
    for (let i = availableStations.length - 1; i >= 0; i--) {
      if (availableStations[i].total_weight > remainingCapacity) {
        availableStations.splice(i, 1);
      }
    }
  }
  
  
  if (route.stations.length > 0) {
    const lastStation = route.stations[route.stations.length - 1];
    let returnDistance;
   
    if (distanceMatrix['university'] && distanceMatrix['university'][lastStation.station_id] !== undefined) {
      returnDistance = distanceMatrix['university'][lastStation.station_id];
    } else {
      
      returnDistance = calculateDistance(
        lastStation.latitude, lastStation.longitude,
        destLat, destLng
      );
    }
    route.total_distance += returnDistance;
  }
  
  
  route.fuel_cost = route.total_distance * fuelConsumption * fuelCost;
  route.total_cost = route.rental_cost + (route.total_distance * roadCost) + route.fuel_cost;
  
  return route;
}


app.get('/api/route-geometry/:routeId', async (req, res) => {
  const { routeId } = req.params;
  
  db.all(`SELECT s.*, rs.sequence_order
    FROM route_stations rs
    JOIN stations s ON rs.station_id = s.id
    WHERE rs.route_id = ?
    ORDER BY rs.sequence_order`,
    [routeId],
    async (err, stations) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      if (stations.length === 0) {
        return res.json({ geometry: null });
      }
      
      
      const university = [40.8222, 29.9224]; 
      const waypoints = [
        university, 
        ...stations.map(s => [s.latitude, s.longitude]),
        university 
      ];
      
      console.log(`Fetching OSRM geometry for route ${routeId} with ${waypoints.length} waypoints`);
      const routeData = await getOSRMRouteWithWaypoints(waypoints, 10000);
      
      if (routeData && routeData.geometry && routeData.geometry.coordinates) {
        
        const coordinates = routeData.geometry.coordinates.map(coord => [coord[1], coord[0]]);
        console.log(`OSRM geometry received for route ${routeId}: ${coordinates.length} points`);
        res.json({ geometry: coordinates, distance: routeData.distance });
      } else {
        console.warn(`OSRM geometry failed for route ${routeId}, using fallback`);
        
        res.json({ geometry: waypoints, distance: null });
      }
    });
});


function saveRoutes(routes, date, problemType, callback) {
  const savedRoutes = [];
  let completed = 0;
  
  if (routes.length === 0) {
    return callback(null, []);
  }
  
  routes.forEach((route, index) => {
    db.run(`INSERT INTO routes (vehicle_id, route_data, total_distance, total_cost, fuel_cost, rental_cost, date, problem_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        route.vehicle_id,
        JSON.stringify(route.stations),
        route.total_distance,
        route.total_cost,
        route.fuel_cost,
        route.rental_cost,
        date,
        problemType
      ],
      function(err) {
        if (err) {
          return callback(err);
        }
        
        const routeId = this.lastID;
        
        
        route.stations.forEach((station, seqIndex) => {
          db.run('INSERT INTO route_stations (route_id, station_id, sequence_order) VALUES (?, ?, ?)',
            [routeId, station.station_id, seqIndex + 1]);
        });
        
        
        route.cargos.forEach(cargo => {
          db.run('UPDATE cargos SET vehicle_id = ?, status = ? WHERE id = ?',
            [route.vehicle_id, 'assigned', cargo.id]);
        });
        
        
        if (route.rental_cost > 0) {
          db.run('INSERT OR REPLACE INTO vehicles (id, capacity, rental_cost, is_rented) VALUES (?, ?, ?, ?)',
            [route.vehicle_id, 500, route.rental_cost, 1]);
        }
        
        savedRoutes.push({ ...route, id: routeId });
        completed++;
        
        if (completed === routes.length) {
          callback(null, savedRoutes);
        }
      });
  });
}


app.get('/api/summary/:date', (req, res) => {
  const { date } = req.params;
  
  db.all(`SELECT 
    COUNT(DISTINCT r.id) as total_routes,
    COUNT(DISTINCT r.vehicle_id) as total_vehicles,
    SUM(r.total_distance) as total_distance,
    SUM(r.total_cost) as total_cost,
    SUM(r.fuel_cost) as total_fuel_cost,
    SUM(r.rental_cost) as total_rental_cost,
    SUM(c.weight) as total_cargo_weight,
    SUM(c.item_count) as total_cargo_count
    FROM routes r
    LEFT JOIN cargos c ON c.vehicle_id = r.vehicle_id AND c.date = r.date
    WHERE r.date = ?`,
    [date],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows[0] || {});
    });
});


app.get('/api/all-trips', (req, res) => {
  db.all(`SELECT 
    r.id,
    r.vehicle_id,
    r.date,
    r.total_distance,
    r.total_cost,
    r.fuel_cost,
    r.rental_cost,
    r.problem_type,
    r.created_at,
    v.capacity,
    COUNT(DISTINCT rs.station_id) as station_count,
    COUNT(DISTINCT c.id) as cargo_count
    FROM routes r
    JOIN vehicles v ON r.vehicle_id = v.id
    LEFT JOIN route_stations rs ON r.id = rs.route_id
    LEFT JOIN cargos c ON c.vehicle_id = r.vehicle_id AND c.date = r.date
    GROUP BY r.id
    ORDER BY r.created_at DESC`,
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`API available at http://localhost:${PORT}/api`);
  console.log(`Stations endpoint: http://localhost:${PORT}/api/stations`);
});

