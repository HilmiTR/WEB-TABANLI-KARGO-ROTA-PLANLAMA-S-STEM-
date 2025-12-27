import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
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

function UserPanel() {
  const [stations, setStations] = useState([]);
  const [selectedStation, setSelectedStation] = useState('');
  const [weight, setWeight] = useState('');
  const [itemCount, setItemCount] = useState('');
  const [userId, setUserId] = useState('');
  const [date, setDate] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [userRoute, setUserRoute] = useState(null);
  const [routeDate, setRouteDate] = useState('');
  const [routeGeometry, setRouteGeometry] = useState(null);

  useEffect(() => {
    loadStations();
    
    if (!userId) {
      setUserId('user_' + Math.random().toString(36).substr(2, 9));
    }
    
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setDate(tomorrow.toISOString().split('T')[0]);
    setRouteDate(tomorrow.toISOString().split('T')[0]);
  }, []);

  const loadStations = async () => {
    try {
      const response = await axios.get(`${API_URL}/stations`);
      setStations(response.data);
    } catch (error) {
      setMessage({ type: 'error', text: 'İstasyonlar yüklenirken hata oluştu' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!selectedStation || !weight || !itemCount || !date) {
      setMessage({ type: 'error', text: 'Lütfen tüm alanları doldurun' });
      return;
    }

    if (parseFloat(weight) <= 0 || parseInt(itemCount) <= 0) {
      setMessage({ type: 'error', text: 'Ağırlık ve kargo sayısı 0\'dan büyük olmalıdır' });
      return;
    }

    try {
      await axios.post(`${API_URL}/cargos`, {
        station_id: parseInt(selectedStation),
        user_id: userId,
        weight: parseFloat(weight),
        item_count: parseInt(itemCount),
        date: date
      });

      setMessage({ type: 'success', text: 'Kargo başarıyla gönderildi!' });
      setWeight('');
      setItemCount('');
      setSelectedStation('');
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'Kargo gönderilirken hata oluştu' });
    }
  };

  const loadUserRoute = async () => {
    if (!userId || !routeDate) {
      setMessage({ type: 'error', text: 'Lütfen kullanıcı ID ve tarih girin' });
      return;
    }

    try {
      const response = await axios.get(`${API_URL}/user-route/${userId}/${routeDate}`);
      if (response.data && response.data.length > 0) {
        
        const routeMap = {};
        response.data.forEach(item => {
          if (!routeMap[item.id]) {
            routeMap[item.id] = {
              route_id: item.id,
              vehicle_id: item.vehicle_id,
              capacity: item.capacity,
              stations: []
            };
          }
          routeMap[item.id].stations.push({
            station_id: item.station_id,
            name: item.station_name,
            latitude: item.latitude,
            longitude: item.longitude,
            sequence: item.sequence_order
          });
        });
        const route = Object.values(routeMap)[0];
        setUserRoute(route);
        
        
        try {
          const geoResponse = await axios.get(`${API_URL}/route-geometry/${route.route_id}`);
          if (geoResponse.data.geometry) {
            setRouteGeometry(geoResponse.data.geometry);
          } else {
            setRouteGeometry(null);
          }
        } catch (error) {
          setRouteGeometry(null);
        }
      } else {
        setUserRoute(null);
        setRouteGeometry(null);
        setMessage({ type: 'info', text: 'Bu tarih için rota bulunamadı' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Rota yüklenirken hata oluştu' });
    }
  };

  const getRoutePolyline = () => {
    if (!userRoute || !userRoute.stations.length) return [];
    
    
    if (routeGeometry && routeGeometry.length > 0) {
      return routeGeometry;
    }
    
    const sortedStations = [...userRoute.stations].sort((a, b) => a.sequence - b.sequence);
    
    const university = [40.8222, 29.9224];
    return [...sortedStations.map(s => [s.latitude, s.longitude]), university];
  };

  return (
    <div>
      <h2>Kullanıcı Paneli</h2>
      
      {message.text && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
        </div>
      )}

      <div className="card">
        <h3>Kargo Gönder</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Kullanıcı ID</label>
            <input
              type="text"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required
            />
          </div>
          
          <div className="form-group">
            <label>İstasyon Seçin</label>
            <select
              value={selectedStation}
              onChange={(e) => setSelectedStation(e.target.value)}
              required
            >
              <option value="">İstasyon seçin...</option>
              {stations.map(station => (
                <option key={station.id} value={station.id}>
                  {station.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Ağırlık (kg)</label>
            <input
              type="number"
              step="0.01"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Kargo Sayısı</label>
            <input
              type="number"
              value={itemCount}
              onChange={(e) => setItemCount(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Tarih</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary">
            Kargo Gönder
          </button>
        </form>
      </div>

      <div className="card">
        <h3>Rota Bilgilerini Görüntüle</h3>
        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label>Kullanıcı ID</label>
            <input
              type="text"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ flex: 1 }}>
            <label>Tarih</label>
            <input
              type="date"
              value={routeDate}
              onChange={(e) => setRouteDate(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button onClick={loadUserRoute} className="btn btn-primary">
              Rota Yükle
            </button>
          </div>
        </div>

        {userRoute && (
          <div>
            <h4>Araç Bilgileri</h4>
            <p><strong>Araç ID:</strong> {userRoute.vehicle_id}</p>
            <p><strong>Kapasite:</strong> {userRoute.capacity} kg</p>
            
            <h4 style={{ marginTop: '20px' }}>Rota</h4>
            <ol>
              {userRoute.stations
                .sort((a, b) => a.sequence - b.sequence)
                .map((station, index) => (
                  <li key={station.station_id}>
                    {station.name} ({station.latitude.toFixed(4)}, {station.longitude.toFixed(4)})
                  </li>
                ))}
              <li>Kocaeli Üniversitesi Umuttepe (40.8222, 29.9224)</li>
            </ol>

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
                {userRoute.stations
                  .filter(station => 
                    station.name !== 'Umuttepe' && 
                    station.name !== 'Çayırova' && 
                    station.name !== 'Kartepe'
                  ) 
                  .sort((a, b) => a.sequence - b.sequence)
                  .map((station, index) => (
                    <Marker
                      key={station.station_id}
                      position={[station.latitude, station.longitude]}
                    >
                      <Popup>
                        <strong>{station.name}</strong><br />
                        Sıra: {station.sequence}
                      </Popup>
                    </Marker>
                  ))}
                {getRoutePolyline().length > 1 && (
                  <Polyline
                    positions={getRoutePolyline()}
                    color="blue"
                    weight={3}
                  />
                )}
              </MapContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default UserPanel;


