"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { 
  X, 
  Bike, 
  Phone, 
  MapPin, 
  Navigation, 
  Loader2, 
  ExternalLink, 
  RefreshCw, 
  Compass, 
  Store,
  Layers,
  List,
  Map as MapIcon,
  ChevronDown,
  ChevronUp,
  Search
} from "lucide-react";
import { loadGoogleMaps } from "@/lib/loadGoogleMaps";
import { getPusherClient } from "@/lib/pusherClient";
import axiosInstance from "@/lib/axios";
import { HOTEL_PIN_URL, RIDER_ICON_URL } from "./fleetMarkers";

interface Rider {
  id: number;
  employee_id?: string;
  username: string;
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  vehicle_number?: string;
  delivery_profile?: {
    vehicle_number?: string;
    is_on_duty?: boolean;
    is_busy?: boolean;
    current_latitude?: number | null;
    current_longitude?: number | null;
    last_location_updated_at?: string | null;
    is_gps_active?: boolean;
    last_known_latitude?: number | null;
    last_known_longitude?: number | null;
    last_seen_seconds_ago?: number | null;
    gps_accuracy?: number | null;
  };
}

// 🛡️ Verify if a delivery partner's GPS signal is fresh & actively online
export function isRiderGpsActive(rider: Rider): boolean {
  const profile = rider.delivery_profile;
  if (!profile) return false;
  if (!profile.is_on_duty) return false;
  if (profile.current_latitude == null || profile.current_longitude == null) return false;
  if (isNaN(Number(profile.current_latitude)) || isNaN(Number(profile.current_longitude))) return false;
  if (profile.is_gps_active === false) return false;

  // Staleness threshold: 150 seconds (2.5 minutes)
  if (profile.last_location_updated_at) {
    const ageMs = Date.now() - new Date(profile.last_location_updated_at).getTime();
    if (ageMs > 150 * 1000) {
      return false;
    }
  }

  return true;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  riders: Rider[];
  initialSelectedRiderId?: number | null;
}

// 🏢 Empire Plaza Main Kitchen (Kadavanthra, Kochi, Kerala)
const RESTAURANT_LOCATION = { lat: 9.967625, lng: 76.304040 };

