import React, { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import "./App.css";

function App() {
  const mapRef = useRef(null);
  const polylineRef = useRef(null);
  const animRef = useRef(null);

  const [routeData, setRouteData] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentInfo, setCurrentInfo] = useState({ lat: "", lng: "", time: "" });
  const [showCar, setShowCar] = useState(false);

  useEffect(() => {
    // Initialize map
    mapRef.current = L.map("map", {
      center: [17.385044, 78.486671],
      zoom: 16,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(mapRef.current);

    // Load route data
    fetch("/dummy-route.json")
      .then((res) => res.json())
      .then((data) => {
        setRouteData(data);
        if (data.length > 0) {
          const first = data[0];
          mapRef.current.setView([first.latitude, first.longitude], 16);

          polylineRef.current = L.polyline([[first.latitude, first.longitude]], {
            color: "blue",
            weight: 4,
          }).addTo(mapRef.current);

          setCurrentInfo({
            lat: first.latitude.toFixed(6),
            lng: first.longitude.toFixed(6),
            time: first.timestamp,
          });
        }
      });

    // Hide car when user drags or zooms out
    mapRef.current.on("movestart zoomstart", () => setShowCar(false));
    mapRef.current.on("moveend zoomend", () => {
      if (isPlaying && mapRef.current.getZoom() >= 15) {
        setShowCar(true);
      }
    });

    return () => {
      cancelAnimationFrame(animRef.current);
      if (mapRef.current) mapRef.current.remove();
    };
  }, []);

  useEffect(() => {
    if (!isPlaying || routeData.length < 2) return;

    const segmentDuration = 1000;
    let segmentStartTime = null;

    if (currentIndex >= routeData.length - 1) {
      setIsPlaying(false);
      return;
    }

    const animate = (timestamp) => {
      if (!segmentStartTime) segmentStartTime = timestamp;
      const progress = Math.min(1, (timestamp - segmentStartTime) / segmentDuration);

      const start = routeData[currentIndex];
      const end = routeData[currentIndex + 1];

      const lat = start.latitude + (end.latitude - start.latitude) * progress;
      const lng = start.longitude + (end.longitude - start.longitude) * progress;

      // Move map to simulate car movement
      mapRef.current.setView([lat, lng]);

      // Extend the blue path
      if (polylineRef.current) polylineRef.current.addLatLng([lat, lng]);

      setCurrentInfo({
        lat: lat.toFixed(6),
        lng: lng.toFixed(6),
        time: end.timestamp,
      });

      if (progress < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        segmentStartTime = null;
        setCurrentIndex((prev) => {
          const next = prev + 1;
          if (next >= routeData.length - 1) {
            setIsPlaying(false);
            setShowCar(false);
            return prev;
          }
          return next;
        });
      }
    };

    animRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animRef.current);
  }, [isPlaying, routeData, currentIndex]);

  const togglePlay = () => {
    if (!routeData.length) return;
    if (!isPlaying && currentIndex >= routeData.length - 1) {
      setCurrentIndex(0);
      if (polylineRef.current) {
        polylineRef.current.setLatLngs([
          [routeData[0].latitude, routeData[0].longitude],
        ]);
      }
    }
    setIsPlaying((p) => !p);
    if (!isPlaying) setShowCar(true);
    else setShowCar(false);
  };

  const reset = () => {
    setIsPlaying(false);
    setShowCar(false);
    setCurrentIndex(0);
    if (routeData.length && polylineRef.current) {
      const first = routeData[0];
      polylineRef.current.setLatLngs([[first.latitude, first.longitude]]);
      mapRef.current.setView([first.latitude, first.longitude], 16);
      setCurrentInfo({
        lat: first.latitude.toFixed(6),
        lng: first.longitude.toFixed(6),
        time: first.timestamp,
      });
    }
  };

  return (
    <div style={{ padding: 12, fontFamily: "Arial, sans-serif" }}>
      <h3>🚗 Vehicle Simulation — Car Fixed Until Zoomed Out</h3>

      {/* Map container */}
      <div
        id="map"
        style={{
          height: "60vh",
          borderRadius: 8,
          boxShadow: "0 4px 14px rgba(0,0,0,0.08)",
          position: "relative",
          overflow: "hidden",
        }}
      />

      {/* Car icon only when playing and zoomed in */}
      {showCar && (
        <img
          src="https://cdn-icons-png.flaticon.com/512/744/744465.png"
          alt="car"
          style={{
            position: "fixed",
            top: "50%",
            left: "50%",
            width: "60px",
            height: "60px",
            transform: "translate(-50%, -50%)",
            zIndex: 9999,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Controls */}
      <div
        style={{
          marginTop: 12,
          display: "flex",
          gap: 8,
          alignItems: "center",
        }}
      >
        <button
          onClick={togglePlay}
          style={{
            padding: "8px 14px",
            background: isPlaying ? "#e74c3c" : "#2ecc71",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          {isPlaying ? "Pause" : "Play"}
        </button>

        <button
          onClick={reset}
          style={{
            padding: "8px 12px",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          Reset
        </button>

        <div style={{ marginLeft: "auto", fontSize: 14 }}>
          <div>
            <strong>Lat:</strong> {currentInfo.lat || "-"}
          </div>
          <div>
            <strong>Lng:</strong> {currentInfo.lng || "-"}
          </div>
          <div>
            <strong>Time:</strong> {currentInfo.time || "-"}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
