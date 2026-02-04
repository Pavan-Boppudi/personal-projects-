import React from "react";

/**
 * Props: the full response object from the voice pipeline.
 */
export function VoicePipelineResult({ response }: { response: any }) {
  if (!response) return null;

  const { file_meta, stages, timing } = response;
  // Defensive defaults
  const stt = stages?.stt?.windows ?? [];
  const emotion = stages?.emotion?.segments ?? [];
  const decisions = stages?.policy_decision?.decisions ?? [];
  const policyInfo = stages?.policy_decision ?? {};
  const sttProcessing = stages?.stt?.processing_time_sec;
  const emotionProcessing = stages?.emotion?.processing_time_sec;

  // Professional Speaker Tag Colors
  function speakerTag(speaker: number) {
    const colors = [
      "bg-blue-100 border-blue-300 text-blue-700",
      "bg-pink-100 border-pink-300 text-pink-600",
      "bg-emerald-100 border-emerald-300 text-emerald-700",
      "bg-yellow-100 border-yellow-300 text-yellow-800",
    ];
    return (
      <span className={
        "inline-block rounded-full px-5 py-1 text-sm font-bold border shadow-sm " +
        colors[speaker % colors.length]
      }>
        Speaker {speaker}
      </span>
    );
  }

  // Professional Emotion Tag Colors
  function emotionTag(label: string) {
    switch (label) {
      case "anger":
        return "bg-red-100 border-red-300 text-red-600";
      case "sadness":
        return "bg-blue-100 border-blue-300 text-blue-700";
      case "joy":
        return "bg-yellow-100 border-yellow-300 text-yellow-700";
      case "surprise":
        return "bg-green-100 border-green-300 text-green-700";
      case "disgust":
        return "bg-pink-100 border-pink-300 text-pink-600";
      case "neutral":
        return "bg-gray-100 border-gray-300 text-gray-700";
      default:
        return "bg-gray-50 border-gray-200 text-black";
    }
  }

  return (
    <div className="space-y-8">
      {/* FILE METADATA */}
      <section className="rounded-xl border bg-white/90 dark:bg-neutral-900 dark:border-neutral-700 p-8 shadow-md">
        <h2 className="font-bold text-xl mb-4 text-primary">File Information</h2>
        <div className="flex flex-wrap gap-10 text-base">
          <div>
            <span className="font-medium text-gray-700 dark:text-gray-300">Name:</span> {file_meta?.filename}
          </div>
          <div>
            <span className="font-medium text-gray-700 dark:text-gray-300">Type:</span> {file_meta?.content_type}
          </div>
          <div>
            <span className="font-medium text-gray-700 dark:text-gray-300">Size:</span> {file_meta?.size_mb != null
              ? file_meta.size_mb.toFixed(2) + " MB"
              : file_meta?.size_bytes + " bytes"}
          </div>
        </div>
      </section>

      {/* SPEECH-TO-TEXT */}
      <section className="rounded-xl border bg-white/90 dark:bg-neutral-900 dark:border-neutral-700 p-8 shadow-lg">
        <div className="flex items-center gap-3 mb-2">
          <h2 className="font-bold text-xl text-primary">Speech-to-Text Windows</h2>
          <span className="text-sm text-gray-500">(Count: {stt.length})</span>
        </div>
        <div className="text-right text-sm text-gray-500 mb-2">
          Processing time: {sttProcessing ? sttProcessing.toFixed(2) + "s" : "-"}
        </div>
        <div className="rounded-xl border bg-white/90 dark:bg-neutral-900 dark:border-neutral-700 p-4 shadow-md overflow-x-auto">
          <table className="min-w-full text-base rounded-xl bg-transparent border-separate border-spacing-x-8 border-spacing-y-2">
            <thead className="bg-gray-100 dark:bg-neutral-800 dark:text-neutral-100">
              <tr>
                <th className="px-8 py-3 font-bold text-left border-b border-gray-300 whitespace-nowrap">#</th>
                <th className="px-8 py-3 font-bold text-left border-b border-gray-300 whitespace-nowrap">Speaker</th>
                <th className="px-8 py-3 font-bold text-left border-b border-gray-300 whitespace-nowrap">Start</th>
                <th className="px-8 py-3 font-bold text-left border-b border-gray-300 whitespace-nowrap">End</th>
                <th className="px-8 py-3 font-bold text-left border-b border-gray-300 min-w-[300px]">Text</th>
              </tr>
            </thead>
            <tbody>
              {stt.map((w: any, idx: number) => (
                <tr
                  key={idx}
                  className={idx % 2 === 0
                    ? "bg-white dark:bg-neutral-900 dark:text-neutral-100"
                    : "bg-slate-100 dark:bg-neutral-800 dark:text-neutral-100"}
                  style={{ height: "56px" }}
                >
                  <td className="px-8 py-3 font-semibold border-b border-gray-100">{idx + 1}</td>
                  <td className="px-8 py-3 border-b border-gray-100">{speakerTag(w.speaker)}</td>
                  <td className="px-8 py-3 font-mono tabular-nums border-b border-gray-100">{w.start?.toFixed?.(2)}</td>
                  <td className="px-8 py-3 font-mono tabular-nums border-b border-gray-100">{w.end?.toFixed?.(2)}</td>
                  <td className="px-8 py-3 font-mono whitespace-pre-line break-words border-b border-gray-100">{w.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* EMOTION */}
      <section className="rounded-xl border bg-white/90 dark:bg-neutral-900 dark:border-neutral-700 p-8 shadow-lg">
        <div className="flex items-center gap-3 mb-2">
          <h2 className="font-bold text-xl text-primary">Emotion Analysis</h2>
          <span className="text-sm text-gray-500">(Count: {emotion.length})</span>
        </div>
        <div className="text-right text-sm text-gray-500 mb-2">
          Processing time: {emotionProcessing ? emotionProcessing.toFixed(2) + "s" : "-"}
        </div>
        <div className="rounded-xl border bg-white/90 dark:bg-neutral-900 dark:border-neutral-700 p-4 shadow-md overflow-x-auto">
          <table className="min-w-full text-base rounded-xl bg-transparent border-separate border-spacing-x-8 border-spacing-y-2">
            <thead className="bg-gray-100 dark:bg-neutral-800 dark:text-neutral-100">
              <tr>
                <th className="px-8 py-3 font-bold text-left border-b border-gray-300 whitespace-nowrap">#</th>
                <th className="px-8 py-3 font-bold text-left border-b border-gray-300 whitespace-nowrap">Speaker</th>
                <th className="px-8 py-3 font-bold text-left border-b border-gray-300 whitespace-nowrap">Text</th>
                <th className="px-8 py-3 font-bold text-left border-b border-gray-300 whitespace-nowrap">Emotion</th>
                <th className="px-8 py-3 font-bold text-left border-b border-gray-300 whitespace-nowrap">Confidence</th>
              </tr>
            </thead>
            <tbody>
              {emotion.map((e: any, idx: number) => (
                <tr
                  key={idx}
                  className={idx % 2 === 0
                    ? "bg-white dark:bg-neutral-900 dark:text-neutral-100"
                    : "bg-slate-100 dark:bg-neutral-800 dark:text-neutral-100"}
                  style={{ height: "56px" }}
                >
                  <td className="px-8 py-3 font-semibold border-b border-gray-100">{idx + 1}</td>
                  <td className="px-8 py-3 border-b border-gray-100">{speakerTag(e.speaker)}</td>
                  <td className="px-8 py-3 font-mono whitespace-pre-line break-words border-b border-gray-100 max-w-[500px]">{e.text}</td>
                  <td className="px-8 py-3 border-b border-gray-100">
                    <span className={
                      "inline-block rounded-full px-4 py-1 font-semibold border shadow-sm " + emotionTag(e.emotion?.label)
                    }>
                      {e.emotion?.label ?? "-"}
                    </span>
                  </td>
                  <td className="px-8 py-3 tabular-nums font-semibold border-b border-gray-100">
                    {e.emotion?.confidence != null
                      ? (e.emotion.confidence * 100).toFixed(0) + "%"
                      : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* POLICY DECISIONS */}
      <section className="rounded-xl border bg-white/90 dark:bg-neutral-900 dark:border-neutral-700 p-8 shadow-md">
        <h2 className="font-bold text-xl text-primary mb-4">Policy Decisions</h2>
        {decisions.length > 0 ? (
          <div className="flex flex-col gap-6">
            {decisions.map((policy: any, idx: number) => (
              <div key={policy.policy_id || idx} className="p-6 rounded-xl border bg-white dark:bg-neutral-800 dark:border-neutral-700 shadow">
                <div>
                  <span className="font-semibold text-gray-700 dark:text-gray-300">Name:</span>{" "}
                  <span className="dark:text-white">{policy.policy_name}</span>
                </div>
                <div>
                  <span className="font-semibold text-gray-700 dark:text-gray-300">Matched:</span>{" "}
                  <span className={`inline-block px-3 py-1 rounded font-bold ${policy.matched ? "bg-green-200 text-green-700" : "bg-red-100 text-red-600"}`}>
                    {policy.matched ? "Yes" : "No"}
                  </span>
                </div>
                {Array.isArray(policy.actions) && policy.actions.length ? (
                  policy.actions.map((action: any, i: number) => (
                    <div key={i} className="my-2">
                      <div>
                        <span className="font-semibold text-gray-700 dark:text-gray-300">Action:</span>{" "}
                        <span className="text-black dark:text-white">{action.action ?? "-"}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-gray-700 dark:text-gray-300">Priority:</span>{" "}
                        <span className="text-black dark:text-white">{action.priority ?? "-"}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-gray-700 dark:text-gray-300">Escalation Level:</span>{" "}
                        <span className="text-black dark:text-white">{action.escalation_level ?? "-"}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <span className="italic text-gray-500 dark:text-white">No actions</span>
                )}
                <div>
                  <span className="font-semibold text-gray-700 dark:text-gray-300">Reason:</span>{" "}
                  <span className="dark:text-white">{policy.reason}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <span className="italic text-gray-500">No policy decision data.</span>
        )}
      </section>

      {/* TIMING */}
      <section className="rounded-xl border bg-white/90 dark:bg-neutral-900 dark:border-neutral-700 p-8 shadow-md">
        <h2 className="font-bold text-xl text-primary mb-4">Timing Stats</h2>
        <div className="flex flex-wrap gap-10 text-base">
          <div>
            <span className="font-semibold text-gray-700 dark:text-gray-300">STT:</span>{" "}
            <span className="text-black dark:text-white font-bold">
              {timing?.stt_sec?.toFixed?.(2) ?? "-"}s
            </span>
          </div>
          <div>
            <span className="font-semibold text-gray-700 dark:text-gray-300">Emotion:</span>{" "}
            <span className="text-black dark:text-white font-bold">
              {timing?.emotion_sec?.toFixed?.(2) ?? "-"}s
            </span>
          </div>
          <div>
            <span className="font-semibold text-gray-700 dark:text-gray-300">LLM:</span>{" "}
            <span className="text-black dark:text-white font-bold">
              {timing?.llm_sec?.toFixed?.(2) ?? "-"}s
            </span>
          </div>
          <div>
            <span className="font-semibold text-gray-700 dark:text-gray-300">Total:</span>{" "}
            <span className="text-black dark:text-white font-bold">
              {timing?.total_sec?.toFixed?.(2) ?? "-"}s
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

export default VoicePipelineResult;