import { useCallback, useEffect, useRef, useState } from "react";

export const BLE_SERVICE_UUID = "4fafc201-1fb5-459e-8fcc-c5c9c331914b";
export const BLE_CRED_CHAR_UUID = "beb5483e-36e1-4688-b7f5-ea07361b26a9";
export const BLE_STATUS_CHAR_UUID = "beb5483e-36e1-4688-b7f5-ea07361b26aa";
export const BLE_INFO_CHAR_UUID = "beb5483e-36e1-4688-b7f5-ea07361b26ab";
export const BLE_DEVICE_NAME = "PROV_MyESP32";
export const BLE_CHUNK_SIZE = 20;

export type BleStatusType = "info" | "ok" | "err";

export interface BleStatusMessage {
  message: string;
  type: BleStatusType;
}

export interface BleDeviceKeys {
  apiKey: string;
  secret: string;
}

export type BleProvisionStep =
  "idle" | "connecting" | "wifi" | "provisioning" | "claim";

interface StatusPayload {
  status?: string;
  reason?: string;
  apiKey?: string;
  secret?: string;
}

interface DeviceInfoPayload {
  apiKey?: string;
  secret?: string;
}

export const useBleProvisioning = () => {
  const [step, setStep] = useState<BleProvisionStep>("idle");
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [isWifiConnected, setIsWifiConnected] = useState(false);
  const [deviceName, setDeviceName] = useState("");
  const [deviceKeys, setDeviceKeys] = useState<BleDeviceKeys | null>(null);
  const [status, setStatus] = useState<BleStatusMessage | null>(null);

  const bleDeviceRef = useRef<BluetoothDevice | null>(null);
  const credCharRef = useRef<BluetoothRemoteGATTCharacteristic | null>(null);
  const statusCharRef = useRef<BluetoothRemoteGATTCharacteristic | null>(null);
  const infoCharRef = useRef<BluetoothRemoteGATTCharacteristic | null>(null);
  const hasDeviceKeysRef = useRef(false);

  const isBluetoothSupported =
    typeof navigator !== "undefined" && "bluetooth" in navigator;

  const showStatus = useCallback((message: string, type: BleStatusType) => {
    setStatus({ message, type });
  }, []);

  const readDeviceKeysFromInfoChar =
    useCallback(async (): Promise<BleDeviceKeys | null> => {
      const infoChar = infoCharRef.current;
      if (!infoChar) return null;

      try {
        const value = await infoChar.readValue();
        const raw = new TextDecoder("utf-8").decode(value);
        const parsed = JSON.parse(raw) as DeviceInfoPayload;
        if (parsed.apiKey && parsed.secret) {
          return { apiKey: parsed.apiKey, secret: parsed.secret };
        }
      } catch {
        return null;
      }

      return null;
    }, []);

  const handleStatusNotification = useCallback(
    async (event: Event) => {
      const target = event.target as BluetoothRemoteGATTCharacteristic | null;
      if (!target?.value) return;

      const decoder = new TextDecoder("utf-8");
      const raw = decoder.decode(target.value);

      try {
        const data = JSON.parse(raw) as StatusPayload;

        if (data.status === "connected") {
          setIsProvisioning(false);
          setIsWifiConnected(true);

          let keys: BleDeviceKeys | null = null;
          if (data.apiKey && data.secret) {
            keys = { apiKey: data.apiKey, secret: data.secret };
          } else {
            keys = await readDeviceKeysFromInfoChar();
          }

          if (keys) {
            hasDeviceKeysRef.current = true;
            setDeviceKeys(keys);
            setStep("claim");
            showStatus(
              "ESP32 connected to Wi-Fi and device keys received!",
              "ok",
            );
          } else {
            setStep("wifi");
            showStatus("ESP32 successfully connected to Wi-Fi!", "ok");
          }
        } else if (data.status === "failed") {
          setIsProvisioning(false);
          setIsWifiConnected(false);
          setStep("wifi");
          showStatus(
            `Wi-Fi failed: ${data.reason || "Check credentials"}`,
            "err",
          );
        } else {
          showStatus(`Device message: ${raw}`, "info");
        }
      } catch {
        showStatus(`Device message: ${raw}`, "info");
      }
    },
    [readDeviceKeysFromInfoChar, showStatus],
  );

  const cleanupListeners = useCallback(() => {
    if (statusCharRef.current) {
      statusCharRef.current.removeEventListener(
        "characteristicvaluechanged",
        handleStatusNotification,
      );
      statusCharRef.current = null;
    }
    credCharRef.current = null;
    infoCharRef.current = null;
  }, [handleStatusNotification]);

  const handleDisconnected = useCallback(() => {
    cleanupListeners();
    setIsConnected(false);
    setIsConnecting(false);
    setIsProvisioning(false);
    setDeviceName("");

    // Keep the claim step active if the ESP32 shuts down BLE right after handing over keys.
    if (!hasDeviceKeysRef.current) {
      setStep("idle");
      showStatus("Bluetooth disconnected.", "info");
    }
  }, [cleanupListeners, showStatus]);

  useEffect(() => {
    return () => {
      const device = bleDeviceRef.current;
      cleanupListeners();
      if (device) {
        device.removeEventListener(
          "gattserverdisconnected",
          handleDisconnected,
        );
        if (device.gatt?.connected) {
          device.gatt.disconnect();
        }
      }
    };
  }, [cleanupListeners, handleDisconnected]);

  const disconnect = useCallback(() => {
    const device = bleDeviceRef.current;
    if (device?.gatt?.connected) {
      device.gatt.disconnect();
    } else {
      cleanupListeners();
      setIsConnected(false);
      setIsConnecting(false);
      setIsProvisioning(false);
      setDeviceName("");
      if (!hasDeviceKeysRef.current) {
        setStep("idle");
      }
    }
  }, [cleanupListeners]);

  const reset = useCallback(() => {
    hasDeviceKeysRef.current = false;
    const device = bleDeviceRef.current;
    cleanupListeners();
    if (device) {
      device.removeEventListener("gattserverdisconnected", handleDisconnected);
      if (device.gatt?.connected) {
        device.gatt.disconnect();
      }
      bleDeviceRef.current = null;
    }
    setIsConnected(false);
    setIsConnecting(false);
    setIsProvisioning(false);
    setIsWifiConnected(false);
    setDeviceName("");
    setDeviceKeys(null);
    setStatus(null);
    setStep("idle");
  }, [cleanupListeners, handleDisconnected]);

  const connect = useCallback(async (): Promise<
    "connected" | "cancelled" | "error"
  > => {
    if (!navigator.bluetooth) {
      showStatus(
        "Web Bluetooth API is not supported in this browser. Use Chrome or Edge.",
        "err",
      );
      return "error";
    }

    hasDeviceKeysRef.current = false;
    setDeviceKeys(null);
    setIsWifiConnected(false);
    setIsConnecting(true);
    setStep("connecting");

    try {
      showStatus(`Scanning for ${BLE_DEVICE_NAME}...`, "info");
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [BLE_SERVICE_UUID] }, { name: BLE_DEVICE_NAME }],
      });

      if (bleDeviceRef.current) {
        bleDeviceRef.current.removeEventListener(
          "gattserverdisconnected",
          handleDisconnected,
        );
        if (bleDeviceRef.current.gatt?.connected) {
          bleDeviceRef.current.gatt.disconnect();
        }
      }

      bleDeviceRef.current = device;
      device.addEventListener("gattserverdisconnected", handleDisconnected);

      showStatus("Connecting to GATT server...", "info");
      if (!device.gatt) {
        throw new Error("GATT server is unavailable on this device.");
      }

      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(BLE_SERVICE_UUID);

      const credChar = await service.getCharacteristic(BLE_CRED_CHAR_UUID);
      const statusChar = await service.getCharacteristic(BLE_STATUS_CHAR_UUID);

      let infoChar: BluetoothRemoteGATTCharacteristic | null = null;
      try {
        infoChar = await service.getCharacteristic(BLE_INFO_CHAR_UUID);
      } catch {
        // Optional characteristic: device may return keys inline in STATUS_CHAR_UUID instead.
        infoChar = null;
      }

      await statusChar.startNotifications();
      statusChar.addEventListener(
        "characteristicvaluechanged",
        handleStatusNotification,
      );

      credCharRef.current = credChar;
      statusCharRef.current = statusChar;
      infoCharRef.current = infoChar;

      setDeviceName(device.name || "ESP32");
      setIsConnected(true);
      setStep("wifi");
      showStatus("Connected! Enter your Wi-Fi credentials below.", "ok");
      return "connected";
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);

      if (
        err instanceof DOMException &&
        err.name === "NotFoundError" &&
        /cancel/i.test(message)
      ) {
        // User dismissed the browser Bluetooth chooser without picking a device.
        setStep("idle");
        setStatus(null);
        return "cancelled";
      }

      setStep("idle");
      showStatus(`Connection error: ${message}`, "err");
      return "error";
    } finally {
      setIsConnecting(false);
    }
  }, [handleDisconnected, handleStatusNotification, showStatus]);

  const provisionWifi = useCallback(
    async (ssid: string, password: string): Promise<boolean> => {
      const credChar = credCharRef.current;
      if (!credChar) {
        showStatus("No Bluetooth device connected.", "err");
        return false;
      }

      const trimmedSsid = ssid.trim();
      if (!trimmedSsid) return false;

      const payload = JSON.stringify({ ssid: trimmedSsid, password });
      const bytes = new TextEncoder().encode(payload);

      try {
        setIsProvisioning(true);
        setIsWifiConnected(false);
        setStep("provisioning");
        showStatus(
          "Sending credentials & waiting for ESP32 to join Wi-Fi (up to 15s)...",
          "info",
        );

        // Send in 20-byte chunks so standard BLE MTU (23 bytes) never truncates the JSON.
        // The ESP32 firmware accumulates chunks in jsonBuffer until it sees '}'.
        for (let i = 0; i < bytes.length; i += BLE_CHUNK_SIZE) {
          const chunk = bytes.slice(i, i + BLE_CHUNK_SIZE);
          await credChar.writeValue(chunk);
        }
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        showStatus(`Failed to send credentials: ${message}`, "err");
        setIsProvisioning(false);
        setStep("wifi");
        return false;
      }
    },
    [showStatus],
  );

  return {
    step,
    isConnected,
    isConnecting,
    isProvisioning,
    isWifiConnected,
    isBluetoothSupported,
    deviceName,
    deviceKeys,
    status,
    connect,
    disconnect,
    provisionWifi,
    reset,
  };
};

export type UseBleProvisioningReturn = ReturnType<typeof useBleProvisioning>;
