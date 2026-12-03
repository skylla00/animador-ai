export default function DrawingCanvas() {
  return (
    <section
      className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4"
      aria-label="Área de desenho"
      style={{
        display: "flex",
        minHeight: 0,
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        padding: 16,
      }}
    >
      <canvas
        width={1280}
        height={720}
        aria-label="Folha de desenho 1280 por 720"
        className="block aspect-video max-w-full bg-white"
        style={{
          display: "block",
          width: "min(100%, calc((100dvh - 120px) * 16 / 9))",
          maxHeight: "calc(100dvh - 120px)",
          aspectRatio: "16 / 9",
          border: "1px solid #d5d5d5",
          background: "#ffffff",
          boxShadow: "0 12px 36px rgb(0 0 0 / 24%)",
        }}
      />
    </section>
  );
}
