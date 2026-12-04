/**
 * The cosmos without WebGL: stars, a glowing disk and the black shadow, drawn
 * with CSS gradients. Still and quiet when the student asks for less motion.
 */
export function CssCosmos() {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-[#03050B]">
      <div
        className="absolute inset-0 opacity-80"
        style={{
          backgroundImage:
            "radial-gradient(1px 1px at 12% 18%, #E8EDF5 50%, transparent 51%), radial-gradient(1px 1px at 72% 34%, #E8EDF5 50%, transparent 51%), radial-gradient(1.5px 1.5px at 38% 78%, #D8A66A 50%, transparent 51%), radial-gradient(1px 1px at 86% 72%, #E8EDF5 50%, transparent 51%), radial-gradient(1px 1px at 22% 58%, #3A78A8 50%, transparent 51%), radial-gradient(1px 1px at 56% 12%, #E8EDF5 50%, transparent 51%), radial-gradient(60% 40% at 70% 20%, rgba(114,84,166,0.18), transparent 70%), radial-gradient(50% 40% at 20% 80%, rgba(58,120,168,0.16), transparent 70%)",
          backgroundSize: "340px 340px, 420px 420px, 380px 380px, 300px 300px, 460px 460px, 520px 520px, 100% 100%, 100% 100%",
        }}
      />
      <div className="absolute top-[30%] left-1/2 aspect-square w-[min(62vw,480px)] -translate-x-1/2 -translate-y-1/2">
        <div
          className="intro-disk absolute inset-0 rounded-full"
          style={{
            transform: "rotateX(76deg)",
            background: "conic-gradient(from 0deg, rgba(232,237,245,0.95), rgba(216,166,106,0.85), rgba(140,80,40,0.4), rgba(216,166,106,0.7), rgba(232,237,245,0.95))",
            maskImage: "radial-gradient(circle, transparent 30%, black 34%, black 58%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(circle, transparent 30%, black 34%, black 58%, transparent 70%)",
          }}
        />
        <div className="absolute top-1/2 left-1/2 aspect-square w-[34%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-black shadow-[0_0_40px_6px_rgba(216,166,106,0.45),0_0_120px_30px_rgba(216,166,106,0.12)]" />
      </div>
    </div>
  );
}
