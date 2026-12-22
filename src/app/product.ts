export const product = {
  name: "DemoTrail",
  id: "demotrail",
  headline: "Turn screenshots into a tour people can follow",
  about: "Put yellow markers on your screenshots and lead people from one to the next. Get one HTML file, an embed or a video. Free, and nothing is uploaded.",
  url: "https://demotrail.deadlymind.com",
  source: "https://github.com/Deadlymind/demotrail",
} as const;

export const pages = [
  { href: "/editor/", title: "Editor" },
  { href: "/guide/", title: "How it works" },
  { href: "/faq/", title: "FAQ" },
] as const;
