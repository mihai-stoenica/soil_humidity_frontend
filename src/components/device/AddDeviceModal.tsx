import { useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  Bluetooth,
  BluetoothConnected,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
} from "lucide-react";
import { post } from "../../services/http.ts";
import type {
  BleWifiNetwork,
  UseBleProvisioningReturn,
} from "../../hooks/useBleProvisioning.ts";
import type { DeviceClaimRequest } from "../../types/Device.ts";
import type { GeocodingResult } from "../../types/Location.ts";
import LocationPicker from "./LocationPicker.tsx";
import WifiNetworkPicker from "./WifiNetworkPicker.tsx";

interface AddDeviceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  ble: UseBleProvisioningReturn;
}

const AddDeviceModal = ({
  isOpen,
  onClose,
  onSuccess,
  ble,
}: AddDeviceModalProps) => {
  const [formData, setFormData] = useState({
    name: "",
    apiKey: "",
    secret: "",
    w_time: "0",
  });
  const [selectedLocation, setSelectedLocation] =
    useState<GeocodingResult | null>(null);
  const [locationError, setLocationError] = useState(false);
  const [ssid, setSsid] = useState("");
  const [wifiPassword, setWifiPassword] = useState("");
  const [showWifiPassword, setShowWifiPassword] = useState(false);
  const [manualSsidMode, setManualSsidMode] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const selectedNetwork =
    !manualSsidMode && ble.hasScanSupport
      ? (ble.networks.find((n) => n.ssid === ssid) ?? null)
      : null;

  const handleClose = () => {
    setError(null);
    setLocationError(false);
    setSelectedLocation(null);
    setManualMode(false);
    setManualSsidMode(false);
    setSsid("");
    setWifiPassword("");
    setShowWifiPassword(false);
    setFormData({ name: "", apiKey: "", secret: "", w_time: "0" });
    ble.reset();
    onClose();
  };

  const handleSelectLocation = (location: GeocodingResult | null) => {
    setSelectedLocation(location);
    setLocationError(false);
  };

  const handleSelectNetwork = (network: BleWifiNetwork) => {
    setSsid(network.ssid);
    if (!network.locked) {
      setWifiPassword("");
      return;
    }
    window.requestAnimationFrame(() => {
      passwordInputRef.current?.focus();
    });
  };

  const handleWifiSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await ble.provisionWifi(ssid, wifiPassword);
  };

  const handleClaimSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const locationId = selectedLocation?.id ?? null;
    if (locationId === null || locationId <= 0) {
      setLocationError(true);
      setError("Please select a city from the search suggestions.");
      return;
    }

    setLoading(true);
    setError(null);
    setLocationError(false);

    const apiKey = manualMode
      ? formData.apiKey
      : (ble.deviceKeys?.apiKey ?? "");
    const secret = manualMode
      ? formData.secret
      : (ble.deviceKeys?.secret ?? "");

    const payload: DeviceClaimRequest = {
      name: formData.name,
      apiKey,
      watering_time: parseInt(formData.w_time, 10) || 0,
      secret,
      locationId: Number(locationId),
    };

    try {
      const response = await post(`${apiUrl}/devices/claim`, payload);
      if (!response.isError) {
        onSuccess();
        handleClose();
      } else {
        const errorMessage =
          response.message || "Failed to register device. Please try again.";
        setError(errorMessage);
        if (
          response.code === 400 &&
          errorMessage.toLowerCase().includes("location")
        ) {
          setLocationError(true);
        }
      }
    } catch {
      setError("Network error while registering device. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const isLocationValid = selectedLocation !== null && selectedLocation.id > 0;

  const showClaimForm = manualMode || ble.step === "claim";
  const showWifiForm =
    !manualMode && (ble.step === "wifi" || ble.step === "provisioning");

  const getBleAlertClass = (type: "info" | "ok" | "err") => {
    if (type === "ok") return "alert-success";
    if (type === "err") return "alert-error";
    return "alert-warning";
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box">
        <button
          type="button"
          onClick={handleClose}
          className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2"
        >
          ✕
        </button>

        {showClaimForm ? (
          <fieldset className="fieldset bg-base-200 border-base-300 rounded-box w-full border p-4">
            <legend className="fieldset-legend">Register a new device</legend>
            <form onSubmit={handleClaimSubmit} className="flex flex-col gap-4">
              {!manualMode && ble.deviceKeys && (
                <div className="alert alert-success text-sm py-2">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>Device paired &amp; keys received via Bluetooth</span>
                </div>
              )}

              {error && (
                <div className="alert alert-error text-sm py-2">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="form-control w-full">
                <label className="label" htmlFor="device-name">
                  <span className="label-text">Device Name</span>
                </label>
                <input
                  id="device-name"
                  type="text"
                  className="input input-bordered w-full"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </div>

              {manualMode && (
                <>
                  <div className="form-control w-full">
                    <label className="label" htmlFor="device-key">
                      <span className="label-text">Device key</span>
                    </label>
                    <input
                      id="device-key"
                      type="text"
                      className="input input-bordered w-full font-mono"
                      value={formData.apiKey}
                      onChange={(e) =>
                        setFormData({ ...formData, apiKey: e.target.value })
                      }
                      required
                    />
                    <label className="label">
                      <span className="label-text-alt text-base-content/60">
                        Usually found on the back of the sensor
                      </span>
                    </label>
                  </div>

                  <div className="form-control w-full">
                    <label className="label" htmlFor="device-secret">
                      <span className="label-text">Device secret</span>
                    </label>
                    <input
                      id="device-secret"
                      type="text"
                      className="input input-bordered w-full font-mono"
                      value={formData.secret}
                      onChange={(e) =>
                        setFormData({ ...formData, secret: e.target.value })
                      }
                      required
                    />
                    <label className="label">
                      <span className="label-text-alt text-base-content/60">
                        Usually found on the back of the sensor
                      </span>
                    </label>
                  </div>
                </>
              )}

              <LocationPicker
                inputId="device-location"
                selectedLocation={selectedLocation}
                onSelectLocation={handleSelectLocation}
                disabled={loading}
                hasError={locationError}
              />

              <div className="form-control w-full">
                <label className="label" htmlFor="watering-time">
                  <span className="label-text">Default watering time(s)</span>
                </label>
                <input
                  id="watering-time"
                  type="number"
                  min={0}
                  className="input input-bordered w-full"
                  value={formData.w_time}
                  onChange={(e) =>
                    setFormData({ ...formData, w_time: e.target.value })
                  }
                  required
                />
              </div>

              <div className="modal-action mt-6">
                <button
                  type="button"
                  className="btn btn-error px-2"
                  onClick={handleClose}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-success px-2"
                  disabled={loading || !isLocationValid}
                >
                  {loading ? (
                    <span className="loading loading-spinner loading-sm"></span>
                  ) : (
                    "Register"
                  )}
                </button>
              </div>
            </form>
          </fieldset>
        ) : showWifiForm ? (
          <fieldset className="fieldset bg-base-200 border-base-300 rounded-box w-full border p-4">
            <legend className="fieldset-legend">Connect ESP32 to Wi-Fi</legend>
            <form onSubmit={handleWifiSubmit} className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <div className="badge badge-success gap-1.5 py-3">
                  <BluetoothConnected className="w-3.5 h-3.5" />
                  <span>Connected ({ble.deviceName || "ESP32"})</span>
                </div>
                <button
                  type="button"
                  onClick={ble.disconnect}
                  disabled={ble.isProvisioning}
                  className="btn btn-ghost btn-xs"
                >
                  Disconnect
                </button>
              </div>

              {ble.status && (
                <div
                  role="alert"
                  className={`alert ${getBleAlertClass(ble.status.type)} text-sm py-2`}
                >
                  {ble.isProvisioning ? (
                    <span className="loading loading-spinner loading-sm shrink-0"></span>
                  ) : ble.status.type === "ok" ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                  ) : ble.status.type === "err" ? (
                    <AlertCircle className="w-5 h-5 shrink-0" />
                  ) : (
                    <Info className="w-5 h-5 shrink-0" />
                  )}
                  <span>{ble.status.message}</span>
                </div>
              )}

              <WifiNetworkPicker
                inputId="modal-wifi-ssid"
                networks={ble.networks}
                isScanning={ble.isScanning}
                hasScanSupport={ble.hasScanSupport}
                selectedSsid={ssid}
                manualSsidMode={manualSsidMode}
                disabled={ble.isProvisioning}
                onSelectNetwork={handleSelectNetwork}
                onManualSsidChange={setSsid}
                onRescan={() => void ble.rescanNetworks()}
                onToggleManualSsidMode={(manual) => {
                  setManualSsidMode(manual);
                  if (!manual) {
                    setSsid("");
                    setWifiPassword("");
                  }
                }}
              />

              {(!ble.hasScanSupport || manualSsidMode || ssid.trim()) &&
                (selectedNetwork && !selectedNetwork.locked ? (
                  <p className="text-xs text-base-content/60 px-1">
                    <span className="font-semibold text-base-content">
                      {selectedNetwork.ssid}
                    </span>{" "}
                    is an open network — no password required.
                  </p>
                ) : (
                  <div className="form-control w-full">
                    <label className="label" htmlFor="modal-wifi-password">
                      <span className="label-text">
                        {selectedNetwork
                          ? `Password for "${selectedNetwork.ssid}"`
                          : "Wi-Fi Password"}
                      </span>
                    </label>
                    <div className="relative">
                      <input
                        ref={passwordInputRef}
                        id="modal-wifi-password"
                        type={showWifiPassword ? "text" : "password"}
                        className="input input-bordered w-full pr-11"
                        placeholder="Enter Wi-Fi password"
                        value={wifiPassword}
                        onChange={(e) => setWifiPassword(e.target.value)}
                        disabled={ble.isProvisioning}
                        autoComplete="off"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWifiPassword((prev) => !prev)}
                        disabled={ble.isProvisioning}
                        className="btn btn-ghost btn-xs btn-circle absolute right-2 top-1/2 -translate-y-1/2"
                        aria-label={
                          showWifiPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showWifiPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}

              <div className="modal-action mt-6">
                <button
                  type="button"
                  className="btn btn-error px-2"
                  onClick={handleClose}
                  disabled={ble.isProvisioning}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary px-3"
                  disabled={ble.isProvisioning || !ssid.trim()}
                >
                  {ble.isProvisioning ? (
                    <>
                      <span className="loading loading-spinner loading-sm"></span>
                      Connecting...
                    </>
                  ) : (
                    "Send Wi-Fi"
                  )}
                </button>
              </div>
            </form>
          </fieldset>
        ) : (
          <fieldset className="fieldset bg-base-200 border-base-300 rounded-box w-full border p-4">
            <legend className="fieldset-legend">
              Pair ESP32 via Bluetooth
            </legend>
            <div className="flex flex-col gap-4">
              {ble.isConnecting ? (
                <div className="flex flex-col items-center justify-center py-6 gap-3 text-center">
                  <span className="loading loading-spinner loading-lg text-primary"></span>
                  <p className="text-sm font-medium">
                    {ble.status?.message || "Connecting to ESP32..."}
                  </p>
                </div>
              ) : (
                <>
                  {ble.status && (
                    <div
                      role="alert"
                      className={`alert ${getBleAlertClass(ble.status.type)} text-sm py-2`}
                    >
                      <AlertCircle className="w-5 h-5 shrink-0" />
                      <span>{ble.status.message}</span>
                    </div>
                  )}
                  <p className="text-sm text-base-content/70">
                    Pair your plant sensor over Bluetooth to send Wi-Fi
                    credentials and retrieve its keys automatically.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary w-full gap-2"
                    onClick={() => void ble.connect()}
                  >
                    <Bluetooth className="w-4 h-4" />
                    Pair ESP32 (BLE)
                  </button>
                </>
              )}

              <div className="modal-action mt-2 justify-between items-center">
                <button
                  type="button"
                  className="btn btn-ghost btn-xs text-base-content/60"
                  onClick={() => {
                    ble.reset();
                    setManualMode(true);
                  }}
                >
                  Enter keys manually
                </button>
                <button
                  type="button"
                  className="btn btn-error btn-sm px-3"
                  onClick={handleClose}
                >
                  Cancel
                </button>
              </div>
            </div>
          </fieldset>
        )}
      </div>

      <div className="modal-backdrop" onClick={handleClose}></div>
    </div>
  );
};

export default AddDeviceModal;