// Same look as the customer's order tracking map
const MAP_STYLES = [
  { featureType: "administrative", elementType: "geometry", stylers: [{ visibility: "off" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#DCE9F2" }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#F7F8FA" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#FDEEC8" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#F5DF9D" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#78716C" }] },
];

function riderIcon(google: any) {
  return {
    url: RIDER_ICON_URL,
    scaledSize: new google.maps.Size(68, 68),
    anchor: new google.maps.Point(34, 34),
  };
}

// Helper: Haversine distance in KM
function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function LiveFleetMapModal({
  isOpen,
  onClose,
  riders,
  initialSelectedRiderId,
}: Props) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<{ [key: number]: any }>({});
  const accuraciesRef = useRef<{ [key: number]: number }>({});
  const polylineRef = useRef<any>(null);
  const casingRef = useRef<any>(null);
  const glideFramesRef = useRef<WeakMap<any, number>>(new WeakMap());
  const [mapReady, setMapReady] = useState(0);
  const restaurantMarkerRef = useRef<any>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);
  const [selectedRiderId, setSelectedRiderId] = useState<number | null>(initialSelectedRiderId || null);

  // Maintain local state of riders with live coordinates
  const [liveRiders, setLiveRiders] = useState<{ [key: number]: { lat: number; lng: number } }>({});
  const [allRiders, setAllRiders] = useState<Rider[]>(riders);
  const [mobileTab, setMobileTab] = useState<"map" | "list">("map");
  const [isCardCollapsed, setIsCardCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [fleetFilter, setFleetFilter] = useState<"all" | "live" | "offline">("all");

  // Sync initial rider coordinates from props
  useEffect(() => {
    setAllRiders(riders);
    const coordsMap: { [key: number]: { lat: number; lng: number } } = {};
    let firstLiveId: number | null = null;

    riders.forEach((r) => {
      if (r.delivery_profile?.gps_accuracy != null) {
        accuraciesRef.current[r.id] = Number(r.delivery_profile.gps_accuracy);
      }
      if (isRiderGpsActive(r)) {
        coordsMap[r.id] = {
          lat: Number(r.delivery_profile!.current_latitude),
          lng: Number(r.delivery_profile!.current_longitude),
        };
        if (!firstLiveId) firstLiveId = r.id;
      }
    });

    // Directly set active coordinates (do NOT keep stale riders via prev)
    setLiveRiders(coordsMap);

    // Auto-select first live rider if none selected
    if (!selectedRiderId && (initialSelectedRiderId || firstLiveId)) {
      setSelectedRiderId(initialSelectedRiderId || firstLiveId);
    }
  }, [riders, initialSelectedRiderId]);

  // Smoothly animate marker gliding to new coordinates with easing
  const animateMarkerGlide = useCallback((
    marker: any,
    from: { lat: number; lng: number },
    to: { lat: number; lng: number },
    durationMs: number = 1000
  ) => {
    if (!marker || typeof window === "undefined" || !(window as any).google?.maps?.LatLng) return;
    const googleMaps = (window as any).google.maps;
    const startTime = performance.now();
    const running = glideFramesRef.current.get(marker);
    if (running) cancelAnimationFrame(running);

    function step(currentTime: number) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      // Smooth easeOutCubic
      const ease = 1 - Math.pow(1 - progress, 3);
      const curLat = from.lat + (to.lat - from.lat) * ease;
      const curLng = from.lng + (to.lng - from.lng) * ease;

      marker.setPosition(new googleMaps.LatLng(curLat, curLng));

      if (progress < 1) {
        glideFramesRef.current.set(marker, requestAnimationFrame(step));
      }
    }

    glideFramesRef.current.set(marker, requestAnimationFrame(step));
  }, []);

  // Coordinates only come from the authenticated API
  const fetchFleet = useCallback(async () => {
    const res = await axiosInstance.get(`/accounts/admin/delivery-boys?_t=${Date.now()}`, {
      headers: { "Cache-Control": "no-cache" },
    });
    if (!Array.isArray(res.data)) return;
    setAllRiders(res.data);
    const freshCoords: { [key: number]: { lat: number; lng: number } } = {};
    res.data.forEach((r: Rider) => {
      if (r.delivery_profile?.gps_accuracy != null) {
        accuraciesRef.current[r.id] = Number(r.delivery_profile.gps_accuracy);
      }
      if (isRiderGpsActive(r)) {
        freshCoords[r.id] = {
          lat: Number(r.delivery_profile!.current_latitude),
          lng: Number(r.delivery_profile!.current_longitude),
        };
      }
    });
    // Replace directly with fresh coords (drops offline/disabled riders)
    setLiveRiders(freshCoords);
  }, []);

  // Several riders ping every few seconds: collapse the pings into one request
  const pingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refetchSoon = useCallback(() => {
    if (pingTimerRef.current) return;
    pingTimerRef.current = setTimeout(() => {
      pingTimerRef.current = null;
      fetchFleet().catch(() => {});
    }, 800);
  }, [fetchFleet]);

  const [roadInfo, setRoadInfo] = useState<{ [key: number]: { distanceText: string; durationText: string } }>({});
  const routingAbortRef = useRef<AbortController | null>(null);

  // Update Route Polyline between Kitchen and selected Rider with actual road navigation path
  const updateRoutePolyline = useCallback(async (
    riderCoords: { lat: number; lng: number } | null,
    riderId?: number | null
  ) => {
    const map = mapInstanceRef.current;
    const google = (window as any).google;
    if (!map || !google?.maps) return;

    if (!riderCoords) {
      routingAbortRef.current?.abort();
      polylineRef.current?.setMap(null);
      polylineRef.current = null;
      casingRef.current?.setMap(null);
      casingRef.current = null;
      return;
    }

    if (routingAbortRef.current) {
      routingAbortRef.current.abort();
    }
    const abortController = new AbortController();
    routingAbortRef.current = abortController;

    let roadPath: { lat: number; lng: number }[] | null = null;
    let distanceStr: string | null = null;
    let durationStr: string | null = null;

    try {
      // Real-time Road Routing via OSRM Driving Engine
      const res = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${RESTAURANT_LOCATION.lng},${RESTAURANT_LOCATION.lat};${riderCoords.lng},${riderCoords.lat}?overview=full&geometries=geojson`,
        { signal: abortController.signal }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.code === "Ok" && data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          roadPath = route.geometry.coordinates.map((c: [number, number]) => ({
            lat: c[1],
            lng: c[0],
          }));
          const distKm = (route.distance / 1000).toFixed(1);
          const durMin = Math.max(1, Math.round(route.duration / 60));
          distanceStr = `${distKm} KM`;
          durationStr = `${durMin} mins`;
        }
      }
    } catch (e: any) {
      if (e.name !== "AbortError") {
        console.warn("Road routing fetch error:", e);
      }
    }

    if (abortController.signal.aborted) return;

    // Graceful fallback to straight line if offline or routing unavailable
    if (!roadPath || roadPath.length === 0) {
      roadPath = [RESTAURANT_LOCATION, riderCoords];
    }

    if (riderId && distanceStr) {
      setRoadInfo((prev) => ({
        ...prev,
        [riderId]: { distanceText: distanceStr!, durationText: durationStr || "" },
      }));
    }

    if (polylineRef.current) {
      casingRef.current?.setPath(roadPath);
      polylineRef.current.setPath(roadPath);
    } else {
      const line = { path: roadPath, geodesic: true, strokeOpacity: 1, map };
      casingRef.current = new google.maps.Polyline({ ...line, strokeColor: "#FFFFFF", strokeWeight: 8, zIndex: 1 });
      polylineRef.current = new google.maps.Polyline({ ...line, strokeColor: "#015A41", strokeWeight: 5, zIndex: 2 });
    }
  }, []);

  // Initialize Map
  useEffect(() => {
    if (!isOpen) return;

    let isCancelled = false;

    loadGoogleMaps()
      .then((google) => {
        if (isCancelled || !mapContainerRef.current) return;
        setIsLoading(false);

        // Center on selected rider if available, else restaurant
        let initialCenter = RESTAURANT_LOCATION;
        const targetRiderCoords = selectedRiderId ? liveRiders[selectedRiderId] : null;
        if (targetRiderCoords) {
          initialCenter = targetRiderCoords;
        }

        const map = new google.maps.Map(mapContainerRef.current, {
          center: initialCenter,
          zoom: targetRiderCoords ? 16 : 14,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          zoomControl: true,
          clickableIcons: false,
          styles: MAP_STYLES,
        });
        mapInstanceRef.current = map;

        // 🏢 Add Empire Plaza Main Kitchen Marker
        const restMarker = new google.maps.Marker({
          position: RESTAURANT_LOCATION,
          map,
          title: "Empire Plaza Kitchen (Main Hub)",
          icon: {
            url: HOTEL_PIN_URL,
            scaledSize: new google.maps.Size(60, 84),
            anchor: new google.maps.Point(30, 69),
          },
          zIndex: 10,
        });

        const restInfoWindow = new google.maps.InfoWindow({
          content: `
            <div style="padding: 6px; font-family: sans-serif; text-align: center;">
              <strong style="color: #0F3D2E; font-size: 13px;">🏢 Empire Plaza Kitchen</strong>
              <div style="font-size: 11px; color: #555; margin-top: 2px;">Main Dispatch & Food Hub</div>
            </div>
          `,
        });

        restMarker.addListener("click", () => {
          restInfoWindow.open(map, restMarker);
        });

        restaurantMarkerRef.current = restMarker;

        // Fit bounds to show Kitchen and active riders
        const activeCoords = Object.values(liveRiders);
        if (activeCoords.length > 0) {
          const bounds = new google.maps.LatLngBounds();
          bounds.extend(RESTAURANT_LOCATION);
          activeCoords.forEach((c) => bounds.extend(c));
          map.fitBounds(bounds, { top: 60, bottom: 60, left: 60, right: 60 });
        }

        setMapReady((n) => n + 1);
      })
      .catch((err) => {
        if (!isCancelled) {
          setIsLoading(false);
          setMapError("Failed to load Google Maps");
        }
      });

    return () => {
      isCancelled = true;
      // The map's element is unmounted with the modal, so nothing drawn on it can be reused
      Object.values(markersRef.current).forEach((m: any) => m.setMap(null));
      markersRef.current = {};
      routingAbortRef.current?.abort();
      polylineRef.current?.setMap(null);
      polylineRef.current = null;
      casingRef.current?.setMap(null);
      casingRef.current = null;
      mapInstanceRef.current = null;
      setIsLoading(true);
    };
  }, [isOpen]);

  // Synchronize dynamic markers whenever liveRiders updates
  useEffect(() => {
    const map = mapInstanceRef.current;
    const google = (window as any).google;
    if (!map || !google?.maps) return;

    // 1. Remove markers for riders who are no longer active in liveRiders
    Object.keys(markersRef.current).forEach((idStr) => {
      const riderId = Number(idStr);
      if (!liveRiders[riderId]) {
        markersRef.current[riderId].setMap(null);
        delete markersRef.current[riderId];
      }
    });

    // 2. Add or update markers for live active riders
    allRiders.forEach((rider) => {
      const coords = liveRiders[rider.id];
      if (!coords) return;

      const existingMarker = markersRef.current[rider.id];
      const name = [rider.first_name, rider.last_name].filter(Boolean).join(" ") || rider.username;

      if (existingMarker) {
        const pos = existingMarker.getPosition();
        const from = { lat: pos.lat(), lng: pos.lng() };
        if (Math.abs(from.lat - coords.lat) > 1e-7 || Math.abs(from.lng - coords.lng) > 1e-7) {
          animateMarkerGlide(existingMarker, from, coords, 1200);
          if (selectedRiderId === rider.id) map.panTo(coords);
        }
      } else {
        const newMarker = new google.maps.Marker({
          position: coords,
          map,
          title: `${name} (${rider.employee_id || `DB-${rider.id}`})`,
          icon: riderIcon(google),
          zIndex: 30,
          optimized: false, // keeps the SVG pulse animation running
        });

        newMarker.addListener("click", () => {
          setSelectedRiderId(rider.id);
          const at = newMarker.getPosition();
          if (at) map.panTo(at);
          map.setZoom(16);
        });

        markersRef.current[rider.id] = newMarker;
      }
    });

    // Update polyline for currently selected rider
    if (selectedRiderId && liveRiders[selectedRiderId]) {
      updateRoutePolyline(liveRiders[selectedRiderId], selectedRiderId);
    } else {
      updateRoutePolyline(null);
    }
  }, [mapReady, liveRiders, allRiders, selectedRiderId, animateMarkerGlide, updateRoutePolyline]);

  // Real-time Pusher listener for rider GPS broadcasts
  useEffect(() => {
    if (!isOpen) return;

    const pusher = getPusherClient();
    if (!pusher) return;

    const channel = pusher.subscribe("orders-channel");

    const handleLocationUpdate = (data: {
      delivery_boy_id: number;
      is_gps_active?: boolean;
    }) => {
      if (!data.delivery_boy_id) return;
      const riderId = Number(data.delivery_boy_id);

      if (data.is_gps_active === false) {
        handleLocationLost(data);
        return;
      }

      // The backend strips coordinates from this public channel, so the message
      // only means "this rider moved". The position is read from the API.
      refetchSoon();
    };

    const handleLocationLost = (data: { delivery_boy_id: number }) => {
      if (!data.delivery_boy_id) return;
      const riderId = Number(data.delivery_boy_id);
      setLiveRiders((prev) => {
        if (!prev[riderId]) return prev;
        const next = { ...prev };
        delete next[riderId];
        return next;
      });

      if (markersRef.current[riderId]) {
        markersRef.current[riderId].setMap(null);
        delete markersRef.current[riderId];
      }

      if (selectedRiderId === riderId) {
        updateRoutePolyline(null, riderId);
      }
    };

    const handleDutyUpdate = (data: { delivery_boy_id: number; is_on_duty: boolean }) => {
      const riderId = Number(data.delivery_boy_id);
      setAllRiders((prev) =>
        prev.map((r) =>
          r.id === riderId
            ? {
                ...r,
                delivery_profile: {
                  ...r.delivery_profile,
                  is_on_duty: Boolean(data.is_on_duty),
                },
              }
            : r
        )
      );

      // If duty went offline, remove their marker and coordinates from live tracking
      if (!data.is_on_duty) {
        setLiveRiders((prev) => {
          if (!prev[riderId]) return prev;
          const next = { ...prev };
          delete next[riderId];
          return next;
        });

        if (markersRef.current[riderId]) {
          markersRef.current[riderId].setMap(null);
          delete markersRef.current[riderId];
        }

        if (selectedRiderId === riderId) {
          updateRoutePolyline(null, riderId);
        }
      }
    };

    channel.bind("delivery-location-updated", handleLocationUpdate);
    channel.bind("delivery-location-lost", handleLocationLost);
    channel.bind("delivery-duty-updated", handleDutyUpdate);

    return () => {
      channel.unbind("delivery-location-updated", handleLocationUpdate);
      channel.unbind("delivery-location-lost", handleLocationLost);
      channel.unbind("delivery-duty-updated", handleDutyUpdate);
    };
  }, [isOpen, selectedRiderId, refetchSoon, updateRoutePolyline]);

  // Periodic polling fallback while the modal is open
  useEffect(() => {
    if (!isOpen) return;
    fetchFleet().catch(() => {});
    const pollInterval = setInterval(() => {
      fetchFleet().catch(() => {});
    }, 6000);
    return () => clearInterval(pollInterval);
  }, [isOpen, fetchFleet]);

  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const handleManualRefresh = async () => {
    setIsManualRefreshing(true);
    try {
      await fetchFleet();
    } catch (err) {
      console.error("Manual refresh error:", err);
    } finally {
      setIsManualRefreshing(false);
    }
  };

  // Center on selected rider
  const handleSelectRider = (id: number) => {
    setSelectedRiderId(id);
    setIsCardCollapsed(false);
    setMobileTab("map"); // On mobile, automatically show the map!
    const coords = liveRiders[id];
    if (coords && mapInstanceRef.current) {
      mapInstanceRef.current.panTo(coords);
      mapInstanceRef.current.setZoom(16);
      updateRoutePolyline(coords, id);
    } else {
      updateRoutePolyline(null);
    }
  };

  // Center on Empire Plaza Kitchen
  const handleCenterRestaurant = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo(RESTAURANT_LOCATION);
      mapInstanceRef.current.setZoom(15);
    }
  };

  // Fit all active riders & restaurant in view
  const handleFitAll = () => {
    const map = mapInstanceRef.current;
    const google = (window as any).google;
    if (!map || !google?.maps) return;

    const bounds = new google.maps.LatLngBounds();
    bounds.extend(RESTAURANT_LOCATION);

    const activeCoords = Object.values(liveRiders);
    activeCoords.forEach((c) => bounds.extend(c));

    map.fitBounds(bounds, { top: 60, bottom: 60, left: 60, right: 60 });
  };

  if (!isOpen) return null;

  const selectedRider = allRiders.find((r) => r.id === selectedRiderId);
  const selectedCoords = selectedRiderId ? liveRiders[selectedRiderId] : null;

  // Calculate physical distance from Kitchen
  let distanceText = "";
  if (selectedCoords) {
    const km = calculateDistanceKm(
      RESTAURANT_LOCATION.lat,
      RESTAURANT_LOCATION.lng,
      selectedCoords.lat,
      selectedCoords.lng
    );
    distanceText = km < 1 ? `${Math.round(km * 1000)} meters` : `${km.toFixed(1)} KM`;
  }

  // Filtered riders for search & status tabs
  const filteredRiders = allRiders.filter((rider) => {
    const name = [rider.first_name, rider.last_name].filter(Boolean).join(" ") || rider.username;
    const empId = rider.employee_id || `DB-${rider.id}`;
    const matchesSearch =
      searchQuery.trim() === "" ||
      name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      empId.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    const isLive = Boolean(liveRiders[rider.id]);
    if (fleetFilter === "live") return isLive;
    if (fleetFilter === "offline") return !isLive;
    return true;
  });

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-5 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl h-full sm:h-[90vh] bg-white rounded-none sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden border-0 sm:border border-gray-200">
        
        {/* Header */}
        <div className="px-3.5 sm:px-6 py-2.5 sm:py-3 bg-[var(--brand-green-dark)] text-white flex items-center justify-between shrink-0 shadow-md">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-8 h-8 sm:w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-amber-300 shadow-inner">
              <Bike size={18} className="animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs sm:text-base font-black tracking-wide uppercase font-sans">
                  Live Fleet Tracking Map
                </h3>
                <span className="flex items-center gap-1.5 text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2 py-0.5 rounded-full font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                  {Object.keys(liveRiders).length} Active Live
                </span>
              </div>
              <p className="text-[9px] sm:text-xs text-white/70 font-medium hidden sm:block">
                Real-time satellite tracking of active delivery partners
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isManualRefreshing}
              title="Refresh live fleet positions"
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer"
            >
              <RefreshCw size={13} className={isManualRefreshing ? "animate-spin" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleFitAll}
              title="Fit all riders and restaurant on map"
              className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer"
            >
              <Layers size={13} /> Fit All
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Mobile View Switcher (Map vs Fleet List) */}
        <div className="sm:hidden flex items-center border-b border-gray-200 bg-gray-100 p-1.5 gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab("map")}
            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
              mobileTab === "map"
                ? "bg-[var(--brand-green-dark)] text-white shadow-xs"
                : "bg-white text-gray-700 hover:bg-gray-50 border border-gray-200"
            }`}
          >
            <MapIcon size={13} className={mobileTab === "map" ? "text-amber-300" : "text-gray-500"} />
            <span>Map View</span>
            {Object.keys(liveRiders).length > 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
            )}
          </button>
          
          <button
            type="button"
            onClick={() => setMobileTab("list")}
            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
              mobileTab === "list"
                ? "bg-[var(--brand-green-dark)] text-white shadow-xs"
                : "bg-white text-gray-700 hover:bg-gray-50 border border-gray-200"
            }`}
          >
            <List size={13} className={mobileTab === "list" ? "text-amber-300" : "text-gray-500"} />
            <span>Fleet List ({allRiders.length})</span>
            {Object.keys(liveRiders).length > 0 && (
              <span className="text-[10px] bg-emerald-500/20 text-emerald-800 font-bold px-1.5 py-0.2 rounded-full ml-0.5">
                {Object.keys(liveRiders).length} Live
              </span>
            )}
          </button>
        </div>

        {/* Content: Map + Side Rider List */}
        <div className="flex-1 flex flex-col sm:flex-row min-h-0 relative">
          
          {/* Map Area */}
          <div
            className={`relative flex-1 bg-stone-100 overflow-hidden ${
              mobileTab === "list" ? "hidden sm:flex sm:flex-col" : "flex flex-col h-full"
            }`}
          >
            {isLoading && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-stone-100/90 gap-2">
                <Loader2 size={28} className="animate-spin text-[var(--brand-green-dark)]" />
                <span className="text-xs font-bold text-stone-700">Connecting Google Maps Satellite Feed...</span>
              </div>
            )}

            {mapError && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-red-50 p-4 text-center">
                <MapPin size={24} className="text-red-500 mb-1" />
                <span className="text-xs font-semibold text-red-600">{mapError}</span>
              </div>
            )}

            <div ref={mapContainerRef} className="w-full h-full" />

            {/* Floating Map Quick Controls */}
            <div className="absolute top-2.5 left-2.5 z-10 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={handleCenterRestaurant}
                className="bg-white/95 backdrop-blur-md hover:bg-white text-[var(--brand-green-dark)] border border-gray-200 px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5 transition cursor-pointer"
              >
                <Store size={13} className="text-amber-600" /> Empire Plaza Kitchen
              </button>

              {selectedCoords && (
                <button
                  type="button"
                  onClick={() => selectedRiderId && handleSelectRider(selectedRiderId)}
                  className="bg-white/95 backdrop-blur-md hover:bg-white text-emerald-700 border border-emerald-200 px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Navigation size={13} className="text-emerald-600" /> Locate Rider
                </button>
              )}

              {/* Mobile shortcut to switch to list */}
              <button
                type="button"
                onClick={() => setMobileTab("list")}
                className="sm:hidden bg-white/95 backdrop-blur-md hover:bg-white text-gray-700 border border-gray-200 px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5 transition cursor-pointer"
              >
                <List size={13} className="text-[var(--brand-green-dark)]" /> Fleet ({allRiders.length})
              </button>
            </div>

            {/* Selected Rider Minimized Bottom Pill */}
            {selectedRider && isCardCollapsed && (
              <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:right-auto sm:max-w-sm z-10 bg-white/95 backdrop-blur-md rounded-2xl border border-gray-200 px-3 py-2 shadow-2xl flex items-center justify-between gap-2 animate-in slide-in-from-bottom duration-150">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[9px] font-mono font-black bg-[var(--brand-green-dark)] text-amber-300 px-1.5 py-0.5 rounded shadow-xs shrink-0">
                    {selectedRider.employee_id || `DB-${selectedRider.id}`}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-gray-900 truncate">
                      {[selectedRider.first_name, selectedRider.last_name].filter(Boolean).join(" ") || selectedRider.username}
                    </p>
                    <p className="text-[10px] text-gray-500 font-medium truncate">
                      {selectedCoords ? `${roadInfo[selectedRider.id]?.distanceText || distanceText} away` : "GPS Inactive"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsCardCollapsed(false)}
                    className="py-1 px-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-[10px] flex items-center gap-1 cursor-pointer transition"
                    title="Show Details"
                  >
                    <ChevronUp size={13} /> Details
                  </button>
                </div>
              </div>
            )}

            {/* Selected Rider Full Floating Card on Map */}
            {selectedRider && !isCardCollapsed && (
              <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:right-auto sm:max-w-sm z-10 bg-white/95 backdrop-blur-md rounded-2xl border border-gray-200 p-3 shadow-2xl flex flex-col gap-2 max-h-[45vh] overflow-y-auto animate-in slide-in-from-bottom duration-150">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[9px] font-mono font-black bg-[var(--brand-green-dark)] text-amber-300 px-2 py-0.5 rounded shadow-xs">
                        {selectedRider.employee_id || `DB-${selectedRider.id}`}
                      </span>
                      <h4 className="text-xs font-black text-gray-900 truncate">
                        {[selectedRider.first_name, selectedRider.last_name].filter(Boolean).join(" ") || selectedRider.username}
                      </h4>
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-gray-600 font-medium mt-0.5">
                      Vehicle: <span className="font-bold text-gray-800">{selectedRider.delivery_profile?.vehicle_number || selectedRider.vehicle_number || "KL Registered"}</span>
                    </p>
                    {(() => {
                      const road = selectedRider ? roadInfo[selectedRider.id] : null;
                      if (road?.distanceText) {
                        return (
                          <p className="text-[10px] text-emerald-700 font-bold mt-0.5 flex items-center gap-1">
                            <Compass size={11} className="text-emerald-600" /> {road.distanceText} ({road.durationText} via road) from Kitchen
                          </p>
                        );
                      }
                      return distanceText ? (
                        <p className="text-[10px] text-emerald-700 font-bold mt-0.5 flex items-center gap-1">
                          <Compass size={11} className="text-emerald-600" /> {distanceText} from Kitchen
                        </p>
                      ) : null;
                    })()}
                    {selectedCoords && accuraciesRef.current[selectedRider.id] && accuraciesRef.current[selectedRider.id] > 50 && (
                      <p className="text-[9px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 mt-1 font-medium inline-block">
                        📡 Satellite lock weak (±{Math.round(accuraciesRef.current[selectedRider.id])}m). Moving outdoors gives pinpoint accuracy.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`text-[8px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0 flex items-center gap-1 ${
                        selectedCoords
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                          : "bg-amber-100 text-amber-800 border border-amber-300"
                      }`}
                    >
                      {selectedCoords ? (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                          GPS Live {accuraciesRef.current[selectedRider.id] ? `(±${Math.round(accuraciesRef.current[selectedRider.id])}m)` : ""}
                        </>
                      ) : selectedRider.delivery_profile?.is_on_duty ? (
                        "GPS Inactive"
                      ) : (
                        "Off Duty"
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={() => setIsCardCollapsed(true)}
                      className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer transition"
                      title="Minimize Card"
                    >
                      <ChevronDown size={15} />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-gray-100">
                  {selectedRider.phone_number && (
                    <a
                      href={`tel:${selectedRider.phone_number}`}
                      className="flex-1 py-1.5 px-2 bg-gray-100 hover:bg-gray-200 text-gray-800 text-[11px] font-bold rounded-lg flex items-center justify-center gap-1 transition"
                    >
                      <Phone size={12} /> Call
                    </a>
                  )}

                  {selectedCoords && (
                    <a
                      href={`https://www.google.com/maps?q=${selectedCoords.lat},${selectedCoords.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-1.5 px-2 bg-[var(--brand-green-dark)] hover:bg-[#16533F] text-white text-[11px] font-bold rounded-lg flex items-center justify-center gap-1 transition shadow-xs"
                    >
                      <ExternalLink size={12} /> Google Maps
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Side Rider Fleet List */}
          <div
            className={`w-full sm:w-80 sm:border-l border-t sm:border-t-0 border-gray-200 bg-gray-50 flex flex-col shrink-0 ${
              mobileTab === "map" ? "hidden sm:flex" : "flex flex-1 h-full"
            }`}
          >
            <div className="p-3 border-b border-gray-200 bg-white flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-gray-700">
                  Riders Fleet ({allRiders.length})
                </span>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  {Object.keys(liveRiders).length} Live GPS
                </span>
              </div>

              {/* Quick Search */}
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search rider name or DB ID..."
                  className="w-full pl-8 pr-3 py-1 text-xs bg-gray-50 rounded-xl border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[var(--brand-green-dark)] focus:bg-white transition"
                />
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 text-[10px] font-bold pt-0.5">
                <button
                  type="button"
                  onClick={() => setFleetFilter("all")}
                  className={`px-2 py-0.5 rounded-lg transition cursor-pointer ${
                    fleetFilter === "all" ? "bg-gray-800 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  All ({allRiders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFleetFilter("live")}
                  className={`px-2 py-0.5 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                    fleetFilter === "live" ? "bg-emerald-700 text-white" : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200"
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live ({Object.keys(liveRiders).length})
                </button>
                <button
                  type="button"
                  onClick={() => setFleetFilter("offline")}
                  className={`px-2 py-0.5 rounded-lg transition cursor-pointer ${
                    fleetFilter === "offline" ? "bg-gray-800 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  Inactive ({allRiders.length - Object.keys(liveRiders).length})
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {filteredRiders.length === 0 ? (
                <div className="p-6 text-center text-xs text-gray-500 font-medium">
                  No riders matching your search or filter.
                </div>
              ) : (
                filteredRiders.map((rider) => {
                  const isSelected = rider.id === selectedRiderId;
                  const coords = liveRiders[rider.id];
                  const name = [rider.first_name, rider.last_name].filter(Boolean).join(" ") || rider.username;

                  let riderDist = "";
                  if (coords) {
                    const d = calculateDistanceKm(RESTAURANT_LOCATION.lat, RESTAURANT_LOCATION.lng, coords.lat, coords.lng);
                    riderDist = d < 1 ? `${Math.round(d * 1000)}m` : `${d.toFixed(1)}km`;
                  }

                  return (
                    <button
                      key={rider.id}
                      type="button"
                      onClick={() => handleSelectRider(rider.id)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? "bg-white border-[var(--brand-green-dark)] shadow-sm ring-1 ring-[var(--brand-green-dark)]/20"
                          : "bg-white border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            coords
                              ? "bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-xs"
                              : "bg-gray-100 text-gray-400"
                          }`}
                        >
                          <Bike size={16} />
                        </div>

                        <div className="min-w-0">
                          <p className="text-xs font-black text-gray-900 truncate">{name}</p>
                          <p className="text-[10px] text-gray-500 font-mono">
                            {rider.employee_id || `DB-${rider.id}`}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        {coords ? (
                          <div>
                            <span className="text-[9px] font-bold text-emerald-600 flex items-center justify-end gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                              Live {accuraciesRef.current[rider.id] ? `±${Math.round(accuraciesRef.current[rider.id])}m` : ""}
                            </span>
                            {riderDist && (
                              <span className="text-[9px] text-gray-500 font-mono block">
                                {riderDist} away
                              </span>
                            )}
                          </div>
                        ) : rider.delivery_profile?.is_on_duty ? (
                          <span className="text-[9px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                            GPS Inactive
                          </span>
                        ) : (
                          <span className="text-[9px] font-medium text-gray-400">
                            Off Duty
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
