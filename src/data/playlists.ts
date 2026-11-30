// ═══════════════════════════════════════════
// Playlist Data Model
// ═══════════════════════════════════════════

export interface PlaylistVideo {
  /** Must match a Lecture.id if the video has its own lecture page */
  id: string;
  title: string;
  duration: string;
  thumbnail: string;
  videoUrl: string;
}

export interface Playlist {
  id: string;
  title: string;
  description: string;
  tags: string[];
  videos: PlaylistVideo[];
  /** Optional shape key — if unset, unimplemented, or the playlist exceeds the shape's maxItems, falls back to the default shape */
  shape?: string;
  /** When true, a "Coming Soon" badge is shown on the playlist card */
  comingSoon?: boolean;
}

// ─── Mock Playlists (placeholder data for infrastructure demo) ────

export const playlists: Playlist[] = [
  {
    id: "mat-sci-tensile",
    title: "Material Science: Tensile Testing",
    description:
      "Complete walkthrough of tensile testing — from specimen preparation to stress-strain analysis and fracture mechanics.",
    tags: ["Material Science"],
    shape: "specimen",
    comingSoon: true,
    videos: [
      {
        id: "mat-vid-1",
        title: "Setting Up the Specimen",
        duration: "12 min",
        thumbnail: "https://img.youtube.com/vi/uWFmI1NXu5k/hqdefault.jpg",
        videoUrl: "https://www.youtube.com/embed/uWFmI1NXu5k",
      },
      {
        id: "mat-vid-2",
        title: "Elastic Region & Yield Point",
        duration: "15 min",
        thumbnail: "https://img.youtube.com/vi/uWFmI1NXu5k/hqdefault.jpg",
        videoUrl: "https://www.youtube.com/embed/uWFmI1NXu5k",
      },
      {
        id: "mat-vid-3",
        title: "Plastic Deformation",
        duration: "18 min",
        thumbnail: "https://img.youtube.com/vi/uWFmI1NXu5k/hqdefault.jpg",
        videoUrl: "https://www.youtube.com/embed/uWFmI1NXu5k",
      },
      {
        id: "mat-vid-4",
        title: "Fracture & Necking",
        duration: "14 min",
        thumbnail: "https://img.youtube.com/vi/uWFmI1NXu5k/hqdefault.jpg",
        videoUrl: "https://www.youtube.com/embed/uWFmI1NXu5k",
      },
    ],
  },
  {
    id: "ros2-fundamentals",
    title: "ROS 2 Fundamentals",
    description:
      "Get started with ROS 2 — from workspace setup through nodes, topics, publishers/subscribers, and launch files.",
    tags: ["Robotics", "ROS 2", "Linux"],
    shape: "chain",
    comingSoon: true,
    videos: [
      {
        id: "ros-vid-1",
        title: "Workspace Setup",
        duration: "10 min",
        thumbnail: "/images/lectures/ros2-intro-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
      {
        id: "ros-vid-2",
        title: "Nodes & Topics",
        duration: "14 min",
        thumbnail: "/images/lectures/ros2-intro-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
      {
        id: "ros-vid-3",
        title: "Publishers & Subscribers",
        duration: "16 min",
        thumbnail: "/images/lectures/ros2-intro-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
      {
        id: "ros-vid-4",
        title: "Launch Files",
        duration: "12 min",
        thumbnail: "/images/lectures/ros2-intro-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
    ],
  },
  {
    id: "solidworks-sheet-metal",
    title: "SolidWorks Sheet Metal",
    description:
      "Design sheet metal components in SolidWorks — sketches, bends, flanges, and generating flat patterns for manufacturing.",
    tags: ["Mechanical Design", "SolidWorks"],
    shape: "specimen",
    comingSoon: true,
    videos: [
      {
        id: "sw-vid-1",
        title: "Base Flange & Sketch",
        duration: "14 min",
        thumbnail: "/images/lectures/solidworks-sheet-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
      {
        id: "sw-vid-2",
        title: "Bends & Relief Cuts",
        duration: "18 min",
        thumbnail: "/images/lectures/solidworks-sheet-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
      {
        id: "sw-vid-3",
        title: "Flat Pattern Export",
        duration: "11 min",
        thumbnail: "/images/lectures/solidworks-sheet-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
    ],
  },
  {
    id: "esp32-iot-series",
    title: "ESP32 IoT Complete Series",
    description:
      "Build a complete IoT system with ESP32, MQTT, and sensor integration — from setup to cloud dashboard deployment.",
    tags: ["IoT", "ESP32", "MQTT"],
    shape: "chain",
    comingSoon: true,
    videos: [
      {
        id: "esp-vid-1",
        title: "ESP32 Setup & Blink",
        duration: "8 min",
        thumbnail: "/images/lectures/esp32-mqtt-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
      {
        id: "esp-vid-2",
        title: "WiFi Connection",
        duration: "12 min",
        thumbnail: "/images/lectures/esp32-mqtt-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
      {
        id: "esp-vid-3",
        title: "MQTT Basics",
        duration: "15 min",
        thumbnail: "/images/lectures/esp32-mqtt-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
      {
        id: "esp-vid-4",
        title: "Sensor Integration",
        duration: "20 min",
        thumbnail: "/images/lectures/esp32-mqtt-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
      {
        id: "esp-vid-5",
        title: "Data Visualization",
        duration: "14 min",
        thumbnail: "/images/lectures/esp32-mqtt-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
      {
        id: "esp-vid-6",
        title: "Cloud Dashboard",
        duration: "18 min",
        thumbnail: "/images/lectures/esp32-mqtt-thumb.jpg",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
    ],
  },
  {
    id: "fea-full-course",
    title: "FEA Full Course",
    description:
      "Comprehensive finite element analysis in SolidWorks — meshing, boundary conditions, static analysis, convergence, and thermal simulation.",
    tags: ["Mechanical Design", "FEA", "SolidWorks"],
    comingSoon: true,
    // No shape → falls back to CardShape
    videos: Array.from({ length: 9 }, (_, i) => ({
      id: `fea-vid-${i + 1}`,
      title: [
        "Intro to FEA",
        "Meshing Basics",
        "Boundary Conditions",
        "Static Analysis",
        "Stress Results",
        "Convergence Study",
        "Nonlinear Materials",
        "Thermal Analysis",
        "Report & Validation",
      ][i],
      duration: `${12 + i * 2} min`,
      thumbnail: "/images/lectures/fea-solidworks-thumb.jpg",
      videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
    })),
  },
];

// ─── Helper Functions ───────────────────────────────────

export function getAllPlaylistTags(): string[] {
  const tagSet = new Set<string>();
  playlists.forEach((p) => p.tags.forEach((t) => tagSet.add(t)));
  return Array.from(tagSet).sort();
}
