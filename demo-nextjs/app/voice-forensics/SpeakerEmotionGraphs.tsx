import React from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from "recharts";

// Emotion color mapping (for visual clarity)
const emotionColors: Record<string, string> = {
  anger: "#f31612",
  joy: "#ffd600",
  neutral: "#0cecb4",
  sadness: "#64b5f6",
  surprise: "#1eff00",
  fear: "#f30aef",
  // Add more as your dataset grows
};

// Utility: Group segments by speaker
function groupBySpeaker(segments: any[]) {
  const speakers: Record<string, any[]> = {};
  segments.forEach((seg) => {
    const key = String(seg.speaker ?? "Unknown");
    if (!speakers[key]) speakers[key] = [];
    speakers[key].push(seg);
  });
  return speakers;
}

/**
 * Prepare data for Recharts. For each segment,
 * add a value for every emotion (confidence or null).
 * This ensures all emotion lines are shown on every graph.
 */
function prepareChartData(speakerSegments: any[], allEmotions: string[]) {
  return speakerSegments.map((seg) => {
    const row: Record<string, any> = {
      time: seg.start,
      end: seg.end,
      text: seg.text,
    };
    allEmotions.forEach((emo) => {
      row[emo] = seg.emotion?.label === emo
        ? typeof seg.emotion?.confidence === "number"
          ? seg.emotion.confidence
          : null
        : null;
    });
    return row;
  });
}

type Props = {
  segments: any[]; // Emotion segments array
  style?: React.CSSProperties;
};

const SpeakerEmotionGraphs: React.FC<Props> = ({ segments, style }) => {
  if (!segments || segments.length === 0) return null;

  // Group by speaker
  const speakers = groupBySpeaker(segments);

  // Get all possible emotion labels (global, for legend and all lines)
  const uniqueEmotions = Array.from(
    new Set(
      segments
        .map((s) => s.emotion?.label)
        .filter((x) => !!x)
    )
  );

  return (
    <div style={{ ...style, marginTop: "2.5rem" }}>
      <h2 style={{ color: "#ffeeca", fontSize: "1.32rem", fontWeight: 700, marginBottom: "1.2rem" }}>
        Speaker Emotion Confidence Graphs
      </h2>
      {Object.entries(speakers).map(([speaker, segs], idx) => (
        <div key={speaker} style={{ marginBottom: "2.8rem", background: "#23293a", borderRadius: 22, boxShadow: "0 6px 20px #111c", padding: "1.9rem 1.4rem" }}>
          <h3 style={{ color: "#1ad2ff", fontWeight: 900, fontSize: "1.12em", marginBottom: "1.6rem" }}>
            Speaker {speaker}
          </h3>
          {/* Custom legend bar above graph */}
          <div style={{ display: "flex", gap: "2.4rem", alignItems: "center", justifyContent: "center", marginBottom: "1.3rem" }}>
            {uniqueEmotions.map((emotion) => (
              <span
                key={emotion}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  fontWeight: 700,
                  color: emotionColors[emotion] ?? "#ffd600",
                  fontSize: "1.12em",
                  letterSpacing: "0.03em",
                }}
              >
                {/* Dot or icon before emotion */}
                <span
                  style={{
                    display: "inline-block",
                    width: "14px",
                    height: "14px",
                    borderRadius: "50%",
                    background: emotionColors[emotion] ?? "#ffd600",
                    marginRight: "0.55em",
                    verticalAlign: "middle",
                    boxShadow: "0 2px 9px #151c54"
                  }}
                />
                {emotion.charAt(0).toUpperCase() + emotion.slice(1)}
              </span>
            ))}
          </div>
          <ResponsiveContainer width="100%" height={340}>
            <LineChart data={prepareChartData(segs, uniqueEmotions)}>
              <CartesianGrid stroke="#334157" strokeDasharray="5 7" />
// Move X axis label right by 20px (dx: 20)
// Move X axis label right by 40px (dx: 40)
<XAxis 
                dataKey="time" 
                type="number"
                domain={["auto", "auto"]}
                name="Time (s)"
                tick={{ fill: "#ffeeca", fontWeight: 600, fontSize: 13 }}
                label={{ value: "Time (s)", position: "insideBottom", style: { fill: "#ffeeca", fontWeight: 700, fontSize: 16 }, dx: 50 }}
              />
              <YAxis 
                domain={[0, 1]}
                tick={{ fill: "#ffeeca", fontWeight: 600, fontSize: 13 }}
                label={{ value: "Confidence", angle: -90, position: "insideLeft", style: { fill: "#ffeeca", fontWeight: 700, fontSize: 16 } }}
              />
              <Tooltip
                content={<CustomGraphTooltip emotions={uniqueEmotions} />}
              />
              {/* Remove built-in Legend: <Legend /> */}
              {uniqueEmotions.map((emotion) => (
                <Line
                  key={emotion}
                  type="monotone"
                  dataKey={emotion}
                  stroke={emotionColors[emotion] ?? "#ffd600"}
                  strokeWidth={1.5}
                  dot={{ r: 5 }}
                  activeDot={{ r: 8 }}
                  name={emotion.charAt(0).toUpperCase() + emotion.slice(1)}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ))}
    </div>
  );
};

/**
 * Custom tooltip for emotion graph
 * Shows: start time, end time, emotion name, confidence
 */
const CustomGraphTooltip = ({ active, payload, label, emotions }: any) => {
  if (!active || !payload || !payload.length) return null;

  // Find the emotion shown by this point (first with defined value)
  const point = payload[0]?.payload ?? {};
  const time = point.time;
  const end = point.end;
  // Find which emotion this is for: first with value !== null
  let displayed = payload.find((p: any) => typeof p.value === "number");
  if (!displayed) displayed = payload[0];
  const emotion = displayed?.name ?? "";
  const value = displayed?.value ?? null;

  // Color
  const color = emotionColors[emotion] ?? "#ffd600";

  return (
    <div style={{
      background: "#334157",
      color: "#ffeeca",
      borderRadius: 6,
      border: `1.5px solid ${color}`,
      boxShadow: "0 2px 9px #1ad2ff55",
      padding: "0.55em 0.75em",
      fontWeight: 500,
      minWidth: "82px"
    }}>
      <div style={{ color: "#ffd600", fontSize: "1em", fontWeight: 700, marginBottom: "0.11em" }}>
        Start: {time}
      </div>
      <div style={{ color: "#ffd600", fontSize: "0.9em", fontWeight: 700, marginBottom: "0.08em" }}>
        End: {end}
      </div>
      <div style={{ marginTop: ".35em", color, fontWeight: 700, fontSize: "0.8em" }}>
        <span style={{ fontWeight: 800 }}>Emotion:</span> {emotion.charAt(0).toUpperCase() + emotion.slice(1)}
        <br />
        <span style={{ fontWeight: 800 }}>Confidence:</span> {value !== null ? `${Math.round(value * 100)}%` : "--"}
      </div>
    </div>
  );
};

export default SpeakerEmotionGraphs;
