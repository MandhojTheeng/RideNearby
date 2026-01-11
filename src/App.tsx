import { useEffect, useState, useCallback } from 'react'
import { MapContainer, TileLayer, Marker, Polyline } from 'react-leaflet'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  User, Phone, MessageSquare, X, 
  Navigation, AlertCircle,
  CheckCircle2, Map as MapIcon, ChevronLeft, Menu, Activity
} from 'lucide-react'
import L from 'leaflet'


const USER_POS: [number, number] = [27.7172, 85.3240];
const START_POS: [number, number] = [27.7250, 85.3350];
const DRIVER_PHONE = "+9779800000000";


const pulseIcon = L.divIcon({
  className: '',
  html: `
    <div class="relative flex items-center justify-center">
      <div class="absolute w-8 h-8 bg-red-500 rounded-full animate-ping opacity-20"></div>
      <div class="relative w-3 h-3 bg-red-600 rounded-full border border-white"></div>
    </div>
  `
});


const getVehicleIcon = (type: 'car' | 'bike', heading: number, speed: number) => L.divIcon({
  className: 'custom-icon',
  html: `<div style="transform: rotate(${heading}deg); transition: transform 0.1s linear; position: relative; width: 70px; height: 70px; display: flex; align-items: center; justify-content: center;">
      
      ${speed > 0 ? `
        <div style="transform: rotate(-${heading}deg); position: absolute; top: -12px; background: #1a1a1a; color: white; padding: 2px 6px; border-radius: 4px; font-size: 7px; font-weight: 900; white-space: nowrap; border: 1px solid rgba(255,255,255,0.2); letter-spacing: 0.1em; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 50;">
          ${speed} KM/H
        </div>` : ''}

      ${type === 'car' ? `
        <svg width="60" height="60" viewBox="0 0 60 60">
          <ellipse cx="30" cy="45" rx="20" ry="10" fill="#000000" opacity="0.15"/>
          <g transform="translate(30, 30)">
            <rect x="-13" y="-22" width="26" height="44" rx="6" fill="#dc2626" stroke="#991b1b" stroke-width="1"/>
            <rect x="-11" y="-7" width="22" height="16" rx="3" fill="#ef4444" stroke="#991b1b" stroke-width="0.5"/>
            <path d="M -10 -18 L 10 -18 L 11 -9 L -11 -9 Z" fill="#1e293b" />
            <path d="M -8 -17 L -2 -17 L 1 -10 L -4 -10 Z" fill="white" opacity="0.15" />
            <path d="M -10 16 L 10 16 L 9 11 L -9 11 Z" fill="#1e293b" />
            <rect x="-11" y="-22" width="5" height="2" rx="0.5" fill="#fef08a" opacity="0.9"/>
            <rect x="6" y="-22" width="5" height="2" rx="0.5" fill="#fef08a" opacity="0.9"/>
            <rect x="-10" y="21" width="4" height="1.5" rx="0.5" fill="#7f1d1d"/>
            <rect x="6" y="21" width="4" height="1.5" rx="0.5" fill="#7f1d1d"/>
          </g>
        </svg>
      ` : `
        <svg width="60" height="60" viewBox="0 0 60 60">
          <ellipse cx="30" cy="42" rx="12" ry="6" fill="#000000" opacity="0.15"/>
          <g transform="translate(30, 30)">
            <rect x="-2.5" y="8" width="5" height="12" rx="2" fill="#111"/>
            <rect x="-2" y="-18" width="4" height="10" rx="2" fill="#111"/>
            <path d="M -4 -12 L 4 -12 L 5 8 L -5 8 Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="1"/>
            <ellipse cx="0" cy="-2" rx="3.5" ry="6" fill="#3b82f6" stroke="#1e3a8a" stroke-width="0.5"/>
            <rect x="-3" y="2" width="6" height="8" rx="2" fill="#111"/>
            <rect x="-10" y="-10" width="20" height="1.5" rx="1" fill="#4b5563"/>
            <rect x="-11" y="-11" width="3" height="3" rx="1" fill="#111"/>
            <rect x="8" y="-11" width="3" height="3" rx="1" fill="#111"/>
            <path d="M -2 -13 L 2 -13 L 3 -11 L -3 -11 Z" fill="#fef08a" opacity="0.9"/>
          </g>
        </svg>
      `}
    </div>`,
  iconSize: [70, 70],
  iconAnchor: [35, 35]
});

