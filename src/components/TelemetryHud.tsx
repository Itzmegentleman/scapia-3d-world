import { Building2, Compass, Navigation, Plane, X } from 'lucide-react';
import { AirportSelection, FlightTelemetry, formatIN, formatInr } from '../data';

interface TelemetryHudProps {
  flight: FlightTelemetry | null;
  airport: AirportSelection | null;
  onCloseFlight: () => void;
  onCloseAirport: () => void;
}

const PHASE_LABEL: Record<FlightTelemetry['phase'], string> = {
  TAXI_OUT: 'TAXI OUT',
  TAKEOFF: 'TAKEOFF',
  CLIMB: 'CLIMBING',
  CRUISE: 'CRUISE',
  DESCENT: 'DESCENDING',
  FINAL_APPROACH: 'FINAL APPROACH',
  TOUCHDOWN: 'TOUCHDOWN',
  TAXI_IN: 'TAXI IN',
};

export function TelemetryHud({ flight, airport, onCloseFlight, onCloseAirport }: TelemetryHudProps) {
  if (!flight && !airport) return null;

  return (
    <div className="absolute bottom-[134px] left-3 z-20 flex flex-col gap-2 max-w-[300px]">
      {flight && (
        <div
          data-testid="flight-telemetry-card"
          className="rounded-xl border border-[#FFFFFF]/18 bg-[#121110]/92 p-3 text-[#FFFFFF] shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-start justify-between gap-2 border-b border-[#FFFFFF]/12 pb-2">
            <div>
              <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#FA9052]">
                <Plane className="h-3 w-3" />
                <span className="font-mono-num">{flight.flightCode}</span>
                <span className="rounded bg-[#FFFFFF]/14 px-1.5 py-0.5 text-[9.5px] text-[#FFD2B8]">
                  SIMULATED
                </span>
              </div>
              <div className="mt-0.5 font-display text-[14px] font-semibold">
                {flight.originCode} → {flight.destCode}
                <span className="ml-1.5 text-[11px] font-normal text-[#B9B4AE]">
                  {flight.destination}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseFlight}
              aria-label="Close flight details"
              className="rounded p-0.5 text-[#B9B4AE] hover:text-[#FFFFFF]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
            <div>
              <div className="text-[#B9B4AE] text-[10px]">Phase</div>
              <div className="font-mono-num font-semibold text-[#1F9D74]">
                {PHASE_LABEL[flight.phase]}
              </div>
            </div>
            <div>
              <div className="text-[#B9B4AE] text-[10px]">Altitude</div>
              <div className="font-mono-num font-semibold">
                {formatIN(flight.altitudeFt)} ft
              </div>
            </div>
            <div>
              <div className="text-[#B9B4AE] text-[10px]">Speed</div>
              <div className="font-mono-num font-semibold">{flight.speedKt} kt</div>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-[#FFFFFF]/10 pt-2 text-[11px] text-[#B9B4AE]">
            <span className="inline-flex items-center gap-1 font-mono-num">
              <Navigation className="h-3 w-3 text-[#FA9052]" />
              HDG {String(flight.headingDeg).padStart(3, '0')}°
            </span>
            <span className="font-mono-num text-[#FFFFFF]">
              {formatIN(flight.bookings)}/mo · {formatInr(flight.avgFareInr)}
            </span>
          </div>
        </div>
      )}

      {airport && (
        <div
          data-testid="airport-info-card"
          className="rounded-xl border border-[#FFFFFF]/18 bg-[#121110]/92 p-3 text-[#FFFFFF] shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-start justify-between gap-2 border-b border-[#FFFFFF]/12 pb-2">
            <div>
              <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#FA9052]">
                <Building2 className="h-3 w-3" />
                <span className="font-mono-num">
                  {airport.code} · {airport.icao}
                </span>
              </div>
              <div className="mt-0.5 font-display text-[13px] font-semibold leading-snug">
                {airport.name}
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseAirport}
              aria-label="Close airport details"
              className="rounded p-0.5 text-[#B9B4AE] hover:text-[#FFFFFF]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
            <div>
              <div className="text-[#B9B4AE] text-[10px]">Elevation</div>
              <div className="font-mono-num font-semibold">{formatIN(airport.elevationFt)} ft</div>
            </div>
            <div>
              <div className="text-[#B9B4AE] text-[10px]">Routes</div>
              <div className="font-mono-num font-semibold">
                {airport.outboundCount} out · {airport.inboundCount} in
              </div>
            </div>
            <div>
              <div className="text-[#B9B4AE] text-[10px]">Bookings</div>
              <div className="font-mono-num font-semibold text-[#FFD2B8]">
                {formatIN(airport.totalBookings)}
              </div>
            </div>
          </div>

          <div className="mt-2 border-t border-[#FFFFFF]/10 pt-2">
            <div className="flex items-center gap-1 text-[10px] text-[#B9B4AE]">
              <Compass className="h-3 w-3 text-[#FA9052]" />
              <span>Active runways</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {airport.runwayLabels.map((rw) => (
                <span
                  key={rw}
                  className="rounded border border-[#FFFFFF]/16 bg-[#000000]/50 px-1.5 py-0.5 font-mono-num text-[10px] text-[#FFFFFF]"
                >
                  {rw}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
