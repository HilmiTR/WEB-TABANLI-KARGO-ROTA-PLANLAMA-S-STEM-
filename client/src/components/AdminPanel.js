import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';


delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});


const universityIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const API_URL = 'http://localhost:5000/api';

function AdminPanel() {
  const [activeTab, setActiveTab] = useState('stations');
  const [stations, setStations] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [summary, setSummary] = useState(null);
  const [newStation, setNewStation] = useState({ name: '', latitude: '', longitude: '' });
  const [planningDate, setPlanningDate] = useState('');
  const [problemType, setProblemType] = useState('unlimited');
  const [viewDate, setViewDate] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [stationSummary, setStationSummary] = useState([]);
  const [routeGeometries, setRouteGeometries] = useState({});

  useEffect(() => {
    loadStations();
    
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateStr = tomorrow.toISOString().split('T')[0];
    setPlanningDate(dateStr);
    setViewDate(dateStr);
    loadStationSummary(dateStr);
  }, []);

  useEffect(() => {
    if (planningDate && activeTab === 'planning') {
      loadStationSummary(planningDate);
    }
  }, [planningDate, activeTab]);

  const loadStations = async () => {
    try {
      const response = await axios.get(`${API_URL}/stations`, {
        timeout: 5000 
      });
      console.log('İstasyonlar yüklendi:', response.data);
      if (response.data && Array.isArray(response.data)) {
        setStations(response.data);
        if (response.data.length === 0) {
          setMessage({ type: 'info', text: 'Henüz istasyon eklenmemiş. Lütfen yeni istasyon ekleyin.' });
        } else {
          
          setMessage({ type: '', text: '' });
        }
      } else {
        setStations([]);
        setMessage({ type: 'error', text: 'İstasyon verisi beklenen formatta değil' });
      }
    } catch (error) {
      console.error('İstasyon yükleme hatası:', error);
      let errorMessage = 'İstasyonlar yüklenirken hata oluştu: ';
      
      if (error.code === 'ECONNREFUSED' || error.message.includes('Network Error') || error.message.includes('Failed to fetch')) {
        errorMessage += 'Backend sunucusuna bağlanılamıyor. Lütfen backend sunucusunun çalıştığından emin olun (port 5000).';
      } else if (error.response) {
        errorMessage += error.response.data?.error || error.response.statusText || error.message;
      } else {
        errorMessage += error.message;
      }
      
      setMessage({ type: 'error', text: errorMessage });
      setStations([]);
    }
  };

  const handleAddStation = async (e) => {
    e.preventDefault();
    
    if (!newStation.name || !newStation.latitude || !newStation.longitude) {
      setMessage({ type: 'error', text: 'Lütfen tüm alanları doldurun' });
      return;
    }

    try {
      await axios.post(`${API_URL}/stations`, {
        name: newStation.name,
        latitude: parseFloat(newStation.latitude),
        longitude: parseFloat(newStation.longitude)
      });

      setMessage({ type: 'success', text: 'İstasyon başarıyla eklendi!' });
      setNewStation({ name: '', latitude: '', longitude: '' });
      loadStations();
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'İstasyon eklenirken hata oluştu' });
    }
  };

  const handleDeleteStation = async (id) => {
    if (!window.confirm('Bu istasyonu silmek istediğinize emin misiniz?')) {
      return;
    }

    try {
      await axios.delete(`${API_URL}/stations/${id}`);
      setMessage({ type: 'success', text: 'İstasyon başarıyla silindi!' });
      loadStations();
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'İstasyon silinirken hata oluştu' });
    }
  };

  const loadStationSummary = async (date) => {
    if (!date) return;
    
    try {
      const response = await axios.get(`${API_URL}/station-summary/${date}`);
      setStationSummary(response.data);
    } catch (error) {
      console.error('Station summary load error:', error);
      setStationSummary([]);
    }
  };

  const handlePlanRoutes = async () => {
    if (!planningDate) {
      setMessage({ type: 'error', text: 'Lütfen bir tarih seçin' });
      return;
    }

    try {
      setMessage({ type: 'info', text: 'Rota planlanıyor...' });
      const response = await axios.post(`${API_URL}/plan-routes`, {
        date: planningDate,
        problemType: problemType
      });

      setMessage({ type: 'success', text: 'Rota planlaması tamamlandı!' });
      loadRoutes(planningDate);
      loadSummary(planningDate);
      loadStationSummary(planningDate);
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'Rota planlanırken hata oluştu' });
    }
  };

  const loadRoutes = async (date) => {
    try {
      const response = await axios.get(`${API_URL}/routes/${date}`);
      setRoutes(response.data);
      
      
      const geometryPromises = response.data.map(async (route) => {
        try {
          console.log(`Loading geometry for route ${route.id}...`);
          const geoResponse = await axios.get(`${API_URL}/route-geometry/${route.id}`, {
            timeout: 15000 
          });
          if (geoResponse.data.geometry && Array.isArray(geoResponse.data.geometry) && geoResponse.data.geometry.length > 0) {
            console.log(`Geometry loaded for route ${route.id}: ${geoResponse.data.geometry.length} points`);
            return { routeId: route.id, geometry: geoResponse.data.geometry };
          } else {
            console.warn(`No geometry data for route ${route.id}`);
          }
        } catch (error) {
          console.error(`Error loading geometry for route ${route.id}:`, error);
        }
        return null;
      });
      
      const geometries = await Promise.all(geometryPromises);
      const geometryMap = {};
      geometries.forEach(item => {
        if (item && item.geometry) {
          geometryMap[item.routeId] = item.geometry;
        }
      });
      console.log(`Loaded geometries for ${Object.keys(geometryMap).length} routes`);
      setRouteGeometries(geometryMap);
    } catch (error) {
      setMessage({ type: 'error', text: 'Rotalar yüklenirken hata oluştu' });
    }
  };

  const loadSummary = async (date) => {
    try {
      const response = await axios.get(`${API_URL}/summary/${date}`);
      setSummary(response.data);
    } catch (error) {
      console.error('Summary load error:', error);
    }
  };

  useEffect(() => {
    if (viewDate) {
      loadRoutes(viewDate);
      loadSummary(viewDate);
    }
  }, [viewDate]);

  const getRouteColor = (index) => {
    const colors = ['blue', 'red', 'green', 'purple', 'orange', 'brown', 'pink', 'gray'];
    return colors[index % colors.length];
  };

  const getChartData = () => {
    if (!routes || routes.length === 0) return [];
    
    return routes.map((route, index) => ({
      name: `Araç ${route.vehicle_id}`,
      'Toplam Maliyet': route.total_cost || 0,
      'Yakıt Maliyeti': route.fuel_cost || 0,
      'Kiralama Maliyeti': route.rental_cost || 0,
      'Mesafe (km)': route.total_distance || 0
    }));
  };

  return (
    <div>
      <h2>Yönetici Paneli</h2>
      
      {message.text && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
        </div>
      )}

      <div className="tabs">
        <button
          className={`tab ${activeTab === 'stations' ? 'active' : ''}`}
          onClick={() => setActiveTab('stations')}
        >
          İstasyon Yönetimi
        </button>
        <button
          className={`tab ${activeTab === 'planning' ? 'active' : ''}`}
          onClick={() => setActiveTab('planning')}
        >
          Rota Planlama
        </button>
        <button
          className={`tab ${activeTab === 'routes' ? 'active' : ''}`}
          onClick={() => setActiveTab('routes')}
        >
          Rota Görüntüleme
        </button>
        <button
          className={`tab ${activeTab === 'summary' ? 'active' : ''}`}
          onClick={() => setActiveTab('summary')}
        >
          Özet İstatistikler
        </button>
      </div>

      {activeTab === 'stations' && (
        <div>
          <div className="card">
            <h3>Yeni İstasyon Ekle</h3>
            <form onSubmit={handleAddStation}>
              <div className="form-group">
                <label>İstasyon Adı</label>
                <input
                  type="text"
                  value={newStation.name}
                  onChange={(e) => setNewStation({ ...newStation, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Enlem (Latitude)</label>
                <input
                  type="number"
                  step="0.0001"
                  value={newStation.latitude}
                  onChange={(e) => setNewStation({ ...newStation, latitude: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Boylam (Longitude)</label>
                <input
                  type="number"
                  step="0.0001"
                  value={newStation.longitude}
                  onChange={(e) => setNewStation({ ...newStation, longitude: e.target.value })}
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary">
                İstasyon Ekle
              </button>
            </form>
          </div>

          <div className="card">
            <h3>Mevcut İstasyonlar</h3>
            <div className="map-container">
              <MapContainer
                center={[40.8222, 29.9224]}
                zoom={10}
                style={{ height: '100%', width: '100%' }}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                />
                {}
                <Marker
                  position={[40.8222, 29.9224]}
                  icon={universityIcon}
                >
                  <Popup>
                    <strong>Kocaeli Üniversitesi Umuttepe Kampüsü</strong><br />
                    Hedef Nokta<br />
                    40.8222, 29.9224
                  </Popup>
                </Marker>
                {stations && stations.length > 0 ? (
                  stations
                    .filter(station => 
                      station.name !== 'Umuttepe' && 
                      station.name !== 'Çayırova' && 
                      station.name !== 'Kartepe'
                    ) 
                    .map(station => {
                      if (!station.latitude || !station.longitude) {
                        console.warn('İstasyon koordinatları eksik:', station);
                        return null;
                      }
                      return (
                        <Marker
                          key={station.id}
                          position={[parseFloat(station.latitude), parseFloat(station.longitude)]}
                        >
                          <Popup>
                            <strong>{station.name}</strong><br />
                            ID: {station.id}<br />
                            {parseFloat(station.latitude).toFixed(4)}, {parseFloat(station.longitude).toFixed(4)}
                          </Popup>
                        </Marker>
                      );
                    })
                ) : (
                  <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 1000, background: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}>
                    {stations.length === 0 ? 'Henüz istasyon eklenmemiş. Lütfen yukarıdan yeni istasyon ekleyin.' : 'İstasyonlar yükleniyor...'}
                  </div>
                )}
              </MapContainer>
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>İstasyon Adı</th>
                  <th>Enlem</th>
                  <th>Boylam</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {stations.map(station => (
                  <tr key={station.id}>
                    <td>{station.id}</td>
                    <td>{station.name}</td>
                    <td>{station.latitude.toFixed(4)}</td>
                    <td>{station.longitude.toFixed(4)}</td>
                    <td>
                      <button 
                        onClick={() => handleDeleteStation(station.id)}
                        className="btn btn-secondary"
                        style={{ padding: '5px 10px', fontSize: '12px' }}
                      >
                        Sil
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'planning' && (
        <div>
          <div className="card">
            <h3>Rota Planlama</h3>
            <div className="form-group">
              <label>Tarih (Bir Sonraki Gün)</label>
              <input
                type="date"
                value={planningDate}
                onChange={(e) => {
                  setPlanningDate(e.target.value);
                  loadStationSummary(e.target.value);
                }}
                required
              />
            </div>
            <div className="form-group">
              <label>Problem Tipi</label>
              <select
                value={problemType}
                onChange={(e) => setProblemType(e.target.value)}
              >
                <option value="unlimited">Sınırsız Araç Problemi</option>
                <option value="fixed">Belirli Sayıda Araç Problemi</option>
              </select>
            </div>
            <button onClick={handlePlanRoutes} className="btn btn-success">
              Rota Planla
            </button>
          </div>

          {planningDate && (
            <div className="card">
              <h3>İstasyon Bazında Kargo Özeti ({planningDate})</h3>
              {stationSummary.length === 0 ? (
                <p style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
                  Bu tarih için bekleyen kargo bulunmamaktadır.
                </p>
              ) : (
                <div>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>İstasyon Adı</th>
                        <th>Enlem</th>
                        <th>Boylam</th>
                        <th>Kargo Sayısı</th>
                        <th>Toplam Ağırlık (kg)</th>
                        <th>Toplam Kargo Adedi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stationSummary.map((station) => (
                        <tr key={station.id}>
                          <td><strong>{station.station_name}</strong></td>
                          <td>{station.latitude.toFixed(4)}</td>
                          <td>{station.longitude.toFixed(4)}</td>
                          <td>{station.cargo_count}</td>
                          <td>{parseFloat(station.total_weight).toFixed(2)}</td>
                          <td>{station.total_item_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div style={{ marginTop: '20px', padding: '15px', background: '#f8f9fa', borderRadius: '4px' }}>
                    <p><strong>Toplam İstasyon Sayısı:</strong> {stationSummary.length}</p>
                    <p><strong>Toplam Kargo Ağırlığı:</strong> {stationSummary.reduce((sum, s) => sum + parseFloat(s.total_weight), 0).toFixed(2)} kg</p>
                    <p><strong>Toplam Kargo Adedi:</strong> {stationSummary.reduce((sum, s) => sum + parseInt(s.total_item_count), 0)}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'routes' && (
        <div>
          <div className="card">
            <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Tarih</label>
                <input
                  type="date"
                  value={viewDate}
                  onChange={(e) => setViewDate(e.target.value)}
                />
              </div>
            </div>
          </div>

          {summary && (
            <div className="stats-grid">
              <div className="stat-card">
                <h3>{summary.total_routes || 0}</h3>
                <p>Toplam Rota</p>
              </div>
              <div className="stat-card">
                <h3>{summary.total_vehicles || 0}</h3>
                <p>Kullanılan Araç</p>
              </div>
              <div className="stat-card">
                <h3>{(summary.total_distance || 0).toFixed(2)}</h3>
                <p>Toplam Mesafe (km)</p>
              </div>
              <div className="stat-card">
                <h3>{(summary.total_cost || 0).toFixed(2)}</h3>
                <p>Toplam Maliyet (TL)</p>
              </div>
            </div>
          )}

          <div className="card">
            <h3>Rota Haritası</h3>
            <div className="map-container">
              <MapContainer
                center={[40.8222, 29.9224]}
                zoom={10}
                style={{ height: '100%', width: '100%' }}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                />
                {}
                <Marker
                  position={[40.8222, 29.9224]}
                  icon={universityIcon}
                >
                  <Popup>
                    <strong>Kocaeli Üniversitesi Umuttepe Kampüsü</strong><br />
                    Hedef Nokta
                  </Popup>
                </Marker>
                {stations
                  .filter(station => 
                    station.name !== 'Umuttepe' && 
                    station.name !== 'Çayırova' && 
                    station.name !== 'Kartepe'
                  ) 
                  .map(station => (
                    <Marker
                      key={station.id}
                      position={[station.latitude, station.longitude]}
                    >
                      <Popup>
                        <strong>{station.name}</strong>
                      </Popup>
                    </Marker>
                  ))}
                {routes.map((route, routeIndex) => {
                  if (!route.stations || route.stations.length === 0) return null;
                  
                
                  const hasOSRMGeometry = routeGeometries[route.id] && Array.isArray(routeGeometries[route.id]) && routeGeometries[route.id].length > 0;
                  
                  const polyline = hasOSRMGeometry ? routeGeometries[route.id] : (() => {
                    console.warn(`No OSRM geometry for route ${route.id}, using fallback straight line`);
                    const sortedStations = [...route.stations].sort((a, b) => a.sequence_order - b.sequence_order);
                    return [
                      [40.8222, 29.9224], 
                      ...sortedStations.map(s => [s.latitude, s.longitude]),
                      [40.8222, 29.9224] 
                    ];
                  })();
                  
                  
                  if (hasOSRMGeometry) {
                    console.log(`✓ Using OSRM geometry for route ${route.id}: ${routeGeometries[route.id].length} points`);
                  } else {
                    console.warn(`✗ Missing OSRM geometry for route ${route.id}. Available route IDs:`, Object.keys(routeGeometries));
                  }
                  
                  return (
                    <Polyline
                      key={route.id}
                      positions={polyline}
                      color={getRouteColor(routeIndex)}
                      weight={hasOSRMGeometry ? 4 : 2}
                      opacity={hasOSRMGeometry ? 0.8 : 0.5}
                      dashArray={hasOSRMGeometry ? undefined : "10, 5"}
                    />
                  );
                })}
              </MapContainer>
            </div>
          </div>

          <div className="card">
            <h3>Rota Detayları</h3>
            {routes.length === 0 ? (
              <p>Bu tarih için rota bulunamadı.</p>
            ) : (
              routes.map((route, index) => (
                <div key={route.id} style={{ marginBottom: '30px', padding: '15px', border: '1px solid #ddd', borderRadius: '4px' }}>
                  <h4>Araç {route.vehicle_id} {route.is_rented ? '(Kiralık)' : ''}</h4>
                  <p><strong>Kapasite:</strong> {route.capacity} kg</p>
                  <p><strong>Toplam Mesafe:</strong> {(route.total_distance || 0).toFixed(2)} km</p>
                  <p><strong>Toplam Maliyet:</strong> {(route.total_cost || 0).toFixed(2)} TL</p>
                  <p><strong>Yakıt Maliyeti:</strong> {(route.fuel_cost || 0).toFixed(2)} TL</p>
                  <p><strong>Kiralama Maliyeti:</strong> {(route.rental_cost || 0).toFixed(2)} TL</p>
                  <p><strong>Toplam Ağırlık:</strong> {route.cargos?.reduce((sum, c) => sum + c.weight, 0).toFixed(2) || 0} kg</p>
                  <p><strong>Toplam Kargo Sayısı:</strong> {route.cargos?.reduce((sum, c) => sum + c.item_count, 0) || 0}</p>
                  
                  <h5 style={{ marginTop: '15px' }}>Rota:</h5>
                  <ol>
                    {route.stations
                      ?.sort((a, b) => a.sequence_order - b.sequence_order)
                      .map((station, idx) => (
                        <li key={station.id}>
                          {station.name} ({station.latitude.toFixed(4)}, {station.longitude.toFixed(4)})
                        </li>
                      ))}
                    <li>Kocaeli Üniversitesi Umuttepe (40.8222, 29.9224)</li>
                  </ol>

                  <h5 style={{ marginTop: '15px' }}>Kargolar:</h5>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Kullanıcı ID</th>
                        <th>İstasyon</th>
                        <th>Ağırlık (kg)</th>
                        <th>Kargo Sayısı</th>
                      </tr>
                    </thead>
                    <tbody>
                      {route.cargos?.map(cargo => (
                        <tr key={cargo.id}>
                          <td>{cargo.user_id || 'N/A'}</td>
                          <td>{cargo.station_name}</td>
                          <td>{cargo.weight}</td>
                          <td>{cargo.item_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'summary' && (
        <div>
          <div className="card">
            <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Tarih</label>
                <input
                  type="date"
                  value={viewDate}
                  onChange={(e) => setViewDate(e.target.value)}
                />
              </div>
            </div>
          </div>

          {summary && (
            <div>
              <div className="stats-grid">
                <div className="stat-card">
                  <h3>{summary.total_routes || 0}</h3>
                  <p>Toplam Rota</p>
                </div>
                <div className="stat-card">
                  <h3>{summary.total_vehicles || 0}</h3>
                  <p>Kullanılan Araç</p>
                </div>
                <div className="stat-card">
                  <h3>{(summary.total_distance || 0).toFixed(2)}</h3>
                  <p>Toplam Mesafe (km)</p>
                </div>
                <div className="stat-card">
                  <h3>{(summary.total_cost || 0).toFixed(2)}</h3>
                  <p>Toplam Maliyet (TL)</p>
                </div>
                <div className="stat-card">
                  <h3>{(summary.total_fuel_cost || 0).toFixed(2)}</h3>
                  <p>Toplam Yakıt Maliyeti (TL)</p>
                </div>
                <div className="stat-card">
                  <h3>{(summary.total_rental_cost || 0).toFixed(2)}</h3>
                  <p>Toplam Kiralama Maliyeti (TL)</p>
                </div>
                <div className="stat-card">
                  <h3>{(summary.total_cargo_weight || 0).toFixed(2)}</h3>
                  <p>Toplam Kargo Ağırlığı (kg)</p>
                </div>
                <div className="stat-card">
                  <h3>{summary.total_cargo_count || 0}</h3>
                  <p>Toplam Kargo Sayısı</p>
                </div>
              </div>

              {routes.length > 0 && (
                <div className="card">
                  <h3>Araç Bazında Maliyet Analizi</h3>
                  <ResponsiveContainer width="100%" height={400}>
                    <BarChart data={getChartData()}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="Toplam Maliyet" fill="#8884d8" />
                      <Bar dataKey="Yakıt Maliyeti" fill="#82ca9d" />
                      <Bar dataKey="Kiralama Maliyeti" fill="#ffc658" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AdminPanel;


