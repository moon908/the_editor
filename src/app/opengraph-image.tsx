import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background: "linear-gradient(135deg, #F8FAFC 0%, #EFF6FF 100%)",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "14px",
              background: "#E5322D",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#FFFFFF",
              fontSize: "28px",
              fontWeight: 800,
            }}
          >
            P
          </div>
          <div style={{ display: "flex", fontSize: "34px", fontWeight: 800, color: "#0F172A" }}>
            <span>Paperly</span>
            <span style={{ color: "#E5322D" }}>Labs</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 800,
              color: "#0F172A",
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
            }}
          >
            Every PDF tool you need, 100% in your browser.
          </div>
          <div style={{ fontSize: "28px", color: "#475569", lineHeight: 1.4 }}>
            Merge, split, compress, organize, sign, protect, and convert PDFs to
            Word, Excel, PowerPoint, and JPG—with zero file uploads.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            fontSize: "20px",
            fontWeight: 700,
            color: "#007AFF",
          }}
        >
          <span>18 Free Tools</span>
          <span style={{ color: "#94A3B8" }}>•</span>
          <span>Local Browser Processing</span>
          <span style={{ color: "#94A3B8" }}>•</span>
          <span>Zero Storage</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
