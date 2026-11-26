import {
  Check,
  Lock,
  LockOpen,
  RefreshCw,
  Wifi,
  WifiHigh,
  WifiLow,
  WifiZero,
} from "lucide-react";
import type { BleWifiNetwork } from "../../hooks/useBleProvisioning.ts";

interface WifiNetworkPickerProps {
  inputId: string;
  networks: BleWifiNetwork[];
  isScanning: boolean;
  hasScanSupport: boolean;
  selectedSsid: string;
  manualSsidMode: boolean;
  disabled?: boolean;
  onSelectNetwork: (network: BleWifiNetwork) => void;
  onManualSsidChange: (ssid: string) => void;
  onRescan: () => void;
  onToggleManualSsidMode: (manual: boolean) => void;
}

const SignalIcon = ({ rssi }: { rssi: number }) => {
  if (rssi >= -55) return <Wifi className="w-4 h-4 shrink-0" />;
  if (rssi >= -70) return <WifiHigh className="w-4 h-4 shrink-0" />;
  if (rssi >= -82) return <WifiLow className="w-4 h-4 shrink-0" />;
  return <WifiZero className="w-4 h-4 shrink-0 opacity-60" />;
};

const WifiNetworkPicker = ({
  inputId,
  networks,
  isScanning,
  hasScanSupport,
  selectedSsid,
  manualSsidMode,
  disabled = false,
  onSelectNetwork,
  onManualSsidChange,
  onRescan,
  onToggleManualSsidMode,
}: WifiNetworkPickerProps) => {
  const showList = hasScanSupport && !manualSsidMode;

  if (!showList) {
    return (
      <div className="form-control w-full">
        <div className="flex items-center justify-between">
          <label className="label" htmlFor={inputId}>
            <span className="label-text font-medium">
              Wi-Fi Network Name (SSID)
            </span>
          </label>
          {hasScanSupport && (
            <button
              type="button"
              onClick={() => onToggleManualSsidMode(false)}
              disabled={disabled}
              className="btn btn-ghost btn-xs text-primary"
            >
              Pick from list
            </button>
          )}
        </div>
        <input
          id={inputId}
          type="text"
          className="input input-bordered w-full"
          placeholder="e.g. Home_WiFi"
          value={selectedSsid}
          onChange={(e) => onManualSsidChange(e.target.value)}
          required
          disabled={disabled}
          autoComplete="off"
        />
      </div>
    );
  }

  return (
    <div className="form-control w-full">
      <div className="flex items-center justify-between mb-1.5">
        <span className="label-text font-medium">Nearby 2.4 GHz Networks</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onRescan}
            disabled={disabled || isScanning}
            className="btn btn-ghost btn-xs gap-1"
            title="Rescan Wi-Fi networks"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isScanning ? "animate-spin" : ""}`}
            />
            <span>{isScanning ? "Scanning" : "Rescan"}</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleManualSsidMode(true)}
            disabled={disabled}
            className="btn btn-ghost btn-xs text-base-content/60"
          >
            Other
          </button>
        </div>
      </div>

      {isScanning && networks.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-6 rounded-box border border-base-300 bg-base-100 text-sm text-base-content/60">
          <span className="loading loading-spinner loading-sm text-primary"></span>
          <span>Scanning nearby networks...</span>
        </div>
      ) : networks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-5 px-3 rounded-box border border-base-300 bg-base-100 text-center">
          <p className="text-xs text-base-content/60">
            No 2.4 GHz networks found.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRescan}
              disabled={disabled || isScanning}
              className="btn btn-outline btn-xs gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              Rescan
            </button>
            <button
              type="button"
              onClick={() => onToggleManualSsidMode(true)}
              disabled={disabled}
              className="btn btn-ghost btn-xs text-primary"
            >
              Enter manually
            </button>
          </div>
        </div>
      ) : (
        <div className="max-h-48 overflow-y-auto rounded-box border border-base-300 bg-base-100 divide-y divide-base-200">
          {networks.map((network) => {
            const isSelected = selectedSsid === network.ssid;
            return (
              <button
                key={network.ssid}
                type="button"
                disabled={disabled}
                onClick={() => onSelectNetwork(network)}
                className={`w-full px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isSelected
                    ? "bg-primary/10 text-primary font-semibold"
                    : "hover:bg-base-200/70"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <SignalIcon rssi={network.rssi} />
                  <span className="text-sm truncate">{network.ssid}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-base-content/50">
                  {network.locked ? (
                    <Lock className="w-3.5 h-3.5" aria-label="Secured" />
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px]">
                      <LockOpen className="w-3.5 h-3.5" aria-label="Open" />
                      Open
                    </span>
                  )}
                  {isSelected && <Check className="w-4 h-4 text-primary" />}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default WifiNetworkPicker;
