import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Bluetooth,
  BluetoothConnected,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Wifi,
} from "lucide-react";
import {
  useBleProvisioning,
  type BleStatusType,
  type BleWifiNetwork,
} from "../../hooks/useBleProvisioning.ts";
import AddDeviceModal from "../../components/device/AddDeviceModal.tsx";
import WifiNetworkPicker from "../../components/device/WifiNetworkPicker.tsx";

const ProvisionPage = () => {
  const navigate = useNavigate();
  const ble = useBleProvisioning();

  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [manualSsidMode, setManualSsidMode] = useState(false);

  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const selectedNetwork =
    !manualSsidMode && ble.hasScanSupport
      ? (ble.networks.find((n) => n.ssid === ssid) ?? null)
      : null;

  const handleConnectToggle = async () => {
    if (ble.isConnected) {
      ble.disconnect();
      setSsid("");
      setPassword("");
      setManualSsidMode(false);
      return;
    }
    await ble.connect();
  };

  const handleSelectNetwork = (network: BleWifiNetwork) => {
    setSsid(network.ssid);
    if (!network.locked) {
      setPassword("");
      return;
    }
    window.requestAnimationFrame(() => {
      passwordInputRef.current?.focus();
    });
  };

  const handleProvisionSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await ble.provisionWifi(ssid, password);
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  const getAlertClass = (type: BleStatusType) => {
    if (type === "ok") return "alert-success";
    if (type === "err") return "alert-error";
    return "alert-warning";
  };

  return (
    <div className="min-h-screen bg-base-200 p-4 md:p-8 pb-20">
      <div className="max-w-xl mx-auto mb-6 flex items-center gap-4">
        <button
          type="button"
          onClick={handleBack}
          className="btn btn-circle btn-ghost btn-sm"
          aria-label="Go back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold truncate">ESP32 Wi-Fi Setup</h1>
          <div className="flex items-center gap-2 text-xs opacity-60">
            <div
              className={`w-2 h-2 rounded-full ${
                ble.isConnected ? "bg-success" : "bg-base-content/30"
              }`}
            ></div>
            <span>
              {ble.isConnected
                ? `Connected (${ble.deviceName || "ESP32"})`
                : "BLE Disconnected"}
            </span>
          </div>
        </div>
        <div
          className={`badge badge-sm gap-1.5 ${
            ble.isConnected ? "badge-success" : "badge-ghost"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              ble.isConnected ? "bg-success-content" : "bg-base-content/40"
            }`}
          ></span>
          {ble.isConnected ? "BLE Ready" : "Disconnected"}
        </div>
      </div>

      <div className="max-w-xl mx-auto space-y-4">
        {!ble.isBluetoothSupported && (
          <div role="alert" className="alert alert-warning text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>
              Web Bluetooth API is not supported in this browser. Open this page
              in Chrome or Edge to provision your ESP32.
            </span>
          </div>
        )}

        <div className="card bg-base-100 shadow-sm border border-base-200">
          <div className="card-body p-5 gap-4">
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                  ble.isConnected
                    ? "bg-success/15 text-success"
                    : "bg-primary/10 text-primary"
                }`}
              >
                {ble.isConnected ? (
                  <BluetoothConnected className="w-6 h-6" />
                ) : (
                  <Bluetooth className="w-6 h-6" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-bold text-base">
                  1. Connect via Bluetooth
                </h2>
                <p className="text-xs text-base-content/60 mt-0.5">
                  Connect via Bluetooth to send Wi-Fi credentials to your plant
                  sensor.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleConnectToggle()}
              disabled={ble.isConnecting || ble.isProvisioning}
              className={`btn w-full ${
                ble.isConnected ? "btn-outline" : "btn-primary"
              }`}
            >
              {ble.isConnecting ? (
                <>
                  <span className="loading loading-spinner loading-sm"></span>
                  Connecting...
                </>
              ) : ble.isConnected ? (
                "Disconnect BLE"
              ) : (
                "1. Connect to ESP32 (BLE)"
              )}
            </button>
          </div>
        </div>

        <div
          className={`card bg-base-100 shadow-sm border border-base-200 transition-opacity ${
            !ble.isConnected ? "opacity-60" : ""
          }`}
        >
          <div className="card-body p-5 gap-4">
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                  ble.isConnected
                    ? "bg-primary/10 text-primary"
                    : "bg-base-200 text-base-content/40"
                }`}
              >
                <Wifi className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-bold text-base">2. Wi-Fi Credentials</h2>
                <p className="text-xs text-base-content/60 mt-0.5">
                  Enter your 2.4 GHz Wi-Fi network details to connect the
                  sensor.
                </p>
              </div>
            </div>

            <form onSubmit={handleProvisionSubmit} className="space-y-4">
              <WifiNetworkPicker
                inputId="wifi-ssid"
                networks={ble.networks}
                isScanning={ble.isScanning}
                hasScanSupport={ble.hasScanSupport}
                selectedSsid={ssid}
                manualSsidMode={manualSsidMode}
                disabled={!ble.isConnected || ble.isProvisioning}
                onSelectNetwork={handleSelectNetwork}
                onManualSsidChange={setSsid}
                onRescan={() => void ble.rescanNetworks()}
                onToggleManualSsidMode={(manual) => {
                  setManualSsidMode(manual);
                  if (!manual) {
                    setSsid("");
                    setPassword("");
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
                    <label className="label" htmlFor="wifi-password">
                      <span className="label-text font-medium">
                        {selectedNetwork
                          ? `Password for "${selectedNetwork.ssid}"`
                          : "Wi-Fi Password"}
                      </span>
                    </label>
                    <div className="relative">
                      <input
                        ref={passwordInputRef}
                        id="wifi-password"
                        type={showPassword ? "text" : "password"}
                        className="input input-bordered w-full pr-11"
                        placeholder="Enter Wi-Fi password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={!ble.isConnected || ble.isProvisioning}
                        autoComplete="off"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        disabled={!ble.isConnected || ble.isProvisioning}
                        className="btn btn-ghost btn-xs btn-circle absolute right-2 top-1/2 -translate-y-1/2"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}

              <button
                type="submit"
                disabled={
                  !ble.isConnected || ble.isProvisioning || !ssid.trim()
                }
                className="btn btn-primary w-full"
              >
                {ble.isProvisioning ? (
                  <>
                    <span className="loading loading-spinner loading-sm"></span>
                    Provisioning Wi-Fi...
                  </>
                ) : (
                  "2. Provision Wi-Fi"
                )}
              </button>
            </form>
          </div>
        </div>

        {ble.status && (
          <div
            role="alert"
            className={`alert ${getAlertClass(ble.status.type)} shadow-sm text-sm`}
          >
            {ble.status.type === "ok" && (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            )}
            {ble.status.type === "err" && (
              <AlertCircle className="w-5 h-5 shrink-0" />
            )}
            {ble.status.type === "info" &&
              (ble.isConnecting || ble.isProvisioning ? (
                <span className="loading loading-spinner loading-sm shrink-0"></span>
              ) : (
                <Info className="w-5 h-5 shrink-0" />
              ))}
            <span className="flex-1">{ble.status.message}</span>
            {ble.isWifiConnected && !ble.deviceKeys && (
              <button
                type="button"
                onClick={() => navigate("/")}
                className="btn btn-sm btn-ghost"
              >
                Done
              </button>
            )}
          </div>
        )}
      </div>

      <AddDeviceModal
        isOpen={ble.step === "claim"}
        onClose={() => ble.reset()}
        onSuccess={() => navigate("/")}
        ble={ble}
      />
    </div>
  );
};

export default ProvisionPage;