export default function RideNearbyFull() {
  const [phase, setPhase] = useState<'idle' | 'selecting' | 'tracking'>('idle');
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [showArrivalToast, setShowArrivalToast] = useState(false);
  const [vehicle, setVehicle] = useState<'car' | 'bike'>('car');
  
  const [rideData, setRideData] = useState({
    pos: START_POS,
    history: [START_POS] as [number, number][],
    heading: 220,
    eta: 8,
    distance: 2.4,
    speed: 0
  });

  const resetRide = useCallback(() => {
    setPhase('idle');
    setShowCancelConfirm(false);
    setShowArrivalToast(false);
    setRideData({
      pos: START_POS,
      history: [START_POS],
      heading: 220,
      eta: 8,
      distance: 2.4,
      speed: 0
    });
  }, []);

  useEffect(() => {
    if (phase !== 'tracking') return;
    let frameId: number;
    const startTimestamp = Date.now();
    const duration = 15000;

    const update = () => {
      const progress = Math.min((Date.now() - startTimestamp) / duration, 1);
      const lat = START_POS[0] + (USER_POS[0] - START_POS[0]) * progress;
      const lng = START_POS[1] + (USER_POS[1] - START_POS[1]) * progress;
      const angle = Math.atan2(USER_POS[1] - lng, USER_POS[0] - lat) * (180 / Math.PI);
      const currentPos: [number, number] = [lat, lng];

      setRideData(prev => ({
        pos: currentPos,
        history: [...prev.history, currentPos],
        heading: angle,
        eta: Math.max(0, Math.round(8 * (1 - progress))),
        distance: Number((2.4 * (1 - progress)).toFixed(1)),
        speed: progress === 1 ? 0 : Math.floor(28 + Math.random() * 15)
      }));

      if (progress < 1) frameId = requestAnimationFrame(update);
      else setShowArrivalToast(true);
    };

    frameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frameId);
  }, [phase]);

  return (
    <div className="relative h-screen w-full bg-white overflow-hidden font-sans text-slate-900 select-none">
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      
      
      <header className="absolute top-0 inset-x-0 z-[1001] bg-white border-b border-slate-100 px-6 py-4 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-red-600 rounded flex items-center justify-center text-white shadow-sm"><MapIcon size={16} /></div>
          <span className="font-bold text-sm uppercase tracking-widest">RideNearby</span>
        </div>
        <button className="p-2 hover:bg-slate-50 rounded-lg"><Menu size={20} /></button>
      </header>

      
      <div className="absolute top-20 left-6 z-[1000] pointer-events-none">
        <AnimatePresence>
          {phase === 'tracking' && (
            <motion.button 
              initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowCancelConfirm(true)}
              className="pointer-events-auto flex items-center gap-2 bg-white px-5 py-3 border border-slate-200 text-red-600 font-bold text-[10px] uppercase tracking-widest shadow-sm rounded-lg"
            >
              <X size={14} /> Cancel Ride
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div className="absolute top-20 right-6 z-[1000] pointer-events-none">
        <AnimatePresence>
          {phase === 'tracking' && (
            <motion.div initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="pointer-events-auto w-48 bg-white border border-slate-200 p-4 shadow-md rounded-xl">
              <div className="flex items-center gap-3 mb-3 pb-3 border-b border-slate-100">
                <div className="relative">
                  <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center"><User size={16} /></div>
                  <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-green-500 border-2 border-white rounded-full"></div>
                </div>
                <div>
                  <p className="text-xs font-bold">Rajesh K.</p>
                  <p className="text-[7px] text-green-600 font-black uppercase tracking-widest flex items-center gap-1"><Activity size={8}/> Live Tracking</p>
                </div>
              </div>
              <div className="flex justify-between">
                <div><p className="text-[8px] font-bold text-slate-400 uppercase">ETA</p><p className="text-sm font-bold text-red-600">{rideData.eta} min</p></div>
                <div className="text-right"><p className="text-[8px] font-bold text-slate-400 uppercase">Dist</p><p className="text-sm font-bold">{rideData.distance} km</p></div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <MapContainer center={USER_POS} zoom={15} zoomControl={false} style={{ height: '100%', width: '100%' }}>
        <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" />
        <Polyline positions={rideData.history} pathOptions={{ color: '#ef4444', weight: 3, dashArray: '4, 8' }} />
        <Marker position={USER_POS} icon={pulseIcon} />
        <Marker position={rideData.pos} icon={getVehicleIcon(vehicle, rideData.heading, rideData.speed)} />
      </MapContainer>

      {/* --- BOTTOM PANEL --- */}
      <div className="absolute bottom-0 inset-x-0 z-[1000] bg-white border-t border-slate-100 shadow-2xl rounded-t-3xl">
        <div className="max-w-lg mx-auto p-6 md:p-8">
          <AnimatePresence mode="wait">
            {phase === 'idle' && (
              <motion.div key="idle" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <h2 className="text-xl font-bold mb-6 tracking-tight">Request a ride</h2>
                <button onClick={() => setPhase('selecting')} className="w-full flex items-center justify-between bg-slate-50 p-5 border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors group">
                  <span className="text-slate-500 font-medium">Search destination...</span>
                  <Navigation size={18} className="text-red-600 group-hover:translate-x-1 transition-transform" />
                </button>
              </motion.div>
            )}

            {phase === 'selecting' && (
              <motion.div key="select" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <div className="flex items-center gap-2 mb-6">
                  <button onClick={() => setPhase('idle')} className="p-1 hover:bg-slate-50 rounded-md"><ChevronLeft size={20}/></button>
                  <h3 className="text-xs font-black uppercase tracking-widest">Select Class</h3>
                </div>
                <div className="space-y-2 mb-8">
                  {(['car', 'bike'] as const).map(type => (
                    <motion.div 
                      key={type} 
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setVehicle(type)} 
                      className={`cursor-pointer flex items-center justify-between p-5 border-2 transition-all rounded-xl ${vehicle === type ? 'bg-red-600 text-white border-red-600 shadow-lg shadow-red-100' : 'bg-transparent text-slate-500 border-slate-100 hover:border-slate-200'}`}
                    >
                      <p className="font-bold tracking-tight">{type === 'car' ? 'Red Sedan' : 'Express Bike'}</p>
                      <p className={`text-lg font-bold ${vehicle === type ? 'text-white' : 'text-slate-900'}`}>Rs.{type === 'car' ? 450 : 120}</p>
                    </motion.div>
                  ))}
                </div>
                <button onClick={() => setPhase('tracking')} className="w-full py-5 bg-red-600 text-white font-black rounded-xl text-xs uppercase tracking-[0.3em] shadow-xl shadow-red-50 transition-transform active:scale-95">Confirm Booking</button>
              </motion.div>
            )}

            {phase === 'tracking' && (
              <motion.div key="track" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <div className="flex gap-4 mb-6">
                  <motion.button whileTap={{ scale: 0.95 }} onClick={() => window.open(`tel:${DRIVER_PHONE}`)} className="flex-1 py-4 bg-red-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-red-100">
                    <Phone size={14}/> Call
                  </motion.button>
                  <motion.button whileTap={{ scale: 0.95 }} onClick={() => window.open(`sms:${DRIVER_PHONE}`)} className="flex-1 py-4 bg-white border-2 border-red-600 text-red-600 rounded-xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2">
                    <MessageSquare size={14}/> Message
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      
      <AnimatePresence>
        {showArrivalToast && (
          <motion.div initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 100 }} className="absolute bottom-28 inset-x-6 z-[2001] bg-red-600 text-white p-6 flex items-center justify-between rounded-xl shadow-2xl border-2 border-red-700">
              <div className="flex items-center gap-4">
                <div className="bg-white/20 p-2 rounded-full"><CheckCircle2 size={24}/></div>
                <div><p className="font-bold text-sm uppercase tracking-widest">Arrived</p><p className="text-[10px] opacity-80 uppercase tracking-tighter">Captain is at the location</p></div>
              </div>
              <button onClick={resetRide} className="bg-white text-red-600 px-6 py-2 rounded-lg text-[10px] font-black uppercase">Finish</button>
          </motion.div>
        )}
      </AnimatePresence>

      
      <AnimatePresence>
        {showCancelConfirm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[3000] bg-white/95 backdrop-blur-md flex items-center justify-center p-6">
            <div className="bg-white border border-slate-200 p-10 w-full max-w-xs text-center shadow-2xl rounded-2xl">
              <div className="w-12 h-12 bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-6 rounded-full"><AlertCircle size={28} /></div>
              <h3 className="text-sm font-black mb-8 uppercase tracking-widest text-slate-900">Cancel Ride?</h3>
              <div className="flex flex-col gap-2">
                <button onClick={resetRide} className="w-full py-4 bg-red-600 text-white font-black text-[10px] uppercase tracking-widest rounded-lg">Yes, Cancel</button>
                <button onClick={() => setShowCancelConfirm(false)} className="w-full py-4 text-slate-400 font-bold text-[10px] uppercase tracking-widest">Back</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}