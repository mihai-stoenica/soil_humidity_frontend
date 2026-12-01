export default interface Device {
  id: number;
  name: string;
  connected: boolean;
  lastSeen: string;
  lastHumidity: number;
  lastTemperature: number;
  activePreset: number;
}

export interface DeviceClaimRequest {
  apiKey: string;
  name: string;
  secret: string;
  watering_time: number;
  locationId: number;
}
