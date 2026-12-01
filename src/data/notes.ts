// ═══════════════════════════════════════════
// Notes Data Model & Sample Data
// ═══════════════════════════════════════════

/** @deprecated Use HTML strings instead. Kept for backward compatibility. */
export interface ContentBlock {
  type: "text" | "image" | "video";
  content?: string;
  url?: string;
  caption?: string;
}

export interface Note {
  id: string;
  lectureId: string;
  heading: string;
  /** Optional Arabic heading (used when switching to Arabic on bilingual notes) */
  headingAr?: string | null;
  /** HTML string — rich content (English version) */
  contentEn: string;
  /** HTML string — rich content (Arabic version), null if not yet translated */
  contentAr: string | null;
  authorName: string;
  authorEmail: string;
  authorLinkedin: string | null;
  authorPhoto: string | null;
  defaultAvatarIndex: number;
  approved: boolean;
  createdAt: string;
  translationNote: "owner-will-translate" | "self-translated" | "none";
}

export const defaultAvatars = [
  { id: 0, name: "Scholar", emoji: "🎓" },
  { id: 1, name: "Engineer", emoji: "⚙️" },
  { id: 2, name: "Scientist", emoji: "🔬" },
  { id: 3, name: "Developer", emoji: "💻" },
  { id: 4, name: "Student", emoji: "📚" },
  { id: 5, name: "Mentor", emoji: "🧭" },
];

// ─── Sample Notes ───────────────────────────────────────

