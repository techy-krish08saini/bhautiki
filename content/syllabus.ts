/**
 * Chapter list of the rationalised NCERT Physics textbooks (in use 2023–24
 * onwards). Class 11 dropped "Physical World"; Class 12 dropped
 * "Communication Systems". Fourteen chapters per class.
 *
 * `hook` is the real-life question the chapter opens with.
 * `minutes` is an estimate of study time for one pass through the chapter
 * page (concept, lab, practice and check), not for the whole NCERT chapter.
 *
 * Full chapter content lives in content/chapters/<class>/<slug>.json.
 */
export type ClassId = "11" | "12";

export type SyllabusChapter = {
  n: number;
  slug: string;
  title: string;
  part: "I" | "II";
  hook: string;
  minutes: number;
};

const ch = (n: number, slug: string, title: string, hook: string, minutes: number): SyllabusChapter => ({
  n,
  slug,
  title,
  part: n <= 7 ? "I" : "II",
  hook,
  minutes,
});

export const SYLLABUS: Record<ClassId, { label: string; roman: string; chapters: SyllabusChapter[] }> = {
  "11": {
    label: "Class 11",
    roman: "XI",
    chapters: [
      ch(1, "units-and-measurement", "Units and Measurement", "How do you measure the distance to the Moon with a laser and a clock?", 45),
      ch(2, "motion-in-a-straight-line", "Motion in a Straight Line", "How far does a car travel before the driver even touches the brake?", 60),
      ch(3, "motion-in-a-plane", "Motion in a Plane", "At what angle should you throw a ball to make it land farthest?", 80),
      ch(4, "laws-of-motion", "Laws of Motion", "Why don't you slide off a banked road on a turn?", 75),
      ch(5, "work-energy-and-power", "Work, Energy and Power", "Why does a roller coaster slow down as it climbs?", 65),
      ch(6, "system-of-particles-and-rotational-motion", "System of Particles and Rotational Motion", "Why does a spinning skater speed up when they pull their arms in?", 90),
      ch(7, "gravitation", "Gravitation", "Why doesn't the Moon fall down to the Earth?", 80),
      ch(8, "mechanical-properties-of-solids", "Mechanical Properties of Solids", "Why are steel beams made in the shape of an I?", 45),
      ch(9, "mechanical-properties-of-fluids", "Mechanical Properties of Fluids", "Why is a dam thicker at the bottom than at the top?", 60),
      ch(10, "thermal-properties-of-matter", "Thermal Properties of Matter", "Why do railway tracks have small gaps between the rails?", 55),
      ch(11, "thermodynamics", "Thermodynamics", "Can you cool a room by leaving the fridge door open?", 70),
      ch(12, "kinetic-theory", "Kinetic Theory", "If you could see the molecules, what would gas pressure look like?", 45),
      ch(13, "oscillations", "Oscillations", "Why does a swing take the same time whether you push it hard or gently?", 60),
      ch(14, "waves", "Waves", "Why does a guitar string play one particular note?", 65),
    ],
  },
  "12": {
    label: "Class 12",
    roman: "XII",
    chapters: [
      ch(1, "electric-charges-and-fields", "Electric Charges and Fields", "Why does a comb, rubbed in your hair, pick up bits of paper?", 80),
      ch(2, "electrostatic-potential-and-capacitance", "Electrostatic Potential and Capacitance", "How does a camera flash store enough energy for one bright burst?", 75),
      ch(3, "current-electricity", "Current Electricity", "Electrons drift slowly, so why does a bulb glow the moment you switch it on?", 75),
      ch(4, "moving-charges-and-magnetism", "Moving Charges and Magnetism", "How does a wire carrying current get pushed by a magnet?", 75),
      ch(5, "magnetism-and-matter", "Magnetism and Matter", "Why does a compass needle point north?", 45),
      ch(6, "electromagnetic-induction", "Electromagnetic Induction", "How does a bicycle dynamo light a lamp?", 60),
      ch(7, "alternating-current", "Alternating Current", "Why do power lines carry electricity at very high voltage?", 70),
      ch(8, "electromagnetic-waves", "Electromagnetic Waves", "What do radio, microwaves, light and X-rays have in common?", 40),
      ch(9, "ray-optics-and-optical-instruments", "Ray Optics and Optical Instruments", "How does a magnifying glass make small print look bigger?", 85),
      ch(10, "wave-optics", "Wave Optics", "Why does a soap bubble show colours?", 65),
      ch(11, "dual-nature-of-radiation-and-matter", "Dual Nature of Radiation and Matter", "Why can't red light, however bright, knock electrons out of zinc?", 55),
      ch(12, "atoms", "Atoms", "Why does each element give out light of only certain colours?", 50),
      ch(13, "nuclei", "Nuclei", "Where does the Sun's energy come from?", 50),
      ch(14, "semiconductor-electronics", "Semiconductor Electronics: Materials, Devices and Simple Circuits", "How does a diode let current through in only one direction?", 65),
    ],
  },
};

export const CLASS_IDS: ClassId[] = ["11", "12"];

export function findChapter(cls: string, slug: string) {
  if (cls !== "11" && cls !== "12") return null;
  const chapter = SYLLABUS[cls].chapters.find((c) => c.slug === slug);
  return chapter ? { cls: cls as ClassId, chapter } : null;
}

/** "1 h 20 min", "45 min" */
export function formatMinutes(m: number) {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${r} min`;
}
