import { useCallback, useEffect, useState } from "react";
import type { MouseEvent } from "react";
import { AlertCircle, Trash2 } from "lucide-react";
import { del, get, post } from "../../services/http.ts";
import type { Preset } from "../../types/Preset.ts";

type FormProps = {
  id: string | undefined;
  activePreset: number | undefined;
  onSave: () => void;
};

const PresetMenu = ({ id, onSave, activePreset }: FormProps) => {
  type Pattern = "continuous" | "step" | "";

  const [name, setName] = useState("");
  const [wateringTime, setWateringTime] = useState("");
  const [pattern, setPattern] = useState<Pattern>("");
  const [steps, setSteps] = useState("");
  const [delay, setDelay] = useState("");
  const [presets, setPresets] = useState<Preset[]>();
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const fetchPresets = useCallback(async () => {
    const response = await get(`${apiUrl}/presets/${id}`);
    if (!response.isError) {
      setPresets(response.data);
    }
  }, [apiUrl, id]);

  const setActive = async (presetId: number) => {
    setError(null);
    const response = await post(
      `${apiUrl}/presets/device/${id}/preset/${presetId}`,
      {},
    );
    if (!response.isError) {
      await onSave();
    } else if (response.message) {
      setError(response.message);
    }
  };

  const handleDeletePreset = async (
    e: MouseEvent<HTMLButtonElement>,
    presetId: number,
  ) => {
    e.stopPropagation();
    if (!id || deletingId !== null) return;

    setDeletingId(presetId);
    setError(null);
    try {
      const response = await del(
        `${apiUrl}/presets/device/${id}/preset/${presetId}`,
      );
      if (!response.isError) {
        await fetchPresets();
        onSave();
      } else {
        setError(response.message || "Failed to delete preset.");
      }
    } catch {
      setError("Network error while deleting preset.");
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    fetchPresets();
  }, [fetchPresets]);

  useEffect(() => {
    if (pattern !== "step") {
      setSteps("");
      setDelay("");
    }
  }, [pattern, presets]);

  const handleSubmit = async () => {
    if (!wateringTime || !pattern || !name) return;

    setError(null);
    const preset =
      pattern === "step"
        ? {
            pattern: "step" as const,
            watering_time: Number(wateringTime),
            name: name,
            steps: Number(steps),
            delay: Number(delay),
          }
        : {
            pattern: "continuous" as const,
            name: name,
            watering_time: Number(wateringTime),
          };
    const response = await post(`${apiUrl}/presets/${id}`, preset);
    if (!response.isError) {
      fetchPresets();
      onSave();
    } else if (response.message) {
      setError(response.message);
    }
  };

  if (!id) return;
  return (
    <div className="card ">
      <fieldset className="fieldset bg-base-100 border-base-300 rounded-box w-full border p-4 shadow-lg flex flex-col items-center">
        <legend className="fieldset-legend">Presets</legend>

        {error && (
          <div className="alert alert-error text-sm py-2 mb-3 w-full">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {presets ? (
          <div className="overflow-x-auto w-full">
            <table className="table table-compact w-full border">
              <thead>
                <tr>
                  <th className="text-center truncate max-w-20">Name</th>
                  <th className="text-center truncate max-w-20">Time(s)</th>
                  <th className="text-center truncate max-w-20">Pattern</th>
                  <th className="text-center truncate max-w-20">Steps</th>
                  <th className="text-center truncate max-w-20">Delay(s)</th>
                  <th className="text-center w-10"></th>
                </tr>
              </thead>
              <tbody>
                {presets?.map((p) => (
                  <tr
                    key={p.id}
                    className={`cursor-pointer ${activePreset === p.id ? "bg-success" : ""}`}
                    onClick={() => setActive(p.id)}
                  >
                    <td className="text-center">{p.name}</td>
                    <td className="text-center">{p.watering_time}</td>
                    <td className="text-center">{p.pattern}</td>
                    <td className="text-center">
                      {p.pattern === "step" ? p.steps : "-"}
                    </td>
                    <td className="text-center">
                      {p.pattern === "step" ? p.delay : "-"}
                    </td>
                    <td className="text-center">
                      <button
                        type="button"
                        onClick={(e) => void handleDeletePreset(e, p.id)}
                        disabled={deletingId !== null}
                        className="btn btn-ghost btn-xs btn-square text-error hover:bg-error/15"
                        title={`Delete ${p.name || "preset"}`}
                        aria-label={`Delete ${p.name || "preset"}`}
                      >
                        {deletingId === p.id ? (
                          <span className="loading loading-spinner loading-xs"></span>
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>Loading..</p>
        )}

        <label className="label">Name</label>
        <input
          type="text"
          className="input border px-2"
          placeholder="Name"
          required={true}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <label className="label">Watering time</label>
        <input
          type="number"
          className="input border px-2"
          placeholder="Watering time"
          min={1}
          value={wateringTime}
          onChange={(e) => setWateringTime(e.target.value)}
        />

        <label className="label">Pattern</label>
        <select
          className="select appearance-none border px-2"
          value={pattern}
          onChange={(e) => setPattern(e.target.value as Pattern)}
        >
          <option value="" disabled>
            Pick one
          </option>
          <option value="continuous">Continuous</option>
          <option value="step">Step</option>
        </select>

        {pattern === "step" && (
          <>
            <label className="label">Steps</label>
            <input
              type="number"
              className="input border px-2"
              placeholder="Number of steps"
              min={1}
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
            />

            <label className="label">Delay between steps</label>
            <input
              type="number"
              className="input border px-2"
              placeholder="Delay between steps"
              min={1}
              value={delay}
              onChange={(e) => setDelay(e.target.value)}
            />
          </>
        )}
        <button className="btn btn-success mt-4 w-[20%]" onClick={handleSubmit}>
          Save
        </button>
      </fieldset>
    </div>
  );
};

export default PresetMenu;
