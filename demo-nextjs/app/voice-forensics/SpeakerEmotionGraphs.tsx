import React from "react";

// Emotion color mapping (for visual clarity)
const emotionColors: Record<string, string> = {
  anger: "#f31612",
  joy: "#ff70b7",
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
 * Aggregate per-emotion statistics for bubble visualization.
 * For each speaker: {emotion: {timeSpent, avgConfidence}}
 */
function aggregateEmotionStats(speakerSegments: any[]) {
  const emotionData: Record<string, { timeSpent: number; avgConfidence: number; count: number }> = {};
  speakerSegments.forEach((seg) => {
    const emo = seg.emotion?.label;
    if (!emo) return;
    const duration = typeof seg.start === "number" && typeof seg.end === "number"
      ? Math.max(0, seg.end - seg.start)
      : 0;
    const conf = typeof seg.emotion?.confidence === "number"
      ? seg.emotion.confidence
      : null;
    if (!emotionData[emo])
      emotionData[emo] = { timeSpent: 0, avgConfidence: 0, count: 0 };
    if (conf !== null) {
      emotionData[emo].avgConfidence += conf;
      emotionData[emo].count += 1;
    }
    emotionData[emo].timeSpent += duration;
  });
  // Average calculation
  Object.keys(emotionData).forEach((emo) => {
    if (emotionData[emo].count > 0) {
      emotionData[emo].avgConfidence /= emotionData[emo].count;
    } else {
      emotionData[emo].avgConfidence = NaN;
    }
  });
  return emotionData;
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

  // Bubble scaling based on avgConfidence (percentage)
  function sizeForConfidence(conf: number): number {
    // conf: [0,1], size maps [0,100] to [68,200] px for bigger bubbles
    const minPx = 68, maxPx = 200;
    if (isNaN(conf)) return minPx;
    return minPx + (maxPx - minPx) * conf;
  }

  // Utility: Convert hex color to rgba with desired alpha
  function getTransColor(emotion: string) {
    const hex = emotionColors[emotion] ?? "#ffd600";
    // More transparent for yellow(red, green)
    const transparentEmos = ["joy", "anger", "surprise"];
    const alpha = transparentEmos.includes(emotion.toLowerCase()) ? 0.35 : 0.60;
    // Convert hex to RGB
    if (/^#[A-Fa-f0-9]{6}$/.test(hex)) {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return `rgba(${r},${g},${b},${alpha})`;
    }
    return hex;
  }

  return (
    <div style={{ ...style, marginTop: "2.5rem" }}>
      <h2 style={{ color: "#ffeeca", fontSize: "1.32rem", fontWeight: 700, marginBottom: "1.2rem" }}>
        Speaker Emotion Bubble Graphs
      </h2>
      {/* Single legend bar for all cards */}
      <div style={{ display: "flex", gap: "3.4rem", alignItems: "center", justifyContent: "center", marginBottom: "2.1rem" }}>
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
      {/* Speaker graphs side by side */}
      <div style={{
        display: "flex",
        gap: "2.2rem",
        alignItems: "flex-start",
        justifyContent: "center",
        flexWrap: "wrap",
      }}>
        {Object.entries(speakers).map(([speaker, segs], idx) => {
          // Aggregate stats for bubbles
          const stats = aggregateEmotionStats(segs);
          // Sort bubbles ASCENDING (smallest confidence first)
          const sortedEmotions = [...uniqueEmotions].sort((a, b) => {
            const avA = stats[a]?.avgConfidence ?? 0;
            const avB = stats[b]?.avgConfidence ?? 0;
            return avA - avB;
          });
          // Only display columns which are fully filled
          const cols: string[][] = [];
          let idxBubble = 0; let bubbleNums = 1;
          while ((idxBubble + bubbleNums) <= sortedEmotions.length) {
            cols.push(sortedEmotions.slice(idxBubble, idxBubble + bubbleNums));
            idxBubble += bubbleNums;
            bubbleNums += 1;
          }
          return (
            <div key={speaker} style={{
              flex: "1 1 480px",
              minWidth: "480px",
              maxWidth: "660px",
              minHeight: "440px",
              background: "#23293a",
              borderRadius: 32,
              boxShadow: "0 12px 30px #111c, 0 2px 18px #1ad2ff55",
              padding: "2.8rem 2.2rem",
              marginBottom: "3.6rem",
              display: "flex",
              flexDirection: "column",
              alignItems: "center"
            }}>
              <h3 style={{ color: "#1ad2ff", fontWeight: 900, fontSize: "1.12em", marginBottom: "1.6rem" }}>
                Speaker {speaker}
              </h3>
              {/* Bubble column/cluster layout by confidence % */}
              <div style={{
                display: "flex",
                flexDirection: "row",
                gap: "0",
                alignItems: "center",
                justifyContent: "center",
                minHeight: "320px",
                marginBottom: "1.4rem",
                position: "relative"
              }}>
                {cols.map((colEmotions, colIdx) =>
                  <div key={colIdx} style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0em",
                    alignItems: "center",
                    justifyContent: "center",
                  }}>
                    {colEmotions.map((emotion, bubbleIdx) => {
                      const d = stats[emotion];
                      if (!d) return null;
                      const conf = d.avgConfidence; // 0-1
                      const bubbleSize = sizeForConfidence(conf);
                      return (
                        <div
                          key={emotion}
                          style={{
                            width: bubbleSize,
                            height: bubbleSize,
                            background: getTransColor(emotion),
                            filter: "brightness(1.18)",
                            borderRadius: "50%",
                            boxShadow: "0 8px 30px #111c, 0 2px 9px #1ad2ff55",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            position: "relative",
                            transition: "width .26s, height .26s",
                            cursor: "pointer",
                            marginTop: bubbleIdx === 0 ? 0 : `-${Math.floor(bubbleSize * 0.35)}px`,
                            zIndex: bubbleIdx + 1,
                          }}
                          title={`${emotion.charAt(0).toUpperCase() + emotion.slice(1)}\nConfidence: ${isNaN(d.avgConfidence) ? '--' : Math.round(d.avgConfidence * 100) + '%'}`}
                        >
                          <div style={{
                            color: "#23293a",
                            fontWeight: 900,
                            fontSize: bubbleSize > 80 ? "1.56rem" : "1.04rem",
                            textAlign: "center",
                            textShadow: "0 2px 8px #ffeeca99,0 0 3px #334157",
                            pointerEvents: "none"
                          }}>
                            {isNaN(conf)
                              ? '--'
                              : `${Math.round(conf * 100)}%`}
                          </div>
                          {/* Emotion name below bubble */}
                          <div style={{
                            position: "absolute",
                            bottom: "-2rem",
                            left: "50%",
                            transform: "translateX(-50%)",
                            fontWeight: 700,
                            fontSize: "0.82rem",
                            color: emotionColors[emotion] ?? "#ffd600",
                          }}>
                            {emotion.charAt(0).toUpperCase() + emotion.slice(1)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SpeakerEmotionGraphs;