export const notesData: Record<string, Note[]> = {
  "material-properties": [
    {
      id: "note-mp-1",
      lectureId: "material-properties",
      heading: "Stress-Strain Curve: Key Points to Remember",
      contentEn: `<p>One thing I found really helpful after watching this lecture is to always sketch the stress-strain curve from memory before an exam. The key regions are: the elastic region (linear, governed by Hooke's Law), the yield point, the strain-hardening region, and finally the necking region before fracture.</p>
<img src="https://upload.wikimedia.org/wikipedia/commons/thumb/8/84/Stress_strain_ductile.svg/1024px-Stress_strain_ductile.svg.png" alt="Typical stress-strain curve for a ductile material" />
<p>The most common mistake is confusing engineering stress with true stress. Engineering stress uses the original cross-sectional area (σ = F/A₀), while true stress accounts for the changing area during deformation. This distinction becomes critical in the necking region where the cross-section reduces significantly.</p>
<p>A practical tip: when dealing with material selection in design projects, always check both the yield strength AND the ultimate tensile strength. A material might have a high UTS but a relatively low yield strength, meaning it will permanently deform under loads well below its breaking point.</p>`,
      contentAr: `<p>من الحاجات المهمة اللي لازم تتذكرها بعد المحاضرة دي إنك ترسم الـ stress-strain curve من ذاكرتك قبل أي امتحان. المناطق الأساسية هي: المنطقة المرنة (elastic region) اللي بتبقى خطية وبتتحكم فيها Hooke's Law، ونقطة الـ yield، ومنطقة الـ strain-hardening، وأخيرًا منطقة الـ necking قبل الكسر.</p>
<img src="https://upload.wikimedia.org/wikipedia/commons/thumb/8/84/Stress_strain_ductile.svg/1024px-Stress_strain_ductile.svg.png" alt="منحنى stress-strain نموذجي لمادة ductile" />
<p>أكتر غلطة شائعة هي الخلط بين الـ engineering stress والـ true stress. الـ engineering stress بتستخدم المساحة الأصلية (σ = F/A₀)، لكن الـ true stress بتاخد في اعتبارها التغير في المساحة أثناء الـ deformation. الفرق ده بيبقى مهم جدًا في منطقة الـ necking.</p>
<p>نصيحة عملية: لما تيجي تختار material في design project، لازم تبص على الـ yield strength والـ ultimate tensile strength مع بعض. ممكن material يبقى عنده UTS عالي بس الـ yield strength بتاعه قليل، يعني هيحصل permanent deformation عند loads أقل بكتير من نقطة الكسر.</p>`,
      authorName: "Ahmed Hassan",
      authorEmail: "ahmed.hassan@example.com",
      authorLinkedin: "https://www.linkedin.com/in/ahmedhassan",
      authorPhoto: null,
      defaultAvatarIndex: 1,
      approved: true,
      createdAt: "2026-10-15T14:30:00Z",
      translationNote: "self-translated",
    },
    {
      id: "note-mp-2",
      lectureId: "material-properties",
      heading: "Failure Modes in Real-World Applications",
      contentEn: `<p>Building on what was covered in the lecture about failure types, here's an important addition: fatigue failure is responsible for approximately 90% of all mechanical failures in service. Unlike static failure, fatigue happens at stress levels well below the yield strength.</p>
<div data-video-embed class="note-video-embed"><iframe src="https://www.youtube.com/embed/992gISMmPSo" frameborder="0" allowfullscreen="true" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe></div>
<p>The S-N curve (Wöhler curve) is your best friend for fatigue analysis. For steel, there's typically an endurance limit — a stress below which the material can theoretically endure an infinite number of cycles. Aluminum, however, has no true endurance limit, which is why aluminum structures need special fatigue consideration.</p>
<p>Another point worth noting: brittle fracture can occur suddenly in materials that normally behave ductile, when three conditions are met — low temperature, high loading rate, and the presence of a stress concentrator (like a notch or crack). This is exactly what happened in the Liberty ships during WWII.</p>`,
      contentAr: null,
      authorName: "Sara Mahmoud",
      authorEmail: "sara.m@example.com",
      authorLinkedin: null,
      authorPhoto: null,
      defaultAvatarIndex: 0,
      approved: true,
      createdAt: "2026-10-18T09:15:00Z",
      translationNote: "owner-will-translate",
    },
    {
      id: "note-mp-3",
      lectureId: "material-properties",
      heading: "Quick Reference: Material Property Formulas",
      contentEn: `<p>Here's a compact formula sheet for the material properties discussed in the lecture. I keep this pinned in my notes for quick reference during problem sets:</p>
<p>• Young's Modulus (E) = σ/ε (slope of linear elastic region)<br>• Poisson's Ratio (ν) = -ε_lateral / ε_axial (typically 0.25-0.35 for metals)<br>• Shear Modulus (G) = E / 2(1+ν)<br>• Bulk Modulus (K) = E / 3(1-2ν)<br>• Resilience = (σ_y²) / (2E) — area under elastic curve<br>• Toughness = total area under stress-strain curve</p>
<img src="https://upload.wikimedia.org/wikipedia/commons/thumb/f/fd/Elasticity_moduli_derivation.svg/800px-Elasticity_moduli_derivation.svg.png" alt="Relationship between elastic moduli" />
<p>Pro tip: the relationship G = E/2(1+ν) means you only need to know two of the three elastic constants to calculate the third. This comes up frequently in exams and is easy to derive from generalized Hooke's Law.</p>`,
      contentAr: `<p>دي ورقة formulas مختصرة للـ material properties اللي اتكلمنا عنها في المحاضرة. بحتفظ بيها دايمًا عشان أرجعلها بسرعة وقت حل المسائل:</p>
<p>• Young's Modulus (E) = σ/ε (ميل المنطقة الـ elastic الخطية)<br>• Poisson's Ratio (ν) = -ε_lateral / ε_axial (عادةً 0.25-0.35 للمعادن)<br>• Shear Modulus (G) = E / 2(1+ν)<br>• Bulk Modulus (K) = E / 3(1-2ν)<br>• Resilience = (σ_y²) / (2E) — المساحة تحت المنحنى المرن<br>• Toughness = المساحة الكلية تحت منحنى الـ stress-strain</p>
<img src="https://upload.wikimedia.org/wikipedia/commons/thumb/f/fd/Elasticity_moduli_derivation.svg/800px-Elasticity_moduli_derivation.svg.png" alt="العلاقة بين elastic moduli المختلفة" />
<p>نصيحة مهمة: العلاقة G = E/2(1+ν) معناها إنك محتاج تعرف اتنين بس من الـ elastic constants الثلاثة عشان تحسب الثالث. ده بييجي كتير في الامتحانات وسهل تستنتجه من الـ generalized Hooke's Law.</p>`,
      authorName: "Youssef Kamal",
      authorEmail: "youssef.k@example.com",
      authorLinkedin: "https://www.linkedin.com/in/youssefkamal",
      authorPhoto: null,
      defaultAvatarIndex: 4,
      approved: true,
      createdAt: "2026-10-20T18:45:00Z",
      translationNote: "self-translated",
    },
  ],
};

// ─── Helper Functions ───────────────────────────────────

export function getNotesForLecture(lectureId: string): Note[] {
  return (notesData[lectureId] || []).filter((note) => note.approved);
}

export function getLectureHasNotes(lectureId: string): boolean {
  return getNotesForLecture(lectureId).length > 0;
}

export function getNoteById(
  lectureId: string,
  noteId: string
): Note | undefined {
  return getNotesForLecture(lectureId).find((n) => n.id === noteId);
}
