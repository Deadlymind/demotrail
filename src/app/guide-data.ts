export const guide = {
  kind: "Screenshots",
  input: "PNG, JPG, WebP",
  output: "HTML, JSON",
  steps: [
    "Start with two or more screens in the order a visitor would see them.",
    "Place a hotspot on the first screen. Pick its destination and add a short tooltip.",
    "Preview the path, then save a project to edit later or export HTML for your audience.",
  ],
  question: "Can a tour branch?",
  answer:
    "Yes. Select a different destination for each hotspot to offer several paths through a screen.",
} as const;
