import React, { useState, useEffect, useRef } from "react";

export default function FlightPredict() {
  const [formData, setFormData] = useState({
    DEPARTURE_DELAY: "",
    TAXI_OUT: "",
    TAXI_IN: "",
    AIR_TIME: "",
    ELAPSED_TIME: "",
    SCHEDULED_TIME: "",
    WEATHER_DELAY: "",
    ORIGIN_AIRPORT: "",
    DESTINATION_AIRPORT: "",
    AIRLINE: "",
  });

  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [formActive, setFormActive] = useState(false);
  const [routeData, setRouteData] = useState(null);
  const [mapLoading, setMapLoading] = useState(false);
  const mapRef = useRef(null);
  const [isClicked,setIsClicked]=useState(false)
  // Field configuration for proper input types and validation
  const fieldConfig = {
    DEPARTURE_DELAY: { type: "number", step: "0.1", isFloat: true },
    TAXI_OUT: { type: "number", step: "0.1", isFloat: true },
    TAXI_IN: { type: "number", step: "0.1", isFloat: true },
    AIR_TIME: { type: "number", step: "0.1", isFloat: true },
    ELAPSED_TIME: { type: "number", step: "0.1", isFloat: true },
    SCHEDULED_TIME: { type: "number", step: "0.1", isFloat: true },
    WEATHER_DELAY: { type: "number", step: "0.1", isFloat: true },
    ORIGIN_AIRPORT: { type: "number", step: "1", isFloat: false },
    DESTINATION_AIRPORT: { type: "number", step: "1", isFloat: false },
    AIRLINE: { type: "number", step: "1", isFloat: false },
  };

  // Enhanced airport mapping with real US coordinates
  const fetchAirportData = async (airportId) => {
    try {
      const airportMap = {
        1: { iata: "JFK", lat: 40.6413, lng: -73.7781, name: "John F. Kennedy International", city: "New York, NY" },
        2: { iata: "LAX", lat: 33.9416, lng: -118.4085, name: "Los Angeles International", city: "Los Angeles, CA" },
        3: { iata: "ORD", lat: 41.9742, lng: -87.9073, name: "Chicago O'Hare International", city: "Chicago, IL" },
        4: { iata: "DFW", lat: 32.8998, lng: -97.0403, name: "Dallas/Fort Worth International", city: "Dallas, TX" },
        5: { iata: "DEN", lat: 39.8561, lng: -104.6737, name: "Denver International", city: "Denver, CO" },
        6: { iata: "ATL", lat: 33.6407, lng: -84.4277, name: "Hartsfield-Jackson Atlanta International", city: "Atlanta, GA" },
        7: { iata: "SFO", lat: 37.6213, lng: -122.3790, name: "San Francisco International", city: "San Francisco, CA" },
        8: { iata: "SEA", lat: 47.4502, lng: -122.3088, name: "Seattle-Tacoma International", city: "Seattle, WA" },
        9: { iata: "MIA", lat: 25.7959, lng: -80.2870, name: "Miami International", city: "Miami, FL" },
        10: { iata: "BOS", lat: 42.3656, lng: -71.0096, name: "Boston Logan International", city: "Boston, MA" }
      };
      
      return airportMap[airportId] || { 
        iata: `AP${airportId}`, 
        lat: 39.8283, 
        lng: -98.5795, 
        name: `Airport ${airportId}`,
        city: "Unknown, US"
      };
    } catch (error) {
      console.error('Error fetching airport data:', error);
      return null;
    }
  };

  // Convert lat/lng to SVG coordinates for US map
  const latLngToSVG = (lat, lng) => {
    // US bounds: lat 24.396308 to 49.384358, lng -125.0 to -66.93457
    const mapBounds = {
      minLat: 24.396308,
      maxLat: 49.384358,
      minLng: -125.0,
      maxLng: -66.93457
    };
    
    const x = ((lng - mapBounds.minLng) / (mapBounds.maxLng - mapBounds.minLng)) * 800;
    const y = ((mapBounds.maxLat - lat) / (mapBounds.maxLat - mapBounds.minLat)) * 500;
    
    return { x, y };
  };

  // Initialize map with route data
  const initializeMap = async (originId, destId, isDelayed) => {
    setMapLoading(true);
    try {
      const origin = await fetchAirportData(parseInt(originId));
      const destination = await fetchAirportData(parseInt(destId));
      
      if (!origin || !destination) {
        throw new Error('Airport data not found');
      }

      // Convert coordinates to SVG positions
      const originSVG = latLngToSVG(origin.lat, origin.lng);
      const destSVG = latLngToSVG(destination.lat, destination.lng);

      // Calculate great circle distance
      const R = 6371; // Earth's radius in km
      const dLat = (destination.lat - origin.lat) * Math.PI / 180;
      const dLng = (destination.lng - origin.lng) * Math.PI / 180;
      const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(origin.lat * Math.PI / 180) * Math.cos(destination.lat * Math.PI / 180) *
                Math.sin(dLng/2) * Math.sin(dLng/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      const distance = R * c;

      setRouteData({
        origin,
        destination,
        originSVG,
        destSVG,
        isDelayed,
        distance: Math.round(distance),
      });
    } catch (error) {
      console.error('Map initialization error:', error);
      setError('Failed to load route map');
    } finally {
      setMapLoading(false);
    }
  };

  // Handle input change with proper validation
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Handle form submit
  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError("");
    setPrediction(null);
    setRouteData(null);
    setIsClicked(!isClicked)
    try {
      const processedData = {};
      Object.keys(formData).forEach((key) => {
        const config = fieldConfig[key];
        processedData[key] = config.isFloat 
          ? parseFloat(formData[key]) 
          : parseInt(formData[key]);
      });

      const response = await fetch("https://flight-delay-backend-hbw3.onrender.com/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(processedData),
      });

      if (!response.ok) throw new Error("Server error, try again!");

      const data = await response.json();
      setPrediction(data);
      
      // Initialize map with route visualization
      if (formData.ORIGIN_AIRPORT && formData.DESTINATION_AIRPORT) {
        await initializeMap(
          formData.ORIGIN_AIRPORT, 
          formData.DESTINATION_AIRPORT, 
          data.predicted_arrival_delay > 0
        );
      }
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  // 3D Realistic airplane component
  const Realistic3DAirplane = ({ x, y, rotation = 0, scale = 1, color = "#2563eb", opacity = 1 }) => (
    <g transform={`translate(${x}, ${y}) rotate(${rotation}) scale(${scale})`} opacity={opacity}>
      <defs>
        <linearGradient id={`fuselageGrad${x}${y}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9"/>
          <stop offset="30%" stopColor={color} stopOpacity="1"/>
          <stop offset="70%" stopColor={color} stopOpacity="0.8"/>
          <stop offset="100%" stopColor="#000000" stopOpacity="0.3"/>
        </linearGradient>
        <linearGradient id={`wingGrad${x}${y}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.7"/>
          <stop offset="50%" stopColor={color} stopOpacity="0.9"/>
          <stop offset="100%" stopColor="#333333" stopOpacity="0.4"/>
        </linearGradient>
        <filter id={`shadow3d${x}${y}`} x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="3" dy="6" stdDeviation="4" floodColor="#000000" floodOpacity="0.3"/>
        </filter>
      </defs>
      
      {/* Shadow beneath airplane */}
      <ellipse cx="2" cy="8" rx="35" ry="12" fill="#000000" opacity="0.2" />
      
      {/* Main fuselage with 3D effect */}
      <ellipse cx="0" cy="0" rx="35" ry="5" fill={`url(#fuselageGrad${x}${y})`} filter={`url(#shadow3d${x}${y})`}/>
      <ellipse cx="5" cy="-1" rx="32" ry="3" fill="#ffffff" opacity="0.3"/>
      
      {/* Wings with 3D perspective */}
      <g>
        {/* Main wings */}
        <ellipse cx="-8" cy="0" rx="20" ry="12" fill={`url(#wingGrad${x}${y})`} opacity="0.9"/>
        <ellipse cx="-8" cy="-2" rx="18" ry="8" fill="#ffffff" opacity="0.2"/>
        
        {/* Wing tips */}
        <ellipse cx="-25" cy="-8" rx="3" ry="8" fill={color} opacity="0.8"/>
        <ellipse cx="-25" cy="8" rx="3" ry="8" fill={color} opacity="0.8"/>
      </g>
      
      {/* Tail section */}
      <g>
        {/* Horizontal stabilizer */}
        <ellipse cx="-30" cy="0" rx="8" ry="6" fill={`url(#wingGrad${x}${y})`} opacity="0.8"/>
        <ellipse cx="-30" cy="-1" rx="6" ry="4" fill="#ffffff" opacity="0.2"/>
        
        {/* Vertical stabilizer */}
        <polygon points="-32,-2 -38,-12 -36,-12 -28,-2 -32,2 -38,2" fill={`url(#fuselageGrad${x}${y})`}/>
        <polygon points="-30,-1 -36,-10 -34,-10 -26,-1" fill="#ffffff" opacity="0.3"/>
      </g>
      
      {/* Nose cone with 3D highlight */}
      <ellipse cx="30" cy="0" rx="8" ry="3" fill={`url(#fuselageGrad${x}${y})`}/>
      <ellipse cx="32" cy="-0.5" rx="6" ry="2" fill="#ffffff" opacity="0.4"/>
      
      {/* Engine details */}
      <ellipse cx="-15" cy="-10" rx="4" ry="6" fill="#333333" opacity="0.8"/>
      <ellipse cx="-15" cy="10" rx="4" ry="6" fill="#333333" opacity="0.8"/>
      <circle cx="-15" cy="-10" r="3" fill="#ffffff" opacity="0.3"/>
      <circle cx="-15" cy="10" r="3" fill="#ffffff" opacity="0.3"/>
      
      {/* Wing details and windows */}
      <rect x="-20" y="-10" width="25" height="1" fill="#ffffff" opacity="0.6"/>
      <rect x="-20" y="9" width="25" height="1" fill="#ffffff" opacity="0.6"/>
      
      {/* Cockpit windows */}
      <ellipse cx="20" cy="0" rx="6" ry="2" fill="#87CEEB" opacity="0.7"/>
      <ellipse cx="22" cy="0" rx="4" ry="1.5" fill="#ffffff" opacity="0.3"/>
      
      {/* Passenger windows */}
      {[-5, 0, 5, 10, 15].map((windowX, i) => (
        <circle key={i} cx={windowX} cy="0" r="1.5" fill="#87CEEB" opacity="0.6"/>
      ))}
    </g>
  );

  // Simple airplane for map (keep the original simpler version for map)
  const RealisticAirplane = ({ x, y, rotation = 0, scale = 1, color = "#2563eb" }) => (
    <g transform={`translate(${x}, ${y}) rotate(${rotation}) scale(${scale})`}>
      {/* Airplane body */}
      <ellipse cx="0" cy="0" rx="25" ry="4" fill={color} opacity="0.9"/>
      {/* Wings */}
      <ellipse cx="-5" cy="0" rx="15" ry="8" fill={color} opacity="0.8"/>
      {/* Tail */}
      <polygon points="-20,-2 -30,-1 -30,1 -20,2" fill={color} opacity="0.9"/>
      {/* Vertical stabilizer */}
      <polygon points="-25,0 -30,-4 -28,-4 -23,0" fill={color} opacity="0.8"/>
      {/* Nose */}
      <ellipse cx="20" cy="0" rx="5" ry="2" fill={color}/>
      {/* Wing details */}
      <rect x="-15" y="-6" width="20" height="1" fill="white" opacity="0.6"/>
      <rect x="-15" y="5" width="20" height="1" fill="white" opacity="0.6"/>
    </g>
  );

  // US Map with Route Visualization
  const USMapWithRoute = ({ routeData, mapLoading }) => {
    if (mapLoading) {
      return (
        <div className="h-96 bg-gradient-to-br from-blue-50 to-indigo-100 rounded-xl border-2 border-gray-200 flex items-center justify-center">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-2"></div>
            <p className="text-blue-600 font-medium">Loading US route map...</p>
          </div>
        </div>
      );
    }

    if (!routeData) {
      return (
        <div className="h-96 bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl border-2 border-gray-200 flex items-center justify-center">
          <div className="text-center text-gray-500">
            <span className="text-4xl mb-2 block">🗺️</span>
            <p>US route map will appear after prediction</p>
          </div>
        </div>
      );
    }

    return (
      <div className="relative h-96 bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 rounded-xl border-2 border-gray-200 overflow-hidden shadow-2xl">
        {/* Map Header */}
        <div className="absolute top-0 left-0 right-0 bg-black/50 backdrop-blur-sm border-b border-gray-600 p-4 z-20">
          <div className="flex justify-between items-center text-white">
            <h4 className="font-bold text-lg">🇺🇸 United States Flight Route</h4>
            <div className="flex items-center space-x-3 text-sm">
              <div className="flex items-center space-x-2">
                <span className={`w-3 h-3 rounded-full ${routeData.isDelayed ? 'bg-red-500' : 'bg-green-500'} animate-pulse`}></span>
                <span className="font-medium">{routeData.isDelayed ? 'Delayed Flight' : 'On-Time Flight'}</span>
              </div>
              <div className="text-xs bg-white/20 px-2 py-1 rounded">
                {routeData.distance} km
              </div>
            </div>
          </div>
        </div>

        {/* US Map SVG */}
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 800 500" style={{ top: '60px' }}>
          <defs>
            <linearGradient id="routeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={routeData.isDelayed ? "#ef4444" : "#22c55e"} stopOpacity="0.9" />
              <stop offset="50%" stopColor={routeData.isDelayed ? "#f59e0b" : "#3b82f6"} stopOpacity="0.7" />
              <stop offset="100%" stopColor={routeData.isDelayed ? "#dc2626" : "#16a34a"} stopOpacity="0.9" />
            </linearGradient>
            <filter id="glow">
              <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
              <feMerge> 
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
            <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="2" dy="4" stdDeviation="3" floodOpacity="0.4"/>
            </filter>
            <radialGradient id="airportGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="white" stopOpacity="0.8"/>
              <stop offset="100%" stopColor="transparent" stopOpacity="0"/>
            </radialGradient>
          </defs>
          
          {/* Simplified US Outline */}
          <path
            d="M 150 200 L 200 180 L 250 190 L 300 170 L 350 160 L 400 150 L 450 160 L 500 170 L 550 180 L 600 190 L 650 200 L 680 220 L 700 250 L 680 280 L 650 300 L 600 320 L 550 330 L 500 340 L 450 350 L 400 360 L 350 350 L 300 340 L 250 350 L 200 360 L 150 350 L 120 320 L 100 280 L 120 240 L 150 200 Z"
            fill="rgba(99, 102, 241, 0.1)"
            stroke="rgba(99, 102, 241, 0.3)"
            strokeWidth="2"
          />
          
          {/* State boundaries (simplified) */}
          <g stroke="rgba(99, 102, 241, 0.2)" strokeWidth="1" fill="none">
            <line x1="200" y1="180" x2="200" y2="360" />
            <line x1="300" y1="170" x2="300" y2="340" />
            <line x1="400" y1="150" x2="400" y2="360" />
            <line x1="500" y1="170" x2="500" y2="340" />
            <line x1="600" y1="190" x2="600" y2="320" />
            <line x1="150" y1="250" x2="680" y2="250" />
            <line x1="120" y1="300" x2="650" y2="300" />
          </g>

          {/* Flight Route Path */}
          <path
            d={`M ${routeData.originSVG.x} ${routeData.originSVG.y} Q ${(routeData.originSVG.x + routeData.destSVG.x) / 2} ${Math.min(routeData.originSVG.y, routeData.destSVG.y) - 50} ${routeData.destSVG.x} ${routeData.destSVG.y}`}
            stroke="url(#routeGradient)"
            strokeWidth="4"
            fill="none"
            strokeDasharray="10,5"
            filter="url(#glow)"
            className="animate-pulse"
          />

          {/* Origin Airport */}
          <g>
            <circle 
              cx={routeData.originSVG.x} 
              cy={routeData.originSVG.y} 
              r="12" 
              fill="url(#airportGlow)" 
              className="animate-pulse" 
            />
            <circle 
              cx={routeData.originSVG.x} 
              cy={routeData.originSVG.y} 
              r="8" 
              fill="#22c55e" 
              stroke="white" 
              strokeWidth="3" 
              filter="url(#shadow)" 
            />
            <text 
              x={routeData.originSVG.x} 
              y={routeData.originSVG.y - 20} 
              textAnchor="middle" 
              fontSize="12" 
              fill="white" 
              fontWeight="bold"
            >
              {routeData.origin.iata}
            </text>
          </g>

          {/* Destination Airport */}
          <g>
            <circle 
              cx={routeData.destSVG.x} 
              cy={routeData.destSVG.y} 
              r="12" 
              fill="url(#airportGlow)" 
              className="animate-pulse" 
            />
            <circle 
              cx={routeData.destSVG.x} 
              cy={routeData.destSVG.y} 
              r="8" 
              fill="#ef4444" 
              stroke="white" 
              strokeWidth="3" 
              filter="url(#shadow)" 
            />
            <text 
              x={routeData.destSVG.x} 
              y={routeData.destSVG.y - 20} 
              textAnchor="middle" 
              fontSize="12" 
              fill="white" 
              fontWeight="bold"
            >
              {routeData.destination.iata}
            </text>
          </g>

          {/* Animated Realistic Airplane along the route */}
          <g className="animate-pulse">
            <animateTransform
              attributeName="transform"
              type="translate"
              values={`${routeData.originSVG.x},${routeData.originSVG.y};${(routeData.originSVG.x + routeData.destSVG.x) / 2},${Math.min(routeData.originSVG.y, routeData.destSVG.y) - 50};${routeData.destSVG.x},${routeData.destSVG.y}`}
              dur="8s"
              repeatCount="indefinite"
            />
            <RealisticAirplane 
              x={0} 
              y={0} 
              rotation={Math.atan2(routeData.destSVG.y - routeData.originSVG.y, routeData.destSVG.x - routeData.originSVG.x) * 180 / Math.PI}
              scale={0.8}
              color={routeData.isDelayed ? "#ef4444" : "#22c55e"}
            />
          </g>
        </svg>

        {/* Airport Info Cards */}
        <div className="absolute bottom-4 left-4 bg-black/70 backdrop-blur-sm rounded-lg p-3 shadow-lg border border-white/20 max-w-64 text-white">
          <div className="text-sm">
            <div className="flex items-center space-x-2 mb-2">
              <span className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></span>
              <span className="font-bold text-green-400">{routeData.origin.iata}</span>
              <span className="text-xs text-gray-400">ORIGIN</span>
            </div>
            <p className="text-gray-300 text-xs font-medium">{routeData.origin.city}</p>
            <p className="text-gray-400 text-xs truncate">{routeData.origin.name}</p>
          </div>
        </div>
        
        <div className="absolute bottom-4 right-4 bg-black/70 backdrop-blur-sm rounded-lg p-3 shadow-lg border border-white/20 max-w-64 text-white">
          <div className="text-sm">
            <div className="flex items-center space-x-2 mb-2">
              <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></span>
              <span className="font-bold text-red-400">{routeData.destination.iata}</span>
              <span className="text-xs text-gray-400">DESTINATION</span>
            </div>
            <p className="text-gray-300 text-xs font-medium">{routeData.destination.city}</p>
            <p className="text-gray-400 text-xs truncate">{routeData.destination.name}</p>
          </div>
        </div>
      </div>
    );
  };

  // Result badge component
  const ResultBadge = ({ delay }) => {
    const isDelayed = delay > 0;
    
    return (
      <div className={`inline-flex items-center px-6 py-3 rounded-full text-white font-semibold text-lg shadow-lg transform transition-all duration-300 hover:scale-105 ${
        isDelayed 
          ? 'bg-gradient-to-r from-red-500 to-red-600' 
          : 'bg-gradient-to-r from-green-500 to-green-600'
      }`}>
        <span className="mr-2">
          {isDelayed ? '⚠️' : '✅'}
        </span>
        {isDelayed 
          ? `Delayed by ${Math.abs(delay)} minutes`
          : delay === 0 
            ? 'On Time'
            : `Early by ${Math.abs(delay)} minutes`
        }
      </div>
    );
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-r from-slate-50 to-sky-300">
      {/* Custom Styles */}
      <style dangerouslySetInnerHTML={{
        __html: `
          @keyframes takeoff-3d {
            0% {
              transform: translate(-150px, calc(100vh + 50px)) rotate(15deg) scale(0.6);
              opacity: 0;
              filter: blur(2px);
            }
            10% {
              opacity: 0.8;
              filter: blur(1px);
            }
            20% {
              transform: translate(10vw, 85vh) rotate(25deg) scale(0.8);
              opacity: 1;
              filter: blur(0px);
            }
            40% {
              transform: translate(30vw, 60vh) rotate(35deg) scale(1);
            }
            60% {
              transform: translate(55vw, 35vh) rotate(42deg) scale(1.2);
            }
            80% {
              transform: translate(80vw, 15vh) rotate(48deg) scale(1.4);
            }
            95% {
              opacity: 0.8;
              filter: blur(1px);
            }
            100% {
              transform: translate(calc(100vw + 150px), -80px) rotate(52deg) scale(1.6);
              opacity: 0;
              filter: blur(2px);
            }
          }
          
          .animate-takeoff-3d {
            animation: takeoff-3d 18s cubic-bezier(0.25, 0.46, 0.45, 0.94) infinite;
          }
          
          @keyframes cruising-high {
            0% {
              transform: translate(-100px, 15vh) rotate(-5deg) scale(0.4);
              opacity: 0.3;
            }
            25% {
              transform: translate(25vw, 25vh) rotate(2deg) scale(0.5);
              opacity: 0.6;
            }
            50% {
              transform: translate(50vw, 20vh) rotate(-3deg) scale(0.6);
              opacity: 0.7;
            }
            75% {
              transform: translate(75vw, 30vh) rotate(4deg) scale(0.5);
              opacity: 0.5;
            }
            100% {
              transform: translate(calc(100vw + 100px), 18vh) rotate(-8deg) scale(0.4);
              opacity: 0.3;
            }
          }
          
          .animate-cruising-high {
            animation: cruising-high 28s linear infinite;
          }

          @keyframes landing-approach {
            0% {
              transform: translate(calc(100vw + 120px), 40vh) rotate(-25deg) scale(1.2);
              opacity: 0;
            }
            15% {
              opacity: 0.9;
            }
            30% {
              transform: translate(75vw, 55vh) rotate(-15deg) scale(1);
            }
            60% {
              transform: translate(40vw, 70vh) rotate(-8deg) scale(0.9);
            }
            85% {
              transform: translate(15vw, 85vh) rotate(-3deg) scale(0.8);
            }
            100% {
              transform: translate(-120px, 95vh) rotate(2deg) scale(0.7);
              opacity: 0;
            }
          }
          
          .animate-landing-approach {
            animation: landing-approach 22s cubic-bezier(0.42, 0, 0.58, 1) infinite;
          }
          
          .form-backdrop {
            background: 
              radial-gradient(circle at 30% 20%, rgba(59, 130, 246, 0.1) 0%, transparent 50%),
              radial-gradient(circle at 70% 80%, rgba(139, 92, 246, 0.1) 0%, transparent 50%),
              linear-gradient(135deg, rgba(59, 130, 246, 0.05) 0%, rgba(139, 92, 246, 0.05) 100%);
          }
        `
      }} />

      {/* Animated Background */}
      <div className={`absolute inset-0 form-backdrop transition-opacity duration-500 ${formActive ? 'opacity-30' : 'opacity-100'}`}>
        <div className="absolute inset-0 bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50"></div>
      </div>
      
      {/* Multiple 3D Realistic Animated Planes */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        {/* Main 3D takeoff airplane - bottom left to top right */}
        <div className="animate-takeoff-3d opacity-25">
          <Realistic3DAirplane x={0} y={0} rotation={0} scale={1} color="#2563eb" />
        </div>
        
        {/* High altitude cruising airplane */}
        <div className="animate-cruising-high opacity-15" style={{animationDelay: '6s'}}>
          <Realistic3DAirplane x={0} y={0} rotation={0} scale={1} color="#7c3aed" opacity={0.7} />
        </div>
        
        {/* Landing approach airplane - right to left */}
        <div className="animate-landing-approach opacity-20" style={{animationDelay: '12s'}}>
          <Realistic3DAirplane x={0} y={0} rotation={0} scale={1} color="#059669" />
        </div>
        
        {/* Additional takeoff with delay for variety */}
        <div className="animate-takeoff-3d opacity-18" style={{animationDelay: '20s', animationDuration: '16s'}}>
          <Realistic3DAirplane x={0} y={0} rotation={0} scale={1} color="#dc2626" />
        </div>
      </div>

      {/* Navbar */}
      <header className="relative z-20 w-full flex justify-between items-center px-8 py-6 bg-white/80 backdrop-blur-md shadow-lg">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full flex items-center justify-center">
            <span className="text-white text-sm font-bold">✈</span>
          </div>
          <span className="font-bold text-xl bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            FlightPredict AI
          </span>
        </div>
        <nav className="hidden md:flex space-x-8 text-gray-700">
          <a href="#" className="hover:text-blue-600 transition-colors duration-200 font-medium">Home</a>
          <a href="#" className="hover:text-blue-600 transition-colors duration-200 font-medium">Analytics</a>
          <a href="#" className="hover:text-blue-600 transition-colors duration-200 font-medium">About</a>
        </nav>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex flex-col items-center justify-center min-h-[calc(100vh-120px)] px-4 py-8">
        <div className="animate-float mb-8 text-center">
          <h1 className="text-5xl font-extrabold bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent tracking-tight mb-4">
            AI Flight Delay Predictor
          </h1>
          <p className="text-gray-600 text-lg max-w-2xl leading-relaxed">
            Harness the power of machine learning to predict flight delays with unprecedented accuracy
          </p>
        </div>

        {/* Form Card */}
        <div 
          className="w-full max-w-4xl relative"
          onFocus={() => setFormActive(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) {
              setFormActive(false);
            }
          }}
        >
          <div className="bg-white/90 backdrop-blur-xl shadow-2xl rounded-3xl border border-white/20 overflow-hidden transform transition-all duration-300 hover:scale-[1.02] hover:shadow-3xl">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 h-2"></div>
            
            <div className="p-8">
         {!isClicked?
         <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {Object.keys(formData).map((field) => (
                  <div key={field} className="group">
                    <label className="block text-sm font-bold text-gray-700 mb-2 group-focus-within:text-blue-600 transition-colors duration-200">
                      {field.replace(/_/g, " ")}
                      <span className="text-xs text-gray-500 ml-1">
                        ({fieldConfig[field].isFloat ? 'decimal' : 'integer'})
                      </span>
                    </label>
                    <input
                      type={fieldConfig[field].type}
                      step={fieldConfig[field].step}
                      name={field}
                      value={formData[field]}
                      onChange={handleChange}
                      className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 placeholder-gray-400 transition-all duration-200 bg-white/50"
                      placeholder={`Enter ${field.replace(/_/g, " ").toLowerCase()}`}
                      required
                    />
                  </div>
                ))}

                {/* Submit Button */}
                <div className="col-span-2 flex justify-center mt-6">
                  <button
                    onClick={handleSubmit}
                    disabled={loading}
                    className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 text-white font-bold px-12 py-4 rounded-2xl shadow-xl transition-all duration-300 transform hover:scale-105 hover:shadow-2xl disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                  >
                    <span className="flex items-center space-x-2">
                      {loading ? (
                        <>
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          <span>Analyzing Flight Data...</span>
                        </>
                      ) : (
                        <div >
                          <span>🚀</span>
                          <span>Predict Flight Status</span>
                        </div> 
                      )}
                    </span>
                  </button>
                </div>
              </div>
         </>:
         <>
         </>}

              {/* Results */}
              {isClicked && prediction && (
                <div className="mt-8 text-center transform transition-all duration-500 animate-float">
                  <h3 className="text-xl font-bold text-gray-700 mb-4">
                    🎯 Prediction Result
                  </h3>
                  <ResultBadge delay={prediction.predicted_arrival_delay} />
                  
                  {/* US Map with Route Visualization */}
                  <div className="mt-8">
                    <USMapWithRoute routeData={routeData} mapLoading={mapLoading} />
                  </div>
                </div>
              )}

              {error && (
                <div className="mt-8 text-center transform transition-all duration-500">
                  <div className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-full shadow-lg">
                    <span className="mr-2">❌</span>
                    <span className="font-semibold">Error: {error}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        {
          isClicked &&

              <div className="col-span-2 flex justify-center mt-6">
                  <button
                   onClick={()=>{setIsClicked(!isClicked)}}
                    disabled={loading}
                    className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 text-white font-bold px-12 py-4 rounded-2xl shadow-xl transition-all duration-300 transform hover:scale-105 hover:shadow-2xl disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                  >
                    <span className="flex items-center space-x-2">
                      {loading ? (
                        <>
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          <span>Analyzing Flight Data...</span>
                        </>
                      ) : (
                        <div >
                          <span>🚀</span>
                          <span>Predict Flight Status Again</span>
                        </div> 
                      )}
                    </span>
                  </button>
                </div>
        }
        {/* Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12 max-w-4xl w-full">
          {[
            { icon: '🤖', title: 'AI Powered', desc: 'Advanced machine learning algorithms' },
            { icon: '📊', title: 'Real-time Data', desc: 'Live flight and weather information' },
            { icon: '🎯', title: 'Accurate Predictions', desc: 'Industry-leading prediction accuracy' }
          ].map((feature, index) => (
            <div key={index} className="bg-white/70 backdrop-blur-md rounded-2xl p-6 text-center shadow-lg border border-white/20 transform transition-all duration-300 hover:scale-105">
              <div className="text-3xl mb-3">{feature.icon}</div>
              <h3 className="font-bold text-gray-800 mb-2">{feature.title}</h3>
              <p className="text-gray-600 text-sm">{feature.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}