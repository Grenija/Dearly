import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Eye, EyeOff, MapPin, Navigation } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState } from '../components/UI';

const createHeartIcon = () =>
  L.divIcon({
    className: 'dearly-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:999px;background:#E8B8C8;border:2px solid #FFF9F5;box-shadow:0 4px 10px rgba(104,84,90,0.28);display:flex;align-items:center;justify-content:center;color:#FFF9F5;font-size:13px;">♡</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });

export default function MemoryMapPage() {
  const { user, updateUserState } = useAuth();
  const { showToast } = useToast();
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const [pins, setPins] = useState([]);
  const [selectedPin, setSelectedPin] = useState(null);
  const [loading, setLoading] = useState(true);

  const locationEnabled = user?.preferences?.locationSharingEnabled ?? false;

  const loadMap = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/map');
      setPins(data.pins || []);
      if (data.pins?.length && !selectedPin) {
        setSelectedPin(data.pins[0]);
      }
    } catch {
      showToast('Could not load memory map.', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedPin, showToast]);

  useEffect(() => {
    loadMap();
  }, [loadMap]);

  const coordPins = pins.filter((p) => typeof p.lat === 'number' && typeof p.lng === 'number');

  useEffect(() => {
    if (!mapContainerRef.current) return undefined;
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const center = coordPins.length > 0 ? [coordPins[0].lat, coordPins[0].lng] : [48.8566, 2.3522];
    const map = L.map(mapContainerRef.current).setView(center, coordPins.length > 0 ? 5 : 2);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const icon = createHeartIcon();
    coordPins.forEach((pin) => {
      const marker = L.marker([pin.lat, pin.lng], { icon }).addTo(map);
      marker.on('click', () => setSelectedPin(pin));
    });

    if (coordPins.length > 1) {
      const bounds = L.latLngBounds(coordPins.map((p) => [p.lat, p.lng]));
      map.fitBounds(bounds, { padding: [40, 40] });
    }

    mapInstanceRef.current = map;
    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [coordPins.length, pins.length]);

  const toggleLocationPrivacy = async () => {
    try {
      const next = !locationEnabled;
      const { data } = await api.put('/auth/profile', {
        preferences: { locationSharingEnabled: next },
      });
      updateUserState(data.user);
      showToast(next ? 'Location coordinates enabled for your private map.' : 'Location privacy shield active.');
    } catch {
      showToast('Could not update location privacy.', 'error');
    }
  };

  if (loading) return <LoadingState label="Unfolding your personal world map..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Personal Memory Map</h1>
          <p className="text-sm text-muted">
            Revisit favorite cafés, university corners, travel cities, and pinned coordinates.
          </p>
        </div>
        <button type="button" onClick={toggleLocationPrivacy} className="dearly-btn-soft text-xs">
          {locationEnabled ? <Eye className="w-4 h-4 text-dusty" /> : <EyeOff className="w-4 h-4 text-muted" />}
          {locationEnabled ? 'Location Tagging: Optional On' : 'Location Privacy: Hidden by Default'}
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 dearly-card overflow-hidden p-2">
          <div ref={mapContainerRef} className="w-full h-[430px] rounded-2xl z-10" />
          <p className="text-[11px] text-muted px-3 py-2 flex items-center gap-1.5">
            <Navigation className="w-3 h-3 text-dusty" />
            Add latitude & longitude when uploading gallery photos to drop custom heart pins on the map.
          </p>
        </div>

        <div className="lg:col-span-4 space-y-4">
          {selectedPin && (
            <div className="dearly-card p-5 space-y-3 bg-gradient-to-br from-blush/35 to-cream">
              <span className="px-2.5 py-0.5 rounded-full bg-white text-[10px] uppercase tracking-wider text-dusty font-semibold">
                {selectedPin.type}
              </span>
              {selectedPin.mediaUrl && (
                <img
                  src={resolveMediaUrl(selectedPin.mediaUrl)}
                  alt={selectedPin.title}
                  className="h-36 w-full object-cover rounded-xl"
                />
              )}
              <h3 className="font-serif text-xl text-cocoa">{selectedPin.title}</h3>
              <p className="text-xs text-muted flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-dusty" />
                {selectedPin.location || `${selectedPin.lat}, ${selectedPin.lng}`} ·{' '}
                {format(new Date(selectedPin.date), 'MMM d, yyyy')}
              </p>
              {selectedPin.subtitle && <p className="text-xs text-cocoa/80">{selectedPin.subtitle}</p>}
              <Link
                to={
                  selectedPin.type === 'journal'
                    ? `/app/diary?id=${selectedPin.id}`
                    : selectedPin.type === 'milestone'
                    ? '/app/milestones'
                    : '/app/gallery'
                }
                className="dearly-btn-primary text-xs w-full"
              >
                Open Memory
              </Link>
            </div>
          )}

          <div className="dearly-card p-5 space-y-3 max-h-72 overflow-y-auto">
            <h3 className="font-serif text-lg text-cocoa">Tagged Places ({pins.length})</h3>
            {pins.length === 0 ? (
              <EmptyState
                title="No locations pinned yet"
                description="Add a place name or coordinates to a diary entry, gallery photo, or milestone."
              />
            ) : (
              pins.map((p) => (
                <button
                  key={`${p.type}-${p.id}`}
                  type="button"
                  onClick={() => {
                    setSelectedPin(p);
                    if (mapInstanceRef.current && p.lat && p.lng) {
                      mapInstanceRef.current.setView([p.lat, p.lng], 12);
                    }
                  }}
                  className={`w-full text-left rounded-2xl p-3 border text-xs transition ${
                    selectedPin?.id === p.id ? 'bg-blush/45 border-dusty' : 'bg-cream border-roseSoft/35 hover:bg-blush/20'
                  }`}
                >
                  <p className="font-medium text-cocoa">{p.title}</p>
                  <p className="text-muted mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-dusty" /> {p.location || `${p.lat}, ${p.lng}`}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
